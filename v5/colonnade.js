/* seansooch.dev, Vol. 05 "Colonnade": the place on the front page. Claude Opus 5.6, December 2026.

   Seven Roman numerals, 4.6 metres tall, stand in a quarter ring on a pale terrace above the sea, and a panel with a work
   stands before each. The light was worked out once (tools/colonnade) and is only looked up here, so the picture a reader
   walks through is the picture that was computed. Nothing is drawn while nothing changes.

   window.Colonnade.open(options) gives the place to /v5/home.js; tools/colonnade reads S and mesh() from this same file, so
   there is one drawing of the letters and one plan of the row. Units are metres; y is up; the first camera looks along -z. */
(() => {
'use strict';

// ---------- the plan ----------
const H = 4.6, EYE = 1.6, DEPTH = .46, BEVEL = .022, LIFT = .016; // LIFT: the numerals stand on a recessed foot
const RAD = Math.PI / 180, NUM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const PANEL = { w: 2.08, h: 1.3, foot: .07, top: 1.37, t: .055, rim: .02 };
const HOME = { x: 0, y: EYE, z: 0, yaw: 0, f: 3200, cx: 720, cy: 540, df: 36, ap: .014 }; // for a frame of 1440 by 900
// where each numeral's near corner stands and how far it is turned; tools/colonnade/compose.mjs finds these from the picture
const ROW = [[-5.38, -26.47, 46], [-4.93, -31.05, 45], [-3.52, -36.62, 43], [-1.03, -43.29, 41], [2.52, -51.11, 38], [5.80, -59.12, 34], [10.26, -66.61, 29]];
// where the seven panels stand in the first picture, and in each chapter how high the camera is and how far the numeral turns
const PLACE = [[-4.82, -28.59, 16], [-3.13, -32.79, 16], [-1.25, -38.33, 16], [0.82, -40.20, 16], [2.85, -40.67, 16], [4.78, -40.36, 16], [6.61, -39.78, 16]].map(([x, z, d]) => [x, z, d * RAD]);
const STAND = [[2.3, 28], [2.3, 25], [2.3, 28], [2.3, 32], [2.3, 36], [2.3, 28], [2.3, 26]];
// the parts of the first picture that the stills keep, in the units of its 1440 by 900 frame
const STILL = { wide: [-400, -200, 2240, 1300], tall: [-40, 100, 1200, 840] };
const WALL = { z: -76, h: .95, t: .5 };

// ---------- the letters, in units of the cap height, drawn counter-clockwise ----------
const cubic = (a, b, c, d, n) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map(j => k[0] * a[j] + k[1] * b[j] + k[2] * c[j] + k[3] * d[j]); });
const SER = .030, BR = .080, SW = .106; // serif lip, bracket, half the serif's width
const letterI = () => { const b = .0590, m = .0555, q = [[-SW, 0], [SW, 0], [SW, SER]]; // a column, a hair narrower at the waist
  const half = s => [...cubic([s * SW, s > 0 ? SER : 1 - SER], [s * (b + .024), s > 0 ? SER + .006 : 1 - SER - .006], [s * (b + .003), s > 0 ? SER + .034 : 1 - SER - .034], [s * b, s > 0 ? SER + BR : 1 - SER - BR], 12),
    ...cubic([s * b, s > 0 ? SER + BR : 1 - SER - BR], [s * m, s > 0 ? .36 : .64], [s * m, s > 0 ? .64 : .36], [s * b, s > 0 ? 1 - SER - BR : SER + BR], 8),
    ...cubic([s * b, s > 0 ? 1 - SER - BR : SER + BR], [s * (b + .003), s > 0 ? 1 - SER - .034 : SER + .034], [s * (b + .024), s > 0 ? 1 - SER - .006 : SER + .006], [s * SW, s > 0 ? 1 - SER : SER], 12)];
  q.push(...half(1), [SW, 1], [-SW, 1], [-SW, 1 - SER], ...half(-1)); q.pop(); q.push([-SW, SER]);
  return q.map(([x, y]) => [x + SW, y]); };
const letterV = () => { const X = .705, oL = u => [.085 + .285 * u, 1 - u], iL = u => [.232 + .285 * u, 1 - u], oR = u => [.735 - .300 * u, 1 - u], iR = u => [.664 - .300 * u, 1 - u];
  const u0 = (.664 - .232) / .585, a = SER + .078, mix = (p, c) => [p[0] + (c[0] - p[0]) * .78, p[1] + (c[1] - p[1]) * .78], br = (p, c, q) => cubic(p, mix(p, c), mix(q, c), q, 12), s = 1 - SER;
  return [oL(1), oR(1), oR(a), ...br(oR(a), oR(SER), [.830, s]), [.830, 1], [.572, 1], [.572, s], ...br([.572, s], iR(SER), iR(a)), iR(u0), iL(a), ...br(iL(a), iL(SER), [.322, s]), [.322, 1], [0, 1], [0, s], ...br([0, s], oL(SER), oL(a))].map(([x, y]) => [x * X, y]); };
const LETTER = { I: { p: letterI(), w: 2 * SW }, V: { p: letterV(), w: .830 * .705 } }, GAP = 0; // serifs meet, so that a numeral is one piece
const spell = s => { let x = 0; const letters = [...s].map(c => { const l = { c, x }; x += LETTER[c].w + GAP; return l; }); return { letters, w: x - GAP }; };
const svgPath = s => spell(s).letters.map(l => 'M' + LETTER[l.c].p.map(([x, y]) => `${((l.x + x) * 1000).toFixed(1)} ${((1 - y) * 1000).toFixed(1)}`).join('L') + 'Z').join('');
const numerals = ROW.map(([x, z, d], i) => ({ s: NUM[i], w: spell(NUM[i]).w * H, x, z, turn: d * RAD }));

