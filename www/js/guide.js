(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};
  /* ---------------- render: requirements ---------------- */
  function renderReq() {
    App.el('reqList').innerHTML = A.REQUIREMENTS.map(function (r, i) {
      return '<div class="row"><span class="rnum">' + (i + 1) + '</span><div class="rbody"><b>' + App.esc(r.title) + '</b><span>' + App.esc(r.body) + '</span></div></div>';
    }).join('');
    App.el('testsList').innerHTML = A.TESTS.map(function (r, i) {
      return '<div class="row"><span class="rnum">' + (i + 1) + '</span><div class="rbody"><b>' + App.esc(r.title) + '</b><span>' + App.esc(r.body) + '</span></div></div>';
    }).join('');
    App.el('notesList').innerHTML = A.NOTES.map(function (n) {
      return '<div style="padding:4px 0">• ' + App.esc(n) + '</div>';
    }).join('') +
      '<div class="sec-title" style="margin:14px 0 6px">مصادر الأرقام</div>' +
      A.SOURCES.map(function (s) {
        return '<div style="padding:4px 0"><b style="color:#e8cd7d;font-size:12px">' + App.esc(s.label) + ':</b> ' +
          '<a href="' + s.url + '" target="_blank" rel="noopener" style="color:#c9d3e6;font-size:12px">' + App.esc(s.text) + '</a></div>';
      }).join('');
    renderRanks();
    renderInterview();
  }

  function renderRanks() {
    var html = '<div class="item-detail" style="margin-bottom:14px">الترتيب من الأقل للأعلى. المصدر: ' +
      '<a href="' + A.RANK_SOURCE.url + '" target="_blank" rel="noopener" style="color:#e8cd7d">' +
      App.esc(A.RANK_SOURCE.title) + '</a></div>';

    A.RANKS.forEach(function (g) {
      html += '<div class="rank-group"><h4>' + App.esc(g.group) + '</h4><div class="rank-list">' +
        g.items.map(function (r, i) {
          return '<span class="rank' + (i === g.items.length - 1 ? ' high' : '') + '">' + App.esc(r) + '</span>';
        }).join('') + '</div></div>';
    });

    html += '<div class="rank-notes">' + A.RANK_NOTES.map(function (n) {
      return '<div>• ' + App.esc(n) + '</div>';
    }).join('') + '</div>';

    App.el('ranksCard').innerHTML = html;
  }

  function renderInterview() {
    App.el('interviewNote').innerHTML = '<b style="color:#f3f1e9">مهم:</b> ' + App.esc(A.INTERVIEW_NOTE);

    var html = A.INTERVIEW.map(function (g, gi) {
      return '<div class="card">' + App.sectionHead('0' + (gi + 1), g.group) +
        g.items.map(function (q) {
          return '<div class="item"><div class="item-name" style="font-weight:400;font-size:13.5px">' + App.esc(q) + '</div></div>';
        }).join('') + '</div>';
    }).join('');

    html += '<div class="card note-card"><div class="sec-title" style="margin-bottom:8px">إرشادات</div>' +
      A.INTERVIEW_TIPS.map(function (t) { return '<div style="padding:3px 0">• ' + App.esc(t) + '</div>'; }).join('') +
      '</div>';

    App.el('interviewList').innerHTML = html;
  }

  Object.assign(App, {renderInterview: renderInterview, renderRanks: renderRanks, renderReq: renderReq});
})();
