/* The light of the colonnade, worked out once: one low light with a soft edge, an open sky, five bounces.
   Written by tools/colonnade/bake.mjs, which also compiles and runs it:
     bake <scene> <out prefix> <samples> <sun x y z> <sun strength r g b> <sky strength r g b> <light's radius>
   <scene> is triangles (25 floats each: 3 corners, 3 normals, 3 atlas places in texels or -1, a material) and <scene>.txt the sizes.
   Writes <out>-atlas.ppm (all light on the letters), <out>-sun.pgm (how much of the light reaches the floor) and
   <out>-sky.ppm (what the sky and the bounces give the floor). Values are square roots, to spend the 8 bits well. */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
typedef struct { float x, y, z; } V;
typedef unsigned int u32;
static inline V v(float a, float b, float c) { V r = {a, b, c}; return r; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float s) { return v(a.x * s, a.y * s, a.z * s); }
static inline V had(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline V nrm(V a) { return mul(a, 1.f / sqrtf(dot(a, a))); }
#define IPI 0.31830989f

typedef struct { V a, e1, e2, n; int mat; } T;
typedef struct { V lo, hi; int l, r, s, n; } N;
static T *tri; static int nt, *ord, nn; static N *nd; static float *raw;
static V SUN, SUNC, SKYC, ALB[4]; static float RAD_;                     /* materials: 0 paint, 1 wall, 2 floor */

/* ---- a tree of boxes over the triangles ---- */
static float ax(V p, int k) { return k == 0 ? p.x : k == 1 ? p.y : p.z; }
static V cen(int i) { return add(tri[i].a, mul(add(tri[i].e1, tri[i].e2), 1 / 3.f)); }
static V lo3(V a, V b) { return v(fminf(a.x, b.x), fminf(a.y, b.y), fminf(a.z, b.z)); }
static V hi3(V a, V b) { return v(fmaxf(a.x, b.x), fmaxf(a.y, b.y), fmaxf(a.z, b.z)); }
static int build(int s, int n) {
  int id = nn++; V lo = v(1e9, 1e9, 1e9), hi = v(-1e9, -1e9, -1e9), cl = lo, ch = hi;
  for (int i = s; i < s + n; i++) { T *t = &tri[ord[i]]; V p[3] = {t->a, add(t->a, t->e1), add(t->a, t->e2)};
    for (int k = 0; k < 3; k++) { lo = lo3(lo, p[k]); hi = hi3(hi, p[k]); } V c = cen(ord[i]); cl = lo3(cl, c); ch = hi3(ch, c); }
  nd[id].lo = lo; nd[id].hi = hi; nd[id].n = n; nd[id].s = s; nd[id].l = -1; if (n <= 3) return id;
  V d = sub(ch, cl); int k = d.x > d.y ? (d.x > d.z ? 0 : 2) : (d.y > d.z ? 1 : 2); float m = (ax(cl, k) + ax(ch, k)) / 2; int i = s, j = s + n - 1;
  while (i <= j) { if (ax(cen(ord[i]), k) < m) i++; else { int t = ord[i]; ord[i] = ord[j]; ord[j--] = t; } }
  int q = i - s; if (q == 0 || q == n) q = n / 2; int a = build(s, q), b = build(s + q, n - q); nd[id].l = a; nd[id].r = b; return id;
}
static inline int slab(N *b, V o, V id, float tm) {
  float a = (b->lo.x - o.x) * id.x, c = (b->hi.x - o.x) * id.x, t0 = fminf(a, c), t1 = fmaxf(a, c);
  a = (b->lo.y - o.y) * id.y; c = (b->hi.y - o.y) * id.y; t0 = fmaxf(t0, fminf(a, c)); t1 = fminf(t1, fmaxf(a, c));
  a = (b->lo.z - o.z) * id.z; c = (b->hi.z - o.z) * id.z; t0 = fmaxf(t0, fminf(a, c)); t1 = fminf(t1, fmaxf(a, c)); return t1 >= fmaxf(t0, 0) && t0 < tm;
}
static int hit(V o, V d, float *tm, int any) {
  V id = v(1 / d.x, 1 / d.y, 1 / d.z); int st[64], sp = 0, h = -1; st[sp++] = 0;
  while (sp) { N *b = &nd[st[--sp]]; if (!slab(b, o, id, *tm)) continue; if (b->l >= 0) { st[sp++] = b->l; st[sp++] = b->r; continue; }
    for (int i = b->s; i < b->s + b->n; i++) { T *t = &tri[ord[i]]; V p = cross(d, t->e2); float dt = dot(t->e1, p); if (fabsf(dt) < 1e-12f) continue;
      float iv = 1 / dt; V s = sub(o, t->a); float u = dot(s, p) * iv; if (u < 0 || u > 1) continue; V q = cross(s, t->e1); float w = dot(d, q) * iv; if (w < 0 || u + w > 1) continue;
      float x = dot(t->e2, q) * iv; if (x > 1e-4f && x < *tm) { *tm = x; h = ord[i]; if (any) return h; } } }
  return h;
}

/* ---- light ---- */
static inline u32 rn(u32 *s) { u32 x = *s; *s = x * 747796405u + 2891336453u; u32 w = ((x >> ((x >> 28) + 4)) ^ x) * 277803737u; return (w >> 22) ^ w; }
static inline float rf(u32 *s) { return (rn(s) >> 8) * (1.f / 16777216.f); }
static void basis(V n, V *t, V *b) { float s = n.z >= 0 ? 1 : -1, a = -1 / (s + n.z), c = n.x * n.y * a; *t = v(1 + s * n.x * n.x * a, s * c, -s * n.x); *b = v(c, s + n.y * n.y * a, -n.y); }
static V hemi(V n, float a, float c) { V t, b; basis(n, &t, &b); float r = sqrtf(a), p = 6.2831853f * c; return nrm(add(add(mul(t, r * cosf(p)), mul(b, r * sinf(p))), mul(n, sqrtf(fmaxf(0, 1 - a))))); }
static V sunDir(float a, float c) { V t, b; basis(SUN, &t, &b); float r = RAD_ * sqrtf(a), p = 6.2831853f * c; return nrm(add(SUN, add(mul(t, r * cosf(p)), mul(b, r * sinf(p))))); }
static V sky(V d) { float s = d.y < 0 ? 0 : d.y, k = .62f + .38f * sqrtf(s); return mul(SKYC, k); }
static int vis(V p, V d) { float t = 1e9; return hit(p, d, &t, 1) < 0; }
static V indirect(V p, V n, float a, float c, u32 *s) {
  V d = hemi(n, a, c), th = v(1, 1, 1), L = v(0, 0, 0);
  for (int k = 0; k < 5; k++) { float t = 1e9; int h = hit(p, d, &t, 0); float tf = d.y < -1e-5f ? -p.y / d.y : 1e9; V al;
    if (h < 0 && tf >= 1e8f) return add(L, had(th, sky(d)));
    if (tf < t) { t = tf; n = v(0, 1, 0); al = ALB[2]; } else { n = tri[h].n; if (dot(n, d) > 0) n = mul(n, -1); al = ALB[tri[h].mat]; }
    p = add(add(p, mul(d, t)), mul(n, 2e-3f)); th = had(th, al); V sd = sunDir(rf(s), rf(s)); float c2 = dot(sd, n);
    if (c2 > 0 && vis(p, sd)) L = add(L, had(th, mul(SUNC, c2 * IPI)));
    d = hemi(n, rf(s), rf(s)); }
  return L;
}

/* ---- the three pictures: the letters' atlas, the floor's sun, the floor's sky ---- */
static int AW, AH, FW, FH, IW, IH, spp, *own, nextRow, phase; static float *A, *AS, *FS, *FI, box[4], *h2, *h3;
static pthread_mutex_t mu = PTHREAD_MUTEX_INITIALIZER;
#define HN 4096
static float vdc(u32 i, u32 b) { float f = 1.f / b, r = 0; while (i) { r += f * (i % b); i /= b; f /= b; } return r; }
static void letters(int y) {
  for (int x = 0; x < AW; x++) { int o = own[y * AW + x]; if (o < 0) continue; float *r = raw + o * 25; u32 s = (y * AW + x) * 2654435761u + 7; V P[3], Q[3]; float U[3], W[3];
    for (int k = 0; k < 3; k++) { P[k] = v(r[k * 3], r[k * 3 + 1], r[k * 3 + 2]); Q[k] = v(r[9 + k * 3], r[10 + k * 3], r[11 + k * 3]); U[k] = r[18 + k * 2]; W[k] = r[19 + k * 2]; }
    float D = (U[1] - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (W[1] - W[0]); V g = tri[o].n, acc = v(0, 0, 0); float sv = 0, r1 = rf(&s), r2 = rf(&s);
    for (int i = 0; i < spp; i++) { float px = x + .5f + (rf(&s) - .5f) * .9f, py = y + .5f + (rf(&s) - .5f) * .9f;
      float b = ((px - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (py - W[0])) / D, c = ((U[1] - U[0]) * (py - W[0]) - (px - U[0]) * (W[1] - W[0])) / D; b = fmaxf(0, fminf(1, b)); c = fmaxf(0, fminf(1 - b, c));
      V p = add(P[0], add(mul(sub(P[1], P[0]), b), mul(sub(P[2], P[0]), c))), n = nrm(add(mul(Q[0], 1 - b - c), add(mul(Q[1], b), mul(Q[2], c)))); p = add(p, mul(g, 3e-3f)); if (p.y < 2e-3f) p.y = 2e-3f;
      acc = add(acc, indirect(p, n, fmodf(h2[i % HN] + r1, 1), fmodf(h3[i % HN] + r2, 1), &s)); V sd = sunDir(rf(&s), rf(&s)); float cs = dot(sd, n); if (cs > 0 && dot(sd, g) > 0 && vis(p, sd)) sv += cs; }
    float *q = A + (y * AW + x) * 3; q[0] = acc.x / spp; q[1] = acc.y / spp; q[2] = acc.z / spp; AS[y * AW + x] = sv / spp; }
}
static void ground(int y) {
  int sun = phase == 1, w = sun ? FW : IW, h = sun ? FH : IH;
  for (int x = 0; x < w; x++) { u32 s = (y * w + x) * 2654435761u + 13; float r1 = rf(&s), r2 = rf(&s), sv = 0; int n = sun ? 160 : spp; V acc = v(0, 0, 0);
    for (int i = 0; i < n; i++) { V p = v(box[0] + (box[2] - box[0]) * (x + rf(&s)) / w, 1.5e-3f, box[1] + (box[3] - box[1]) * (y + rf(&s)) / h); float a = fmodf(h2[i % HN] + r1, 1), d = fmodf(h3[i % HN] + r2, 1);
      if (!sun) acc = add(acc, indirect(p, v(0, 1, 0), a, d, &s)); else { if (vis(p, sunDir(a, d))) sv++; if (i == 15 && (sv == 0 || sv == 16)) { n = 16; break; } } }
    if (sun) FS[y * w + x] = sv / n; else { float *q = FI + (y * w + x) * 3; q[0] = acc.x / n; q[1] = acc.y / n; q[2] = acc.z / n; } }
}
static void *work(void *z) { int h = phase == 0 ? AH : phase == 1 ? FH : IH; for (;;) { pthread_mutex_lock(&mu); int y = nextRow++; pthread_mutex_unlock(&mu); if (y >= h) break; if (phase) ground(y); else letters(y); } return z; }
static void run(int ph) { phase = ph; nextRow = 0; pthread_t t[6]; for (int i = 0; i < 6; i++) pthread_create(&t[i], 0, work, 0); for (int i = 0; i < 6; i++) pthread_join(t[i], 0); }

/* bounced light is smooth: average it inside its own face, never across an edge */
static void smooth(float *d, int w, int h, int *own, int it) {
  float *t = malloc(12l * w * h);
  while (it--) { memcpy(t, d, 12l * w * h);
    for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) { int o = own ? own[y * w + x] : 0; if (o < 0) continue; V n = own ? tri[o].n : v(0, 1, 0); float s[3] = {0}, k = 0;
      for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { int q = (y + j) * w + x + i; if (own && (own[q] < 0 || dot(tri[own[q]].n, n) < .97f)) continue; float g = (i ? 1 : 2) * (j ? 1 : 2); k += g; for (int c = 0; c < 3; c++) s[c] += t[q * 3 + c] * g; }
      for (int c = 0; c < 3; c++) d[(y * w + x) * 3 + c] = s[c] / k; } }
  free(t);
}
/* carry each block's edge outwards, so that no filter reads black */
static void spread(float *d, int w, int h, int it) {
  int *o = malloc(4l * w * h), *p = malloc(4l * w * h); memcpy(o, own, 4l * w * h);
  while (it--) { memcpy(p, o, 4l * w * h);
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (o[y * w + x] < 0) { float s[3] = {0}; int n = 0;
      for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { int X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h || o[Y * w + X] < 0) continue; for (int c = 0; c < 3; c++) s[c] += d[(Y * w + X) * 3 + c]; n++; }
      if (n) { for (int c = 0; c < 3; c++) d[(y * w + x) * 3 + c] = s[c] / n; p[y * w + x] = 1; } }
    memcpy(o, p, 4l * w * h); }
  free(o); free(p);
}
static void save(const char *pre, const char *name, float *d, int w, int h, int ch, float top) {
  char f[512]; snprintf(f, 512, "%s-%s", pre, name); FILE *o = fopen(f, "wb"); fprintf(o, "P%d\n%d %d\n255\n", ch == 3 ? 6 : 5, w, h); u32 s = 5;
  for (int i = 0; i < w * h * ch; i++) { float a = sqrtf(fmaxf(0, d[i]) / top) * 255 + rf(&s); fputc(a > 255 ? 255 : (int)a, o); } fclose(o);
}
int main(int ac, char **av) {
  if (ac < 14) return 2; float a[10]; for (int i = 0; i < 10; i++) a[i] = atof(av[4 + i]); spp = atoi(av[3]); SUN = nrm(v(a[0], a[1], a[2])); SUNC = v(a[3], a[4], a[5]); SKYC = v(a[6], a[7], a[8]); RAD_ = a[9];
  ALB[0] = v(.30f, .030f, .044f); ALB[1] = v(.78f, .73f, .65f); ALB[2] = v(.80f, .75f, .67f);
  char b[512]; snprintf(b, 512, "%s.txt", av[1]); FILE *f = fopen(b, "r"); if (!f || fscanf(f, "%d %d %d %d %d %d %d %f %f %f %f", &nt, &AW, &AH, &FW, &FH, &IW, &IH, box, box + 1, box + 2, box + 3) != 11) return 3; fclose(f);
  raw = malloc(100l * nt); f = fopen(av[1], "rb"); if (fread(raw, 100, nt, f) != (size_t)nt) return 3; fclose(f); tri = malloc(sizeof(T) * nt); ord = malloc(4 * nt); nd = malloc(sizeof(N) * nt * 2);
  for (int i = 0; i < nt; i++) { float *r = raw + i * 25; V p = v(r[0], r[1], r[2]), e1 = sub(v(r[3], r[4], r[5]), p), e2 = sub(v(r[6], r[7], r[8]), p), n = cross(e1, e2); float l = sqrtf(dot(n, n));
    V sn = nrm(add(v(r[9], r[10], r[11]), add(v(r[12], r[13], r[14]), v(r[15], r[16], r[17])))); n = l > 1e-12f ? mul(n, 1 / l) : sn; if (dot(n, sn) < 0) n = mul(n, -1); tri[i] = (T){p, e1, e2, n, (int)r[24]}; ord[i] = i; }
  build(0, nt); h2 = malloc(4 * HN); h3 = malloc(4 * HN); for (int i = 0; i < HN; i++) { h2[i] = vdc(i + 1, 2); h3[i] = vdc(i + 1, 3); }
  own = malloc(4l * AW * AH); for (int i = 0; i < AW * AH; i++) own[i] = -1;
  for (int i = 0; i < nt; i++) { float *r = raw + i * 25, U[3], W[3]; if (r[18] < 0) continue; for (int k = 0; k < 3; k++) { U[k] = r[18 + k * 2]; W[k] = r[19 + k * 2]; }
    float D = (U[1] - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (W[1] - W[0]); if (fabsf(D) < 1e-6f) continue;
    int x0 = floorf(fminf(U[0], fminf(U[1], U[2])) - 1), x1 = ceilf(fmaxf(U[0], fmaxf(U[1], U[2])) + 1), y0 = floorf(fminf(W[0], fminf(W[1], W[2])) - 1), y1 = ceilf(fmaxf(W[0], fmaxf(W[1], W[2])) + 1);
    for (int y = y0 < 0 ? 0 : y0; y < y1 && y < AH; y++) for (int x = x0 < 0 ? 0 : x0; x < x1 && x < AW; x++) { float px = x + .5f, py = y + .5f, p = ((px - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (py - W[0])) / D, q = ((U[1] - U[0]) * (py - W[0]) - (px - U[0]) * (W[1] - W[0])) / D;
      if (fminf(p, fminf(q, 1 - p - q)) >= -1e-3f) own[y * AW + x] = i; } }
  A = calloc(3l * AW * AH, 4); AS = calloc((long)AW * AH, 4); FS = calloc((long)FW * FH, 4); FI = calloc(3l * IW * IH, 4);
  V ref = v(0, 0, 0); u32 s = 9; for (int i = 0; i < 200000; i++) ref = add(ref, sky(hemi(v(0, 1, 0), rf(&s), rf(&s)))); ref = mul(ref, 1.f / 200000);
  printf("{\"open\":[%.4f,%.4f,%.4f],\"sun\":[%.4f,%.4f,%.4f]}\n", ref.x, ref.y, ref.z, SUNC.x * SUN.y * IPI, SUNC.y * SUN.y * IPI, SUNC.z * SUN.y * IPI); fflush(stdout);
  run(0); smooth(A, AW, AH, own, 9); for (int i = 0; i < AW * AH; i++) { A[i * 3] += AS[i] * IPI * SUNC.x; A[i * 3 + 1] += AS[i] * IPI * SUNC.y; A[i * 3 + 2] += AS[i] * IPI * SUNC.z; } spread(A, AW, AH, 4);
  save(av[2], "atlas.ppm", A, AW, AH, 3, 2.f);
  run(1); for (int i = 0; i < FW * FH; i++) FS[i] *= FS[i]; save(av[2], "sun.pgm", FS, FW, FH, 1, 1.f);
  run(2); smooth(FI, IW, IH, 0, 2); save(av[2], "sky.ppm", FI, IW, IH, 3, 1.f); return 0;
}
