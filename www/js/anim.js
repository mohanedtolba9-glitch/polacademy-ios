/* رسومات متحركة للتمارين — SVG داخلي، مفيش صور ولا مكتبات */
(function () {
  var OPEN = '<svg class="an-svg" viewBox="0 0 100 100" fill="none" stroke="currentColor" ' +
    'stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
  var GROUND = '<path class="an-ground" d="M5 88h90" stroke-width="2" opacity=".22"/>';

  var ART = {
    pushup:
      '<g class="an-body">' +
        '<circle class="an-head" cx="74" cy="50" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M67 55 L45 62"/>' +
        '<path d="M45 62 L27 72"/>' +
        '<path d="M27 72 L15 81"/>' +
      '</g>' +
      '<g class="an-arm"><path d="M67 55 L70 81"/></g>' +
      '<path d="M70 81 L77 83" stroke-width="3"/>' +
      '<g class="an-arrow"><path d="M34 30 L34 42"/><path d="M29 37 L34 43 L39 37"/></g>' +
      GROUND,

    situp:
      '<g class="an-torso">' +
        '<circle class="an-head" cx="17" cy="66" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M48 76 L24 70"/>' +
        '<path d="M36 72 L28 61"/>' +
      '</g>' +
      '<g><path d="M48 76 L70 79"/><path d="M70 79 L74 86"/></g>' +
      '<g class="an-arrow"><path d="M58 40 L46 30"/><path d="M46 30 L49 40"/><path d="M46 30 L56 33"/></g>' +
      GROUND,

    pullup:
      '<path d="M16 18 H84" stroke-width="4"/>' +
      '<g class="an-arm"><path d="M40 18 L44 40"/><path d="M60 18 L56 40"/></g>' +
      '<g class="an-body">' +
        '<circle class="an-head" cx="50" cy="33" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M50 40 L50 63"/>' +
        '<path d="M50 63 L43 82"/><path d="M50 63 L57 82"/>' +
      '</g>' +
      '<g class="an-arrow"><path d="M82 60 L82 44"/><path d="M77 51 L82 43 L87 51"/></g>',

    squat:
      '<g class="an-fig">' +
        '<circle class="an-head" cx="50" cy="22" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M50 30 L50 55"/>' +
        '<path d="M50 36 L35 48"/><path d="M50 36 L65 48"/>' +
        '<path d="M50 55 L38 70 L40 84"/>' +
        '<path d="M50 55 L62 70 L60 84"/>' +
      '</g>' +
      '<g class="an-arrow"><path d="M22 42 L22 58"/><path d="M17 52 L22 59 L27 52"/></g>' +
      GROUND,

    plank:
      '<g class="an-fig">' +
        '<circle class="an-head" cx="76" cy="54" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M69 58 L44 64"/>' +
        '<path d="M44 64 L26 74"/>' +
        '<path d="M26 74 L14 83"/>' +
        '<path d="M69 58 L60 74 L50 84" stroke-width="3"/>' +
      '</g>' +
      '<g class="an-arrow"><path d="M30 34 H48"/><path d="M42 29 L49 34 L42 39"/></g>' +
      GROUND,

    run:
      '<g class="an-fig">' +
        '<circle class="an-head" cx="56" cy="24" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M54 32 L50 58"/>' +
        '<g class="an-leg an-leg-a"><path d="M50 58 L34 72 L30 84"/></g>' +
        '<g class="an-leg an-leg-b"><path d="M50 58 L64 72 L70 82"/></g>' +
        '<g class="an-arm an-arm-a"><path d="M53 38 L38 46"/></g>' +
        '<g class="an-arm an-arm-b"><path d="M53 38 L67 44"/></g>' +
      '</g>' +
      '<g class="an-arrow"><path d="M14 40 H30"/><path d="M24 35 L31 40 L24 45"/></g>' +
      GROUND,

    jump:
      '<g class="an-fig">' +
        '<circle class="an-head" cx="50" cy="24" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M50 32 L50 56"/>' +
        '<path d="M50 36 L36 22"/><path d="M50 36 L64 22"/>' +
        '<path d="M50 56 L42 70"/><path d="M50 56 L58 70"/>' +
      '</g>' +
      '<g class="an-arrow"><path d="M82 66 L82 48"/><path d="M77 55 L82 47 L87 55"/></g>' +
      GROUND,

    stretch:
      '<g class="an-torso">' +
        '<circle class="an-head" cx="50" cy="20" r="6.5" fill="currentColor" stroke="none"/>' +
        '<path d="M50 28 L50 58"/>' +
        '<path d="M50 34 L34 22"/><path d="M50 34 L66 22"/>' +
      '</g>' +
      '<path d="M50 58 L44 84"/><path d="M50 58 L56 84"/>' +
      '<g class="an-arrow"><path d="M20 36 L30 30"/><path d="M24 42 L31 31 L20 29"/></g>' +
      GROUND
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

  function svg(type, extraClass) {
    var art = ART[type] || ART.stretch;
    return OPEN.replace('class="an-svg"', 'class="an-svg an-' + type + (extraClass ? ' ' + extraClass : '') + '"') +
      art + '</svg>';
  }

  var LABEL = {
    pushup: 'ضغط', situp: 'بطن', pullup: 'عقلة', squat: 'قرفصاء',
    plank: 'بلانك', run: 'جري', jump: 'قفز', stretch: 'إطالة'
  };

  window.PA_ANIM = { svg: svg, typeFor: typeFor, label: LABEL };
})();