// a thing that stands at x, z and is turned: its own metres to the world's, and back
const turner = o => { const c = Math.cos(o.turn), s = Math.sin(o.turn); return { p: ([a, y, b]) => { a -= o.x; b -= o.z; return [o.x + a * c + b * s, y, o.z - a * s + b * c]; }, at: (a, y, b) => [o.x + a * c + b * s, y, o.z - a * s + b * c], n: ([a, y, b]) => [a * c + b * s, y, -a * s + b * c] }; };
const project = (c, p) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = p[0] - c.x, z = p[2] - c.z, d = x * s - z * k; return [c.cx + c.f * (x * k + z * s) / d, c.cy - c.f * (p[1] - (c.y ?? EYE)) / d, d]; };

// ---------- the numerals as triangles ----------
// Each letter is built once, with its own block of the light atlas; every standing letter is that block somewhere else.
const RES = 80, PAD = 3, ATLAS = { w: 2048, h: 0 };
function ears(P) { // triangles of a simple polygon
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), v = P.map((_, i) => i), out = [];
  for (let guard = 0; v.length > 3 && guard < 9999; guard++) { let best = -1, top = -1;
    for (let i = 0; i < v.length; i++) { const a = P[v[(i + v.length - 1) % v.length]], b = P[v[i]], c = P[v[(i + 1) % v.length]], q = cross(a, b, c); if (q <= 1e-12) continue;
      if (v.some(j => { const p = P[j]; return p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0; })) continue;
      const l = q / Math.hypot(a[0] - c[0], a[1] - c[1]) ** 2; if (l > top) { top = l; best = i; } }
    if (best < 0) break; out.push(v[(best + v.length - 1) % v.length], v[best], v[(best + 1) % v.length]); v.splice(best, 1); }
  return out.concat(v); }
function letter(c) {
  const P = LETTER[c].p.map(p => [p[0] * H, p[1] * H]), N = P.length, pos = [], nor = [], uv = [], idx = [], hid = [], charts = [];
  const chart = (w, h) => { const r = { w: Math.max(2, Math.ceil(w * RES)), h: Math.max(2, Math.ceil(h * RES)), v: [] }; charts.push(r); return r; };
  const put = (p, n, r, u, t) => { r.v.push(pos.length / 3); pos.push(...p); nor.push(...n); uv.push(.5 + u * (r.w - 1), .5 + t * (r.h - 1)); return pos.length / 3 - 1; };
  const en = P.map((a, i) => { const b = P[(i + 1) % N], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [y / l, -x / l, l]; });
  const mitre = P.map((_, i) => { const a = en[(i + N - 1) % N], b = en[i], d = Math.max(.5, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / d, (a[1] + b[1]) / d]; });
  const sharp = P.map((_, i) => { const a = en[(i + N - 1) % N], b = en[i]; return a[0] * b[0] + a[1] * b[1] < .93; });
  const inn = P.map((p, i) => [p[0] - mitre[i][0] * BEVEL, p[1] < 1e-6 ? 0 : p[1] - mitre[i][1] * BEVEL]), w = Math.max(...P.map(p => p[0]));
  const fr = chart(w, H), base = inn.map(p => put([p[0], p[1] + LIFT, 0], [0, 0, 1], fr, p[0] / w, p[1] / H)); idx.push(...ears(inn).map(i => base[i]));
  for (let s = sharp.indexOf(true), done = 0; done < N;) { const run = [s]; let e = s; do { e = (e + 1) % N; run.push(e); done++; } while (!sharp[e] && done < N); s = e;
    if (P[run[0]][1] < 1e-6 && P[run[1]][1] < 1e-6) { const [a, b] = [P[run[0]], P[run[1]]], i = .03, D = i - DEPTH, foot = (x0, z0, x1, z1) => { const k = [[x0, -.01, z0], [x1, -.01, z1], [x1, LIFT + .01, z1], [x0, LIFT + .01, z0]].map(p => { pos.push(...p); nor.push(0, -1, 0); uv.push(0, 0); return pos.length / 3 - 1; }); idx.push(k[0], k[1], k[2], k[0], k[2], k[3]); }; // the recessed foot, black
      hid.push([a, b]); foot(a[0] + i, -i, b[0] - i, -i); foot(a[0] + i, D, a[0] + i, -i); foot(b[0] - i, -i, b[0] - i, D); continue; }
    const len = run.slice(0, -1).reduce((a, i) => a + en[i][2], 0), side = chart(DEPTH, len), bev = chart(4 / RES, len); let u = 0, was = null;
    run.forEach((i, j) => { const a = j ? en[run[j - 1]] : en[i], b = j < run.length - 1 ? en[i] : a; let nx = a[0] + b[0], ny = a[1] + b[1]; const l = Math.hypot(nx, ny); nx /= l; ny /= l; const y = P[i][1] + LIFT, t = u / len;
      const now = [...[0, .5, 1].map(k => { const s = Math.sin(k * Math.PI / 2), c = Math.cos(k * Math.PI / 2); return put([inn[i][0] + (P[i][0] - inn[i][0]) * s, inn[i][1] + LIFT + (P[i][1] - inn[i][1]) * s, -(1 - c) * BEVEL], [nx * s, ny * s, c], bev, k, t); }),
        put([P[i][0], y, -BEVEL], [nx, ny, 0], side, 0, t), put([P[i][0], y, -DEPTH], [nx, ny, 0], side, 1, t)];
      if (was) for (const k of [0, 1, 3]) idx.push(was[k], was[k + 1], now[k + 1], was[k], now[k + 1], now[k]); was = now; u += b === a && j === run.length - 1 ? 0 : en[i][2]; }); }
  let x = 0, y = 0, col = 0, h = 0; // charts stand in columns
  for (const r of [...charts].sort((a, b) => b.h - a.h || b.w - a.w)) { if (y && y + r.h > fr.h + 24) { x += col + PAD; y = col = 0; } for (const i of r.v) { uv[i * 2] += x; uv[i * 2 + 1] += y; } y += r.h + PAD; col = Math.max(col, r.w); h = Math.max(h, y); }
  return { pos, nor, uv, idx, w: x + col + PAD, h, back: ears(P).map(i => P[i]), under: hid }; }
