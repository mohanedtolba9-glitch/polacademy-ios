(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};
  var lastBump = null;

  function bumpCount(dateStr, key, dir) {
    var c = App.countsFor(dateStr);
    var step = STEP[key] || 1;
    c[key] = Math.max(0, (c[key] || 0) + dir * step);
    App.save();
    lastBump = dateStr + '|' + key;
    App.renderAll();
    lastBump = null;
  }

  /* ---------------- render: fitness ---------------- */
  function renderFit() {
    var ph = App.currentPhase();
    var ds = App.ymd(new Date());
    var startPhase = App.parseYmd(ph.from);
    var now = new Date();
    var weekNo = Math.max(1, Math.floor(App.daysBetween(startPhase, now) / 7) + 1);

    App.el('phaseCard').innerHTML = App.sectionHead('01', 'المرحلة الحالية') +
      '<div class="today-head"><div>' +
        '<div class="today-title">' + App.esc(ph.name) + '</div>' +
        '<div class="item-detail">' + App.esc(ph.range) + ' · الأسبوع ' + weekNo + '</div>' +
      '</div><span class="pill">' + (ph.week.filter(function (d) { return d.type === 'train'; }).length) + ' أيام تمرين</span></div>' +
      '<div class="item-detail" style="margin-bottom:8px">' + App.esc(ph.goal) + '</div>' +
      '<div class="item-detail" style="color:#c9d4e6">' + App.esc(ph.change) + '</div>';

    var idx = App.todayIdx();
    var html = '';
    ph.week.forEach(function (day, i) {
      var dateStr = App.ymd(App.addDays(new Date(), i - idx));
      var isToday = i === idx;
      var done = App.sessionDone('fit', dateStr);
      var open = isToday;
      html += '<div class="day' + (isToday ? ' is-today' : '') + (open ? ' open' : '') + '" data-day="' + i + '">' +
        '<div class="day-head">' +
          '<span class="day-name">' + A.DAYS[i] + '</span>' +
          '<span class="day-title">' + App.esc(day.title) + (day.minutes ? ' · ' + day.minutes + 'د' : '') + '</span>' +
          '<button class="check' + (done ? ' on' : '') + '" data-check="' + dateStr + '" aria-label="خلصت"></button>' +
        '</div>' +
        '<div class="day-body">' +
          (day.items.length ? day.items.map(function (it) {
            var val = '';
            if (it.key) {
              var c = App.state.counts[dateStr] || {};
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
              '<div><div class="item-name">' + App.esc(it.name) + '</div>' +
              '<div class="item-detail">' + App.esc(it.detail) + '</div></div>' + val + '</div>';
          }).join('') : '<div class="item-detail">يوم راحة.</div>') +
          (day.type === 'train' ? '<div class="day-actions"><button class="btn ghost day-start" data-start="' +
            i + '">ابدأ التمرين</button></div>' : '') +
        '</div>' +
      '</div>';
    });
    App.el('weekList').innerHTML = html;

    var t = App.weekTotals();
    App.el('counterCard').innerHTML = App.sectionHead('02', 'عدّاد الأسبوع') +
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
        App.toggleSession('fit', b.getAttribute('data-check'));
      });
    });
    document.querySelectorAll('#weekList [data-start]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var i = +b.getAttribute('data-start');
        var day = App.currentPhase().week[i];
        if (day && window.PA_PLAYER) {
          var dateStr = App.ymd(App.addDays(new Date(), i - App.todayIdx()));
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
    App.el('gymIntro').innerHTML = App.sectionHead('01', 'خطة الجيم') +
      '<div class="item-detail" style="margin:2px 0 10px">' + App.esc(A.GYM.startNote) + '</div>' +
      A.GYM.rules.map(function (r) {
        return '<div class="item"><div class="item-detail" style="color:#c9d4e6">• ' + App.esc(r) + '</div></div>';
      }).join('');

    var html = '';
    A.GYM.days.forEach(function (d, di) {
      html += '<div class="day open">' +
        '<div class="day-head"><span class="day-name">' + App.esc(d.day) + '</span>' +
        '<span class="day-title">' + App.esc(d.title) + '</span></div>' +
        '<div class="day-body" style="display:block">' +
        d.items.map(function (it, ii) {
          var id = 'g' + di + '_' + ii;
          var on = !!App.state.gym[id];
          return '<div class="item"><div><div class="item-name">' + App.esc(it.name) + '</div>' +
            '<div class="item-detail">' + App.esc(it.detail) + '</div></div>' +
            '<button class="check' + (on ? ' on' : '') + '" data-gym="' + id + '" aria-label="خلصت"></button></div>';
        }).join('') +
        '</div></div>';
    });
    App.el('gymDays').innerHTML = html;

    document.querySelectorAll('#gymDays [data-gym]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-gym');
        if (App.state.gym[id]) delete App.state.gym[id]; else App.state.gym[id] = true;
        App.save();
        b.classList.toggle('on');
      });
    });
  }

  /* ---------------- render: day ---------------- */
  function renderDay() {
    var s = App.state.settings;
    App.el('reminderCard').innerHTML = App.sectionHead('01', 'تنبيه التمرين') +
      '<div class="toggle"><div><b style="font-size:14px">التنبيه</b>' +
      '<div class="item-detail">إشعار على الموبايل في الميعاد اللي تختاره.</div></div>' +
      '<button class="switch' + (s.reminder ? ' on' : '') + '" id="swRem" aria-label="تشغيل التنبيه"></button></div>' +
      '<div class="toggle" style="margin-top:8px"><span class="item-detail">الميعاد</span>' +
      '<input type="time" id="remTime" value="' + App.esc(s.time) + '" style="background:#16213a;border:1px solid rgba(255,255,255,.1);color:#eaf0fa;border-radius:10px;padding:6px 10px;font-family:inherit">' +
      '</div>' +
      '<div class="item-detail" style="margin-top:8px">التنبيهات على الآيفون بتشتغل لما تضيف التطبيق للشاشة الرئيسية، وممكن تتأخر لو التطبيق مقفول.</div>';

    App.el('timeline').innerHTML = A.SCHEDULE.map(function (r) {
      return '<div class="tl-item"><div class="tl-time">' + App.esc(r.time) + '</div>' +
        '<div class="tl-body"><b>' + App.esc(r.title) + '</b>' + (r.note ? '<span>' + App.esc(r.note) + '</span>' : '') + '</div></div>';
    }).join('');

    App.el('swRem').onclick = function () {
      var on = !App.state.settings.reminder;
      if (on && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().then(function (p) {
          App.state.settings.reminder = (p === 'granted');
          App.save(); renderDay(); scheduleReminder();
        });
        return;
      }
      App.state.settings.reminder = on && (!('Notification' in window) || Notification.permission === 'granted');
      App.save(); renderDay(); scheduleReminder();
    };
    App.el('remTime').onchange = function () {
      App.state.settings.time = App.el('remTime').value || '22:00';
      App.save(); scheduleReminder();
    };
  }

  var reminderTimer = null;
  function scheduleReminder() {
    if (reminderTimer) { clearTimeout(reminderTimer); reminderTimer = null; }
    if (!App.state.settings.reminder || !('Notification' in window) || Notification.permission !== 'granted') return;
    var parts = (App.state.settings.time || '22:00').split(':');
    var now = new Date();
    var t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +parts[0], +parts[1], 0, 0);
    if (t <= now) t = App.addDays(t, 1);
    var ms = t - now;
    if (ms > 2147483000) return;
    reminderTimer = setTimeout(function () {
      var ph = App.currentPhase();
      var day = ph.week[App.todayIdx()];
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

  Object.assign(App, {bindFit: bindFit, bumpCount: bumpCount, renderDay: renderDay, renderFit: renderFit, renderGym: renderGym, scheduleReminder: scheduleReminder});
})();
