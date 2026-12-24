/* Read This, Edition 3: the 12-lead engine (Claude Opus 5.6, December 2026).
 *
 * One electrical vector moves in the chest. Its P, QRS, ST and T loops are drawn once, in space, and each of the twelve
 * leads is the shadow that vector throws on that lead's own direction. Nothing is drawn lead by lead, so Einthoven's law,
 * the mirror-image ST depression and the R-wave progression are results, never typed in.
 *
 * Axes are Frank's: x to the patient's left, y to the feet, z to the back. Millivolts and seconds throughout.
 * Reads window.ECG_VECTORS (vectors.js) and gives window.ECG_VECTOR. No DOM is touched except by paint(), which is handed a canvas.
 * How to use it: src/ENGINE.md. What it must do: src/test-engine.mjs.
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- the matrix
   * Dower GE, Machado HB, Osborne JA, "On deriving the electrocardiogram from vectorcardiographic leads", Clin Cardiol 1980;3:87-95.
   * Checked 2026-12-22 against two open papers that print its inverse (PMC9106114 table 2, PMC6678609 table 1): the pseudo-inverse of
   * the numbers below gives all 24 printed coefficients to three decimals (first criterion in test-engine.mjs).
   * The limb leads III, aVR, aVL and aVF are not independent, so they are made from I and II here, once. */
  var MATRIX = {
    I: [0.632, -0.235, 0.059], II: [0.235, 1.066, -0.132],
    V1: [-0.515, 0.157, -0.917], V2: [0.044, 0.164, -1.387], V3: [0.882, 0.098, -1.277],
    V4: [1.213, 0.127, -0.601], V5: [1.125, 0.127, -0.086], V6: [0.831, 0.076, 0.230]
  };
  var mix = function (a, i, b, j) { return a.map(function (v, k) { return i * v + j * b[k]; }); };
  MATRIX.III = mix(MATRIX.II, 1, MATRIX.I, -1);
  MATRIX.aVR = mix(MATRIX.I, -0.5, MATRIX.II, -0.5);
  MATRIX.aVL = mix(MATRIX.I, 1, MATRIX.II, -0.5);
  MATRIX.aVF = mix(MATRIX.II, 1, MATRIX.I, -0.5);

  var LEADS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
  var FS = 1000;                        // samples a second: every landmark is good to a millisecond
  var MM_S = 25, MM_MV = 10;            // paper speed and gain

  // Where each lead looks from. dir is the matrix row as a unit vector, gain its length. deg is the textbook hexaxial angle.
  var SEES = {
    I: ['limb', 0, 'the left side, high'], II: ['limb', 60, 'the bottom'], III: ['limb', 120, 'the bottom, from the right'],
    aVR: ['limb', -150, 'the right shoulder, into the chamber'], aVL: ['limb', -30, 'the left side, high'], aVF: ['limb', 90, 'the bottom'],
    V1: ['chest', null, 'the septum and the right ventricle'], V2: ['chest', null, 'the septum'], V3: ['chest', null, 'the front'],
    V4: ['chest', null, 'the front'], V5: ['chest', null, 'the left side, low'], V6: ['chest', null, 'the left side, low']
  };
  var GEOMETRY = {};
  LEADS.forEach(function (l) {
    var m = MATRIX[l], g = Math.hypot(m[0], m[1], m[2]);
    GEOMETRY[l] = { lead: l, kind: SEES[l][0], deg: SEES[l][1], sees: SEES[l][2], gain: g, dir: m.map(function (v) { return v / g; }) };
  });

  function project(v, lead) { var m = MATRIX[lead]; return m[0] * v[0] + m[1] * v[1] + m[2] * v[2]; }

  // Turn the chest: yaw about the long axis, pitch about the shoulders (radians). Screen x runs right, y down; depth grows towards you.
  // yaw 0, pitch 0 faces the patient (their left is on your right). pitch 90 degrees looks from above, front of the chest at the bottom.
  function view(v, yaw, pitch) {
    var a = Math.cos(yaw || 0), b = Math.sin(yaw || 0), c = Math.cos(pitch || 0), d = Math.sin(pitch || 0);
    var x = v[0] * a + v[2] * b, z = v[2] * a - v[0] * b;
    return [x, v[1] * c - z * d, -(v[1] * d + z * c)];
  }

  /* ---------------------------------------------------------------- shapes */
  function rng(str) {
    var h = 2166136261, i; for (i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return function () { h = (h + 0x6d2b79f5) | 0; var t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // A smooth path through [fraction, x, y, z] knots (cubic Hermite, finite-difference slopes, flat at both ends). It starts at zero and
  // ends on the ST vector: an injured heart's QRS loop does not close, and that gap is the ST shift.
  function loopPath(knots, end) {
    var K = [[0, 0, 0, 0]].concat(knots, [[1, end[0], end[1], end[2]]]), n = K.length;
    var S = K.map(function (k, i) {
      if (!i || i === n - 1) return [0, 0, 0];
      var a = K[i - 1], b = K[i + 1], l = k[0] - a[0], r = b[0] - k[0];
      return [1, 2, 3].map(function (c) { return ((k[c] - a[c]) / l * r + (b[c] - k[c]) / r * l) / (l + r); });
    });
    return function (u, out) {
      if (u <= 0) { out[0] = out[1] = out[2] = 0; return; }
      if (u >= 1) { out[0] = end[0]; out[1] = end[1]; out[2] = end[2]; return; }
      var i = 0; while (u > K[i + 1][0]) i++;
      var a = K[i], b = K[i + 1], h = b[0] - a[0], s = (u - a[0]) / h, s2 = s * s, s3 = s2 * s;
      for (var c = 0; c < 3; c++) out[c] = (2 * s3 - 3 * s2 + 1) * a[c + 1] + (s3 - 2 * s2 + s) * h * S[i][c] + (3 * s2 - 2 * s3) * b[c + 1] + (s3 - s2) * h * S[i + 1][c];
    };
  }
  // The fall of T is half a cosine whose steepest tangent meets the baseline at the stated QT (maximum slope intercept method,
  // litfl.com/qt-interval-ecg-library). That point is 1/2 + 1/pi of the way down the time axis.
  var TANGENT = 0.5 + 1 / Math.PI;

  /* ---------------------------------------------------------------- when the beats fall */
  function beatTimes(s, seconds) {
    var rr = 60 / s.rate, out = [], i, t;
    if (s.rhythm === 'afib') {                                 // irregularly irregular, exact on average, never repeating
      var r = rng(s.id + 'rr'), n = Math.ceil(seconds / rr) + 6, f = [];
      for (i = 0; i < n; i++) f.push(0.72 + Math.pow(r(), 1.35) * 0.86);
      var m = f.reduce(function (a, b) { return a + b; }, 0) / n;
      for (i = 0, t = -2 * rr; i < n; i++) { out.push(t); t += f[i] / m * rr; }
    } else {                                                   // sinus rhythm breathes by about 2 percent; the rest are clocks
      var a = s.rhythm === 'sinus' ? 0.02 : 0, k = Math.ceil(seconds / rr) + 6;
      for (i = -3; i < k; i++) { t = i * rr; out.push(t + a * rr * Math.sin(2 * Math.PI * t / 4.1)); }
    }
    // Slide the whole run so that the joins between columns (every 2.5 s) miss the complexes, as far as they can.
    var best = -1, shift = 0, lead = (s.pr || 0) / 1000, w = s.qrs / 1000;
    for (var d = 0; d < rr; d += 0.01) {
      var score = 9;
      for (var c = 0; c <= seconds; c += 2.5) for (i = 0; i < out.length; i++) {
        var q = out[i] + d; if (q > c + 1 || q < c - 1) continue;
        score = Math.min(score, c > q + w ? c - q - w : c < q ? Math.min(q - c, c < q - lead ? 9 : (q - c) * 0.6) : 0);
      }
      if (score > best + 1e-9) { best = score; shift = d; }
    }
    return out.map(function (q) { return Math.round((q + shift) * FS) / FS; });
  }

  /* ---------------------------------------------------------------- the record: ten continuous seconds of one vector */
  var cache = {};
  function record(id, opts) {
    var o = opts || {}, spec = typeof id === 'string' ? window.ECG_VECTORS[id] : id, seconds = o.seconds || 10;
    if (!spec) throw new Error('no vector case ' + id);
    var s = Object.assign({ id: typeof id === 'string' ? id : 'custom' }, spec), key = s.id + '|' + seconds + '|' + (o.atrial !== false) + '|' + (o.noise !== false);
    if (!o.fresh && typeof id === 'string' && cache[key]) return cache[key];
    var n = Math.round(seconds * FS), X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), v = [0, 0, 0];
    var add = function (i, a, vec) { if (i >= 0 && i < n) { X[i] += a * vec[0]; Y[i] += a * vec[1]; Z[i] += a * vec[2]; } };
    var st = s.st || [0, 0, 0], W = s.qrs / 1000, QT = s.qt / 1000, PR = (s.pr || 0) / 1000, tpe = (s.tpe || 85) / 1000;
    var path = loopPath(s.loop, st), turn = s.tOpen || [0, 0, 0], hold = s.stHold == null ? 0.045 : s.stHold, bow = s.tBow || 1.25;
    var F = tpe / TANGENT;                                     // whole length of the fall
    var pw = function (t0, p) {                                // P: right atrium first, then left
      var D = p.dur / 1000, a = Math.round(t0 * FS), m = Math.round(D * FS), e = p.pow || 1.3;
      for (var i = 0; i <= m; i++) {
        var u = i / m, r = u / 0.68, l = (u - 0.32) / 0.68;
        if (r < 1) add(a + i, Math.pow(Math.sin(Math.PI * r), e), p.ra);
        if (l > 0) add(a + i, Math.pow(Math.max(0, Math.sin(Math.PI * l)), e), p.la);
      }
    };
    var beats = [], atria = [], times = beatTimes(s, seconds);
    times.forEach(function (q) {
      var j = q + W, te = q + QT, tp = te - tpe, t0 = Math.min(j + hold, tp - 0.03), end = tp + F, i;
      if (PR) { pw(q - PR, s.p); if (q - PR >= 0 && q - PR < seconds) atria.push(q - PR); }
      for (i = Math.round(q * FS); i <= Math.round(j * FS); i++) { path((i / FS - q) / W, v); add(i, 1, v); }
      for (i = Math.round(j * FS) + 1; i <= Math.round(end * FS); i++) {
        var t = i / FS, rise = t <= t0 ? 0 : t >= tp ? 1 : Math.pow(0.5 - 0.5 * Math.cos(Math.PI * (t - t0) / (tp - t0)), bow);
        var fall = t <= tp ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - tp) / F));
        add(i, fall, st); add(i, fall * rise, s.t);
        if (rise < 1) add(i, 4 * rise * (1 - rise), turn);     // T goes out by one path and home by another: the loop is open
      }
      if (q > -1 && q < seconds) beats.push({ q: q, j: j, p0: PR ? q - PR : null, p1: PR ? q - PR + s.p.dur / 1000 : null, t0: t0, tp: tp, te: te, end: end });
    });
    if (o.atrial !== false) atrial(s, seconds, add, pw, atria, n);
    if (o.noise !== false) hum(s, add, n);
    var leads = {};
    var rec = {
      id: s.id, spec: s, fs: FS, n: n, seconds: seconds, x: X, y: Y, z: Z, atria: atria.sort(function (a, b) { return a - b; }),
      beats: beats.filter(function (b) { return b.q >= 0; }), allBeats: beats,
      at: function (t) { var i = Math.max(0, Math.min(n - 1, Math.round(t * FS))); return [X[i], Y[i], Z[i]]; },
      lead: function (l) {
        if (!leads[l]) { var m = MATRIX[l], a = leads[l] = new Float64Array(n); for (var i = 0; i < n; i++) a[i] = m[0] * X[i] + m[1] * Y[i] + m[2] * Z[i]; }
        return leads[l];
      }
    };
    if (typeof id === 'string') cache[key] = rec;
    return rec;
  }

  // What the atria do when they are not in step with the ventricles.
  function atrial(s, seconds, add, pw, atria, n) {
    var i, t, r = rng(s.id + 'atria');
    if (s.rhythm === 'aflutter') {                             // one circuit, 300 a minute, two turns to each QRS
      var T = 60 / s.flutter.rate, first = beatTimes(s, seconds)[0] + s.flutter.phase * T;
      for (i = 0; i < n; i++) {
        t = i / FS; var u = (t - first) / T; u -= Math.floor(u);
        var a = u < 0.66 ? u / 0.66 : (1 - u) / 0.34, saw = 0.45 * a + 0.55 * (0.5 - 0.5 * Math.cos(Math.PI * a));
        add(i, saw, s.flutter.down);
        var b = (u - 0.6) / 0.4; if (b > 0) add(i, Math.pow(Math.sin(Math.PI * b), 1.6), s.flutter.up);
      }
      for (t = first; t < seconds; t += T) if (t >= 0) atria.push(t);
    } else if (s.rhythm === 'afib') {                          // 350 to 450 wavelets a minute, drifting, biggest towards V1
      var w = [[5.9, 0.05], [6.9, 0.045], [7.9, 0.03]].map(function (k) { return { f: k[0], a: k[1], p: r() * 6.28, d: 0.2 + r() * 0.3, e: r() * 6.28, v: [(r() - 0.5) * 0.5, 0.25 + r() * 0.5, -0.8 - r() * 0.4] }; });
      for (i = 0; i < n; i++) { t = i / FS; w.forEach(function (k) { add(i, k.a * (0.75 + 0.25 * Math.sin(k.d * 6.28 * t + k.e)) * Math.sin(2 * Math.PI * k.f * t + k.p + 1.3 * Math.sin(k.d * 5 * t + k.e)), k.v); }); }
    } else if (s.free) {                                       // P waves that march at their own rate (AV dissociation)
      for (t = 0.13; t < seconds; t += 60 / s.free.rate) { pw(t, s.free); atria.push(t); }
    }
  }
  // Breathing and muscle. It is part of the vector, so the leads still agree with one another.
  function hum(s, add, n) {
    var r = rng(s.id + 'hum'), a = r() * 6.28, b = r() * 6.28, m = [0, 0, 0];
    for (var i = 0; i < n; i++) {
      for (var c = 0; c < 3; c++) m[c] += (r() - 0.5) * 0.0042 - m[c] * 0.28;
      var w = 0.006 * Math.sin(2 * Math.PI * 0.24 * i / FS + a), q = 0.004 * Math.sin(2 * Math.PI * 0.09 * i / FS + b);
      add(i, 1, [m[0] + w, m[1] + w + q, m[2] - q]);
    }
  }

  /* ---------------------------------------------------------------- numbers read off the trace */
  // The tallest peak and the deepest trough inside a QRS, as sample numbers (-1 = none). A wave has to turn: the climb to a raised J
  // point is ST elevation, so a lead whose QRS only goes down and then up to it has no R.
  function turns(x, a, b, z) {
    var r = -1, s = -1;
    for (var i = a + 1; i < b; i++) {
      if (x[i] >= x[i - 1] && x[i] > x[i + 1] && x[i] - z > 0.02 && (r < 0 || x[i] > x[r])) r = i;
      if (x[i] <= x[i - 1] && x[i] < x[i + 1] && x[i] - z < -0.02 && (s < 0 || x[i] < x[s])) s = i;
    }
    return { r: r, s: s };
  }
  function measure(rec) {
    if (rec.measured) return rec.measured;
    var s = rec.spec, clean = record(typeof s.id === 'string' && window.ECG_VECTORS[s.id] ? s.id : s, { atrial: false, noise: false, seconds: rec.seconds });
    var b = clean.beats[clean.beats.length >> 1], rr = 60 / s.rate, out = { leads: {} }, ix = function (t) { return Math.round(t * FS); };
    LEADS.forEach(function (l) {
      var x = clean.lead(l), z = x[ix(b.q) - 1], w = turns(x, ix(b.q), ix(b.j), z), hi = w.r < 0 ? 0 : x[w.r] - z, lo = w.s < 0 ? 0 : x[w.s] - z, i, p = 0;
      if (b.p0 != null) for (i = ix(b.p0); i < ix(b.p1); i++) if (Math.abs(x[i] - z) > Math.abs(p)) p = x[i] - z;
      out.leads[l] = { r: hi * MM_MV, s: lo * MM_MV, net: (hi + lo) * MM_MV, st: (x[ix(b.j)] - z) * MM_MV, t: (x[ix(b.tp)] - z) * MM_MV, p: p * MM_MV };
    });
    out.rate = s.rate; out.rr = Math.round(rr * 1000); out.pr = s.pr || null; out.qrs = s.qrs; out.qt = s.qt;
    out.qtcB = Math.round(s.qt / Math.sqrt(rr)); out.qtcF = Math.round(s.qt / Math.cbrt(rr));
    out.axis = Math.round(Math.atan2(out.leads.aVF.net * 2 / Math.sqrt(3), out.leads.I.net) * 180 / Math.PI);
    return (rec.measured = out);
  }

  /* ---------------------------------------------------------------- the sheet of paper (all lengths in mm) */
  var ORDER = {
    4: [['I', 'II', 'III'], ['aVR', 'aVL', 'aVF'], ['V1', 'V2', 'V3'], ['V4', 'V5', 'V6']],
    2: [['I', 'II', 'III', 'aVR', 'aVL', 'aVF'], ['V1', 'V2', 'V3', 'V4', 'V5', 'V6']],
    1: [LEADS]
  };
  var HEAD = 8, PULSE = { w: 5, h: 10 }, LABEL = { w: 9, h: 4.5 };
  // Each row is as tall as its own tallest wave needs, so no trace can enter another row. Columns are consecutive windows of the one
  // record, and the strip under them is the same seconds, so every beat stands over itself. `lines: 2` runs the strip on over a second
  // line, for a narrow sheet: the columns show the first half of the ten seconds and the strip still shows all of them.
  function sheet(rec, opts) {
    var o = Object.assign({ cols: 4, sec: 2.5, start: 0, strip: 'II', lines: 1, pad: 1.5 }, opts), cols = o.order || ORDER[o.cols], rows = cols[0].length, span = o.sec * MM_S, across = o.sec * cols.length;
    var R = [], cells = [], pulses = [], i, r, c;
    var need = function (lead, t0, t1, row, label) {
      var x = rec.lead(lead), a = Math.round(t0 * FS), b = Math.min(rec.n, Math.round(t1 * FS)), near = a + Math.round(Math.max(LABEL.w, +label) / MM_S * FS);
      for (i = a; i < b; i++) { var mm = x[i] * MM_MV; if (mm > row.up) row.up = mm; if (-mm > row.dn) row.dn = -mm; if (label && i < near && mm > row.lab) row.lab = mm; }
    };
    for (r = 0; r < rows; r++) { R[r] = { up: PULSE.h, dn: 3, lab: 0 }; for (c = 0; c < cols.length; c++) need(cols[c][r], o.start + c * o.sec, o.start + (c + 1) * o.sec, R[r], true); }
    var lines = [], said = function (j) { return o.lines > 1 ? o.strip + ', ' + (o.start + j * across) + ' to ' + (o.start + (j + 1) * across) + ' s' : o.strip; };
    if (o.strip) for (c = 0; c < o.lines; c++) { var l0 = o.start + c * across, w0 = { up: PULSE.h + (o.lines > 1 ? 3 : 0), dn: 3, lab: 0 }; need(o.strip, l0, l0 + across, w0, said(c).length * 2.1); R.push(w0); lines.push(l0); }   // on two lines there is room for beat numbers under the label
    var y = 0; R.forEach(function (w) { w.top = y; w.h = Math.ceil(Math.max(w.up, w.lab + LABEL.h) + o.pad) + Math.ceil(w.dn + o.pad); y += w.h; });
    var slack = o.height ? Math.max(0, Math.floor((o.height - y) / R.length)) : 0;   // a fixed height shares the spare paper out evenly
    y = 0; R.forEach(function (w) { w.top = y; w.base = y + Math.ceil(Math.max(w.up, w.lab + LABEL.h) + o.pad) + (slack >> 1); y += w.h + slack; w.bottom = y; });
    var H = o.height && o.height > y ? o.height : y; R[R.length - 1].bottom = H;
    var cell = function (lead, row, col, t0, t1) { return { lead: lead, row: row, col: col, t0: t0, t1: t1, x0: HEAD + (t0 - o.start) * MM_S, x1: HEAD + (t1 - o.start) * MM_S, base: R[row].base, top: R[row].top, bottom: R[row].bottom }; };
    for (r = 0; r < rows; r++) for (c = 0; c < cols.length; c++) cells.push(cell(cols[c][r], r, c, o.start + c * o.sec, o.start + (c + 1) * o.sec));
    R.forEach(function (w) { pulses.push({ x: 1.5, w: PULSE.w, h: PULSE.h, base: w.base }); });
    var strips = lines.map(function (t, j) { var e = cell(o.strip, rows + j, 0, t, t + across); e.x0 = HEAD; e.x1 = HEAD + across * MM_S; e.label = said(j); return e; });
    return { x0: HEAD, widthMm: HEAD + span * cols.length, heightMm: H, cells: cells, strip: strips[0] || null, strips: strips, pulses: pulses, rows: R, start: o.start, end: o.start + across };
  }
  function toPaper(cell, t, mv) { return [cell.x0 + (t - cell.t0) * MM_S, cell.base - mv * MM_MV]; }
  // The trace of a cell as an SVG path, scale = pixels per mm.
  function path(rec, cell, scale, step) {
    var k = scale || 1, x = rec.lead(cell.lead), a = Math.round(cell.t0 * FS), b = Math.min(rec.n - 1, Math.round(cell.t1 * FS)), d = '', q = step || 2;
    for (var i = a; i <= b; i += q) { var p = toPaper(cell, i / FS, x[i]); d += (i === a ? 'M' : 'L') + (p[0] * k).toFixed(2) + ' ' + (p[1] * k).toFixed(2); }
    return d;
  }

  /* ---------------------------------------------------------------- marking an answer on the paper
   * A mark is { type:'interval', name:'RR'|'PR'|'QRS'|'QT', lead } or { type:'wave', wave, leads, dir } (the words of reads.js).
   * place() turns it into boxes in mm on this sheet, each round one real beat, with the number that is on the paper.
   * { type:'count' } gives one box for every QRS that stands whole on the strip, labelled 1, 2, 3 and so on. Every box carries its cell. */
  function windowOf(rec, b, next, what) {
    var x, i, hi, lo;
    switch (what) {
      case 'RR': return next ? [b.q, next.q] : null;
      case 'PR': return b.p0 == null ? null : [b.p0, b.q];
      case 'QRS': case 'R': case 'S': return [b.q, b.j];
      case 'QT': return [b.q, b.te];
      case 'P': return b.p0 == null ? null : [b.p0, b.p1];
      case 'ST': return [b.j, Math.min(b.j + 0.08, b.tp)];
      case 'T': return [b.t0, b.te];
      case 'baseline': return next ? [b.te + 0.01, Math.max(b.te + 0.05, (next.p0 == null ? next.q : next.p0) - 0.01)] : null;
      case 'F': return next ? [b.j, next.q] : null;
    }
    return null;
  }
  function place(rec, sh, mark) {
    var m = measure(rec), out = [], what = mark.type === 'interval' ? mark.name : mark.wave, leads = mark.leads || [mark.lead || 'II'];
    if (mark.type === 'count') {
      sh.strips.forEach(function (c) {
        var x = rec.lead(c.lead);
        rec.allBeats.forEach(function (b) {
          if (b.q < c.t0 || b.j > c.t1) return; var hi = 0, lo = 0; for (var i = Math.round(b.q * FS); i <= Math.round(b.j * FS); i++) { hi = Math.max(hi, x[i]); lo = Math.min(lo, x[i]); }
          var p = toPaper(c, b.q, hi), q = toPaper(c, b.j, lo); out.push({ lead: c.lead, what: 'QRS', kind: 'count', dir: null, t0: b.q, t1: b.j, x0: p[0], x1: q[0], y0: p[1] - 1, y1: q[1] + 1, base: c.base, top: c.top, bottom: c.bottom, cell: c, onStrip: true, mm: null, label: String(out.length + 1) });
        });
      });
      return out;
    }
    leads.forEach(function (lead) {
      var homes = sh.cells.filter(function (c) { return c.lead === lead; }), long = sh.strips.filter(function (c) { return c.lead === lead; }), hit = null;
      homes = what === 'RR' || mark.type === 'interval' && sh.strips.length > 1 ? long.concat(homes) : homes.concat(long);   // on two lines the strip has the whole width and no neighbour, so the brackets and their words go there
      // loose P waves march through everything: mark the one that falls where the ventricles are quietest, so that it can be seen
      if (what === 'P' && !rec.spec.pr && rec.spec.free) {
        var D = rec.spec.free.dur / 1000, quiet = record(rec.id, { atrial: false, noise: false, seconds: rec.seconds }).lead(lead), best = 1e9;
        homes.forEach(function (c) {
          rec.atria.forEach(function (t) {
            if (t < c.t0 + 0.02 || t + D > c.t1 - 0.02) return;
            var hi = -9, lo = 9; for (var k = Math.round(t * FS); k < (t + D) * FS; k++) { hi = Math.max(hi, quiet[k]); lo = Math.min(lo, quiet[k]); }
            if (hi - lo < best) { best = hi - lo; hit = { c: c, w: [t, t + D] }; }
          });
        });
      }
      if (!hit) homes.some(function (c) {
        var fit = [];
        rec.allBeats.forEach(function (b, i) { var w = windowOf(rec, b, rec.allBeats[i + 1], what); if (w && w[0] >= c.t0 && w[1] <= c.t1 && w[1] > w[0]) fit.push({ c: c, w: w, b: b }); });
        if (what === 'RR') fit.sort(function (a, b) { return Math.abs(a.w[1] - a.w[0] - m.rr / 1000) - Math.abs(b.w[1] - b.w[0] - m.rr / 1000); });   // the pair nearest the average
        if (fit.length) hit = fit[what === 'RR' ? 0 : Math.min(1, fit.length - 1)]; return !!hit;
      });
      if (!hit) return;
      var x = rec.lead(lead), a = Math.round(hit.w[0] * FS), z = Math.min(rec.n - 1, Math.round(hit.w[1] * FS)), i;
      if (what === 'R' || what === 'S') {                      // narrow to the one deflection: out from its peak to the baseline. No such wave: the whole QRS
        var y0 = x[Math.max(0, a - 1)], w = turns(x, a, z, y0), k = what === 'R' ? w.r : w.s, sg = what === 'R' ? 1 : -1;
        if (k >= 0) { var l = k, r = k; while (l > a && (x[l] - y0) * sg > 0.02) l--; while (r < z && (x[r] - y0) * sg > 0.02) r++; a = l; z = Math.max(r, l + 8); }
      }
      var hi = 0, lo = 0; for (i = a; i <= z; i++) { hi = Math.max(hi, x[i]); lo = Math.min(lo, x[i]); }
      var p = toPaper(hit.c, a / FS, hi), q = toPaper(hit.c, z / FS, lo), g = m.leads[lead], mm = { ST: g.st, R: g.r, S: g.s, T: g.t, P: rec.spec.pr ? g.p : null, QRS: g.net }[what];
      var box = { lead: lead, what: what, kind: mark.type === 'interval' ? 'interval' : 'wave', dir: mark.dir || null, t0: a / FS, t1: z / FS, x0: p[0], x1: q[0], base: hit.c.base,
        y0: Math.max(hit.c.top, p[1] - 1), y1: Math.min(hit.c.bottom, q[1] + 1), top: hit.c.top, bottom: hit.c.bottom, cell: hit.c, onStrip: sh.strips.indexOf(hit.c) >= 0, mm: mm == null ? null : Math.round(mm * 10) / 10 };
      if (box.kind === 'interval') { box.ms = { RR: Math.round((z - a) * 1000 / FS), PR: m.pr, QRS: m.qrs, QT: m.qt }[what]; box.label = what + ' ' + box.ms + ' ms'; }
      else if (mm != null) { var say = String(Math.abs(box.mm)); box.label = what === 'ST' ? (Math.abs(mm) < 0.5 ? 'level' : say + ' mm ' + (mm > 0 ? 'up' : 'down')) : what === 'P' ? 'P ' + say + ' mm' : what === 'R' || what === 'S' ? (Math.abs(mm) < 0.2 ? 'no ' + what : what + ' ' + say + ' mm') : null; }
      out.push(box);
    });
    return out;
  }
  // The engine's own marks for a step, worked out from what is on the paper. Used where the case gives none.
  function marks(rec, step) {
    var m = measure(rec), s = rec.spec, L = m.leads, iv = function (n) { return { type: 'interval', name: n, lead: 'II' }; }, wv = function (w, l, d) { return { type: 'wave', wave: w, leads: l, dir: d || 'none' }; };
    var up = LEADS.filter(function (l) { return L[l].st >= (l === 'V2' || l === 'V3' ? 1.5 : 1); }), dn = LEADS.filter(function (l) { return L[l].st <= -1 && l !== 'aVR'; });
    var atrialWave = s.pr || s.free ? wv('P', ['II', 'V1'], 'up') : s.rhythm === 'aflutter' ? wv('F', ['II', 'V1']) : wv('baseline', ['II', 'V1']);
    var secondary = s.qrs >= 120;                              // with a wide QRS the ST shift follows the QRS; it is not injury
    switch (step) {
      case 'rate': return [iv('RR')];
      case 'rhythm': return [atrialWave];
      case 'axis': return [wv('QRS', ['I', 'aVF'])];
      case 'intervals': return (s.pr ? [iv('PR')] : []).concat([iv('QRS'), iv('QT')]);
      case 'chambers': return L.V1.r > 7 ? [wv('R', ['V1'], 'up'), wv('S', ['V6'], 'down')] : -L.V1.s + Math.max(L.V5.r, L.V6.r) >= 35 ? [wv('S', ['V1'], 'down'), wv('R', [L.V5.r > L.V6.r ? 'V5' : 'V6'], 'up')] : s.pr ? [wv('P', ['II', 'V1'], 'up')] : [wv('S', ['V1'], 'down'), wv('R', ['V5'], 'up')];
      case 'ischemia': case 'impression': return secondary ? [wv('QRS', ['V1', 'V6'])] : (up.length ? [wv('ST', up, 'up')] : []).concat(dn.length ? [wv('ST', dn, 'down')] : []).concat(up.length || dn.length ? [] : [wv('ST', ['II', 'V3'])]);
      case 'artery': return L.II.st >= 1 && L.III.st >= 1 ? [wv('ST', ['II', 'III'], 'up')] : up.length || dn.length ? marks(rec, 'ischemia') : [wv('ST', ['II', 'V3'])];
    }
    return [];
  }

  /* ---------------------------------------------------------------- for the opening figure */
  // One heartbeat out of the record: the window from before P to after T, and where each loop starts and stops, in record seconds.
  function cycle(rec) {
    var b = rec.beats[Math.min(1, rec.beats.length - 1)], a = b.p0 == null ? b.q - 0.04 : b.p0, segs = [];
    if (b.p0 != null) segs.push({ name: 'P', t0: b.p0, t1: b.p1 });
    segs.push({ name: 'QRS', t0: b.q, t1: b.j }, { name: 'ST', t0: b.j, t1: b.t0 }, { name: 'T', t0: b.t0, t1: b.end });
    return { t0: a, t1: a + 60 / rec.spec.rate, beat: b, segs: segs, points: function (t0, t1, ms) { var p = [], k = (ms || 4) / 1000; for (var t = t0; t < t1; t += k) p.push(rec.at(t)); p.push(rec.at(t1)); return p; } };
  }
  // The same beat as a fixed number of points, segment by segment, so the loop of one case can be moved into the loop of another by
  // blending point i with point i. 24 for P (zeros when there is none), 72 for the QRS, 72 for ST and T. at[i] is the record time.
  function shape(rec) {
    var b = cycle(rec).beat, clean = record(rec.id, { atrial: false, noise: false, seconds: rec.seconds }), pts = [], at = [], seg = [];
    var run = function (name, t0, t1, n) { for (var i = 0; i < n; i++) { var t = t0 + (t1 - t0) * i / (n - 1); at.push(t); seg.push(name); pts.push(t0 === t1 ? [0, 0, 0] : clean.at(t)); } };
    run('P', b.p0 == null ? b.q : b.p0, b.p0 == null ? b.q : b.p1, 24); run('QRS', b.q, b.j, 72); run('T', b.j, b.end, 72);
    return { points: pts, at: at, seg: seg };
  }
  // The arrow that swings to the injured wall: the ST vector, and the leads that see it 1 mm or more up or down. Null without an injury.
  // An arrow away from the chest leads (posterior) shows as ST depression there: that is the whole reason the back wall is a mirror image.
  function injury(rec) {
    var s = rec.spec, L = measure(rec).leads; if (!s.wall) return null;
    return { v: s.st.slice(), size: Math.hypot(s.st[0], s.st[1], s.st[2]), wall: s.wall,
      up: LEADS.filter(function (l) { return L[l].st >= 1; }), down: LEADS.filter(function (l) { return L[l].st <= -1; }) };
  }

  /* ---------------------------------------------------------------- a plain painter (canvas already scaled to pixels per mm = k) */
  function paint(ctx, rec, sh, k, look) {
    var c = Object.assign({ paper: '#FBF7F4', fine: '#EED9D5', bold: '#DDB4AE', ink: '#16181C', font: '600 {px}px "Albert Sans", system-ui, sans-serif', line: 0.32 }, look), W = sh.widthMm * k, H = sh.heightMm * k, i;
    ctx.fillStyle = c.paper; ctx.fillRect(0, 0, W, H);
    [[1, c.fine, 0.09], [5, c.bold, 0.16]].forEach(function (g) {
      ctx.strokeStyle = g[1]; ctx.lineWidth = Math.max(0.5, g[2] * k); ctx.beginPath();
      for (i = 0; i <= sh.widthMm + 0.01; i += g[0]) { ctx.moveTo(i * k, 0); ctx.lineTo(i * k, H); }
      for (i = 0; i <= sh.heightMm + 0.01; i += g[0]) { ctx.moveTo(0, i * k); ctx.lineTo(W, i * k); }
      ctx.stroke();
    });
    ctx.strokeStyle = ctx.fillStyle = c.ink; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, c.line * k); ctx.textBaseline = 'alphabetic';
    sh.pulses.forEach(function (p) { ctx.beginPath(); ctx.moveTo((p.x - 1) * k, p.base * k); ctx.lineTo(p.x * k, p.base * k); ctx.lineTo(p.x * k, (p.base - p.h) * k); ctx.lineTo((p.x + p.w) * k, (p.base - p.h) * k); ctx.lineTo((p.x + p.w) * k, p.base * k); ctx.lineTo(sh.x0 * k, p.base * k); ctx.stroke(); });
    sh.cells.concat(sh.strips).forEach(function (e) {
      var x = rec.lead(e.lead), a = Math.round(e.t0 * FS), b = Math.min(rec.n - 1, Math.round(e.t1 * FS)), p;
      ctx.beginPath(); for (i = a; i <= b; i += 2) { p = toPaper(e, i / FS, x[i]); i === a ? ctx.moveTo(p[0] * k, p[1] * k) : ctx.lineTo(p[0] * k, p[1] * k); } ctx.stroke();
      if (e.col) { ctx.beginPath(); ctx.moveTo(e.x0 * k, (e.base - 3.5) * k); ctx.lineTo(e.x0 * k, (e.base - 1.5) * k); ctx.moveTo(e.x0 * k, (e.base + 1.5) * k); ctx.lineTo(e.x0 * k, (e.base + 3.5) * k); ctx.stroke(); }
      ctx.font = c.font.replace('{px}', Math.max(12, 3.4 * k)); ctx.fillText(e.label || e.lead, (e.x0 + 1) * k, (e.top + 4) * k);
    });
  }

  window.ECG_VECTOR = { MATRIX: MATRIX, LEADS: LEADS, GEOMETRY: GEOMETRY, FS: FS, MM_S: MM_S, MM_MV: MM_MV, project: project, view: view, record: record, measure: measure, sheet: sheet, toPaper: toPaper, path: path, place: place, marks: marks, cycle: cycle, shape: shape, injury: injury, paint: paint };
})();
