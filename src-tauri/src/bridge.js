(function () {
  'use strict';
  if (window.__folioBridge) return;
  window.__folioBridge = 1;

  function send(o) {
    o.folio = 1;
    try { window.parent.postMessage(o, '*'); } catch (e) {}
  }

  function metrics() {
    var de = document.documentElement;
    var body = document.body;
    var y = window.scrollY || de.scrollTop || (body ? body.scrollTop : 0) || 0;
    var x = window.scrollX || de.scrollLeft || (body ? body.scrollLeft : 0) || 0;
    var h = Math.max(de.scrollHeight, body ? body.scrollHeight : 0);
    var w = Math.max(de.scrollWidth, body ? body.scrollWidth : 0);
    var vh = window.innerHeight || 0;
    var vw = window.innerWidth || 0;
    return {
      t: 'm', y: y, x: x,
      maxY: Math.max(0, h - vh),
      maxX: Math.max(0, w - vw),
      h: h, w: w
    };
  }

  var pending = false;
  function report() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      send(metrics());
    });
  }
  window.report = report;

  window.addEventListener('scroll', report, { passive: true });
  window.addEventListener('resize', report, { passive: true });

  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { report(); });
    ro.observe(document.documentElement);
    if (document.body) ro.observe(document.body);
  }

  document.addEventListener('DOMContentLoaded', report);
  window.addEventListener('load', function () {
    report();
    setTimeout(report, 80);
    setTimeout(report, 500);
    setTimeout(report, 1500);
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { report(); });
  }
  setTimeout(function () { send({ t: 'ready' }); }, 0);
  send({ t: 'ready' });

  // Forward wheel deltas only when this document can no longer scroll in
  // that direction — the shell decides whether that means "turn the page"
  // (flip mode) or "scroll the stack" (continuous mode).
  window.addEventListener('wheel', function (e) {
    var de = document.documentElement;
    var maxY = Math.max(0, de.scrollHeight - window.innerHeight);
    var maxX = Math.max(0, de.scrollWidth - window.innerWidth);
    var dy = e.deltaY, dx = e.deltaX;
    if (e.deltaMode === 1) { dy *= 16; dx *= 16; }
    else if (e.deltaMode === 2) { dy *= window.innerHeight; dx *= window.innerWidth; }

    if (Math.abs(dy) >= Math.abs(dx)) {
      if (dy > 0 && window.scrollY >= maxY - 1) send({ t: 'w', dir: 1, dx: dx, dy: dy });
      else if (dy < 0 && window.scrollY <= 1) send({ t: 'w', dir: -1, dx: dx, dy: dy });
    } else {
      if (dx > 0 && window.scrollX >= maxX - 1) send({ t: 'w', dir: 1, dx: dx, dy: dy });
      else if (dx < 0 && window.scrollX <= 1) send({ t: 'w', dir: -1, dx: dx, dy: dy });
    }
  }, { passive: true });

  // Escape reaches the shell too (exit present mode / close overlays) when
  // focus sits inside this document. The page keeps its own Escape handling.
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') send({ t: 'esc' });
  });

  document.addEventListener('click', function (e) {
    var node = e.target;
    var a = node && node.closest ? node.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^(https?:|mailto:)/i.test(href)) {
      e.preventDefault();
      send({ t: 'link', href: href });
    }
  }, true);

  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    var d = e.data;
    if (!d || d.folioCmd !== 1) return;
    if (d.cmd === 'scrollTo') {
      window.scrollTo({ top: d.y || 0, left: d.x || 0, behavior: 'auto' });
      report();
    } else if (d.cmd === 'ping') {
      report();
    }
  });
})();
