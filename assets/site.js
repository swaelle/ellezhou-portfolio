(function () {
  var nav = document.getElementById('topnav');
  var shownBy = 'top', mouseTop = false, lastY = window.scrollY, lastT = performance.now();
  function showNav(on, by) {
    if (on) shownBy = by || 'scroll';
    if (nav) nav.style.transform = on ? 'translateY(0)' : 'translateY(-100%)';
  }
  window.addEventListener('scroll', function () {
    var y = window.scrollY, now = performance.now();
    var dy = y - lastY, dt = Math.max(now - lastT, 1);
    if (y <= 10) showNav(true, 'top');
    else if (dy > 4 && !mouseTop) showNav(false);
    else if (dy < 0 && (-dy / dt) > 0.9) showNav(true, 'scroll');
    lastY = y; lastT = now;
  }, { passive: true });

  var mq = function (q) { try { return window.matchMedia(q).matches; } catch (e) { return false; } };
  var trailOn = !mq('(hover: none)') && !mq('(prefers-reduced-motion: reduce)');
  var dots = [0, 1, 2, 3].map(function (i) { return document.getElementById('trail' + i); });
  var pos = dots.map(function () { return { x: -100, y: -100 }; });
  var target = { x: -100, y: -100 }, seen = false, visible = false;

  document.addEventListener('mousemove', function (e) {
    if (e.clientY < 72) {
      if (!mouseTop) { mouseTop = true; showNav(true, 'mouse'); }
    } else if (mouseTop) {
      mouseTop = false;
      if (shownBy === 'mouse' && window.scrollY > 10) showNav(false);
    }
    if (!trailOn) return;
    target.x = e.clientX; target.y = e.clientY;
    if (!seen) { seen = true; pos.forEach(function (p) { p.x = e.clientX; p.y = e.clientY; }); }
    visible = true;
  });
  document.documentElement.addEventListener('mouseleave', function () { visible = false; });

  if (!trailOn || !dots[0]) return;
  (function tick() {
    pos[0].x += (target.x - pos[0].x) * 0.5; pos[0].y += (target.y - pos[0].y) * 0.5;
    for (var i = 1; i < pos.length; i++) {
      pos[i].x += (pos[i - 1].x - pos[i].x) * 0.32;
      pos[i].y += (pos[i - 1].y - pos[i].y) * 0.32;
    }
    for (var j = 0; j < dots.length; j++) {
      if (!dots[j]) continue;
      dots[j].style.transform = 'translate3d(' + pos[j].x + 'px,' + pos[j].y + 'px,0)';
      dots[j].style.opacity = visible ? '1' : '0';
    }
    requestAnimationFrame(tick);
  })();
})();

// Lightbox: tap or click a project image to view it large
(function () {
  var imgs = [].slice.call(document.querySelectorAll('figure img'));
  if (!imgs.length) return;
  var css = document.createElement('style');
  css.textContent =
    'figure img{cursor:zoom-in}' +
    '#lb{position:fixed;inset:0;z-index:10000;background:#0A0A0A;display:none;flex-direction:column;color:#FFFFFF;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif}' +
    '#lb.on{display:flex}' +
    '#lb-scroll{flex:1;min-height:0;overflow:auto;display:flex;-webkit-overflow-scrolling:touch}' +
    '#lb-img{display:block;margin:auto;max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in;user-select:none}' +
    '#lb.zoom #lb-img{max-width:none;max-height:none;width:200%;cursor:zoom-out}' +
    '@media (min-width:900px){#lb.zoom #lb-img{width:auto}}' +
    '#lb-bar{display:flex;align-items:center;gap:12px;padding:10px clamp(12px,3vw,24px);font-size:14px;font-weight:300}' +
    '#lb-cap{flex:1;min-width:0;color:#D8D8D8}' +
    '#lb button{background:none;border:1px solid rgba(255,255,255,.4);color:#FFFFFF;border-radius:999px;min-width:44px;min-height:44px;font-size:18px;cursor:pointer;font-family:inherit}' +
    '#lb button:focus-visible{outline:2px solid #FFFFFF;outline-offset:2px}';
  document.head.appendChild(css);
  var lb = document.createElement('div');
  lb.id = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image viewer');
  lb.innerHTML = '<div id="lb-scroll"><img id="lb-img" alt=""></div>' +
    '<div id="lb-bar"><button type="button" id="lb-prev" aria-label="Previous image">←</button><button type="button" id="lb-next" aria-label="Next image">→</button>' +
    '<span id="lb-cap"></span><button type="button" id="lb-close" aria-label="Close">✕</button></div>';
  document.body.appendChild(lb);
  var big = lb.querySelector('#lb-img'), cap = lb.querySelector('#lb-cap'), scroller = lb.querySelector('#lb-scroll');
  var cur = 0, opener = null, prevOverflow = '';
  function show(i) {
    cur = (i + imgs.length) % imgs.length;
    var s = imgs[cur];
    lb.classList.remove('zoom');
    big.src = s.currentSrc || s.src; big.alt = s.alt || '';
    var fc = s.closest('figure') && s.closest('figure').querySelector('figcaption');
    cap.textContent = fc ? fc.textContent : '';
  }
  function open(i) {
    opener = document.activeElement; show(i);
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    lb.classList.add('on'); lb.querySelector('#lb-close').focus();
  }
  function close() {
    lb.classList.remove('on', 'zoom'); big.removeAttribute('src');
    document.documentElement.style.overflow = prevOverflow;
    if (opener && opener.focus) opener.focus();
  }
  imgs.forEach(function (im, i) {
    im.setAttribute('tabindex', '0'); im.setAttribute('role', 'button');
    im.setAttribute('aria-label', 'View larger: ' + (im.alt || 'image'));
    im.addEventListener('click', function () { open(i); });
    im.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
  });
  big.addEventListener('click', function (e) {
    e.stopPropagation();
    var r = big.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    lb.classList.toggle('zoom');
    if (lb.classList.contains('zoom')) {
      scroller.scrollLeft = fx * scroller.scrollWidth - scroller.clientWidth / 2;
      scroller.scrollTop = fy * scroller.scrollHeight - scroller.clientHeight / 2;
    }
  });
  scroller.addEventListener('click', function (e) { if (e.target === scroller) close(); });
  lb.querySelector('#lb-close').addEventListener('click', close);
  lb.querySelector('#lb-prev').addEventListener('click', function () { show(cur - 1); });
  lb.querySelector('#lb-next').addEventListener('click', function () { show(cur + 1); });
  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('on')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(cur - 1);
    else if (e.key === 'ArrowRight') show(cur + 1);
  });
  var sx = null;
  scroller.addEventListener('touchstart', function (e) { sx = (!lb.classList.contains('zoom') && e.touches.length === 1) ? e.touches[0].clientX : null; }, { passive: true });
  scroller.addEventListener('touchend', function (e) {
    if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
