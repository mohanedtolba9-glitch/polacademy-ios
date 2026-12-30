/* مشغّل التمرين — مجسم 3D (Three.js) مع fallback لرسم SVG، مؤقت، مجموعات، راحة، ملخص */
(function () {
  'use strict';
  var AN = window.PA_ANIM;

  var root = null, S = null, ticker = null, rig = null, threeHost = null, lastType = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function parseItem(it) {
    var d = it.detail || '';
    var sets = 1, amount = 0, unit = '';
    var m = d.match(/(\d+)\s*(?:مجموعات?|مرات?|جولات?)\s*[×x]\s*(\d+)\s*(ثانية|ثواني|دقيقة|دقايق|دقيقتين)?/);
    if (m) { sets = +m[1]; amount = +m[2]; unit = m[3] || ''; }
    else {
      var m2 = d.match(/[×x]\s*(\d+)/);
      if (m2) amount = +m2[1];
      var m3 = d.match(/(\d+)\s*(ثانية|ثواني|دقيقة|دقايق)/);
      if (m3) { amount = +m3[1]; unit = m3[2]; }
    }
    if (!amount && it.target) amount = it.target;
    var isTime = /ثانية|ثواني|دقيقة|دقايق/.test(unit) || /ثانية|ثواني|دقيقة|دقايق/.test(d) ||
      it.type === 'run' || it.type === 'plank';
    if (isTime && !amount) amount = 30;
    if (isTime && /دقيق/.test(unit || d) && amount <= 5 && !/ثانية/.test(unit)) amount = amount * 60;
    return { name: it.name, detail: it.detail, type: it.type, key: it.key || null,
      sets: Math.max(1, Math.min(10, sets)), amount: Math.max(1, amount || 10), isTime: isTime };
  }

  function buildSteps(items) {
    return items.map(function (it) {
      var t = AN.typeFor(it.name, it.detail);
      return parseItem({ name: it.name, detail: it.detail, key: it.key, target: it.target, type: t });
    }).filter(function (s) { return s.name; });
  }

  function fmt(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function cur() { return S.steps[S.i]; }

  function open(items, dateStr, title) {
    var steps = buildSteps(items);
    if (!steps.length) return;
    S = { dateStr: dateStr, title: title, steps: steps, i: 0, set: 1,
      remaining: steps[0].amount, phase: 'work', running: false, elapsed: 0, restLeft: 0,
      log: [], speed: 1 };

    if (!root) {
      root = document.createElement('div');
      root.className = 'player';
      root.id = 'player';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      document.body.appendChild(root);
    }
    if (!document.getElementById('plTop')) {
      root.innerHTML = '<div id="plTop"></div>' +
        '<div id="pl3dWrap"><div class="pl-3d" id="pl3d"></div></div>' +
        '<div id="plStage"></div><div id="plMid"></div><div id="plActions"></div>';
    }
    if (!threeHost) threeHost = document.getElementById('pl3d');
    root.classList.add('open');
    document.body.classList.add('player-open');
    render();
    startTicker();
  }

  function close() {
    if (root) root.classList.remove('open');
    document.body.classList.remove('player-open');
    stopTicker();
    if (rig) { rig.running = false; }
    S = null;
  }

  function startTicker() {
    stopTicker();
    ticker = setInterval(function () {
      if (!S) return;
      S.elapsed++;
      if (S.phase === 'rest') {
        S.restLeft--;
        if (S.restLeft <= 0) { S.phase = 'work'; S.running = false; S.remaining = cur().amount; }
        render();
        return;
      }
      if (S.phase === 'work' && S.running && cur().isTime) {
        S.remaining--;
        if (S.remaining <= 0) { S.running = false; completeSet(); return; }
        render();
      }
    }, 1000);
  }

  function stopTicker() { if (ticker) clearInterval(ticker); ticker = null; }

  function completeSet() {
    var c = cur();
    if (S.set < c.sets) {
      S.set++;
      S.phase = 'rest';
      S.restLeft = c.isTime ? 30 : 45;
      render();
      return;
    }
    S.log.push({ name: c.name, key: c.key, type: c.type,
      reps: c.isTime ? 0 : c.amount * c.sets, seconds: c.isTime ? c.amount * c.sets : 0, sets: c.sets });
    if (S.i + 1 >= S.steps.length) {
      S.phase = 'done';
      S.running = false;
      stopTicker();
      if (rig) rig.running = false;
      if (window.PA_APP && window.PA_APP.logSession) window.PA_APP.logSession(S.dateStr, S.log, S.elapsed);
      render();
      return;
    }
    S.i++;
    S.set = 1;
    S.phase = 'work';
    S.running = false;
    S.remaining = cur().amount;
    render();
  }

  function skipRest() {
    S.phase = 'work';
    S.restLeft = 0;
    S.remaining = cur().amount;
    render();
  }

  /* ---------- 3D stage ---------- */
  function ensureStage() {
    var stage = document.getElementById('plStage');
    if (!stage) return;
    var c = cur();
    var use3d = !!(window.PA_RIG3D && window.PA_RIG3D.webglOK() && (!window.PA_RIG3D.supports || window.PA_RIG3D.supports(c.type)));
    if (use3d) {
      var live = rig && threeHost && threeHost.querySelector('.rig-canvas');
      if (!live) {
        rig = window.PA_RIG3D.mount(threeHost);
        lastType = null;
      }
      if (rig) {
        if (!rig._hooked) { rig._hooked = 1; rig.onReady = function () { render(); }; }
        if (rig.setType && lastType !== c.type) { rig.setType(c.type); lastType = c.type; }
        if (rig.setSpeed) rig.setSpeed(S.speed);
        rig.running = !rig.unsupported;
      }
    } else if (rig) {
      rig.running = false;
    }
  }

  function render() {
    if (!S || !root) return;
    var c = S.i < S.steps.length ? cur() : null;
    var pct = ((S.i + (S.phase === 'done' ? 1 : 0)) / S.steps.length) * 100;

    document.getElementById('plTop').innerHTML =
      '<div class="pl-top">' +
        '<button class="pl-x" data-pl="close" aria-label="إغلاق">✕</button>' +
        '<div class="pl-head-text"><b>' + esc(S.title) + '</b>' +
        '<small>' + (S.phase === 'done' ? 'خلصت' : 'تمرين ' + (S.i + 1) + ' من ' + S.steps.length) + '</small></div>' +
        '<span class="pl-timer">' + fmt(S.elapsed) + '</span>' +
      '</div>' +
      '<div class="pl-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div>';

    var stage = document.getElementById('plStage');
    var mid = document.getElementById('plMid');
    var actions = document.getElementById('plActions');

    var wrapEl = document.getElementById('pl3dWrap');
    if (wrapEl) wrapEl.style.display = 'none';

    if (S.phase === 'done') {
      stage.innerHTML = '';
      mid.innerHTML = '';
      var totalReps = {};
      S.log.forEach(function (l) { if (l.key && l.reps) totalReps[l.key] = (totalReps[l.key] || 0) + l.reps; });
      var lines = S.log.map(function (l) {
        var amount = l.reps ? l.reps + ' عدة' : (l.seconds ? fmt(l.seconds) : '—');
        return '<div class="pl-sum-row"><span>' + esc(l.name) + '</span><b>' + amount + '</b></div>';
      }).join('');
      actions.innerHTML = '<div class="pl-done">' +
        '<div class="pl-check">✓</div><h2>خلصت الجلسة</h2>' +
        '<div class="pl-sum">' + lines + '</div>' +
        '<div class="pl-sum-row"><span>وقت التمرين</span><b>' + fmt(S.elapsed) + '</b></div>' +
        '<button class="btn pl-main" data-pl="close">تمام</button></div>';
      bind();
      return;
    }

    if (S.phase === 'rest') {
      stage.innerHTML = '';
      mid.innerHTML = '';
      actions.innerHTML = '<div class="pl-rest">' +
        '<div class="pl-rest-num">' + S.restLeft + '</div>' +
        '<div class="pl-rest-label">راحة</div>' +
        '<div class="pl-rest-next">التالي: ' + esc(c.name) + ' — المجموعة ' + S.set + ' من ' + c.sets + '</div>' +
        '<button class="btn pl-main" data-pl="skip">تخطّى الراحة</button></div>';
      if (rig) rig.running = false;
      bind();
      return;
    }

    var g = (window.PA_GUIDE || {})[c.type] || null;
    var guideHtml = g ? '<details class="pl-guide"><summary>إزاي تعمله صح</summary>' +
      '<div class="pl-g-poster"><img src="img/ex/' + c.type + '.jpg" alt="' + esc(c.name) + '" loading="lazy"></div>' +
      '<ol class="pl-g-steps">' + g.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<div class="pl-g-block"><b>أخطاء شائعة</b><ul>' + g.mistakes.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="pl-g-block"><b>العضلات المستهدفة</b><span>' + esc(g.muscles.join(' · ')) + '</span></div>' +
      '<div class="pl-g-block"><b>لو مش قادر</b><span>' + esc(g.easier) + '</span></div>' +
      '<div class="pl-g-note">' + esc((window.PA_GUIDE || {}).note || '') + '</div></details>' : '';

    if (wrapEl) wrapEl.style.display = '';
    stage.innerHTML = '<div class="pl-name">' + esc(c.name) + '</div>' +
      '<div class="pl-detail">' + esc(c.detail) + '</div>' +
      '<div class="pl-controls">' +
        '<button class="pl-chip" data-pl="side">شوف من الجنب</button>' +
        '<button class="pl-chip" data-pl="speed">سرعة ' + (S.speed === 1 ? '1x' : '0.5x') + '</button>' +
      '</div>';
    ensureStage();
    var wrap = document.getElementById('pl3dWrap');
    var rigLive = !!(rig && !rig.unsupported);
    if (wrap) wrap.style.display = rigLive ? '' : 'none';
    if (!rigLive && !document.querySelector('.pl-anim')) {
      var svgHost = document.createElement('div');
      svgHost.className = 'pl-anim';
      svgHost.innerHTML = AN.svg(c.type, 'pl-an');
      stage.insertBefore(svgHost, stage.firstChild);
    }
    stage.insertAdjacentHTML('beforeend', guideHtml);

    var amountHtml = c.isTime
      ? '<div class="pl-num">' + fmt(Math.max(0, S.remaining)) + '</div><div class="pl-unit">الوقت المتبقي</div>'
      : '<div class="pl-num">' + c.amount + '</div><div class="pl-unit">' + (c.type === 'run' ? 'دقيقة/عدة' : 'عدة في المجموعة') + '</div>';

    var setsDots = '';
    for (var k = 1; k <= c.sets; k++) setsDots += '<i class="' + (k < S.set ? 'on' : (k === S.set ? 'now' : '')) + '"></i>';

    mid.innerHTML = amountHtml +
      '<div class="pl-sets"><span>المجموعة ' + S.set + ' من ' + c.sets + '</span><div class="pl-dots">' + setsDots + '</div></div>';

    actions.innerHTML = '<div class="pl-actions">' +
      (c.isTime
        ? '<button class="btn pl-main" data-pl="' + (S.running ? 'pause' : 'run') + '">' + (S.running ? 'إيقاف مؤقت' : 'ابدأ') + '</button>'
        : '<button class="btn pl-main" data-pl="set-done">خلصت المجموعة</button>') +
      '<button class="btn ghost pl-sub" data-pl="' + (c.isTime ? 'set-done' : 'rest') + '">' +
      (c.isTime ? 'خلّصت' : 'راحة') + '</button></div>';

    bind();
  }

  function bind() {
    root.querySelectorAll('[data-pl]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-pl');
        if (a === 'close') { close(); return; }
        if (a === 'skip') { skipRest(); return; }
        if (a === 'run') { S.running = true; render(); return; }
        if (a === 'pause') { S.running = false; render(); return; }
        if (a === 'set-done') { S.running = false; completeSet(); return; }
        if (a === 'side') { if (rig && rig.sideView) rig.sideView(); return; }
        if (a === 'speed') {
          S.speed = S.speed === 1 ? 0.5 : 1;
          if (rig && rig.setSpeed) rig.setSpeed(S.speed);
          render();
          return;
        }
        if (a === 'rest') {
          if (S.set < cur().sets) { S.set++; S.phase = 'rest'; S.restLeft = cur().isTime ? 30 : 45; }
          else { S.running = false; completeSet(); }
          render();
          return;
        }
      });
    });
  }

  window.PA_PLAYER = { start: open, close: close };
})();
