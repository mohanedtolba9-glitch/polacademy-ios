(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};
  var state = App.state = { done: {}, counts: {}, gym: {}, log: {}, badges: {},
    msgUsed: {}, msgToday: null, settings: { reminder: false, time: '22:00' } };
  var LS = 'pa_state_v1';
  var STEP = { pushup: 5, situp: 5, pullup: 1, run: 1, squat: 5 };

  /* ---------------- state ---------------- */

  function load() {
    try {
      var raw = localStorage.getItem(LS);
      if (raw) {
        var s = JSON.parse(raw);
        App.state.done = s.done || {};
        App.state.counts = s.counts || {};
        App.state.gym = s.gym || {};
        App.state.log = s.log || {};
        App.state.badges = s.badges || {};
        App.state.msgUsed = s.msgUsed || {};
        App.state.msgToday = s.msgToday || null;
        App.state.settings = Object.assign(App.state.settings, s.settings || {});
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


  function keyOf(kind, dateStr) { return kind + ':' + dateStr; }

  function sessionDone(kind, dateStr) { return !!App.state.done[keyOf(kind, dateStr)]; }
  function toggleSession(kind, dateStr) {
    var k = keyOf(kind, dateStr);
    if (App.state.done[k]) delete App.state.done[k]; else App.state.done[k] = true;
    save();
    App.renderAll();
  }

  function countsFor(dateStr) {
    if (!App.state.counts[dateStr]) App.state.counts[dateStr] = {};
    return App.state.counts[dateStr];
  }

  function totalSessions() {
    return Object.keys(App.state.done).filter(function (k) { return App.state.done[k]; }).length;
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
      if (App.state.done['fit:' + ds] || App.state.done['gym:' + ds]) n++;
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
      var did = App.state.done['fit:' + ds] || App.state.done['gym:' + ds];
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
      var c = App.state.counts[ds] || {};
      Object.keys(out).forEach(function (k) { out[k] += (c[k] || 0); });
    }
    return out;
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
    App.state.log = App.state.log || {};
    App.state.log[dateStr] = { items: items, seconds: seconds, at: new Date().toISOString() };
    App.state.done['fit:' + dateStr] = true;
    save();
    App.renderAll();
  }
  window.PA_APP = { logSession: logSession };

  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  Object.assign(App, {addDays: addDays, countsFor: countsFor, currentPhase: currentPhase, daysBetween: daysBetween, keyOf: keyOf, load: load, logSession: logSession, parseYmd: parseYmd, phaseForDate: phaseForDate, save: save, sessionDone: sessionDone, sessionsThisWeek: sessionsThisWeek, streak: streak, todayIdx: todayIdx, toggleSession: toggleSession, totalSessions: totalSessions, weekStart: weekStart, weekTotals: weekTotals, ymd: ymd, isStandalone: isStandalone});
})();
