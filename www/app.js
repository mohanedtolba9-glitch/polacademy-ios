(function () {
  'use strict';

  var A = window.PA;
  var LS = 'pa_state_v1';
  var STEP = { pushup: 5, situp: 5, pullup: 1, run: 1, squat: 5 };

  /* ---------------- state ---------------- */
  var state = { done: {}, counts: {}, gym: {}, log: {}, badges: {}, msgUsed: {}, msgToday: null,
    settings: { reminder: false, time: '22:00' } };

  function load() {
    try {
      var raw = localStorage.getItem(LS);
      if (raw) {
        var s = JSON.parse(raw);
        state.done = s.done || {};
        state.counts = s.counts || {};
        state.gym = s.gym || {};
        state.log = s.log || {};
        state.badges = s.badges || {};
        state.msgUsed = s.msgUsed || {};
        state.msgToday = s.msgToday || null;
        state.settings = Object.assign(state.settings, s.settings || {});
      }
    } catch (e) { /* أول تشغيل */ }
  }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {}
  }

  /* ---------------- dates ---------------- */
  function ymd(d) {
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var day = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function parseYmd(s) {
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function todayIdx() { return (new Date().getDay() + 1) % 7; } // 0 = السبت
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }

  function currentPhase() {
    var t = ymd(new Date());
    for (var i = 0; i < A.PHASES.length; i++) {
      if (t >= A.PHASES[i].from && t <= A.PHASES[i].to) return A.PHASES[i];
    }
    return t < A.PHASES[0].from ? A.PHASES[0] : A.PHASES[A.PHASES.length - 1];
  }

  /* ---------------- helpers ---------------- */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function keyOf(kind, dateStr) { return kind + ':' + dateStr; }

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

  function sessionDone(kind, dateStr) { return !!state.done[keyOf(kind, dateStr)]; }
  function toggleSession(kind, dateStr) {
    var k = keyOf(kind, dateStr);
    if (state.done[k]) delete state.done[k]; else state.done[k] = true;
    save();
    renderAll();
  }

  function countsFor(dateStr) {
    if (!state.counts[dateStr]) state.counts[dateStr] = {};
    return state.counts[dateStr];
  }
  var lastBump = null;

  function bumpCount(dateStr, key, dir) {
    var c = countsFor(dateStr);
    var step = STEP[key] || 1;
    c[key] = Math.max(0, (c[key] || 0) + dir * step);
    save();
    lastBump = dateStr + '|' + key;
    renderAll();
    lastBump = null;
  }

  function totalSessions() {
    return Object.keys(state.done).filter(function (k) { return state.done[k]; }).length;
  }

  function weekStart(d) {
    // الأسبوع يبدأ السبت
    var idx = (d.getDay() + 1) % 7;
    return addDays(d, -idx);
  }
  function sessionsThisWeek() {
    var start = weekStart(new Date());
    var n = 0;
    for (var i = 0; i < 7; i++) {
      var ds = ymd(addDays(start, i));
      if (state.done['fit:' + ds] || state.done['gym:' + ds]) n++;
    }
    return n;
  }

  function streak() {
    var d = new Date();
    var n = 0, guard = 0;
    while (guard++ < 400) {
      var ds = ymd(d);
      var ph = phaseForDate(ds);
      var day = ph.week[(d.getDay() + 1) % 7];
      var did = state.done['fit:' + ds] || state.done['gym:' + ds];
      if (did) n++;
      else if (day && day.type === 'train') break;
      d = addDays(d, -1);
    }
    return n;
  }
  function phaseForDate(ds) {
    for (var i = 0; i < A.PHASES.length; i++) {
      if (ds >= A.PHASES[i].from && ds <= A.PHASES[i].to) return A.PHASES[i];
    }
    return ds < A.PHASES[0].from ? A.PHASES[0] : A.PHASES[A.PHASES.length - 1];
  }

  function weekTotals() {
    var start = weekStart(new Date());
    var out = { pushup: 0, situp: 0, pullup: 0, run: 0 };
    for (var i = 0; i < 7; i++) {
      var ds = ymd(addDays(start, i));
      var c = state.counts[ds] || {};
      Object.keys(out).forEach(function (k) { out[k] += (c[k] || 0); });
    }
    return out;
  }

  /* ---------------- render: home ---------------- */
  function daysLeft() {
    var start = parseYmd(A.ACADEMY.applicationStart);
    var now = new Date();
    return Math.max(0, daysBetween(new Date(now.getFullYear(), now.getMonth(), now.getDate()), start));
  }
  function journeyDay() {
    var s = parseYmd(A.PHASES[0].from);
    var n = new Date();
    return Math.max(1, daysBetween(new Date(s.getFullYear(), s.getMonth(), s.getDate()),
      new Date(n.getFullYear(), n.getMonth(), n.getDate())) + 1);
  }
  function phaseTargets(phase) {
    var t = { pushup: 0, situp: 0, pullup: 0, run: 0 };
    phase.week.forEach(function (d) {
      d.items.forEach(function (it) { if (it.key && t[it.key] != null) t[it.key] += (it.target || 0); });
    });
    return t;
  }
  function weekDoneAt(offsetWeeks) {
    var ws = addDays(weekStart(new Date()), offsetWeeks * 7);
    var t = { pushup: 0, situp: 0, pullup: 0, run: 0 };
    for (var i = 0; i < 7; i++) {
      var c = state.counts[ymd(addDays(ws, i))] || {};
      Object.keys(t).forEach(function (k) { t[k] += (c[k] || 0); });
    }
    return t;
  }
  function weekPct() {
    var ph = currentPhase();
    var trainDays = ph.week.filter(function (d) { return d.type === 'train'; }).length || 1;
    return Math.min(100, Math.round(sessionsThisWeek() / trainDays * 100));
  }
  function totalOf(key) {
    var n = 0;
    Object.keys(state.counts).forEach(function (ds) { n += (state.counts[ds][key] || 0); });
    return n;
  }
  function bestPushupSet() {
    var best = 0;
    Object.keys(state.log || {}).forEach(function (ds) {
      ((state.log[ds] || {}).items || []).forEach(function (l) {
        if (l.key === 'pushup' && l.reps > best) best = l.reps;
      });
    });
    return best;
  }
  function maxDailyPushup() {
    var best = 0;
    Object.keys(state.counts).forEach(function (ds) {
      best = Math.max(best, state.counts[ds].pushup || 0);
    });
    return best;
  }
  function missedYesterday() {
    if (!totalSessions()) return false;
    var y = ymd(addDays(new Date(), -1));
    return !state.done['fit:' + y] && !state.done['gym:' + y];
  }
  function brokeRecordToday() {
    var t = state.counts[ymd(new Date())] || {};
    var mine = t.pushup || 0;
    if (!mine) return false;
    var other = 0;
    Object.keys(state.counts).forEach(function (ds) {
      if (ds === ymd(new Date())) return;
      other = Math.max(other, state.counts[ds].pushup || 0);
    });
    return mine > other;
  }
  function fillMsg(t) {
    return t.replace(/\{name\}/g, 'هنودي')
      .replace(/\{days\}/g, daysLeft())
      .replace(/\{streak\}/g, streak())
      .replace(/\{pushup\}/g, bestPushupSet() || maxDailyPushup() || 0)
      .replace(/\{accepted\}/g, '2,469')
      .replace(/\{applied\}/g, '47,459');
  }
  function pickMessage() {
    var keys = [];
    var total = totalSessions();
    if (!total) keys.push('first');
    else if (total <= 2) keys.push('early');
    var st = streak();
    if (st >= 7) keys.push('streak7');
    else if (st >= 3) keys.push('streak3');
    if (missedYesterday()) keys.push('missed');
    if (brokeRecordToday()) keys.push('record');
    var left = daysLeft();
    if (left <= 7) keys.push('testday');
    else if (left <= 30) keys.push('last30');
    var prog = 100 - (left / 214) * 100;
    if (prog >= 45 && prog <= 62) keys.push('halfway');
    keys.push('general');

    var used = state.msgUsed || {};
    var pool = [];
    keys.forEach(function (k) {
      (A.MOTIVATION_V2[k] || []).forEach(function (m, i) { pool.push({ id: k + ':' + i, text: m }); });
    });
    var fresh = pool.filter(function (p) {
      var d = used[p.id];
      return !d || daysBetween(parseYmd(d), new Date()) >= 14;
    });
    var list = fresh.length ? fresh : pool;
    if (!list.length) return '';
    var pick = list[Math.floor(Math.random() * list.length)];
    used[pick.id] = ymd(new Date());
    Object.keys(used).forEach(function (k) {
      if (daysBetween(parseYmd(used[k]), new Date()) > 90) delete used[k];
    });
    state.msgUsed = used;
    save();
    return fillMsg(pick.text);
  }

  var BADGES = [
    { id: 'first', t: 'أول جلسة', d: 'جلسة واحدة مسجلة', icon: 'star', test: function () { return totalSessions() >= 1; } },
    { id: 's3', t: '3 أيام ورا بعض', d: 'سلسلة 3 أيام', icon: 'flame', test: function () { return streak() >= 3; } },
    { id: 's7', t: 'أسبوع كامل', d: 'سلسلة 7 أيام', icon: 'flame', test: function () { return streak() >= 7; } },
    { id: 'p10', t: '10 ضغط', d: '10 عدة في جلسة واحدة', icon: 'dumbbell', test: function () { return bestPushupSet() >= 10 || maxDailyPushup() >= 10; } },
    { id: 'p100', t: '100 ضغط', d: 'مجموع 100 ضغط', icon: 'dumbbell', test: function () { return totalOf('pushup') >= 100; } },
    { id: 'w100', t: 'أسبوع مكتمل', d: 'كل جلسات الأسبوع', icon: 'check', test: function () { return weekPct() >= 100; } },
    { id: 'sess5', t: '5 جلسات', d: '5 جلسات مسجلة', icon: 'star', test: function () { return totalSessions() >= 5; } },
    { id: 'pull20', t: '20 عقلة', d: 'مجموع 20 عقلة', icon: 'bar', test: function () { return totalOf('pullup') >= 20; } }
  ];

  var BICON = {
    star: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z"/>',
    flame: '<path d="M12 3s4 4.2 4 8a4 4 0 0 1-8 0c0-1.6.7-2.7.7-2.7S7 10.6 7 13a5 5 0 0 0 10 0c0-5-5-10-5-10z"/>',
    dumbbell: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    bar: '<path d="M5 6h14M9 6v12M15 6v12"/>'
  };

  function renderBadges() {
    var unlocked = state.badges || {};
    var got = 0;
    var html = BADGES.map(function (b) {
      var ok = false;
      try { ok = b.test(); } catch (e) { ok = false; }
      if (ok && !unlocked[b.id]) { unlocked[b.id] = ymd(new Date()); }
      if (ok) got++;
      return '<div class="badge' + (ok ? ' on' : '') + '">' +
        '<span class="badge-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
        'stroke-linecap="round" stroke-linejoin="round">' + (BICON[b.icon] || BICON.star) + '</svg></span>' +
        '<b>' + esc(b.t) + '</b><small>' + esc(b.d) + '</small></div>';
    }).join('');
    state.badges = unlocked;
    save();
    el('badgesCard').innerHTML = sectionHead('04', 'الشارات') +
      '<div class="item-detail" style="margin-bottom:10px">' + got + ' من ' + BADGES.length + ' — الشارات بتفتح لما تعمل الشرط فعلًا.</div>' +
      '<div class="badges">' + html + '</div>';
  }

  function renderProgress() {
    var ph = currentPhase();
    var target = phaseTargets(ph);
    var done = weekDoneAt(0);
    var prev = weekDoneAt(-1);
    var rows = [
      { k: 'pushup', n: 'ضغط' },
      { k: 'situp', n: 'بطن' },
      { k: 'pullup', n: 'عقلة' },
      { k: 'run', n: 'جري (دقايق/عدّات)' }
    ];
    var html = rows.map(function (r) {
      var t = target[r.k] || 0;
      var d = done[r.k] || 0;
      var p = t ? Math.min(100, Math.round(d / t * 100)) : 0;
      var diff = d - (prev[r.k] || 0);
      var cmp = diff === 0 ? '<span class="cmp flat">زي الأسبوع اللي فات</span>'
        : (diff > 0 ? '<span class="cmp up">+' + diff + ' عن الأسبوع اللي فات</span>'
                    : '<span class="cmp down">' + diff + ' عن الأسبوع اللي فات</span>');
      return '<div class="prow">' +
        '<div class="prow-top"><span>' + r.n + '</span><b>' + d + (t ? '<small>/' + t + '</small>' : '') + '</b></div>' +
        '<div class="bar"><i style="width:' + p + '%"></i></div>' +
        '<div class="prow-foot"><span>' + p + '% من هدف الأسبوع</span>' + cmp + '</div>' +
        '</div>';
    }).join('');
    el('progressCard').innerHTML = sectionHead('03', 'أرقامك') +
      '<div class="item-detail" style="margin-bottom:10px">هدف الأسبوع من خطة المرحلة الحالية.</div>' + html;
  }

  function renderHome() {
    var left = daysLeft();
    var pct = Math.max(0, Math.min(100, 100 - (left / 214) * 100));

    el('cdDays').textContent = left > 0 ? left : 0;
    el('cdSub').textContent = left > 0
      ? 'بيبدأ تقريبًا أول يوليو 2027 — التاريخ تقديري ومش رسمي'
      : 'الموعد التقديري وصل — راجع الإعلان الرسمي';
    el('cdBar').style.width = pct.toFixed(1) + '%';
    if (el('cdTip')) el('cdTip').style.right = pct.toFixed(1) + '%';

    var st = streak(), wk = weekPct();
    el('journeyCard').innerHTML = sectionHead('00', 'الرحلة') +
      '<div class="jr">' +
        '<div class="jr-cell"><b>' + journeyDay() + '</b><span>يوم من الرحلة</span></div>' +
        '<div class="jr-cell' + (st ? ' hot' : '') + '"><b>' + st + '</b><span>أيام متتابعة</span></div>' +
        '<div class="jr-cell"><b>' + wk + '<small>%</small></b><span>إنجاز الأسبوع</span></div>' +
      '</div>' +
      '<div class="bar gold"><i style="width:' + wk + '%"></i></div>';

    animateNum(el('stSessions'), totalSessions());
    animateNum(el('stStreak'), streak());
    animateNum(el('stWeek'), sessionsThisWeek());

    var idx = todayIdx();
    var ph = currentPhase();
    var day = ph.week[idx];
    var ds = ymd(new Date());
    var done = sessionDone('fit', ds);
    var AN = window.PA_ANIM;

    var html = sectionHead('01', 'جلسة النهاردة') +
      '<div class="today-head">' +
        '<div>' +
          '<div class="today-title">' + esc(day.title) + '</div>' +
          '<div class="item-detail">' + esc(A.DAYS[idx]) + ' · ' + esc(ph.name.replace('المرحلة ', 'مرحلة ')) + '</div>' +
        '</div>' +
        '<span class="pill ' + (done ? 'done' : (day.type === 'rest' ? 'rest' : '')) + '">' +
          (done ? 'خلصتها' : (day.type === 'rest' ? 'راحة' : (day.minutes ? day.minutes + ' دقيقة' : 'خفيف'))) +
        '</span>' +
      '</div>';

    if (day.items.length) {
      html += day.items.map(function (it) {
        var t = AN ? AN.typeFor(it.name, it.detail) : 'stretch';
        return '<div class="item ex-item">' +
          '<span class="ex-anim">' + (AN ? AN.svg(t) : '') + '</span>' +
          '<div><div class="item-name">' + esc(it.name) + '</div>' +
          '<div class="item-detail">' + esc(it.detail) + '</div></div></div>';
      }).join('');
    } else {
      html += '<div class="item-detail">يوم راحة. امشي شوية لو تقدر، ونام بدري.</div>';
    }

    if (day.type === 'train') {
      html += '<div class="home-actions">' +
        '<button class="btn pl-start" id="homeStart">ابدأ التمرين</button>' +
        '<button class="btn ghost" id="homeDone">' + (done ? 'إلغاء العلامة' : 'علّم إنك خلصت') + '</button>' +
        '</div>';
    }
    el('todayCard').innerHTML = html;

    var b = el('homeDone');
    if (b) b.onclick = function () { toggleSession('fit', ds); };
    var sb = el('homeStart');
    if (sb) sb.onclick = function () {
      if (window.PA_PLAYER) window.PA_PLAYER.start(day.items, ds, day.title);
    };

    var heroEl = document.querySelector('.hero');
    if (heroEl && !prefersReduced() && !heroEl.dataset.animated) {
      heroEl.dataset.animated = '1';
      heroEl.animate(
        [{ opacity: 0, transform: 'translate3d(0,18px,0) scale(.97)' },
         { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }],
        { duration: 520, easing: 'cubic-bezier(.16,.84,.24,1)' }
      );
    }

    var todayStr = ymd(new Date());
    if (!state.msgToday || state.msgToday.date !== todayStr) {
      state.msgToday = { date: todayStr, text: pickMessage() };
      save();
    }
    el('motivation').textContent = state.msgToday.text;

    renderProgress();
    renderBadges();

    if (!isStandalone() && !el('installNote')) {
      el('v-home').insertAdjacentHTML('beforeend',
        '<div class="card note-card" id="installNote">لتثبيت التطبيق على الشاشة الرئيسية: افتحه في Safari ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية».</div>');
    }
  }

  /* ---------------- سجل الجلسة من مشغّل التمرين ---------------- */
  function logSession(dateStr, items, seconds) {
    var c = countsFor(dateStr);
    items.forEach(function (l) {
      if (!l.key) return;
      if (l.key === 'run') {
        var mins = Math.round((l.seconds || 0) / 60);
        c.run = (c.run || 0) + (mins || l.reps || 0);
      } else {
        c[l.key] = (c[l.key] || 0) + (l.reps || 0);
      }
    });
    state.log = state.log || {};
    state.log[dateStr] = { items: items, seconds: seconds, at: new Date().toISOString() };
    state.done['fit:' + dateStr] = true;
    save();
    renderAll();
  }
  window.PA_APP = { logSession: logSession };

  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  /* ---------------- render: fitness ---------------- */
  function renderFit() {
    var ph = currentPhase();
    var ds = ymd(new Date());
    var startPhase = parseYmd(ph.from);
    var now = new Date();
    var weekNo = Math.max(1, Math.floor(daysBetween(startPhase, now) / 7) + 1);

    el('phaseCard').innerHTML = sectionHead('01', 'المرحلة الحالية') +
      '<div class="today-head"><div>' +
        '<div class="today-title">' + esc(ph.name) + '</div>' +
        '<div class="item-detail">' + esc(ph.range) + ' · الأسبوع ' + weekNo + '</div>' +
      '</div><span class="pill">' + (ph.week.filter(function (d) { return d.type === 'train'; }).length) + ' أيام تمرين</span></div>' +
      '<div class="item-detail" style="margin-bottom:8px">' + esc(ph.goal) + '</div>' +
      '<div class="item-detail" style="color:#c9d4e6">' + esc(ph.change) + '</div>';

    var idx = todayIdx();
    var html = '';
    ph.week.forEach(function (day, i) {
      var dateStr = ymd(addDays(new Date(), i - idx));
      var isToday = i === idx;
      var done = sessionDone('fit', dateStr);
      var open = isToday;
      html += '<div class="day' + (isToday ? ' is-today' : '') + (open ? ' open' : '') + '" data-day="' + i + '">' +
        '<div class="day-head">' +
          '<span class="day-name">' + A.DAYS[i] + '</span>' +
          '<span class="day-title">' + esc(day.title) + (day.minutes ? ' · ' + day.minutes + 'د' : '') + '</span>' +
          '<button class="check' + (done ? ' on' : '') + '" data-check="' + dateStr + '" aria-label="خلصت"></button>' +
        '</div>' +
        '<div class="day-body">' +
          (day.items.length ? day.items.map(function (it) {
            var val = '';
            if (it.key) {
              var c = state.counts[dateStr] || {};
              var v = c[it.key] || 0;
              var bumpCls = (lastBump === dateStr + '|' + it.key) ? ' bump' : '';
              val = '<div class="stepper">' +
                '<button data-bump="' + it.key + '" data-date="' + dateStr + '" data-dir="-1">−</button>' +
                '<span class="val' + (v ? ' has' : '') + bumpCls + '">' + v + (it.target ? '<small style="color:#8f9cb5">/' + it.target + '</small>' : '') + '</span>' +
                '<button data-bump="' + it.key + '" data-date="' + dateStr + '" data-dir="1">+</button>' +
              '</div>';
            }
            var anT = window.PA_ANIM ? window.PA_ANIM.typeFor(it.name, it.detail) : 'stretch';
            return '<div class="item ex-item"><span class="ex-anim sm">' +
              (window.PA_ANIM ? window.PA_ANIM.svg(anT) : '') + '</span>' +
              '<div><div class="item-name">' + esc(it.name) + '</div>' +
              '<div class="item-detail">' + esc(it.detail) + '</div></div>' + val + '</div>';
          }).join('') : '<div class="item-detail">يوم راحة.</div>') +
          (day.type === 'train' ? '<div class="day-actions"><button class="btn ghost day-start" data-start="' +
            i + '">ابدأ التمرين</button></div>' : '') +
        '</div>' +
      '</div>';
    });
    el('weekList').innerHTML = html;

    var t = weekTotals();
    el('counterCard').innerHTML = sectionHead('02', 'عدّاد الأسبوع') +
      '<div class="stats" style="margin:0">' +
        '<div class="stat"><b>' + t.pushup + '</b><span>ضغط</span></div>' +
        '<div class="stat"><b>' + t.situp + '</b><span>بطن</span></div>' +
        '<div class="stat"><b>' + t.pullup + '</b><span>عقلة</span></div>' +
        '<div class="stat" style="grid-column:span 3"><b>' + t.run + '</b><span>دقايق/عدّات جري</span></div>' +
      '</div>';

    bindFit();
  }

  function bindFit() {
    document.querySelectorAll('#weekList .day-head').forEach(function (h) {
      h.addEventListener('click', function (e) {
        if (e.target.closest('.check')) return;
        h.parentNode.classList.toggle('open');
      });
    });
    document.querySelectorAll('#weekList .check').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleSession('fit', b.getAttribute('data-check'));
      });
    });
    document.querySelectorAll('#weekList [data-start]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var i = +b.getAttribute('data-start');
        var day = currentPhase().week[i];
        if (day && window.PA_PLAYER) {
          var dateStr = ymd(addDays(new Date(), i - todayIdx()));
          window.PA_PLAYER.start(day.items, dateStr, day.title);
        }
      });
    });
    document.querySelectorAll('#weekList [data-bump]').forEach(function (b) {
      b.addEventListener('click', function () {
        bumpCount(b.getAttribute('data-date'), b.getAttribute('data-bump'), +b.getAttribute('data-dir'));
      });
    });
  }

  /* ---------------- render: gym ---------------- */
  function renderGym() {
    el('gymIntro').innerHTML = sectionHead('01', 'خطة الجيم') +
      '<div class="item-detail" style="margin:2px 0 10px">' + esc(A.GYM.startNote) + '</div>' +
      A.GYM.rules.map(function (r) {
        return '<div class="item"><div class="item-detail" style="color:#c9d4e6">• ' + esc(r) + '</div></div>';
      }).join('');

    var html = '';
    A.GYM.days.forEach(function (d, di) {
      html += '<div class="day open">' +
        '<div class="day-head"><span class="day-name">' + esc(d.day) + '</span>' +
        '<span class="day-title">' + esc(d.title) + '</span></div>' +
        '<div class="day-body" style="display:block">' +
        d.items.map(function (it, ii) {
          var id = 'g' + di + '_' + ii;
          var on = !!state.gym[id];
          return '<div class="item"><div><div class="item-name">' + esc(it.name) + '</div>' +
            '<div class="item-detail">' + esc(it.detail) + '</div></div>' +
            '<button class="check' + (on ? ' on' : '') + '" data-gym="' + id + '" aria-label="خلصت"></button></div>';
        }).join('') +
        '</div></div>';
    });
    el('gymDays').innerHTML = html;

    document.querySelectorAll('#gymDays [data-gym]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-gym');
        if (state.gym[id]) delete state.gym[id]; else state.gym[id] = true;
        save();
        b.classList.toggle('on');
      });
    });
  }

  /* ---------------- render: day ---------------- */
  function renderDay() {
    var s = state.settings;
    el('reminderCard').innerHTML = sectionHead('01', 'تنبيه التمرين') +
      '<div class="toggle"><div><b style="font-size:14px">التنبيه</b>' +
      '<div class="item-detail">إشعار على الموبايل في الميعاد اللي تختاره.</div></div>' +
      '<button class="switch' + (s.reminder ? ' on' : '') + '" id="swRem" aria-label="تشغيل التنبيه"></button></div>' +
      '<div class="toggle" style="margin-top:8px"><span class="item-detail">الميعاد</span>' +
      '<input type="time" id="remTime" value="' + esc(s.time) + '" style="background:#16213a;border:1px solid rgba(255,255,255,.1);color:#eaf0fa;border-radius:10px;padding:6px 10px;font-family:inherit">' +
      '</div>' +
      '<div class="item-detail" style="margin-top:8px">التنبيهات على الآيفون بتشتغل لما تضيف التطبيق للشاشة الرئيسية، وممكن تتأخر لو التطبيق مقفول.</div>';

    el('timeline').innerHTML = A.SCHEDULE.map(function (r) {
      return '<div class="tl-item"><div class="tl-time">' + esc(r.time) + '</div>' +
        '<div class="tl-body"><b>' + esc(r.title) + '</b>' + (r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</div></div>';
    }).join('');

    el('swRem').onclick = function () {
      var on = !state.settings.reminder;
      if (on && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().then(function (p) {
          state.settings.reminder = (p === 'granted');
          save(); renderDay(); scheduleReminder();
        });
        return;
      }
      state.settings.reminder = on && (!('Notification' in window) || Notification.permission === 'granted');
      save(); renderDay(); scheduleReminder();
    };
    el('remTime').onchange = function () {
      state.settings.time = el('remTime').value || '22:00';
      save(); scheduleReminder();
    };
  }

  var reminderTimer = null;
  function scheduleReminder() {
    if (reminderTimer) { clearTimeout(reminderTimer); reminderTimer = null; }
    if (!state.settings.reminder || !('Notification' in window) || Notification.permission !== 'granted') return;
    var parts = (state.settings.time || '22:00').split(':');
    var now = new Date();
    var t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +parts[0], +parts[1], 0, 0);
    if (t <= now) t = addDays(t, 1);
    var ms = t - now;
    if (ms > 2147483000) return;
    reminderTimer = setTimeout(function () {
      var ph = currentPhase();
      var day = ph.week[todayIdx()];
      var body = day.type === 'train' ? day.title : 'يوم راحة — امشي شوية لو تقدر';
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (reg) {
          reg.showNotification('تمرين النهاردة', { body: body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
        });
      } else {
        new Notification('تمرين النهاردة', { body: body });
      }
      scheduleReminder();
    }, ms);
  }

  /* ---------------- render: news ---------------- */
  function renderNews() {
    el('newsNote').innerHTML = '<b style="color:#eaf0fa">الأخبار بتتحدّث من النت.</b><br>' +
      'كل مرة تفتح التطبيق وهو متوصل بالنت، بيجيب آخر الأخبار. لو النت قطع، بتشوف آخر نسخة محفوظة.';

    el('officialCard').innerHTML = '' +
      sectionHead('02', 'المصادر الرسمية') +
      '<div class="row"><div><b>صفحة كلية الشرطة — وزارة الداخلية</b>' +
      '<span><a href="' + A.ACADEMY.officialPage + '" target="_blank" rel="noopener" style="color:#9fb4d8">moi.gov.eg</a></span></div></div>' +
      '<div class="row"><div><b>اللجنة</b><span>' + A.ACADEMY.phone1 + ' · ' + A.ACADEMY.phone2 + '</span></div></div>' +
      '<div class="row"><div><b>إيميل</b><span>' + A.ACADEMY.email + '</span></div></div>';

    refreshNews();
  }

  function refreshNews() {
    fetch('news.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var items = (data && data.items) || [];
        if (!items.length) {
          el('newsList').innerHTML = '<div class="card empty">' +
            '<svg viewBox="0 0 40 44" fill="none"><path d="M20 2.2l15.5 5.6v13.4c0 9.2-6.4 17.3-15.5 20.2C10.9 38.5 4.5 30.4 4.5 21.2V7.8L20 2.2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M20 13.4l1.9 4 4.4.55-3.25 3.05.85 4.4L20 23.3l-3.9 2.1.85-4.4-3.25-3.05 4.4-.55z" fill="currentColor"/></svg>' +
            '<b>مفيش أخبار جديدة</b><span>أول ما يطلع إعلان رسمي، هيوصل هنا وهتلاقيه على الرسايل كمان.</span></div>';
          return;
        }
        el('newsList').innerHTML = '<div class="card">' + items.map(function (n) {
          return '<div class="news-item">' +
            '<div class="news-date">' + esc(n.date) + '</div>' +
            '<div class="news-title">' + esc(n.title) + '</div>' +
            '<div class="news-body">' + esc(n.body) + '</div>' +
            (n.url ? '<div class="news-src">المصدر: <a href="' + esc(n.url) + '" target="_blank" rel="noopener">' + esc(n.source || 'رابط') + '</a></div>' : '') +
          '</div>';
        }).join('') + '</div>';
      })
      .catch(function () {
        setNetBar(true);
        el('newsList').innerHTML = '<div class="card note-card">مفيش نت دلوقتي — دي آخر نسخة محفوظة من الأخبار. أول ما النت يرجع، الأخبار هتتحدث لوحدها.</div>';
      });
  }

  /* ---------------- render: requirements ---------------- */
  function renderReq() {
    el('reqList').innerHTML = A.REQUIREMENTS.map(function (r, i) {
      return '<div class="row"><span class="rnum">' + (i + 1) + '</span><div class="rbody"><b>' + esc(r.title) + '</b><span>' + esc(r.body) + '</span></div></div>';
    }).join('');
    el('testsList').innerHTML = A.TESTS.map(function (r, i) {
      return '<div class="row"><span class="rnum">' + (i + 1) + '</span><div class="rbody"><b>' + esc(r.title) + '</b><span>' + esc(r.body) + '</span></div></div>';
    }).join('');
    el('notesList').innerHTML = A.NOTES.map(function (n) {
      return '<div style="padding:4px 0">• ' + esc(n) + '</div>';
    }).join('') +
      '<div class="sec-title" style="margin:14px 0 6px">مصادر الأرقام</div>' +
      A.SOURCES.map(function (s) {
        return '<div style="padding:4px 0"><b style="color:#e8cd7d;font-size:12px">' + esc(s.label) + ':</b> ' +
          '<a href="' + s.url + '" target="_blank" rel="noopener" style="color:#c9d3e6;font-size:12px">' + esc(s.text) + '</a></div>';
      }).join('');
    renderRanks();
    renderInterview();
  }

  function renderRanks() {
    var html = '<div class="item-detail" style="margin-bottom:14px">الترتيب من الأقل للأعلى. المصدر: ' +
      '<a href="' + A.RANK_SOURCE.url + '" target="_blank" rel="noopener" style="color:#e8cd7d">' +
      esc(A.RANK_SOURCE.title) + '</a></div>';

    A.RANKS.forEach(function (g) {
      html += '<div class="rank-group"><h4>' + esc(g.group) + '</h4><div class="rank-list">' +
        g.items.map(function (r, i) {
          return '<span class="rank' + (i === g.items.length - 1 ? ' high' : '') + '">' + esc(r) + '</span>';
        }).join('') + '</div></div>';
    });

    html += '<div class="rank-notes">' + A.RANK_NOTES.map(function (n) {
      return '<div>• ' + esc(n) + '</div>';
    }).join('') + '</div>';

    el('ranksCard').innerHTML = html;
  }

  function renderInterview() {
    el('interviewNote').innerHTML = '<b style="color:#f3f1e9">مهم:</b> ' + esc(A.INTERVIEW_NOTE);

    var html = A.INTERVIEW.map(function (g, gi) {
      return '<div class="card">' + sectionHead('0' + (gi + 1), g.group) +
        g.items.map(function (q) {
          return '<div class="item"><div class="item-name" style="font-weight:400;font-size:13.5px">' + esc(q) + '</div></div>';
        }).join('') + '</div>';
    }).join('');

    html += '<div class="card note-card"><div class="sec-title" style="margin-bottom:8px">إرشادات</div>' +
      A.INTERVIEW_TIPS.map(function (t) { return '<div style="padding:3px 0">• ' + esc(t) + '</div>'; }).join('') +
      '</div>';

    el('interviewList').innerHTML = html;
  }

  /* ---------------- nav ---------------- */
  var ORDER = ['home', 'fit', 'day', 'req', 'news'];
  var currentView = 'home';

  function go(view) {
    if (view === currentView) { window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }); return; }
    var fromIdx = ORDER.indexOf(currentView);
    var toIdx = ORDER.indexOf(view);

    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.remove('is-active', 'enter-left', 'enter-right');
    });
    var v = el('v-' + view);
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
    var elx = el('updStatus');
    if (!elx) return;
    elx.textContent = txt || '';
    elx.style.color = color || '';
  }

  function initUpdate() {
    var v = A.VERSION || { version: '—', build: '' };
    var line = el('verLine');
    if (line) line.textContent = 'نسخة ' + v.version + ' · بناء ' + v.build;

    var btn = el('btnUpdate');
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
    renderHome();
    renderFit();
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
      if (prefersReduced() || currentView !== 'home' || pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        var y = Math.min(window.scrollY || 0, 260);
        heroEl.style.transform = 'translate3d(0,' + (y * 0.14).toFixed(1) + 'px,0)';
      });
    }, { passive: true });
  }

  /* ---------------- offline notice ---------------- */
  function setNetBar(offline) {
    var bar = el('netbar');
    if (!bar) return;
    if (offline) bar.classList.add('show');
    else bar.classList.remove('show');
  }
  function initNetBar() {
    window.addEventListener('offline', function () { setNetBar(true); });
    window.addEventListener('online', function () { setNetBar(false); refreshNews(); });
    if (navigator.onLine === false) setNetBar(true);
  }

  load();
  renderAll();
  initNetBar();
  renderGym();
  renderDay();
  renderNews();
  renderReq();
  scheduleReminder();
  initUpdate();
  attachRipple();
  attachParallax();

  var now = new Date();
  el('topMeta').textContent = A.DAYS[todayIdx()] + ' ' + now.getDate() + '/' + (now.getMonth() + 1);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
