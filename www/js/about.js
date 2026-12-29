/* شاشة عن التطبيق + نسخ احتياطي وتصدير/استيراد */
(function () {
  'use strict';
  var A = window.PA;
  var App = window.App = window.App || {};

  function stamp() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function exportData() {
    var payload = {
      app: 'polacademy',
      version: (A.VERSION || {}).version,
      build: (A.VERSION || {}).build,
      exportedAt: new Date().toISOString(),
      state: App.state
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'polacademy-backup-' + stamp() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    setNote('اتنزل ملف نسخة احتياطية على جهازك.', '#5fbf8a');
  }

  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        var s = obj && (obj.state || obj);
        if (!s || typeof s !== 'object' || (!s.done && !s.counts && !s.log)) {
          setNote('الملف مش نسخة من التطبيق ده.', '#e08b7a');
          return;
        }
        App.state.done = s.done || {};
        App.state.counts = s.counts || {};
        App.state.gym = s.gym || {};
        App.state.log = s.log || {};
        App.state.badges = s.badges || {};
        App.state.msgUsed = s.msgUsed || {};
        App.state.msgToday = s.msgToday || null;
        App.state.settings = Object.assign(App.state.settings || {}, s.settings || {});
        App.save();
        App.renderAll();
        setNote('تم الاستيراد. أرقامك رجعت زي ما كانت.', '#5fbf8a');
      } catch (e) {
        setNote('مش قادر أقرا الملف — تأكد إنه ملف JSON صحيح.', '#e08b7a');
      }
    };
    reader.onerror = function () { setNote('مش قادر أفتح الملف.', '#e08b7a'); };
    reader.readAsText(file);
  }

  function setNote(txt, color) {
    var n = document.getElementById('aboutNote');
    if (!n) return;
    n.textContent = txt;
    n.style.color = color || '';
  }

  function renderAbout() {
    var host = document.getElementById('aboutCard');
    if (!host) return;
    var v = A.VERSION || {};
    var sources = (A.SOURCES || []).map(function (s) {
      return '<div class="row"><div><b>' + App.esc(s.label || '') + '</b>' +
        '<span>' + App.esc(s.text || '') + '</span>' +
        (s.url ? '<span><a href="' + App.esc(s.url) + '" target="_blank" rel="noopener">' + App.esc(s.url) + '</a></span>' : '') +
        '</div></div>';
    }).join('');

    host.innerHTML = App.sectionHead('01', 'عن التطبيق') +
      '<div class="item"><div><div class="item-name">كلية الشرطة — خطة الاستعداد</div>' +
      '<div class="item-detail">تطبيق شخصي لخطة استعداد بدنية ومعرفية لكلية الشرطة. مش تابع لأكاديمية الشرطة ولا لوزارة الداخلية، ومفيش أي صفة رسمية عليه.</div></div></div>' +
      '<div class="item"><div><div class="item-name">الإصدار</div>' +
      '<div class="item-detail">نسخة ' + App.esc(v.version || '—') + ' · بناء ' + App.esc(v.build || '—') + '</div></div></div>' +
      '<div class="item"><div><div class="item-name">الخصوصية</div>' +
      '<div class="item-detail">مفيش تتبع، مفيش إعلانات، ومفيش أي بيانات بتتبعت لأي مكان. كل حاجة بتكتبها (الجلسات والأرقام) محفوظة على جهازك انت بس. لو مسحت التطبيق أو بيانات الموقع، البيانات تروح — عشان كده فيه تصدير نسخة احتياطية تحت.</div></div></div>' +
      '<div class="item"><div><div class="item-name">المصادر</div>' +
      '<div class="item-detail">الأرقام والشروط في التطبيق مأخوذة من المصادر دي، وأي رقم مش موثق اتشال:</div></div></div>' +
      sources;

    var box = document.getElementById('backupCard');
    if (box) {
      box.innerHTML = App.sectionHead('02', 'نسخة احتياطية') +
        '<div class="item-detail" style="margin-bottom:10px">صدّر أرقامك كملف JSON تحتفظ بيه، وارجع استوردها في أي وقت.</div>' +
        '<div class="home-actions">' +
        '<button class="btn" id="btnExport">تصدير ملف JSON</button>' +
        '<label class="btn ghost" for="fileImport" style="text-align:center">استيراد من ملف</label>' +
        '<input type="file" id="fileImport" accept="application/json,.json" hidden>' +
        '</div>' +
        '<div class="item-detail" id="aboutNote" style="margin-top:8px;min-height:18px"></div>';
    }

    var ex = document.getElementById('btnExport');
    if (ex) ex.onclick = exportData;
    var inp = document.getElementById('fileImport');
    if (inp) inp.onchange = function () {
      if (inp.files && inp.files[0]) importData(inp.files[0]);
      inp.value = '';
    };
  }

  Object.assign(App, { renderAbout: renderAbout, exportData: exportData, importData: importData });
})();
