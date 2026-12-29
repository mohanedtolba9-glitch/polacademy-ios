(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function prefersReduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function animateNum(node, to) {
    if (!node) return;
    var from = parseInt(node.getAttribute('data-v') || '0', 10);
    if (isNaN(from)) from = 0;
    node.setAttribute('data-v', to);
    if (from === to || prefersReduced()) { node.textContent = to; return; }
    var start = 0;
    var dur = 620;
    function ease(k) { return 1 - Math.pow(1 - k, 3); }
    function step(t) {
      if (!start) start = t;
      var k = Math.min(1, (t - start) / dur);
      node.textContent = Math.round(from + (to - from) * ease(k));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function sectionHead(num, title) {
    return '<div class="sec-head"><span class="sec-num">' + num + '</span>' +
      '<span class="sec-title">' + esc(title) + '</span><span class="sec-line"></span></div>';
  }
  function attachRipple() {
    document.addEventListener('pointerdown', function (e) {
      if (prefersReduced()) return;
      var t = e.target.closest ? e.target.closest('.btn, .linkcard, .stepper button') : null;
      if (!t) return;
      var r = t.getBoundingClientRect();
      var size = Math.max(r.width, r.height) * 1.7;
      var s = document.createElement('span');
      s.className = 'ripple';
      s.style.width = s.style.height = size + 'px';
      s.style.left = (e.clientX - r.left - size / 2) + 'px';
      s.style.top = (e.clientY - r.top - size / 2) + 'px';
      t.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 500);
    }, { passive: true });
  }
  function attachParallax() {
    var heroEl = document.querySelector('.hero');
    if (!heroEl) return;
    var pending = false;
    window.addEventListener('scroll', function () {
      var active = document.querySelector('.view.is-active');
      if (prefersReduced() || (active && active.id !== 'v-home') || pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        var y = Math.min(window.scrollY || 0, 260);
        heroEl.style.transform = 'translate3d(0,' + (y * 0.14).toFixed(1) + 'px,0)';
      });
    }, { passive: true });
  }
  function setNetBar(offline) {
    var bar = el('netbar');
    if (!bar) return;
    if (offline) bar.classList.add('show');
    else bar.classList.remove('show');
  }
  function initNetBar() {
    window.addEventListener('offline', function () { setNetBar(true); });
    window.addEventListener('online', function () { setNetBar(false); App.refreshNews(); });
    if (navigator.onLine === false) setNetBar(true);
  }

  Object.assign(App, {animateNum: animateNum, attachParallax: attachParallax, attachRipple: attachRipple, el: el, esc: esc, initNetBar: initNetBar, prefersReduced: prefersReduced, sectionHead: sectionHead, setNetBar: setNetBar});
})();