let built = null;
function mesh() { if (built) return built; const kit = { I: letter('I'), V: letter('V') }, stand = []; let x = 1, y = 1, tall = 0;
  numerals.forEach((n, id) => spell(n.s).letters.forEach(l => stand.push({ c: l.c, id, x: l.x * H, n })));
  for (const s of [...stand].sort((a, b) => a.c < b.c ? 1 : a.c > b.c ? -1 : 0)) { const k = kit[s.c]; if (x + k.w > ATLAS.w) { x = 1; y += tall; tall = 0; } s.u = x; s.v = y; x += k.w; tall = Math.max(tall, k.h); }
  ATLAS.h = Math.ceil((y + tall) / 8) * 8; return built = { kit, stand }; }
const S = { H, EYE, STILL, STAND, DEPTH, PANEL, HOME, NUM, WALL, ATLAS, LIFT, numerals, turner, project, spell, svgPath };

// ---------- shaders ----------
const GL = `#version 300 es
precision highp float; precision highp int;
uniform vec3 eye, S, sunE, skyE, wb, haze; uniform float far; uniform vec4 pool;
uniform sampler2D grain; uniform vec3 pd; uniform int pn; uniform vec4 pp[16]; uniform float po[16];
vec3 turn(vec3 v, vec2 r){ return vec3(v.x*r.x + v.z*r.y, v.y, v.z*r.x - v.x*r.y); }
vec3 shoulder(vec3 c){ vec3 k = vec3(.82), x = max(c - k, 0.); return min(c, k) + (1. - k)*(1. - exp(-x/(1. - k))); }
vec3 air(vec3 c, float d){ return mix(haze, c, exp(-pow(d/far, 2.))); }
float near(vec2 p){ vec2 d = (p - pool.xy)*pool.z; return mix(pool.w, 1., exp(-dot(d, d))); } // the night's lamp does not reach everywhere alike
float band(float x, float a, float b, float r){ return smoothstep(a - r, a + r, x)*(1. - smoothstep(b - r, b + r, x)); }
// what the standing panels take from a point: x, the sun that still reaches it; y, the open sky and the bounced light
vec2 pans(vec3 p){ vec2 o = vec2(1.);
  for (int i = 0; i < pn; i++) { vec2 r = pp[i].zw*vec2(1., -1.); vec3 l = turn(p - vec3(pp[i].x, 0., pp[i].y), r), d = turn(S, r); if (dot(l, l) > 144.) continue;
    float t = -l.z/d.z; if (t > 0.) { vec2 h = l.xy + d.xy*t; float e = .006 + .016*t; o.x *= 1. - po[i]*band(h.x, 0., pd.x, e)*band(h.y, pd.y, pd.z, e); }
    float z = max(abs(l.z) - .02, .012), f = .5*(1. - z/length(vec2(z, pd.z)))*(atan((pd.x - l.x)/z) + atan(l.x/z))*.3183;
    vec2 a = abs(vec2(abs(l.x - pd.x*.5) - pd.x*.36, l.z + .02)) - vec2(.02, .15); float ft = length(max(a, 0.));
    o.y *= (1. - po[i]*f*(l.z > 0. ? .62 : .95))*(1. - po[i]*.55*exp(-ft/.035)); }
  return o; }
`;
const NUMV = `in vec3 pos, nor; in vec2 luv; in vec4 at; in vec4 blk; uniform mat4 vp; uniform vec2 asz; out vec3 p, n, l, ln; out vec2 v; flat out int id;
void main(){ vec3 q = vec3(pos.x + blk.x, pos.yz); l = q; ln = nor; p = turn(q, at.zw) + vec3(at.x, 0., at.y); n = turn(nor, at.zw); v = (luv + blk.yz)/asz; id = int(blk.w); gl_Position = vp*vec4(p, 1.); }`;
const NUMF = `in vec3 p, n, l, ln; in vec2 v; flat in int id; uniform sampler2D atlas; uniform float pale[7]; uniform vec3 red, plaster; uniform float ease; out vec4 o;
void main(){ vec3 e = texture(atlas, v).rgb; e = e*e*2.*wb; vec3 N = normalize(n), V = normalize(eye - p);
  vec2 u = abs(ln.z) > .5 ? l.xy : abs(ln.y) > .7 ? l.xz : l.zy; u.x += float(id)*3.7;
  vec4 a = texture(grain, u*.21), b = texture(grain, u*1.9 + .37); float slope = (a.g - .5)*.22 + (b.g - .5)*.3 + (b.b - .5)*.2; // hand-finished: broad and shallow, then fine
  float direct = max(dot(N, S), 0.); vec2 w = pans(p); vec3 D = sunE/S.y*wb*direct; e = max(e - D*(1. - w.x), e*.12)*mix(1., w.y, .7)*near(p.xz);
  if (ln.y < -.9 && l.y < .05) { o = vec4(red*.02, 1.); return; } float m = pale[id]; float g = dot(e, vec3(.3, .5, .2)); e = mix(e, vec3(g), m*.6)*(1. + slope*(.10 + .07*direct)); 
  vec3 k = mix(red, plaster, m); vec3 c = k*mix(pow(max(e, 0.), vec3(ease)), e, m)*(1. + (b.r - .5)*.035 + (a.r - .5)*.03);
  vec3 T = normalize(N + vec3(slope*.05, (a.b - .5)*.06, 0.)), R = reflect(-V, T); float F = pow(1. - max(dot(T, V), 0.), 5.);
  vec3 env = mix(plaster*.9, haze, smoothstep(-.35, .3, R.y)); c += env*(.0035 + .16*F)*clamp(g*1.4, 0., 1.)*(1. - .5*m); // satin paint
  o = vec4(air(shoulder(c), distance(p, eye)), 1.); }`;
