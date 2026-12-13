(function () {
  // Five phases: play each drawing, then move on to the next phase
  var steps = Array.prototype.slice.call(document.querySelectorAll('.fp-step'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.fp-panel'));
  var progress = document.getElementById('fp-progress');
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var current = 0, inView = false, holdTimer = null, HOLD = 1200, MIN_STAY = [6000, 0, 0, 0, 0], startedAt = 0;
  function vidOf(i) { return panels[i] ? panels[i].querySelector('video') : null; }
  function playCurrent() {
    var v = vidOf(current);
    if (!v || reduce || !inView) return;
    startedAt = Date.now();
    try { v.currentTime = 0; } catch (e) {}
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
  }
  function pick(i) {
    clearTimeout(holdTimer);
    current = i;
    panels.forEach(function (p, k) {
      p.hidden = k !== i;
      var v = p.querySelector('video');
      if (v && k !== i) { v.pause(); }
    });
    steps.forEach(function (b, k) {
      b.setAttribute('aria-pressed', k === i ? 'true' : 'false');
      var dot = b.querySelector('.fp-dot');
      if (dot) dot.style.backgroundColor = k === i ? '#FFFFFF' : '#111111';
    });
    if (progress) progress.style.width = (i * 25) + '%';
    playCurrent();
  }
  panels.forEach(function (p, k) {
    var v = p.querySelector('video');
    if (!v) return;
    v.removeAttribute('poster');
    if (reduce) { v.setAttribute('poster', v.getAttribute('src').replace('.mp4', '-end.jpg')); return; }
    v.addEventListener('ended', function () {
      if (k !== current) return;
      var wait = Math.max(HOLD, (MIN_STAY[current] || 0) - (Date.now() - startedAt));
      holdTimer = setTimeout(function () { if (inView) pick((current + 1) % panels.length); }, wait);
    });
  });
  steps.forEach(function (b, k) { b.addEventListener('click', function () { pick(k); }); });
  var section = document.getElementById('five-phases') || (panels[0] && panels[0].parentNode);
  if (section && window.IntersectionObserver) {
    new IntersectionObserver(function (es) {
      var was = inView; inView = es[0].isIntersecting;
      if (inView && !was) playCurrent();
      if (!inView) { clearTimeout(holdTimer); var v = vidOf(current); if (v) v.pause(); }
    }, { threshold: 0.35 }).observe(section);
  } else { inView = true; playCurrent(); }

  // Shader opening: still image, ripples follow the mouse
  var c = document.getElementById('gl');
  var src = document.querySelector('#top img');
  var hero = document.getElementById('top');
  if (!c || !src) return;
  var gl = null;
  try { gl = c.getContext('webgl', { antialias: false, premultipliedAlpha: false }); } catch (e) { gl = null; }
  if (!gl) return;
  var vs = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
  var fs = [
    'precision mediump float;',
    'uniform sampler2D u_tex; uniform vec2 u_res; uniform float u_t; uniform float u_ia;',
    'uniform vec2 u_mouse; uniform float u_str;',
    'uniform sampler2D u_tex2; uniform sampler2D u_mask; uniform float u_ia2; uniform float u_has2;',
    'float m(float x){ return 1.0 - abs(mod(x, 2.0) - 1.0); }',
    'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'float fbm(vec2 p){ return 0.55 * n(p) + 0.3 * n(p * 2.1 + 3.7) + 0.15 * n(p * 4.3 + 8.1); }',
    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / u_res;',
    '  vec2 p = (uv - 0.5) * vec2(u_res.x / u_res.y, 1.0);',
    '  p.y = -p.y;',
    '  vec2 d = p - u_mouse;',
    '  float r = length(d);',
    '  float fall = exp(-r * r / 0.035);',
    '  float wave = sin(r * 34.0 - u_t * 7.0);',
    '  p *= u_res.x < u_res.y ? 0.98 : 1.15;',
    '  vec2 q = p / vec2(u_ia, 1.0) + 0.5;',
    '  vec4 base = texture2D(u_tex, vec2(m(q.x), m(q.y)));',
    '  vec2 q2 = p / vec2(u_ia2, 1.0) + 0.5;',
    '  vec4 col = texture2D(u_tex2, vec2(m(q2.x), m(q2.y)));',
    '  vec2 a = uv * vec2(u_res.x / u_res.y, 1.0);',
    '  vec2 warp = vec2(fbm(a * 3.0 + vec2(u_t * 0.35, -u_t * 0.25)), fbm(a * 3.0 + vec2(-u_t * 0.3, u_t * 0.4) + 5.2)) - 0.5;',
    '  float k = texture2D(u_mask, uv + warp * 0.075).r;',
    '  float edge = fbm(a * 5.0 + vec2(u_t * 0.3, u_t * 0.7)) - 0.5;',
    '  float rev = u_has2 * smoothstep(0.30, 0.36, k + edge * 0.42);',
    '  gl_FragColor = mix(base, col, rev);',
    '}'
  ].join('\n');
  function mk(type, s) {
    var sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }
  var v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  var pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uRes = gl.getUniformLocation(pr, 'u_res'), uT = gl.getUniformLocation(pr, 'u_t'), uIa = gl.getUniformLocation(pr, 'u_ia');
  var uMouse = gl.getUniformLocation(pr, 'u_mouse'), uStr = gl.getUniformLocation(pr, 'u_str');
  var uIa2 = gl.getUniformLocation(pr, 'u_ia2'), uHas2 = gl.getUniformLocation(pr, 'u_has2');
  gl.uniform1i(gl.getUniformLocation(pr, 'u_tex'), 0);
  gl.uniform1i(gl.getUniformLocation(pr, 'u_tex2'), 1);
  gl.uniform1i(gl.getUniformLocation(pr, 'u_mask'), 2);
  gl.uniform1f(uHas2, 0);
  function mkTex(unit) {
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  // reveal mask: soft brush strokes that fade quickly
  var mask = document.createElement('canvas'); mask.width = 256; mask.height = 160;
  var mctx = mask.getContext('2d'); mctx.fillStyle = '#000'; mctx.fillRect(0, 0, mask.width, mask.height);
  var maskTex = mkTex(2), maskLife = 0, maskDirty = true;
  function uploadMask() {
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }
  var lastPaint = null;
  function dab(x, y, r) {
    var g = mctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.6, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(x, y, r, 0, Math.PI * 2); mctx.fill();
  }
  // a continuous, speed-sensitive stroke: faster moves draw a thinner, longer trail
  function paint(fx, fy) {
    var x = fx * mask.width, y = fy * mask.height, now = performance.now();
    var base = mask.height * 0.13;
    mctx.globalCompositeOperation = 'lighter';
    if (lastPaint && now - lastPaint.t < 120) {
      var dx = x - lastPaint.x, dy = y - lastPaint.y, d = Math.hypot(dx, dy);
      var r = base * Math.max(0.55, 1.15 - d / (mask.height * 0.35));
      var steps = Math.min(24, Math.ceil(d / (r * 0.35)));
      for (var i = 1; i <= steps; i++) dab(lastPaint.x + dx * i / steps, lastPaint.y + dy * i / steps, r);
    } else { dab(x, y, base); }
    mctx.globalCompositeOperation = 'source-over';
    lastPaint = { x: x, y: y, t: now };
    maskLife = 110; maskDirty = true;
  }
  function fadeMask() {
    if (maskLife <= 0) return;
    mctx.globalCompositeOperation = 'source-over'; mctx.fillStyle = 'rgba(0,0,0,0.04)';
    mctx.fillRect(0, 0, mask.width, mask.height);
    maskLife--; maskDirty = true;
    if (maskLife === 0) { mctx.fillStyle = '#000'; mctx.fillRect(0, 0, mask.width, mask.height); }
  }
  uploadMask();
  var img2 = new Image();
  img2.onload = function () {
    mkTex(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img2);
    gl.uniform1f(uIa2, img2.width / img2.height); gl.uniform1f(uHas2, 1);
  };
  img2.src = 'assets/face-color.jpg';
  var mouse = { x: 0, y: 0 }, last = null, strength = 0, target = 0, running = false, start = performance.now();
  function draw() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uT, (performance.now() - start) / 1000);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uStr, strength);
    if (maskDirty) { uploadMask(); maskDirty = false; }
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  function loop() {
    strength += (target - strength) * 0.18;
    target *= 0.92;
    fadeMask();
    draw();
    if (strength > 0.002 || target > 0.002 || maskLife > 0) requestAnimationFrame(loop);
    else { strength = 0; target = 0; draw(); running = false; }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }
  var img = new Image();
  img.onload = function () {
    mkTex(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.uniform1f(uIa, img.width / img.height);
    draw();
    c.style.opacity = '1';
    window.addEventListener('resize', function () { if (!running) draw(); });
    if (window.ResizeObserver) new ResizeObserver(function () { if (!running) draw(); }).observe(c);
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (reduce || !hero) return;
    hero.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      mouse.x = ((e.clientX - r.left) / r.width - 0.5) * (r.width / r.height);
      mouse.y = (e.clientY - r.top) / r.height - 0.5;
      if (last) {
        var dist = Math.hypot(e.clientX - last.x, e.clientY - last.y);
        target = Math.min(1, target + dist / 140);
      }
      last = { x: e.clientX, y: e.clientY };
      paint((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      kick();
    });
    hero.addEventListener('pointerleave', function () { last = null; });
    // touch: let a finger reveal the color as it swipes, without blocking scroll
    function touchPaint(e) {
      var r = c.getBoundingClientRect(), t0 = e.touches && e.touches[0];
      if (!t0 || !r.width || !r.height) return;
      paint((t0.clientX - r.left) / r.width, (t0.clientY - r.top) / r.height);
      kick();
    }
    hero.addEventListener('touchstart', touchPaint, { passive: true });
    hero.addEventListener('touchmove', touchPaint, { passive: true });
  };
  img.src = src.getAttribute('src');
})();
