(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};
  /* ---------------- render: news ---------------- */
  function renderNews() {
    App.el('newsNote').innerHTML = '<b style="color:#eaf0fa">الأخبار بتتحدّث من النت.</b><br>' +
      'كل مرة تفتح التطبيق وهو متوصل بالنت، بيجيب آخر الأخبار. لو النت قطع، بتشوف آخر نسخة محفوظة.';

    App.el('officialCard').innerHTML = '' +
      App.sectionHead('02', 'المصادر الرسمية') +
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
          App.el('newsList').innerHTML = '<div class="card empty">' +
            '<svg viewBox="0 0 40 44" fill="none"><path d="M20 2.2l15.5 5.6v13.4c0 9.2-6.4 17.3-15.5 20.2C10.9 38.5 4.5 30.4 4.5 21.2V7.8L20 2.2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M20 13.4l1.9 4 4.4.55-3.25 3.05.85 4.4L20 23.3l-3.9 2.1.85-4.4-3.25-3.05 4.4-.55z" fill="currentColor"/></svg>' +
            '<b>مفيش أخبار جديدة</b><span>أول ما يطلع إعلان رسمي، هيوصل هنا وهتلاقيه على الرسايل كمان.</span></div>';
          return;
        }
        App.el('newsList').innerHTML = '<div class="card">' + items.map(function (n) {
          return '<div class="news-item">' +
            '<div class="news-date">' + App.esc(n.date) + '</div>' +
            '<div class="news-title">' + App.esc(n.title) + '</div>' +
            '<div class="news-body">' + App.esc(n.body) + '</div>' +
            (n.url ? '<div class="news-src">المصدر: <a href="' + App.esc(n.url) + '" target="_blank" rel="noopener">' + App.esc(n.source || 'رابط') + '</a></div>' : '') +
          '</div>';
        }).join('') + '</div>';
      })
      .catch(function () {
        App.setNetBar(true);
        App.el('newsList').innerHTML = '<div class="card note-card">مفيش نت دلوقتي — دي آخر نسخة محفوظة من الأخبار. أول ما النت يرجع، الأخبار هتتحدث لوحدها.</div>';
      });
  }

  Object.assign(App, {refreshNews: refreshNews, renderNews: renderNews});
})();
