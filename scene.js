/* Solid-colour 3D objects in plain WebGL. Six compositions; hover opens them up and swaps colours. */
window.Scene = function (canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return null;
  const TAU = Math.PI * 2;
  const P = [0.161, 0.043, 0.333], Y = [0.961, 0.851, 0], L = [0.80, 0.72, 0.93], V = [0.42, 0.21, 0.79];
  const swap = c => c === P ? Y : c === Y ? P : c === L ? V : L;

  function mesh(nu, nv, fn) {
    const pos = [], nor = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [p, n] = fn(i / nu, j / nv); pos.push(...p); nor.push(...n); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const buf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
    return { p: buf(gl.ARRAY_BUFFER, new Float32Array(pos)), n: buf(gl.ARRAY_BUFFER, new Float32Array(nor)), i: buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)), c: idx.length };
  }
  const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  /* superellipsoid: e=1 is a sphere, small e is a rounded box */
  const superE = e => mesh(48, 64, (u, v) => {
    const a = (u - .5) * Math.PI, b = v * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const n = [pw(ca, 2 - e) * pw(cb, 2 - e), pw(sa, 2 - e), pw(ca, 2 - e) * pw(sb, 2 - e)], l = Math.hypot(...n) || 1;
    return [[pw(ca, e) * pw(cb, e), pw(sa, e), pw(ca, e) * pw(sb, e)], n.map(x => x / l)];
  });
  const sphere = superE(1), box = superE(.28);
  const torus = (R, r) => mesh(96, 24, (u, v) => {
    const a = u * TAU, b = v * TAU, c = Math.cos(b), s = Math.sin(b);
    return [[(R + r * c) * Math.cos(a), (R + r * c) * Math.sin(a), r * s], [c * Math.cos(a), c * Math.sin(a), s]];
  });
  const cyl = mesh(1, 32, (u, v) => { const a = -v * TAU; return [[Math.cos(a), u - .5, Math.sin(a)], [Math.cos(a), 0, Math.sin(a)]]; });
  const cone = mesh(1, 32, (u, v) => { const a = -v * TAU; return [[Math.cos(a) * (1 - u), u - .5, Math.sin(a) * (1 - u)], [Math.cos(a) * .9, .45, Math.sin(a) * .9]]; });
  const knotAt = t => { const r = .56 * (2 + Math.cos(3 * t)) * .8; return [r * Math.cos(2 * t), r * Math.sin(2 * t), -Math.sin(3 * t) * .42]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const knot = mesh(220, 20, (u, v) => {
    const t = u * TAU, c = knotAt(t), T = norm(sub(knotAt(t + .001), c)), B = norm(cross(T, [0, 0, 1])), N = cross(B, T), a = v * TAU;
    const n = [0, 1, 2].map(k => N[k] * Math.cos(a) - B[k] * Math.sin(a));
    return [c.map((x, k) => x + n[k] * .2), n];
  });

  const rot = (x = 0, y = 0, z = 0) => {
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return mul([cz, sz, 0, -sz, cz, 0, 0, 0, 1], mul([cy, 0, -sy, 0, 1, 0, sy, 0, cy], [1, 0, 0, 0, cx, sx, 0, -sx, cx]));
  };
  function mul(a, b) { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; }
  const part = (m, p, s, col, r) => ({ m, p, s: typeof s === 'number' ? [s, s, s] : s, col, hov: swap(col), r: r || rot() });
  function rod(a, b, radius, col, m = cyl) {
    const d = sub(b, a), y = norm(d), x = norm(cross(y, Math.abs(y[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), z = cross(x, y);
    return part(m, a.map((v, k) => (v + b[k]) / 2), [radius, Math.hypot(...d), radius], col, [...x, ...y, ...z]);
  }
  const tor = (R, r, col, p = [0, 0, 0], e) => part(torus(R, r), p, 1, col, e);

  /* rounded slab from a convex outline: flat front and back, soft bevel all round */
  const A = Math.PI;
  function outline(pieces, r) {
    const pts = [];
    pieces.forEach(q => {
      const span = q.t1 - q.t0, n = Math.max(2, Math.ceil(Math.abs(span) / (A / 40)));
      for (let j = 0; j <= n; j++) { const a = q.t0 + span * j / n, c = Math.cos(a), s = Math.sin(a); pts.push({ p: [q.c[0] + (q.r + r) * c, q.c[1] + (q.r + r) * s], n: [c, s] }); }
    });
    return pts;
  }
  function slab(pieces, t, b) {
    const pts = outline(pieces, b), N = pts.length, cen = pts.reduce((m, q) => [m[0] + q.p[0] / N, m[1] + q.p[1] / N], [0, 0]);
    const prof = [{ c: 1, z: -t }];
    for (let j = 0; j <= 6; j++) { const a = -A / 2 + A / 2 * j / 6; prof.push({ a, z: -(t - b) + b * Math.sin(a) }); }
    for (let j = 0; j <= 6; j++) { const a = A / 2 * j / 6; prof.push({ a, z: (t - b) + b * Math.sin(a) }); }
    prof.push({ c: 1, z: t });
    const m = mesh(N, prof.length - 1, (u, v) => {
      const q = pts[Math.round(u * N) % N], f = prof[Math.round(v * (prof.length - 1))];
      if (f.c) return [[cen[0], cen[1], f.z], [0, 0, Math.sign(f.z)]];
      const co = Math.cos(f.a), si = Math.sin(f.a);
      return [[q.p[0] - q.n[0] * b + q.n[0] * b * co, q.p[1] - q.n[1] * b + q.n[1] * b * co, f.z], [q.n[0] * co, q.n[1] * co, si]];
    });
    m.closed = true; return m;
  }
  /* logo geometry, scene units (logo pixels x .00186, centred) */
  const LR = .09;
  function dHalf() {
    const cx = .121, cy = -.35, R = .651, rho = R - LR, t0 = Math.acos(-LR / rho), sy = rho * Math.sin(t0);
    return [
      { c: [cx, cy], r: rho, t0, t1: 2 * A - t0 },
      { c: [cx - LR, cy - sy], r: 0, t0: 2 * A - t0, t1: 2 * A },
      { c: [cx - LR, cy + sy], r: 0, t0: 2 * A, t1: 2 * A + t0 }
    ];
  }
  function dStem() {
    const x0 = .154, x1 = .549, y0 = -1.001, y1 = .58, tl = .344, br = .353;
    return [
      { c: [x1 - LR, y1 - LR], r: 0, t0: 0, t1: A / 2 },
      { c: [x0 + tl, y1 - tl], r: tl - LR, t0: A / 2, t1: A },
      { c: [x0 + LR, y0 + LR], r: 0, t0: A, t1: 1.5 * A },
      { c: [x1 - br, y0 + br], r: br - LR, t0: 1.5 * A, t1: 2 * A }
    ];
  }

  const shapes = [
    [ /* hero */
      part(box, [-.05, -.05, 0], .56, P, rot(.5, .7, .1)),
      tor(.98, .11, Y, [0, 0, 0], rot(1.15, -.35, .2)),
      part(sphere, [.82, .72, .25], .25, L), part(sphere, [-.88, -.68, .35], .17, Y),
      tor(.2, .085, V, [-.78, .78, .1], rot(.6, .5, 0))
    ],
    [ /* monogram d: half-disc, stem and dot, as in the yellow logo */
      part(slab(dHalf(), .14, .09), [0, 0, 0], 1, Y),
      part(slab(dStem(), .14, .09), [0, 0, 0], 1, Y),
      part(sphere, [.34, .8, 0], [.2, .2, .13], Y)
    ],
    [ /* target */
      tor(1.08, .1, P), tor(.76, .1, L), tor(.45, .1, P),
      part(sphere, [0, 0, 0], .19, Y),
      rod([.08, .08, .12], [.82, .82, .78], .045, V), rod([.04, .04, .09], [.26, .26, .28], .12, Y, cone),
      part(box, [.86, .86, .82], [.17, .17, .05], Y, rot(0, .7, .78))
    ],
    [ part(knot, [0, 0, 0], 1, P), part(sphere, [1.05, .8, 0], .17, Y), part(sphere, [-1.05, -.82, .2], .23, Y), part(sphere, [-.95, .85, -.2], .1, L) ],
    [ /* bars */
      part(box, [-.84, -.66, 0], [.2, .3, .2], L), part(box, [-.28, -.47, 0], [.2, .49, .2], V),
      part(box, [.28, -.27, 0], [.2, .69, .2], P), part(box, [.84, -.05, 0], [.2, .91, .2], Y),
      rod([-1.1, -.05, .25], [-.3, .42, .25], .055, P), rod([-.3, .42, .25], [.12, .3, .25], .055, P), rod([.12, .3, .25], [.66, 1.02, .25], .055, P),
      part(sphere, [-.3, .42, .25], .09, P), part(sphere, [.12, .3, .25], .09, P), rod([.62, .97, .25], [.86, 1.29, .25], .15, P, cone)
    ],
    []
  ];
  const nodes = [[-.95, .55, .2], [.9, .72, -.3], [1.02, -.45, .35], [-.2, -1.02, -.2], [-1.05, -.4, -.35], [.12, 1.05, .25]];
  const net = shapes[5];
  net.push(part(sphere, [0, 0, 0], .36, Y));
  nodes.forEach((n, i) => { net.push(rod([0, 0, 0], n, .04, L), part(sphere, n, i % 2 ? .2 : .25, i % 3 === 2 ? V : P)); });

  const VS = `attribute vec3 p,n;uniform mat3 G,R;uniform vec3 pos,scl;uniform vec2 c,res;uniform float size;varying vec3 N;
  void main(){vec3 w=G*(pos+R*(p*scl));N=G*(R*(n/scl));float f=4./(4.-w.z);
  vec2 px=c+vec2(w.x,-w.y)*size*f;gl_Position=vec4(px.x/res.x*2.-1.,1.-px.y/res.y*2.,-w.z*.3,1.);}`;
  const FS = `precision mediump float;uniform vec3 col;uniform float fl,rim;varying vec3 N;
  void main(){vec3 n=normalize(N);if(fl>.5&&!gl_FrontFacing)n=-n;float d=dot(n,normalize(vec3(-.45,.65,.6)));
  float k=.74+.3*smoothstep(-.5,.9,d);float s=pow(max(dot(reflect(-normalize(vec3(-.45,.65,.6)),n),vec3(0,0,1)),0.),30.);
  float r=pow(1.-max(n.z,0.),2.2);gl_FragColor=vec4(col*k+s*(.22+rim*.25)+r*rim*vec3(.55,.38,1.)*.55,1.);}`;
  const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const U = n => gl.getUniformLocation(pr, n), u = {};
  ['G', 'R', 'pos', 'scl', 'c', 'res', 'size', 'col', 'fl', 'rim'].forEach(n => u[n] = U(n));
  const ap = gl.getAttribLocation(pr, 'p'), an = gl.getAttribLocation(pr, 'n');
  gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(an); gl.enable(gl.DEPTH_TEST);
  const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };

  /* night mode: brighter violets and a soft violet rim light, so the shapes glow on the dark page */
  let dark = false;
  const NIGHT = [[P, [0.50, 0.31, 0.96]], [V, [0.74, 0.56, 1.0]], [L, [0.96, 0.92, 1.0]], [Y, [1.0, 0.87, 0.06]]];
  const tint = c => { if (!dark) return c; const m = NIGHT.find(([a]) => a[0] === c[0] && a[1] === c[1] && a[2] === c[2]); return m ? m[1] : c; };
  function drawShape(list, vis, o) {
    if (vis <= .001) return;
    list.forEach((q, i) => {
      const s = ease(vis * 1.5 - (i % 5) * .1), h = o.hover, out = 1 + h * .24 + (1 - s) * 1.3;
      const bob = Math.sin(o.time * 1.4 + i * 1.7) * .025;
      gl.uniform3f(u.pos, q.p[0] * out, q.p[1] * out + bob, q.p[2] * out);
      gl.uniform3f(u.scl, q.s[0] * s + 1e-4, q.s[1] * s + 1e-4, q.s[2] * s + 1e-4);
      gl.uniform1f(u.fl, q.m.closed ? 0 : 1);
      gl.uniformMatrix3fv(u.R, false, q.r);
      const qc = tint(q.col), qh = tint(q.hov);
      gl.uniform3f(u.col, ...qc.map((v, k) => v + (qh[k] - v) * h));
      gl.bindBuffer(gl.ARRAY_BUFFER, q.m.p); gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, q.m.n); gl.vertexAttribPointer(an, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.m.i); gl.drawElements(gl.TRIANGLES, q.m.c, gl.UNSIGNED_SHORT, 0);
    });
  }
  return {
    clear() { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    setDark(d) { dark = !!d; gl.uniform1f(u.rim, dark ? 1 : 0); },
    draw(o) {
      const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(u.res, W, H); gl.uniform2f(u.c, o.cx, o.cy); gl.uniform1f(u.size, o.size * (1 + o.hover * .03));
      gl.uniformMatrix3fv(u.G, false, rot(o.rx, o.ry, 0)); gl.uniform1f(u.rim, dark ? 1 : 0);
      /* between two chapters the old shape scatters while the next one assembles */
      if (o.from === o.to) drawShape(shapes[o.from], 1, o);
      else { drawShape(shapes[o.from], 1 - o.mix, o); gl.clear(gl.DEPTH_BUFFER_BIT); drawShape(shapes[o.to], o.mix, o); }
    }
  };
};
