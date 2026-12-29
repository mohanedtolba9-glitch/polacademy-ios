(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};
  /* ---------------- nav ---------------- */
  var ORDER = ['home', 'fit', 'day', 'req', 'news', 'about'];
  var currentView = 'home';

  function go(view) {
    if (view === currentView) { window.scrollTo({ top: 0, behavior: App.prefersReduced() ? 'auto' : 'smooth' }); return; }
    var fromIdx = ORDER.indexOf(currentView);
    var toIdx = ORDER.indexOf(view);

    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.remove('is-active', 'enter-left', 'enter-right');
    });
    var v = App.el('v-' + view);
    if (v) {
      v.classList.add('is-active');
      v.classList.add(toIdx >= fromIdx ? 'enter-left' : 'enter-right');
      setTimeout(function () { v.classList.remove('enter-left', 'enter-right'); }, 260);
    }
    currentView = view;

    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('is-active', t.getAttribute('data-view') === view);
    });
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { go(t.getAttribute('data-view')); });
  });
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { go(b.getAttribute('data-go')); });
  });

  /* ---------------- تحديث التطبيق ---------------- */
  function setUpdStatus(txt, color) {
    var elx = App.el('updStatus');
    if (!elx) return;
    elx.textContent = txt || '';
    elx.style.color = color || '';
  }

  function initUpdate() {
    var v = A.VERSION || { version: '—', build: '' };
    var line = App.el('verLine');
    if (line) line.textContent = 'نسخة ' + v.version + ' · بناء ' + v.build;

    var btn = App.el('btnUpdate');
    if (!btn) return;

    btn.addEventListener('click', function () {
      btn.disabled = true;
      setUpdStatus('بيدور على تحديث…', 'var(--gold-lite)');

      var hasSW = ('serviceWorker' in navigator);

      Promise.resolve()
        .then(function () {
          return fetch('data.js?t=' + Date.now(), { cache: 'no-store' })
            .then(function (r) { return r.text(); })
            .then(function (txt) {
              var m = txt.match(/build:\s*'([^']+)'/);
              return m ? { build: m[1] } : null;
            })
            .catch(function () { return null; });
        })
        .then(function (remote) {
          var hasNew = !!(remote && remote.build && remote.build !== v.build);
          var p2 = hasSW
            ? navigator.serviceWorker.getRegistration().then(function (reg) {
                if (!reg) return null;
                return reg.update().then(function () {
                  if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                  return reg;
                }).catch(function () { return reg; });
              }).catch(function () { return null; })
            : Promise.resolve(null);
          return p2.then(function () { return hasNew; });
        })
        .then(function (hasNew) {
          var clear = ('caches' in window)
            ? caches.keys().then(function (ks) {
                return Promise.all(ks.map(function (k) { return caches.delete(k); }));
              }).catch(function () {})
            : Promise.resolve();
          return clear.then(function () { return hasNew; });
        })
        .then(function (hasNew) {
          if (!hasSW) {
            setUpdStatus('انت على نسخة التطبيق المثبتة — التحديث بييجي مع نسخة جديدة من الملف.', 'var(--muted)');
            btn.disabled = false;
            return;
          }
          if (hasNew) {
            setUpdStatus('فيه نسخة جديدة واتحدثت — بيعيد التحميل…', 'var(--gold-lite)');
            setTimeout(function () {
              location.replace(location.pathname + '?u=' + Date.now());
            }, 900);
          } else {
            setUpdStatus('التطبيق محدّث ✔', '#8fd9c0');
            btn.disabled = false;
          }
        })
        .catch(function () {
          setUpdStatus('مش قادر أتأكد من التحديث دلوقتي. جرّب تاني.', '#e8a0a0');
          btn.disabled = false;
        });
    });
  }

  /* ---------------- boot ---------------- */
  function renderAll() {
    App.renderHome();
    App.renderFit();
  }

  function bootStep(name, fn) {
    try { fn(); } catch (e) {
      (window.__bootErrors = window.__bootErrors || []).push(name + ': ' + (e && e.message));
      if (window.console && console.error) console.error('boot ' + name, e);
    }
  }

  bootStep('load', function () { App.load(); });
  bootStep('home', function () { renderAll(); });
  bootStep('netbar', function () { App.initNetBar(); });
  bootStep('gym', function () { App.renderGym(); });
  bootStep('day', function () { App.renderDay(); });
  bootStep('news', function () { App.renderNews(); });
  bootStep('guide', function () { App.renderReq(); });
  bootStep('about', function () { App.renderAbout(); });
  bootStep('reminder', function () { App.scheduleReminder(); });
  bootStep('update', function () { initUpdate(); });
  bootStep('ripple', function () { App.attachRipple(); });
  bootStep('parallax', function () { App.attachParallax(); });
  bootStep('topmeta', function () {
    var now = new Date();
    App.el('topMeta').textContent = A.DAYS[App.todayIdx()] + ' ' + now.getDate() + '/' + (now.getMonth() + 1);
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  Object.assign(App, {go: go, initUpdate: initUpdate, renderAll: renderAll, setUpdStatus: setUpdStatus});
})();