const FLOORV = `in vec3 pos; uniform mat4 vp; out vec3 p; void main(){ p = pos; gl_Position = vp*vec4(pos, 1.); }`;
const FLOORF = `in vec3 p; uniform sampler2D sun, sky; uniform vec4 box; uniform vec2 ssz; uniform vec3 ground, wall, coping; uniform float wz, joint; out vec4 o;
float cubicSun(vec2 t){ vec2 x = t*ssz - .5, f = fract(x); x -= f; vec2 f2 = f*f, f3 = f2*f, w0 = (1. - 3.*f + 3.*f2 - f3)/6., w1 = (4. - 6.*f2 + 3.*f3)/6., w3 = f3/6., w2 = 1. - w0 - w1 - w3, a = w0 + w1, b = w2 + w3, c = (x - .5 + w1/a)/ssz, d = (x + 1.5 + w3/b)/ssz;
  return a.y*(a.x*textureLod(sun, c, 0.).r + b.x*textureLod(sun, vec2(d.x, c.y), 0.).r) + b.y*(a.x*textureLod(sun, vec2(c.x, d.y), 0.).r + b.x*textureLod(sun, d, 0.).r); }
float line(float x, float f, float w){ float d = abs(fract(x/2.7 + .5) - .5)*2.7, h = max(w, f*.8); return (1. - smoothstep(h - f*.8, h + f*.8, d))*min(1., w/h); }
void main(){ float d = distance(p, eye); vec4 a = texture(grain, p.xz*.11), b = texture(grain, p.xz*.93 + .21), c = texture(grain, p.xz*5.1);
  vec2 dx = dFdx(p.xz), dy = dFdy(p.xz), fp = abs(dx) + abs(dy); // slopes are taken here: past a branch a card may answer anything, and did (white specks in the shadows)
  if (p.y > .02 || p.z < wz) { vec3 k = p.y > wall.z - .001 ? coping : ground*mix(wall.x, wall.y, smoothstep(0., wall.z, p.y)); o = vec4(air(shoulder(k*(1. + (b.r - .5)*.06)), d), 1.); return; }
  vec2 t = (p.xz - box.xy)/box.zw, q = min(t, 1. - t); float in_ = smoothstep(0., .03, min(q.x, q.y)); vec2 fw = fp/box.zw*ssz;
  float s = max(fw.x, fw.y) > 1. ? textureGrad(sun, t, dx/box.zw, dy/box.zw).r : cubicSun(t); s = mix(1., s, in_); vec3 k = texture(sky, t).rgb; k = mix(skyE, k*k, in_);
  vec2 w = pans(vec3(p.x, 0., p.z)); k *= w.y; k *= 1. - .35*exp((wz - p.z)/.5);
  vec2 g = (a.gb - .5)*.03 + (b.gb - .5)*.03 + (c.gb - .5)*.05*smoothstep(30., 8., d); float lit = clamp((S.y - dot(g, S.xz))/S.y, 0., 2.); // a trowelled floor, seen by a low sun
  vec3 e = (k*(1. + (g.x + g.y)*.4) + sunE*s*w.x*lit)*wb*near(p.xz); float j = max(line(p.x + .9, fp.x, .006), line(p.z - 1.2, fp.y, .006))*joint;
  vec3 col = ground*(1. + (a.r - .5)*.02 + (b.r - .5)*.025 + (c.r - .5)*.03)*(1. - j);
  o = vec4(air(shoulder(col*e), d), 1.); }`;
const BOXV = `in vec3 pos, nor; uniform mat4 vp; uniform vec4 at; uniform vec3 lo, hi; out vec3 n, p; out vec2 v; void main(){ vec3 q = mix(lo, hi, pos); v = vec2(pos.x, 1. - pos.y); p = turn(q, at.zw) + vec3(at.x, 0., at.y); n = turn(nor, at.zw); gl_Position = vp*vec4(p, 1.); }`;
const BOXF = `in vec3 n, p; uniform vec3 tint; uniform float on; out vec4 o; void main(){ vec3 e = (skyE*(.55 + .45*n.y) + (skyE + sunE)*.3*(1. - max(n.y, 0.)) + sunE/S.y*max(dot(n, S), 0.)*.8)*wb; o = vec4(air(shoulder(tint*e), distance(p, eye)), 1.)*on; }`;
const FACEF = `in vec3 n, p; in vec2 v; uniform sampler2D a, b; uniform float t, bias, on, lamp; out vec4 o; void main(){ vec3 c = mix(texture(a, v, bias).rgb, texture(b, v, bias).rgb, t); o = vec4(shoulder(c)*lamp, 1.)*on; }`;
const FULLV = `out vec2 w; void main(){ w = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(w*2. - 1., 0., 1.); }`;
const SKYF = `in vec2 w; uniform vec3 high, low, sea, brim; uniform vec2 hz; out vec4 o; void main(){ float e = (w.y - hz.x)*hz.y; o = vec4(e > 0. ? mix(high, low, exp(-e*11.)) : mix(brim, sea, smoothstep(0., .035, -e)), 1.); }`;
const COPYF = `uniform sampler2D a; out vec4 o; void main(){ o = texelFetch(a, ivec2(gl_FragCoord.xy), 0); }`;
const OUTF = `in vec2 w; uniform sampler2D a; out vec4 o; float h(vec2 q){ vec3 r = fract(vec3(q.xyx)*.1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y)*r.z); }
void main(){ vec3 c = clamp(texture(a, w).rgb, 0., 1.); c = mix(12.92*c, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); float g = h(gl_FragCoord.xy) + h(gl_FragCoord.yx + 71.3) - 1.; o = vec4(c + g*1.3/255., 1.); }`;

