(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};
  /* ---------------- render: home ---------------- */
  function daysLeft() {
    var start = App.parseYmd(A.ACADEMY.applicationStart);
    var now = new Date();
    return Math.max(0, App.daysBetween(new Date(now.getFullYear(), now.getMonth(), now.getDate()), start));
  }
  function journeyDay() {
    var s = App.parseYmd(A.PHASES[0].from);
    var n = new Date();
    return Math.max(1, App.daysBetween(new Date(s.getFullYear(), s.getMonth(), s.getDate()),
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
    var ws = App.addDays(App.weekStart(new Date()), offsetWeeks * 7);
    var t = { pushup: 0, situp: 0, pullup: 0, run: 0 };
    for (var i = 0; i < 7; i++) {
      var c = App.state.counts[App.ymd(App.addDays(ws, i))] || {};
      Object.keys(t).forEach(function (k) { t[k] += (c[k] || 0); });
    }
    return t;
  }
  function weekPct() {
    var ph = App.currentPhase();
    var trainDays = ph.week.filter(function (d) { return d.type === 'train'; }).length || 1;
    return Math.min(100, Math.round(App.sessionsThisWeek() / trainDays * 100));
  }
  function totalOf(key) {
    var n = 0;
    Object.keys(App.state.counts).forEach(function (ds) { n += (App.state.counts[ds][key] || 0); });
    return n;
  }
  function bestPushupSet() {
    var best = 0;
    Object.keys(App.state.log || {}).forEach(function (ds) {
      ((App.state.log[ds] || {}).items || []).forEach(function (l) {
        if (l.key === 'pushup' && l.reps > best) best = l.reps;
      });
    });
    return best;
  }
  function maxDailyPushup() {
    var best = 0;
    Object.keys(App.state.counts).forEach(function (ds) {
      best = Math.max(best, App.state.counts[ds].pushup || 0);
    });
    return best;
  }
  function missedYesterday() {
    if (!App.totalSessions()) return false;
    var y = App.ymd(App.addDays(new Date(), -1));
    return !App.state.done['fit:' + y] && !App.state.done['gym:' + y];
  }
  function brokeRecordToday() {
    var t = App.state.counts[App.ymd(new Date())] || {};
    var mine = t.pushup || 0;
    if (!mine) return false;
    var other = 0;
    Object.keys(App.state.counts).forEach(function (ds) {
      if (ds === App.ymd(new Date())) return;
      other = Math.max(other, App.state.counts[ds].pushup || 0);
    });
    return mine > other;
  }
  function fillMsg(t) {
    return t.replace(/\{name\}/g, 'هنودي')
      .replace(/\{days\}/g, daysLeft())
      .replace(/\{streak\}/g, App.streak())
      .replace(/\{pushup\}/g, bestPushupSet() || maxDailyPushup() || 0)
      .replace(/\{accepted\}/g, '2,469')
      .replace(/\{applied\}/g, '47,459');
  }
  function pickMessage() {
    var keys = [];
    var total = App.totalSessions();
    if (!total) keys.push('first');
    else if (total <= 2) keys.push('early');
    var st = App.streak();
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

    var used = App.state.msgUsed || {};
    var pool = [];
    keys.forEach(function (k) {
      (A.MOTIVATION_V2[k] || []).forEach(function (m, i) { pool.push({ id: k + ':' + i, text: m }); });
    });
    var fresh = pool.filter(function (p) {
      var d = used[p.id];
      return !d || App.daysBetween(App.parseYmd(d), new Date()) >= 14;
    });
    var list = fresh.length ? fresh : pool;
    if (!list.length) return '';
    var pick = list[Math.floor(Math.random() * list.length)];
    used[pick.id] = App.ymd(new Date());
    Object.keys(used).forEach(function (k) {
      if (App.daysBetween(App.parseYmd(used[k]), new Date()) > 90) delete used[k];
    });
    App.state.msgUsed = used;
    App.save();
    return fillMsg(pick.text);
  }

  var BADGES = [
    { id: 'first', t: 'أول جلسة', d: 'جلسة واحدة مسجلة', icon: 'star', test: function () { return App.totalSessions() >= 1; } },
    { id: 's3', t: '3 أيام ورا بعض', d: 'سلسلة 3 أيام', icon: 'flame', test: function () { return App.streak() >= 3; } },
    { id: 's7', t: 'أسبوع كامل', d: 'سلسلة 7 أيام', icon: 'flame', test: function () { return App.streak() >= 7; } },
    { id: 'p10', t: '10 ضغط', d: '10 عدة في جلسة واحدة', icon: 'dumbbell', test: function () { return bestPushupSet() >= 10 || maxDailyPushup() >= 10; } },
    { id: 'p100', t: '100 ضغط', d: 'مجموع 100 ضغط', icon: 'dumbbell', test: function () { return totalOf('pushup') >= 100; } },
    { id: 'w100', t: 'أسبوع مكتمل', d: 'كل جلسات الأسبوع', icon: 'check', test: function () { return weekPct() >= 100; } },
    { id: 'sess5', t: '5 جلسات', d: '5 جلسات مسجلة', icon: 'star', test: function () { return App.totalSessions() >= 5; } },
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
    var unlocked = App.state.badges || {};
    var got = 0;
    var html = BADGES.map(function (b) {
      var ok = false;
      try { ok = b.test(); } catch (e) { ok = false; }
      if (ok && !unlocked[b.id]) { unlocked[b.id] = App.ymd(new Date()); }
      if (ok) got++;
      return '<div class="badge' + (ok ? ' on' : '') + '">' +
        '<span class="badge-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
        'stroke-linecap="round" stroke-linejoin="round">' + (BICON[b.icon] || BICON.star) + '</svg></span>' +
        '<b>' + App.esc(b.t) + '</b><small>' + App.esc(b.d) + '</small></div>';
    }).join('');
    App.state.badges = unlocked;
    App.save();
    App.el('badgesCard').innerHTML = App.sectionHead('04', 'الشارات') +
      '<div class="item-detail" style="margin-bottom:10px">' + got + ' من ' + BADGES.length + ' — الشارات بتفتح لما تعمل الشرط فعلًا.</div>' +
      '<div class="badges">' + html + '</div>';
  }

  function renderProgress() {
    var ph = App.currentPhase();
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
    App.el('progressCard').innerHTML = App.sectionHead('03', 'أرقامك') +
      '<div class="item-detail" style="margin-bottom:10px">هدف الأسبوع من خطة المرحلة الحالية.</div>' + html;
  }

  function renderHome() {
    var left = daysLeft();
    var pct = Math.max(0, Math.min(100, 100 - (left / 214) * 100));

    App.el('cdDays').textContent = left > 0 ? left : 0;
    App.el('cdSub').textContent = left > 0
      ? 'بيبدأ تقريبًا أول يوليو 2027 — التاريخ تقديري ومش رسمي'
      : 'الموعد التقديري وصل — راجع الإعلان الرسمي';
    App.el('cdBar').style.width = pct.toFixed(1) + '%';
    if (App.el('cdTip')) App.el('cdTip').style.right = pct.toFixed(1) + '%';

    var st = App.streak(), wk = weekPct();
    App.el('journeyCard').innerHTML = App.sectionHead('00', 'الرحلة') +
      '<div class="jr">' +
        '<div class="jr-cell"><b>' + journeyDay() + '</b><span>يوم من الرحلة</span></div>' +
        '<div class="jr-cell' + (st ? ' hot' : '') + '"><b>' + st + '</b><span>أيام متتابعة</span></div>' +
        '<div class="jr-cell"><b>' + wk + '<small>%</small></b><span>إنجاز الأسبوع</span></div>' +
      '</div>' +
      '<div class="bar gold"><i style="width:' + wk + '%"></i></div>';

    App.animateNum(App.el('stSessions'), App.totalSessions());
    App.animateNum(App.el('stStreak'), App.streak());
    App.animateNum(App.el('stWeek'), App.sessionsThisWeek());

    var idx = App.todayIdx();
    var ph = App.currentPhase();
    var day = ph.week[idx];
    var ds = App.ymd(new Date());
    var done = App.sessionDone('fit', ds);
    var AN = window.PA_ANIM;

    var html = App.sectionHead('01', 'جلسة النهاردة') +
      '<div class="today-head">' +
        '<div>' +
          '<div class="today-title">' + App.esc(day.title) + '</div>' +
          '<div class="item-detail">' + App.esc(A.DAYS[idx]) + ' · ' + App.esc(ph.name.replace('المرحلة ', 'مرحلة ')) + '</div>' +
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
          '<div><div class="item-name">' + App.esc(it.name) + '</div>' +
          '<div class="item-detail">' + App.esc(it.detail) + '</div></div></div>';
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
    App.el('todayCard').innerHTML = html;

    var b = App.el('homeDone');
    if (b) b.onclick = function () { App.toggleSession('fit', ds); };
    var sb = App.el('homeStart');
    if (sb) sb.onclick = function () {
      if (window.PA_PLAYER) window.PA_PLAYER.start(day.items, ds, day.title);
    };

    var heroEl = document.querySelector('.hero');
    if (heroEl && !App.prefersReduced() && !heroEl.dataset.animated) {
      heroEl.dataset.animated = '1';
      heroEl.animate(
        [{ opacity: 0, transform: 'translate3d(0,18px,0) scale(.97)' },
         { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }],
        { duration: 520, easing: 'cubic-bezier(.16,.84,.24,1)' }
      );
    }

    var todayStr = App.ymd(new Date());
    if (!App.state.msgToday || App.state.msgToday.date !== todayStr) {
      App.state.msgToday = { date: todayStr, text: pickMessage() };
      App.save();
    }
    App.el('motivation').textContent = App.state.msgToday.text;

    renderProgress();
    renderBadges();

    if (!App.isStandalone() && !App.el('installNote')) {
      App.el('v-home').insertAdjacentHTML('beforeend',
        '<div class="card note-card" id="installNote">لتثبيت التطبيق على الشاشة الرئيسية: افتحه في Safari ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية».</div>');
    }
  }

  Object.assign(App, {bestPushupSet: bestPushupSet, brokeRecordToday: brokeRecordToday, daysLeft: daysLeft, fillMsg: fillMsg, journeyDay: journeyDay, maxDailyPushup: maxDailyPushup, missedYesterday: missedYesterday, phaseTargets: phaseTargets, pickMessage: pickMessage, renderBadges: renderBadges, renderHome: renderHome, renderProgress: renderProgress, totalOf: totalOf, weekDoneAt: weekDoneAt, weekPct: weekPct});
})();
