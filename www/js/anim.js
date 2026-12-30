/* رسومات التمارين — هيكل بشري بمفاصل (FK) مرسوم بالـ SVG، حركة تشريحية بالـ JS */
(function () {
  'use strict';

  var SEG = { torso: 24, neck: 6, head: 7, upper: 15, fore: 14, thigh: 19, shin: 19, foot: 8 };
  var W = { torso: 15, upper: 7.4, fore: 6.4, thigh: 11, shin: 9, foot: 6 };

  function pt(o, a, l) {
    var r = a * Math.PI / 180;
    return [o[0] + Math.cos(r) * l, o[1] + Math.sin(r) * l];
  }

  function joints(p) {
    var hip = p.hip;
    var sh = pt(hip, p.torso, SEG.torso);
    var neck = pt(sh, p.torso, SEG.neck);
    var head = pt(neck, p.torso, SEG.head + 2);
    var elb = pt(sh, p.armU, SEG.upper);
    var hand = pt(elb, p.armF, SEG.fore);
    var knee = pt(hip, p.thigh, SEG.thigh);
    var ank = pt(knee, p.shin, SEG.shin);
    var toe = pt(ank, p.foot, SEG.foot);
    return { hip: hip, sh: sh, neck: neck, head: head, elb: elb, hand: hand, knee: knee, ank: ank, toe: toe };
  }

  function line(a, b) { return 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1); }

  /* ---------- الأوضاع: كل تمرين له keyframes ---------- */
  var EX = {
    pushup: {
      ground: 112, arrow: 'down', dur: 2600,
      keys: [
        { t: 0, hip: [46, 90], torso: -20, armU: 68, armF: 96, thigh: 144, shin: 144, foot: 10 },
        { t: 0.5, hip: [46, 98], torso: -12, armU: 35, armF: 130, thigh: 148, shin: 150, foot: 10 },
        { t: 1, hip: [46, 90], torso: -20, armU: 68, armF: 96, thigh: 144, shin: 144, foot: 10 }
      ]
    },
    squat: {
      ground: 112, arrow: 'down', dur: 2800,
      keys: [
        { t: 0, hip: [50, 74], torso: -88, armU: 78, armF: 88, thigh: 90, shin: 90, foot: 4 },
        { t: 0.45, hip: [50, 82], torso: -74, armU: 60, armF: 40, thigh: 60, shin: 135, foot: 4 },
        { t: 0.6, hip: [50, 82], torso: -74, armU: 60, armF: 40, thigh: 60, shin: 135, foot: 4 },
        { t: 1, hip: [50, 74], torso: -88, armU: 78, armF: 88, thigh: 90, shin: 90, foot: 4 }
      ]
    },
    pullup: {
      ground: 112, arrow: 'up', dur: 3000, bar: 20,
      keys: [
        { t: 0, hip: [50, 73], torso: -90, armU: -90, armF: -90, thigh: 92, shin: 90, foot: 8 },
        { t: 0.45, hip: [50, 57], torso: -90, armU: -55, armF: -170, thigh: 88, shin: 84, foot: 8 },
        { t: 0.62, hip: [50, 57], torso: -90, armU: -55, armF: -170, thigh: 88, shin: 84, foot: 8 },
        { t: 1, hip: [50, 73], torso: -90, armU: -90, armF: -90, thigh: 92, shin: 90, foot: 8 }
      ]
    },
    situp: {
      ground: 112, arrow: 'up', dur: 3000,
      keys: [
        { t: 0, hip: [42, 104], torso: 178, armU: 150, armF: 120, thigh: -38, shin: 66, foot: -20 },
        { t: 0.45, hip: [42, 104], torso: 262, armU: 240, armF: 210, thigh: -38, shin: 66, foot: -20 },
        { t: 0.6, hip: [42, 104], torso: 262, armU: 240, armF: 210, thigh: -38, shin: 66, foot: -20 },
        { t: 1, hip: [42, 104], torso: 178, armU: 150, armF: 120, thigh: -38, shin: 66, foot: -20 }
      ]
    },
    plank: {
      ground: 112, arrow: 'hold', dur: 3200,
      keys: [
        { t: 0, hip: [46, 103], torso: -15, armU: 55, armF: 180, thigh: 165, shin: 175, foot: 160 },
        { t: 0.5, hip: [46, 105], torso: -14, armU: 54, armF: 180, thigh: 166, shin: 176, foot: 160 },
        { t: 1, hip: [46, 103], torso: -15, armU: 55, armF: 180, thigh: 165, shin: 175, foot: 160 }
      ]
    },
    run: {
      ground: 112, arrow: 'right', dur: 900,
      keys: [
        { t: 0, hip: [50, 74], torso: -84, armU: 40, armF: 15, thigh: -45, shin: 25, foot: 5, fArmU: -50, fArmF: -20, fThigh: 55, fShin: 95 },
        { t: 0.5, hip: [50, 70], torso: -86, armU: -50, armF: -20, thigh: 55, shin: 95, foot: 5, fArmU: 40, fArmF: 15, fThigh: -45, fShin: 25 },
        { t: 1, hip: [50, 74], torso: -84, armU: 40, armF: 15, thigh: -45, shin: 25, foot: 5, fArmU: -50, fArmF: -20, fThigh: 55, fShin: 95 }
      ]
    },
    jump: {
      ground: 112, arrow: 'up', dur: 1900,
      keys: [
        { t: 0, hip: [50, 84], torso: -80, armU: 120, armF: 100, thigh: 62, shin: 122, foot: 0 },
        { t: 0.25, hip: [50, 58], torso: -92, armU: -60, armF: -85, thigh: 84, shin: 74, foot: 0 },
        { t: 0.55, hip: [50, 56], torso: -92, armU: -65, armF: -90, thigh: 86, shin: 70, foot: 0 },
        { t: 0.8, hip: [50, 84], torso: -80, armU: 120, armF: 100, thigh: 62, shin: 122, foot: 0 },
        { t: 1, hip: [50, 84], torso: -80, armU: 120, armF: 100, thigh: 62, shin: 122, foot: 0 }
      ]
    },
    stretch: {
      ground: 112, arrow: 'right', dur: 3400,
      keys: [
        { t: 0, hip: [50, 74], torso: -96, armU: -95, armF: -80, thigh: 90, shin: 90, foot: 4 },
        { t: 0.5, hip: [50, 74], torso: -84, armU: -70, armF: -55, thigh: 90, shin: 90, foot: 4 },
        { t: 1, hip: [50, 74], torso: -96, armU: -95, armF: -80, thigh: 90, shin: 90, foot: 4 }
      ]
    }
  };

  var MAP = [
    { re: /ضغط/, type: 'pushup' },
    { re: /بطن|سيت\s*اب|كرنش/, type: 'situp' },
    { re: /عقلة|تعليق|بار/, type: 'pullup' },
    { re: /قرفصاء|سكوات/, type: 'squat' },
    { re: /بلانك|لوح/, type: 'plank' },
    { re: /قفز|نط/, type: 'jump' },
    { re: /جري|مشي|عدو|هرول/, type: 'run' },
    { re: /شد|إطالة|اطالة|تبريد|تسخين/, type: 'stretch' }
  ];

  function typeFor(name, detail) {
    var s = (name || '') + ' ' + (detail || '');
    for (var i = 0; i < MAP.length; i++) if (MAP[i].re.test(s)) return MAP[i].type;
    return 'stretch';
  }

  var uid = 0;

  function svg(type, extraClass) {
    var cfg = EX[type] || EX.stretch;
    var id = 'ang' + (++uid);
    var ground = cfg.ground;
    var shadowW = 46;
    var arrow = '';
    if (cfg.arrow === 'down') {
      arrow = '<g class="an-arrow an-arrow-down"><path d="M14 34 L14 52"/><path d="M9 45 L14 53 L19 45"/></g>';
    } else if (cfg.arrow === 'up') {
      arrow = '<g class="an-arrow an-arrow-up"><path d="M14 52 L14 34"/><path d="M9 41 L14 33 L19 41"/></g>';
    } else if (cfg.arrow === 'right') {
      arrow = '<g class="an-arrow an-arrow-right"><path d="M10 40 L26 40"/><path d="M20 35 L27 40 L20 45"/></g>';
    } else {
      arrow = '<g class="an-arrow an-arrow-hold"><circle cx="14" cy="42" r="2.4"/><circle cx="14" cy="52" r="2.4"/><path d="M14 34 L14 30"/></g>';
    }

    return '<svg class="an-svg an-' + type + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 100 120" ' +
      'data-anim="' + type + '" data-dur="' + cfg.dur + '" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#f0d68f"/><stop offset="55%" stop-color="#d9b45c"/>' +
          '<stop offset="100%" stop-color="#a9861c"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<line class="an-ground" x1="2" y1="' + ground + '" x2="98" y2="' + ground + '"/>' +
      '<ellipse class="an-shadow" cx="50" cy="' + (ground + 1) + '" rx="' + shadowW + '" ry="4"/>' +
      (cfg.bar ? '<line class="an-bar" x1="24" y1="' + cfg.bar + '" x2="76" y2="' + cfg.bar + '"/>' : '') +
      '<g class="an-fig" stroke="url(#' + id + ')">' +
        '<g class="an-far">' +
          '<path class="an-seg an-far-leg" stroke-width="' + W.thigh + '"/>' +
          '<path class="an-seg an-far-shin" stroke-width="' + W.shin + '"/>' +
          '<path class="an-seg an-far-arm" stroke-width="' + W.upper + '"/>' +
          '<path class="an-seg an-far-fore" stroke-width="' + W.fore + '"/>' +
        '</g>' +
        '<path class="an-seg an-thigh" stroke-width="' + W.thigh + '"/>' +
        '<path class="an-seg an-shin" stroke-width="' + W.shin + '"/>' +
        '<path class="an-seg an-foot" stroke-width="' + W.foot + '"/>' +
        '<path class="an-seg an-torso" stroke-width="' + W.torso + '"/>' +
        '<path class="an-seg an-arm" stroke-width="' + W.upper + '"/>' +
        '<path class="an-seg an-fore" stroke-width="' + W.fore + '"/>' +
        '<circle class="an-head" r="' + SEG.head + '"/>' +
        '<circle class="an-joint an-j-sh" r="2.6"/><circle class="an-joint an-j-el" r="2.2"/>' +
        '<circle class="an-joint an-j-kn" r="2.6"/><circle class="an-joint an-j-hp" r="2.8"/>' +
      '</g>' +
      arrow +
      '</svg>';
  }

  /* ---------- المحرّك ---------- */
  function lerp(a, b, k) { return a + (b - a) * k; }
  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }

  function sample(cfg, t) {
    var k = cfg.keys;
    for (var i = 0; i < k.length - 1; i++) {
      if (t >= k[i].t && t <= k[i + 1].t) {
        var span = k[i + 1].t - k[i].t || 1;
        var f = ease((t - k[i].t) / span);
        var a = k[i], b = k[i + 1];
        var out = { hip: [lerp(a.hip[0], b.hip[0], f), lerp(a.hip[1], b.hip[1], f)] };
        ['torso', 'armU', 'armF', 'thigh', 'shin', 'foot'].forEach(function (key) {
          out[key] = lerp(a[key], b[key], f);
        });
        ['fArmU', 'fArmF', 'fThigh', 'fShin'].forEach(function (key) {
          var av = a[key] != null ? a[key] : a[key.replace('f', '').charAt(0).toLowerCase() + key.replace('f', '').slice(1)];
          var bv = b[key] != null ? b[key] : b[key.replace('f', '').charAt(0).toLowerCase() + key.replace('f', '').slice(1)];
          out[key] = lerp(av != null ? av : 0, bv != null ? bv : 0, f);
        });
        return out;
      }
    }
    return cfg.keys[0];
  }

  function paint(el, pose, cfg) {
    var near = joints(pose);
    var far = joints({
      hip: pose.hip, torso: pose.torso,
      armU: pose.fArmU != null ? pose.fArmU : pose.armU + 6,
      armF: pose.fArmF != null ? pose.fArmF : pose.armF + 6,
      thigh: pose.fThigh != null ? pose.fThigh : pose.thigh + 6,
      shin: pose.fShin != null ? pose.fShin : pose.shin + 6,
      foot: pose.foot
    });

    function set(sel, d) { var n = el.querySelector(sel); if (n) n.setAttribute('d', d); }
    set('.an-thigh', line(near.hip, near.knee));
    set('.an-shin', line(near.knee, near.ank));
    set('.an-foot', line(near.ank, near.toe));
    set('.an-torso', line(near.hip, near.sh));
    set('.an-arm', line(near.sh, near.elb));
    set('.an-fore', line(near.elb, near.hand));
    set('.an-far-leg', line(far.hip, far.knee));
    set('.an-far-shin', line(far.knee, far.ank));
    set('.an-far-arm', line(far.sh, far.elb));
    set('.an-far-fore', line(far.elb, far.hand));

    var head = el.querySelector('.an-head');
    if (head) { head.setAttribute('cx', near.head[0].toFixed(1)); head.setAttribute('cy', near.head[1].toFixed(1)); }
    var map = { '.an-j-sh': near.sh, '.an-j-el': near.elb, '.an-j-kn': near.knee, '.an-j-hp': near.hip };
    Object.keys(map).forEach(function (sel) {
      var n = el.querySelector(sel);
      if (n) { n.setAttribute('cx', map[sel][0].toFixed(1)); n.setAttribute('cy', map[sel][1].toFixed(1)); }
    });
  }

  var items = [];
  var raf = null;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function register() {
    document.querySelectorAll('.an-svg[data-anim]').forEach(function (el) {
      if (el.dataset.ready) return;
      el.dataset.ready = '1';
      var cfg = EX[el.dataset.anim] || EX.stretch;
      var item = { el: el, cfg: cfg, phase: Math.random() * 0.6, visible: true };
      items.push(item);
      paint(el, sample(cfg, 0.15), cfg);
    });
    if (reduced) return;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          items.forEach(function (it) { if (it.el === en.target) it.visible = en.isIntersecting; });
        });
      }, { rootMargin: '80px' });
      items.forEach(function (it) { io.observe(it.el); });
    }
    start();
  }

  function start() {
    if (raf) return;
    var t0 = performance.now();
    function frame(now) {
      var t = (now - t0) / 1000;
      if (document.hidden) { raf = requestAnimationFrame(frame); return; }
      items.forEach(function (it) {
        if (!it.visible || !it.el.isConnected) return;
        var p = ((t / (it.cfg.dur / 1000)) + it.phase) % 1;
        paint(it.el, sample(it.cfg, p), it.cfg);
      });
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }

  function refresh() { items = items.filter(function (it) { return it.el.isConnected; }); register(); }

  var LABEL = { pushup: 'ضغط', situp: 'بطن', pullup: 'عقلة', squat: 'قرفصاء', plank: 'بلانك', run: 'جري', jump: 'قفز', stretch: 'إطالة' };

  window.PA_ANIM = { svg: svg, typeFor: typeFor, label: LABEL, refresh: refresh };
  if (document.readyState !== 'loading') register();
  else document.addEventListener('DOMContentLoaded', register);
})();