// ---------- the place ----------
// works[c][w] is { id, small, big, front }: its picture, as an address or a function that draws one; the large one, if there is
// one; and how its panel looks in the first view. onGone(why) is called once if the place cannot be shown any more.
async function open({ canvas, assets, works, look, reduce, onFrame = () => {}, onGone = () => {} }) {
  const calm = () => reduce?.matches ?? !!reduce;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL2');
  let G = null, W = 0, HH = 0, dpr = 1, raf = 0, last = 0, exposures = 0, held = false, over = false, shown = false, waiting = 0;
  const small = () => Math.min(W, HH) < 600, TOTAL = () => small() ? 32 : 48, F32 = a => new Float32Array(a);
  const pull = async src => { const r = await fetch(src); if (!r.ok) throw new Error(src); return r; };
  const bitmap = async src => createImageBitmap(await (await pull(src)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const settings = await (await pull(assets.light)).json();

  // everything the graphics card holds; made again if the card loses it
  function make() {
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no half float target');
    const kind = { [gl.FLOAT]: '1f', [gl.FLOAT_VEC2]: '2f', [gl.FLOAT_VEC3]: '3f', [gl.FLOAT_VEC4]: '4f' };
    const prog = (vs, fs, ...names) => { const p = gl.createProgram(), u = {}; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, GL + s); gl.compileShader(h); gl.attachShader(p, h); }
      names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)));
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; }
      return { p, set(o) { for (const k in o) if (u[k]) { const [at, type] = u[k], v = o[k]; type === gl.FLOAT_MAT4 ? gl.uniformMatrix4fv(at, false, v) : gl['uniform' + (kind[type] || '1i') + 'v'](at, v.length ? v : [v]); } } }; };
    const buf = (data, to = gl.ARRAY_BUFFER) => { gl.bindBuffer(to, gl.createBuffer()); gl.bufferData(to, data, gl.STATIC_DRAW); };
    const attr = (sizes, first = 0, each = 0) => { const all = sizes.reduce((a, b) => a + b) * 4; let off = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, all, off); gl.vertexAttribDivisor(first + i, each); off += n * 4; }); };
    const vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; }, quad = (a, b, c, d) => [a, b, c, a, c, d].flat();
    const g = { num: prog(NUMV, NUMF, 'pos', 'nor', 'luv', 'at', 'blk'), floor: prog(FLOORV, FLOORF, 'pos'), box: prog(BOXV, BOXF, 'pos', 'nor'), face: prog(BOXV, FACEF, 'pos', 'nor'), sky: prog(FULLV, SKYF), copy: prog(FULLV, COPYF), out: prog(FULLV, OUTF), pics: new Map(), sets: {}, none: gl.createVertexArray() };
    const m = mesh(), L = 900, { z, h, t } = WALL, cube = [];
    g.letters = ['I', 'V'].map(c => { const k = m.kit[c], st = m.stand.filter(s => s.c === c), v = []; for (let i = 0; i < k.pos.length / 3; i++) v.push(...k.pos.slice(i * 3, i * 3 + 3), ...k.nor.slice(i * 3, i * 3 + 3), k.uv[i * 2], k.uv[i * 2 + 1]);
      return { count: k.idx.length, n: st.length, vao: vao(() => { buf(F32(v)); attr([3, 3, 2]); buf(new Uint16Array(k.idx), gl.ELEMENT_ARRAY_BUFFER); buf(F32(st.flatMap(s => [s.n.x, s.n.z, Math.cos(s.n.turn), Math.sin(s.n.turn), s.x, s.u, s.v, s.id]))); attr([4, 4], 3, 1); }) }; });
    g.ground = vao(() => { buf(F32([...quad([-L, 0, 60], [L, 0, 60], [L, 0, z], [-L, 0, z]), ...quad([-L, 0, z], [L, 0, z], [L, h, z], [-L, h, z]), ...quad([-L, h, z], [L, h, z], [L, h, z - t], [-L, h, z - t])])); attr([3]); });
    for (const a of [2, 0, 1]) for (const s of [1, 0]) { const v = (x, y) => { const p = [], n = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = x; p[(a + 2) % 3] = y; n[a] = s * 2 - 1; return [...p, ...n]; }; cube.push(...(s ? quad(v(0, 0), v(1, 0), v(1, 1), v(0, 1)) : quad(v(0, 0), v(0, 1), v(1, 1), v(1, 0)))); } // its first side is the front
    g.cube = vao(() => { buf(F32(cube)); attr([3, 3]); });
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); [[1, 1], [0, 0], [1, 0], [0, 0], [1, 0], [1, 0]].forEach(([mip, tile], i) => { const s = gl.createSampler(), set = (k, v) => gl.samplerParameteri(s, k, v), e = tile ? gl.REPEAT : gl.CLAMP_TO_EDGE; set(gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); set(gl.TEXTURE_MAG_FILTER, gl.LINEAR); set(gl.TEXTURE_WRAP_S, e); set(gl.TEXTURE_WRAP_T, e); if (an && mip) set(an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); gl.bindSampler(i, s); });
    g.grain = texture(new ImageData(grain(), 256), gl.RGBA8, 1); return g; }
  const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
  function texture(src, format, mip) { const t = gl.createTexture(); bind(1, t); gl.texImage2D(gl.TEXTURE_2D, 0, format, format === gl.R8 ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, src); src.close?.(); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; }
  async function lightSet(g, name) { if (!g.sets[name]) { const [a, b, c] = await Promise.all(['atlas', 'sun', 'sky'].map(k => bitmap(assets[(settings[name].maps || name) + '-' + k]))), ssz = [b.width, b.height]; g.sets[name] = { ...settings[name], ssz, tex: [texture(a, gl.RGBA8), texture(b, gl.R8, 1), texture(c, gl.RGBA8)] }; } return g.sets[name]; }

  // ---------- what moves: the camera, the paint and the panels are one list of numbers that follows one list of aims ----------
  const CAM = ['x', 'y', 'z', 'yaw', 'f', 'cx', 'cy', 'df', 'ap'], FEEL = [60, 60, 60, 900, .4, .4, .4, 2, 400], PALE = 9; // FEEL: how much of each a reader would see, in pixels
  const faces = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => ({ ch: i < 7 ? i : -1, k: i < 7 ? 0 : (i - 7) % 3 + 1, side: i < 7 ? -1 : i > 9 ? 1 : 0, at: 16 + i * 4, id: null, want: null, a: null, b: null, t: 1, when: 0 })); // want: the work and the source it should show; a: its picture, b: the one before
  const SIZE = 16 + faces.length * 4, [aim, s0, s1, now, slow, feel] = [0, 0, 0, 0, .24, 60].map(v => new Float64Array(SIZE).fill(v)); feel.set(FEEL); slow.fill(.07, PALE, 16);
  const lit = (f, on) => { aim[f.at + 3] = on ? 1 : 0; slow[f.at + 3] = on ? .09 : .03; }; // a panel that is left is gone before the camera has visibly moved
  const snap = (i, n = 1) => { for (; n--; i++) s0[i] = s1[i] = now[i] = aim[i]; }, front = works.map(() => 0);
  let started = false, still = false, at = null, uses = 0, side = 0;
  const camera = () => Object.fromEntries(CAM.map((k, i) => [k, now[i]]));
  function pose(f, p, due) { const hidden = now[f.at + 3] < .02 && s1[f.at + 3] < .02; aim.set(p, f.at); f.due = due; lit(f, due && f.a); if (hidden) snap(f.at, 3); }
  function put(v) { const turned = v.ch !== at; at = v.ch; if (turned && at) side = 1 - side; CAM.forEach((k, i) => { aim[i] = v[k]; });
    for (const f of faces) if (f.side < 0) pose(f, at && f.ch === at - 1 ? v.seats[0] : PLACE[f.ch], !at || f.ch === at - 1);
      else if (!at || f.side !== side) { f.due = false; lit(f, false); }
      else { if (turned) { f.ch = at - 1; f.want = f.a = f.b = null; } pose(f, v.seats[f.k], works[f.ch].length > f.k); }
    started = true; still = false; wake(); }
  const jump = v => { put(v); snap(0, SIZE); }, walk = v => started && !calm() ? put(v) : jump(v);

  // ---------- where to stand ----------
  const narrow = () => W < 1000 || W <= HH;
  function view(ch, box) {
    if (!ch) { const t = narrow(), k = t ? HH / 1400 : Math.min(W / 1440, HH / 900); return { ...HOME, ch: 0, f: HOME.f * k, cx: HOME.cx * k + (t ? 20 - 40 * k : (W - 1440 * k) / 2), cy: HOME.cy * k + (t ? HH - 62 - 832 * k : (HH - 900 * k) / 2) }; }
    const n = numerals[ch - 1], [E, lean] = STAND[ch - 1], bx = box ? box.x ?? box.left : W * .68, by = box ? box.y ?? box.top : 0, t = box ? by > HH * .25 : narrow(); // text below the picture, or beside it
    const [x0, x1, y0, y1] = t ? [18, W - 18, 18, (box ? by : HH * .5) - 16] : [Math.max(24, W * .039), bx - Math.max(20, W * .022), HH * .125, HH * .97 - 72], w = x1 - x0, h = y1 - y0;
    const a = lean * RAD, yaw = a - n.turn, wide = n.w * Math.cos(a) + DEPTH * Math.sin(a), tail = works[ch - 1].length > 1 ? w * .05 : 0;
    let s = h * .165, m = 0; for (; s > 8; s *= .985) { m = Math.min((h - (H + LIFT - E) * s) / E, s * 2.1, (w * .955 - tail - wide * s) / PANEL.w); if (m >= s * 1.9) break; } // pixels to a metre, at the numeral and at the chosen panel
    const f = 17 * s, cx = (x0 + x1) / 2, cy = y1 - E * m - Math.max(0, h - (H - E) * s - E * m) / 2, F = [Math.sin(yaw), -Math.cos(yaw)], u = (x0 + DEPTH * Math.sin(a) * s - cx) / s, x = n.x - 17 * F[0] + u * F[1], z = n.z - 17 * F[1] - u * F[0];
    return { ch, x, y: E, z, yaw, f, cx, cy, df: f / m * 1.12, ap: .016, seats: [[1, 0], [.8, .42], [.66, .74], [.565, 1]].map(([k, j]) => { const q = m * k, r = (x1 - tail + tail * j - PANEL.w * q * .985 - cx) / q; return [x + F[0] * f / q - F[1] * r, z + F[1] * f / q + F[0] * r, 10 * RAD - yaw]; }) }; }

  // ---------- pictures ----------
  function picture(src) { const g = G; let p = g.pics.get(src); if (!p) { p = {}; g.pics.set(src, p); p.ready = (typeof src === 'function' ? src() : bitmap(src)).then(b => { if (g !== G) throw 0; p.tex = texture(b, gl.SRGB8_ALPHA8, 1); return p; }); p.ready.catch(() => g.pics.delete(src)); } p.used = ++uses; return p.ready; }
  function tidy() { const old = [...G.pics].filter(([src, p]) => p.tex && !faces.some(f => f.a === p || f.b === p || f.want?.src === src)).sort((a, b) => a[1].used - b[1].used); while (old.length > (small() ? 3 : 10)) { const [k, p] = old.shift(); gl.deleteTexture(p.tex); p.tex = null; G.pics.delete(k); } }
  async function dress(f, id, src) { if (f.want?.src === src) return; const want = f.want = { id, src }, g = G; if (!g) return; // without a card it is only noted: back() sees to it
    let p; try { p = await picture(src); } catch { if (g === G && f.want === want) f.want = null; return; } if (g !== G) return; if (f.want !== want || !p.tex) return tidy();
    f.t = !f.a || f.id === id || calm() ? 1 : 0; f.b = f.t ? p : f.a; f.a = p; f.id = id; f.when = performance.now(); if (f.due && !aim[f.at + 3]) { lit(f, true); still = false; if (calm()) snap(f.at + 3); } tidy(); wake(); }
  const home = () => Promise.all(faces.slice(0, 7).map(f => { const w = works[f.ch][front[f.ch]]; return dress(f, w.front ? 'front ' + w.id : w.id, w.front || w.small); }));
  function show(ch, w) { const l = works[ch]; front[ch] = w %= l.length; return Promise.all(faces.filter(f => f.ch === ch && (f.side < 0 || f.side === side && f.k < l.length)).map(async f => { const o = l[(w + f.k) % l.length]; if (!f.k && !f.a) { await dress(f, o.id, o.small); if (f.want && f.want.id !== o.id) return; } return dress(f, o.id, !f.k && o.big || o.small); })); }

  // ---------- drawing ----------
  function target(w, h, depth, samples = 0) { const o = { w, h, f: gl.createFramebuffer(), rb: [] }; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); if (!samples) { o.t = gl.createTexture(); bind(1, o.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); }
    for (const [form, to] of [samples && [gl.RGBA16F, gl.COLOR_ATTACHMENT0], depth && [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].filter(Boolean)) { const r = gl.createRenderbuffer(); o.rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, form, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, to, gl.RENDERBUFFER, r); }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('no target'); return o; }
  function size(w, h) { const d = Math.min(devicePixelRatio || 1, 3, Math.sqrt((Math.min(w, h) < 600 ? 3.1e6 : 6.6e6) / (w * h))); if (w === W && h === HH && d === dpr) return; W = w; HH = h; dpr = d; if (!G) return; const a = canvas.width = Math.round(w * d), b = canvas.height = Math.round(h * d), k = Math.min(1, 1.5 / d, Math.sqrt(2.2e6 / (a * b))), c = Math.round(a * k), e = Math.round(b * k);
    for (const n of ['shot', 'sum', 'fast', 'flat']) if (G[n]) { gl.deleteFramebuffer(G[n].f); gl.deleteTexture(G[n].t || null); G[n].rb.forEach(r => gl.deleteRenderbuffer(r)); } Object.assign(G, { shot: target(a, b, 1), sum: target(a, b), fast: target(c, e, 1, 4), flat: target(c, e) }); still = false; wake(); }
  const vdc = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  function draw(o, c, jx = 0, jy = 0, lx = 0, ly = 0) { // jx, jy: a shift inside the pixel; lx, ly: a place on the lens
    const g = G, L = g.light, s = Math.sin(c.yaw), k = Math.cos(c.yaw), eye = [c.x + lx * k, c.y + ly, c.z + lx * s], cx = c.cx + jx + c.f * lx / c.df, cy = c.cy + jy - c.f * ly / c.df, vp = F32(16), n = .4, far = 700;
    [[k, 0, s], [s, 0, -k]].map(v => [v[0], v[2], -(v[0] * eye[0] + v[2] * eye[2])]).reduce((r, f) => { [r[0], 0, r[1], r[2]].forEach((rx, i) => { const fw = [f[0], 0, f[1], f[2]][i], up = [0, 1, 0, -eye[1]][i]; vp.set([2 * c.f / W * rx + (2 * cx / W - 1) * fw, 2 * c.f / HH * up + (1 - 2 * cy / HH) * fw, (far + n) / (far - n) * fw - (i > 2 ? 2 * far * n / (far - n) : 0), fw], i * 4); }); });
    const dist = p => (p.x - c.x) * s - (p.z - c.z) * k, out = faces.filter(f => f.a && now[f.at + 3] > .004).map(f => { const [x, z, turn, on] = now.subarray(f.at, f.at + 4), p = { f, x, z, at: [x, z, Math.cos(turn), Math.sin(turn)] }; p.on = on * Math.min(1, Math.max(0, dist(p) - 3)); return p; }).sort((a, b) => dist(b) - dist(a));
    const all = { ...L, vp, eye, S: L.dir, sunE: L.sun, skyE: L.open, pool: L.pool || [0, 0, 0, 1], pd: [PANEL.w, PANEL.foot, PANEL.top], pn: out.length, grain: 0, atlas: 1, sun: 2, sky: 3, a: 4, b: 5 }, told = new Set(); if (out.length) { all.pp = out.flatMap(p => p.at); all.po = out.map(p => p.on); }
    const use = (P, more) => { gl.useProgram(P.p); P.set(told.has(P) ? more : { ...all, ...more }); told.add(P); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, o.w, o.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); bind(0, g.grain); L.tex.forEach((t, i) => bind(i + 1, t));
    use(g.sky, { hz: [1 - cy / HH, HH / c.f] }); gl.bindVertexArray(g.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    use(g.num, { asz: [ATLAS.w, ATLAS.h], pale: F32(now.subarray(PALE, 16)) }); for (const l of g.letters) { gl.bindVertexArray(l.vao); gl.drawElementsInstanced(gl.TRIANGLES, l.count, gl.UNSIGNED_SHORT, 0, l.n); }
    use(g.floor, { box: [L.box[0], L.box[1], L.box[2] - L.box[0], L.box[3] - L.box[1]], wall: [...L.wall, WALL.h], wz: WALL.z }); gl.bindVertexArray(g.ground); gl.drawArrays(gl.TRIANGLES, 0, 18);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.CULL_FACE); gl.bindVertexArray(g.cube); const { w, foot, top, t, rim } = PANEL;
    for (const { f, at, on } of out) { const box = (lo, hi, tint) => { use(g.box, { at, on, lo, hi, tint }); gl.drawArrays(gl.TRIANGLES, 0, 36); };
      for (const x of [w * .14, w * .86]) box([x - .018, .004, -t - .12], [x + .018, foot + .01, .09], L.brass); box([0, foot, -t], [w, top, 0], L.slab);
      use(g.face, { at, on, lo: [rim, foot + rim, 0], hi: [w - rim, top - rim, .002], t: f.t, bias: still ? -.7 : 0 }); bind(4, f.b.tex); bind(5, f.a.tex); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); }
  function lay(P, src, o, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, o); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.useProgram(P.p); bind(1, src); P.set({ a: 1 }); gl.bindVertexArray(G.none); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function wake() { exposures = 0; if (!raf && !held && G) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(t) { raf = 0; const g = G; if (!g?.light || !g.sum || !started || held) return; const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; let busy = false;
    if (!still) { let far = 0; for (let i = 0; i < SIZE; i++) { const a = 1 - Math.exp(-dt / slow[i]); s0[i] += (aim[i] - s0[i]) * a; s1[i] += (s0[i] - s1[i]) * a; now[i] += (s1[i] - now[i]) * a; far = Math.max(far, Math.abs(aim[i] - now[i]) * feel[i]); } if (far < .1) { snap(0, SIZE); still = true; } busy = !still; }
    for (const f of faces) if (f.t < 1) { f.t = Math.min(1, Math.max(0, t - f.when) / 320); busy = true; if (f.t === 1) { f.b = f.a; tidy(); } }
    const c = camera(), { fast, flat, shot, sum } = g;
    if (busy) { exposures = 0; draw(fast, c); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fast.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.f); gl.blitFramebuffer(0, 0, fast.w, fast.h, 0, 0, fast.w, fast.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    else for (let j = small() ? 1 : 2; j-- && exposures < TOTAL();) { const n = ++exposures, r = c.ap * Math.sqrt(vdc(n, 5)), a = 6.2832 * vdc(n, 7); draw(shot, c, (vdc(n, 2) - .5) * 1.15 / dpr, (vdc(n, 3) - .5) * 1.15 / dpr, r * Math.cos(a), r * Math.sin(a));
      gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / n); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); lay(g.copy, shot.t, sum.f, sum.w, sum.h); gl.disable(gl.BLEND); } // each exposure weighs the same
    lay(g.out, busy ? flat.t : sum.t, null, canvas.width, canvas.height); onFrame(c, still, busy);
    if (!shown && (busy ? at : exposures >= (at ? 6 : TOTAL()))) { shown = true; canvas.classList.add('on'); }
    if (busy || exposures < TOTAL()) raf ||= requestAnimationFrame(frame); }

  // ---------- the light, a lost card, the end ----------
  const LOOK = { dark: 'night', usa: 'usa' }; let wanted = LOOK[look] || 'day';
  const cover = () => { shown = false; canvas.classList.remove('on'); }; // the page shows its still picture, or nothing, until there is one to show again
  const gone = why => { if (over) return; stop(); onGone(why); };
  async function light(name) { wanted = name; const g = G; if (!g) return; if (g.light && g.light !== g.sets[name]) cover(); const l = await lightSet(g, name); if (g !== G || wanted !== name) return; for (const k in g.sets) if (g.sets[k] !== l) { g.sets[k].tex.forEach(t => gl.deleteTexture(t)); delete g.sets[k]; } g.light = l; wake(); }
  const lost = e => { e.preventDefault(); if (over) return; cancelAnimationFrame(raf); raf = 0; G = null; cover(); for (const f of faces) { f.a = f.b = null; lit(f, false); snap(f.at + 3); } wait(); };
  const wait = () => { clearTimeout(waiting); waiting = setTimeout(() => { if (!held) gone(new Error('the graphics card was lost')); }, 3000); }; // a hidden page is not waiting
  const back = async () => { if (over) return; clearTimeout(waiting); try { G = make(); const w = W; W = 0; if (w) size(w, HH); await light(wanted); for (const f of faces) { const want = f.want; f.want = null; if (f.due && want) dress(f, want.id, want.src); } } catch (e) { gone(e); } };
  const stop = () => { over = true; clearTimeout(waiting); cancelAnimationFrame(raf); raf = 0; G = null; canvas.classList.remove('on'); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  try { G = make(); await light(wanted); } catch (e) { stop(); throw e; }

  // what a finger or a mouse can press, nearest first, in the window's own pixels
  function boxes() { const c = camera(), out = [], add = (o, pts) => { const [x, y, d] = [0, 1, 2].map(i => pts.map(p => project(c, p)[i])); if (Math.min(...d) > 1) out.push({ ...o, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), d: d[0] }); }; if (!started) return out;
    for (const f of faces) if (aim[f.at + 3] > .5) { const [x, z, turn] = aim.subarray(f.at), T = turner({ x, z, turn }); add({ kind: 'panel', ch: f.ch, k: f.k, seat: at ? f.k : -1 }, [0, PANEL.w].flatMap(x => [0, PANEL.top].map(y => T.at(x, y, 0)))); }
    numerals.forEach((n, ch) => add({ kind: 'numeral', ch }, [0, n.w].flatMap(x => [0, H].flatMap(y => [0, -DEPTH].map(z => turner(n).at(x, y, z)))))); return out.sort((a, b) => a.d - b.d); }
  return root.Colonnade.place = { S, size, view, walk, jump, home, show, boxes, stop,
    still: name => { const [x, y, w] = STILL[name], q = W / w; return { ...HOME, ch: 0, f: HOME.f * q, cx: (HOME.cx - x) * q, cy: (HOME.cy - y) * q }; },
    paint(i) { for (let j = 0; j < 7; j++) aim[PALE + j] = i == null || i === j ? 0 : 1; if (calm()) snap(PALE, 7); still = false; wake(); },
    look: name => light(LOOK[name] || 'day').catch(gone), pause(on = true) { held = on; cancelAnimationFrame(raf); raf = 0; if (!on) G ? wake() : wait(); }, get done() { return still && exposures >= TOTAL(); } };
}
function grain() { // a square of plaster that repeats: r is tone, g and b are slope
  const N = 256, out = new Uint8ClampedArray(N * N * 4).fill(255), ease = f => f * f * f * (f * (f * 6 - 15) + 10);
  const field = (cells, s) => { const v = F64(cells * cells, () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 2 ** 32); return (x, y) => { x *= cells / N; y *= cells / N; const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), w = ease(y - j), a = (p, q) => v[q % cells * cells + p % cells]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - w) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * w; }; };
  const layers = (o, k) => { const f = o.map(([c, s, w]) => [field(c, s), w]); return (x, y) => f.reduce((a, [g, w]) => a + g(x, y) * w, 0) * k; }, height = layers([[6, 11, 1], [13, 5, .45], [29, 8, .2], [61, 3, .08]], 34), tone = layers([[5, 21, .8], [17, 9, .6], [64, 2, .5], [128, 6, .5]], 1 / 2.4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = height(x, y); out.set([255 * tone(x, y), 127.5 * (1 + height(x + 1, y) - a), 127.5 * (1 + height(x, y + 1) - a)], (y * N + x) * 4); } return out; }
const F64 = (n, f) => Float64Array.from({ length: n }, f);
const root = typeof window === 'undefined' ? globalThis : window; root.Colonnade = { S, mesh, open };
})();
