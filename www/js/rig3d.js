/* مجسم تشريحي للتمارين — جسم عضلات حقيقي (écorché) بحركة مسجّلة لكل تمرين.
   الموديل: human-muscle-rig 1.2.0 © 2026 Robin Neubauer — رخصة CC BY 4.0
   https://github.com/robin38n/human-muscle-rig
   مبني على BodyParts3D © Database Center for Life Science — CC BY 4.0
   الشدّات (clips) والتلوين بالمِلوَن (palette) من نفس الحزمة. */
(function () {
  'use strict';

  var PI = Math.PI;
  var META_URL = 'models/anat.json';
  var MODEL_URL = 'models/anat.glb';

  var libs = null, metaPromise = null, modelPromise = null;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = function () { res(); }; s.onerror = function () { rej(new Error('failed ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadLibs() {
    if (libs) return libs;
    libs = loadScript('js/vendor/three.min.js')
      .then(function () { return loadScript('js/vendor/OrbitControls.js'); })
      .then(function () { return loadScript('js/vendor/GLTFLoader.js'); })
      .then(function () { if (!window.THREE) throw new Error('three missing'); return window.THREE; });
    return libs;
  }
  function loadMeta() {
    if (metaPromise) return metaPromise;
    metaPromise = fetch(META_URL).then(function (r) { return r.json(); });
    return metaPromise;
  }
  function loadMocap() {
    return fetch('models/clips.json').then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  function loadModel(THREE) {
    if (modelPromise) return modelPromise;
    modelPromise = new Promise(function (res, rej) {
      var gl = new THREE.GLTFLoader();
      gl.load(MODEL_URL, function (g) { res(g); }, undefined, function (e) { rej(e); });
    });
    return modelPromise;
  }
  function webglOK() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  /* ألوان الأدوار — من دليل المشروع (roles-and-stretch) */
  var ROLE = {
    drives:  { light: [255, 252, 135], full: [240, 100, 0] },
    assists: { light: [255, 252, 135], full: [250, 180, 80] },
    holds:   { light: [255, 252, 135], full: [250, 245, 40] }
  };
  var LAYER_COLOR = { muscles: [176, 62, 50], bones: [232, 226, 212], connective: [214, 206, 192], shell: [176, 62, 50] };

  /* كل نوع تمرين: الشدّة المسجّلة + العضلات المستهدفة + زاوية الكاميرا */
  var TYPES = {
    pushup:  { clip: 'push_up',     groups: ['chest', 'triceps', 'shoulders'], label: 'الصدر + الترايسبس', az: 74, pad: 1.46 },
    plank:   { clip: 'push_up', hold: 0, groups: ['abs', 'obliques', 'deep_core'], label: 'البطن + الوسط', az: 74, pad: 1.46 },
    squat:   { clip: 'squat', groups: ['quads', 'glutes', 'hamstrings'], label: 'الفخد الأمامي + الفلقة', az: 86, pad: 1.16 },
    pullup:  { clip: 'chin_up',     groups: ['lats', 'biceps', 'upper_back'], label: 'الضهر (لاتس) + البايسبس', az: 26, pad: 1.12, setup: 'pullup_bar' },
    situp:   { clip: 'crunch',      groups: ['abs', 'obliques'], label: 'البطن + الأوبليك', az: 72, pad: 1.3 },
    stretch: { clip: 'side_bend',   groups: ['obliques', 'lats', 'lower_back'], label: 'الجنب + الضهر', az: 6 },
    jump:    { clip: 'jump', mocap: 'jump', effortClip: 'jumping_jack', groups: ['quads', 'calves', 'glutes'], label: 'الفخد + السمانة', az: 62, pad: 1.18 },
    run:     { clip: 'run', mocap: 'run', effortClip: 'jumping_jack', groups: ['quads', 'glutes', 'calves'], label: 'الفخد + الفلقة + السمانة', az: 72, pad: 1.24 },
  };

  function mix(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }

  function mount(container) {
    var state = {
      type: 'stretch', running: false, ready: false, failed: false, unsupported: false,
      speed: 1, t: 0, front: false, dur: 1, freeze: false
    };
    var THREE = null, renderer = null, scene = null, camera = null, controls = null, clock = null;
    var model = null, mixer = null, actions = {}, mesh = null, material = null;
    var palette = null, palData = null, baseData = null, palW = 0, palRows = 8, cellPx = 4, shadeMin = 0.42;
    var meta = null, structs = [], byId = {}, cellOf = {}, patches = [], groupCells = {};
    var clipDur = {}, clipEffort = {}, clipUse = {}, clipSetup = {};
    var mocap = {}, mocapRoot = {}, mocapY = {}, mocapData = null;
    var bar = null, labelEl = null, raf = null, lastPaint = 0;
    var box = null, v3 = null;
    var clipFrames = {};

    /* ---------- بناء المشهد ---------- */
    function build() {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      var w = container.clientWidth || 320, h = container.clientHeight || 220;
      renderer.setSize(w, h, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.domElement.className = 'rig-canvas';
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 40);
      camera.position.set(1.6, 1.3, 2.6);

      scene.add(new THREE.HemisphereLight(0x9fb4d6, 0x0a0f1a, 0.8));
      var key = new THREE.DirectionalLight(0xffe9c2, 2.2);
      key.position.set(2.2, 3.4, 2.6);
      key.castShadow = true;
      key.shadow.mapSize.width = 1024; key.shadow.mapSize.height = 1024;
      key.shadow.camera.near = 0.5; key.shadow.camera.far = 12;
      key.shadow.camera.left = -2.2; key.shadow.camera.right = 2.2;
      key.shadow.camera.top = 3.2; key.shadow.camera.bottom = -1.2;
      key.shadow.bias = -0.0009;
      scene.add(key);
      var rim = new THREE.DirectionalLight(0x6f9bff, 0.9);
      rim.position.set(-2.4, 1.8, -2.2);
      scene.add(rim);
      var fill = new THREE.DirectionalLight(0xffffff, 0.55);
      fill.position.set(-1.2, 1.0, 3.0);
      scene.add(fill);

      var floor = new THREE.Mesh(
        new THREE.CircleGeometry(4.2, 48),
        new THREE.MeshStandardMaterial({ color: 0x0a1220, roughness: 0.96, metalness: 0.03 })
      );
      floor.rotation.x = -PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.66, 0.70, 64),
        new THREE.MeshBasicMaterial({ color: 0xc9a227, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ring.rotation.x = -PI / 2; ring.position.y = 0.004;
      scene.add(ring);

      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enablePan = false;
      controls.enableDamping = true;
      controls.dampingFactor = 0.09;
      controls.minDistance = 1.2;
      controls.maxDistance = 7;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = PI / 1.9;
      controls.target.set(0, 0.9, 0);

      clock = new THREE.Clock();

      labelEl = document.createElement('div');
      labelEl.className = 'rig-muscle-label';
      container.appendChild(labelEl);
    }

    /* ---------- المِلوَن ---------- */
    function buildPalette() {
      var p = meta.palette || {};
      palW = p.width || 2048; palRows = p.height || 8; cellPx = p.cellPixels || 4; shadeMin = p.shadeMin != null ? p.shadeMin : 0.42;
      palData = new Uint8Array(palW * palRows * 4);
      baseData = new Uint8Array(palW * palRows * 4);

      palette = new THREE.DataTexture(palData, palW, palRows, THREE.RGBAFormat);
      if (THREE.sRGBEncoding !== undefined) palette.encoding = THREE.sRGBEncoding;
      palette.flipY = false;
      palette.minFilter = THREE.LinearFilter;
      palette.magFilter = THREE.LinearFilter;
      palette.generateMipmaps = false;
      palette.needsUpdate = true;
    }

    function paintCell(data, cell, rgb, alpha) {
      for (var row = 0; row < palRows; row++) {
        var f = shadeMin + (1 - shadeMin) * (row / (palRows - 1));
        var r = Math.round(rgb[0] * f), g = Math.round(rgb[1] * f), b = Math.round(rgb[2] * f);
        for (var px = 0; px < cellPx; px++) {
          var i = (row * palW + cell * cellPx + px) * 4;
          data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = alpha == null ? 255 : alpha;
        }
      }
    }

    function buildBase() {
      var i;
      for (i = 0; i < structs.length; i++) {
        var s = structs[i];
        paintCell(baseData, s.cell, LAYER_COLOR[s.layer] || [176, 62, 50], 255);
      }
      for (i = 0; i < patches.length; i++) {
        var cov = byId[patches[i].covering];
        if (cov) paintCell(baseData, patches[i].cell, LAYER_COLOR[cov.layer] || [176, 62, 50], 255);
      }
    }

    function effortAt(clip, base, side, share) {
      var e = clipEffort[clip];
      if (!e) return null;
      var arr = e[base] || e[base + '_' + side];
      if (!arr || !arr.length) return null;
      var x = share * (arr.length - 1);
      var a = Math.floor(x), b = Math.min(arr.length - 1, a + 1);
      return (arr[a] + (arr[b] - arr[a]) * (x - a)) / 100;
    }

    function useRole(clip, base, side) {
      var u = clipUse[clip];
      if (!u) return null;
      var roles = ['drives', 'assists', 'holds'];
      for (var r = 0; r < roles.length; r++) {
        var m = u[roles[r]] || {};
        var v = m[base];
        if (v == null) v = m[base + '_' + side];
        if (v != null) return { role: roles[r], intensity: v };
      }
      return null;
    }

    function paintFor(type, t) {
      if (!palette || !meta) return;
      palData.set(baseData);
      var cfg = TYPES[type];
      if (!cfg) { palette.needsUpdate = true; return; }
      var clip = cfg.effortClip || cfg.clip;
      var dur = clipDur[clip] || 1;
      var share = Math.min(1, Math.max(0, (cfg.hold != null ? 0 : t) / dur));
      var wanted = {}, gi, gj;
      for (gi = 0; gi < cfg.groups.length; gi++) {
        var cells = groupCells[cfg.groups[gi]] || [];
        for (gj = 0; gj < cells.length; gj++) wanted[cells[gj]] = 1;
      }
      for (var mi = 0; mi < structs.length; mi++) {
        var ms = structs[mi];
        if (ms.layer !== 'muscles' || wanted[ms.id]) continue;
        var dk = LAYER_COLOR.muscles;
        paintCell(palData, ms.cell, [dk[0] * 0.74, dk[1] * 0.74, dk[2] * 0.74], 255);
      }
      var lit = {};
      for (var i = 0; i < structs.length; i++) {
        var s = structs[i];
        if (!wanted[s.id]) continue;
        var r = useRole(clip, s.base, s.side);
        var role = r ? r.role : 'drives';
        var inten = effortAt(clip, s.base, s.side, share);
        if (inten == null) inten = r ? r.intensity : 0.6;
        inten = Math.max(0, Math.min(1, inten));
        var col = mix(ROLE[role].light, ROLE[role].full, inten);
        var u = Math.min(1, Math.max(0.55, (inten - 0.02) / 0.20));
        col = mix(LAYER_COLOR.muscles, col, u);
        paintCell(palData, s.cell, col, 255);
        lit[s.id] = 1;
      }
      /* بقع العضلات العميقة */
      for (var p = 0; p < patches.length; p++) {
        var pt = patches[p];
        var hit = lit[pt.covering];
        if (!hit) for (var d = 0; d < pt.deep.length; d++) if (lit[pt.deep[d]]) { hit = 1; break; }
        if (hit) {
          var deep = pt.deep[0], s2 = byId[deep];
          var r2 = s2 ? useRole(clip, s2.base, s2.side) : null;
          var i2 = s2 ? effortAt(clip, s2.base, s2.side, share) : null;
          if (i2 == null) i2 = r2 ? r2.intensity : 0.6;
          var col2 = mix(ROLE[r2 ? r2.role : 'drives'].light, ROLE[r2 ? r2.role : 'drives'].full, Math.max(0, Math.min(1, i2)));
          paintCell(palData, pt.cell, col2, 255);
        }
      }
      palette.needsUpdate = true;
    }

    /* ---------- الكاميرا ---------- */
    function frameBox(clip, hold) {
      if (clipFrames[clip]) return clipFrames[clip];
      var action = actions[clip];
      if (!action) return null;
      var b = new THREE.Box3();
      var dur = clipDur[clip] || 1;
      var samples = hold != null ? 1 : 6;
      for (var i = 0; i < samples; i++) {
        var tt = hold != null ? hold : (dur * i) / Math.max(1, samples - 1);
        mixer.setTime(0);
        action.time = 0;
        mixer.update(tt);
        var r2 = rootAt(clip, tt);
        if (r2) model.position.set(r2[0], r2[1], r2[2]);
        model.updateMatrixWorld(true);
        model.traverse(function (o) { if (o.isBone) { o.getWorldPosition(v3); b.expandByPoint(v3); } });
      }
      var hy = b.max.y - b.min.y, hx = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      b.min.y -= hy * 0.03; b.max.y += hy * 0.22;
      b.min.x -= hx * 0.05; b.max.x += hx * 0.05;
      b.min.z -= hx * 0.05; b.max.z += hx * 0.05;
      var res = { min: b.min.clone(), max: b.max.clone() };
      clipFrames[clip] = res;
      return res;
    }

    function frame(type, instant) {
      if (!camera || !controls || !model) return;
      var cfg = TYPES[type] || TYPES.stretch;
      var b = frameBox(actionFor(cfg), cfg.hold);
      if (!b) return;
      var cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2;
      var dx = b.max.x - b.min.x, dy = b.max.y - b.min.y, dz = b.max.z - b.min.z;
      var az = (state.front ? 0 : (cfg.az || 78)) * PI / 180;
      var el = 9 * PI / 180;
      var viewW = Math.abs(dx * Math.cos(az)) + Math.abs(dz * Math.sin(az));
      var fovY = camera.fov * PI / 180;
      var fovX = 2 * Math.atan(Math.tan(fovY / 2) * camera.aspect);
      var pad = cfg.pad || 1.16;
      var dist = Math.max((dy / 2) / Math.tan(fovY / 2), (viewW / 2) / Math.tan(fovX / 2)) * pad;
      dist = Math.max(dist, 1.2);
      var pos = new THREE.Vector3(
        cx + dist * Math.sin(az) * Math.cos(el),
        cy + dist * Math.sin(el) + 0.02,
        cz + dist * Math.cos(az) * Math.cos(el)
      );
      camera.position.copy(pos);
      controls.target.set(cx, cy, cz);
      controls.update();
      if (labelEl) labelEl.textContent = cfg.label || '';
      state.dur = clipDur[actionFor(cfg)] || 1;
      state.frame = { clip: cfg.clip, center: [cx, cy, cz], dist: dist };
    }

    /* ---------- الأثقال (البار) ---------- */
    function buildBar() {
      var setup = (meta.setups && meta.setups.pullup_bar) || null;
      if (!setup) return;
      var mat = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.34, metalness: 0.72 });
      bar = new THREE.Group();
      setup.props.forEach(function (p) {
        var geo;
        if (p.kind === 'cylinder') geo = new THREE.CylinderGeometry(p.radius, p.radius, p.length, 20);
        else if (p.kind === 'box') geo = new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
        else return;
        var m = new THREE.Mesh(geo, mat);
        m.position.set(p.at[0], p.at[1], p.at[2]);
        if (p.axis === 'x') m.rotation.z = PI / 2;
        if (p.axis === 'z') m.rotation.x = PI / 2;
        m.castShadow = true;
        bar.add(m);
      });
      bar.visible = false;
      scene.add(bar);
    }

    /* ---------- الموديل ---------- */
    function attachModel(gltf) {
      model = gltf.scene;
      model.traverse(function (o) {
        if (o.isSkinnedMesh || o.isMesh) {
          mesh = o;
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
          var mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(function (mm) {
            if (!mm) return;
            mm.map = palette;
            mm.metalness = 0.04;
            mm.roughness = 0.66;
            if (mm.color) mm.color.setRGB(1, 1, 1);
            mm.needsUpdate = true;
          });
          material = mats[0];
        }
      });
      scene.add(model);

      mixer = new THREE.AnimationMixer(model);
      (gltf.animations || []).forEach(function (c) {
        var a = mixer.clipAction(c);
        a.clampWhenFinished = true;
        a.setLoop(THREE.LoopRepeat, Infinity);
        actions[c.name] = a;
      });
      /* حركة مسجّلة (mocap) — بتتحول لـAnimationClip وقت التحميل */
      if (mocapData) {
        Object.keys(mocapData).forEach(function (key) {
          var d = mocapData[key];
          if (!d || !d.bones) return;
          var n = d.frames, fps = d.fps || 30, times = [], i;
          for (i = 0; i < n; i++) times.push(i / fps);
          var tracks = [];
          Object.keys(d.bones).forEach(function (b) {
            var arr = d.bones[b], vals = new Float32Array(n * 4);
            for (var k = 0; k < n; k++) {
              vals[k * 4] = arr[k][0]; vals[k * 4 + 1] = arr[k][1];
              vals[k * 4 + 2] = arr[k][2]; vals[k * 4 + 3] = arr[k][3];
            }
            tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, vals));
          });
          var clip = new THREE.AnimationClip('mocap_' + key, n / fps, tracks);
          var a = mixer.clipAction(clip);
          a.setLoop(THREE.LoopRepeat, Infinity);
          actions['mocap_' + key] = a;
          clipDur['mocap_' + key] = n / fps;
          mocapRoot['mocap_' + key] = d.root || null;
        });
      }
      buildBar();
      state.ready = true;
      setType(state.type);
      resize();
      loop();
      if (typeof state.onReady === 'function') { try { state.onReady(); } catch (e) {} }
    }

    /* ---------- التشغيل ---------- */
    function actionFor(cfg) { return cfg.mocap ? ('mocap_' + cfg.mocap) : cfg.clip; }

    function rootAt(name, t) {
      var rt = mocapRoot[name];
      if (!rt || !rt.length) return null;
      var d = clipDur[name] || 1;
      var f = (t / d) * (rt.length - 1);
      var i0 = Math.floor(f), i1 = Math.min(rt.length - 1, i0 + 1), u = f - i0;
      var y0 = mocapY[name] != null ? mocapY[name] : 0;
      return [
        rt[i0][0] + (rt[i1][0] - rt[i0][0]) * u,
        rt[i0][1] + (rt[i1][1] - rt[i0][1]) * u + y0,
        rt[i0][2] + (rt[i1][2] - rt[i0][2]) * u
      ];
    }

    function calibrateMocap(name) {
      if (mocapY[name] != null) return mocapY[name];
      var a = actions[name];
      if (!a) return 0;
      var dur = clipDur[name] || 1, minY = Infinity, i, v = new THREE.Vector3();
      mocapY[name] = 0;
      for (i = 0; i <= 10; i++) {
        mixer.setTime(0); a.time = 0; mixer.update(dur * i / 10);
        var r0 = rootAt(name, dur * i / 10);
        if (r0) model.position.set(r0[0], r0[1], r0[2]);
        model.updateMatrixWorld(true);
        ['toes_l', 'toes_r', 'foot_l', 'foot_r'].forEach(function (bn) {
          var b = model.getObjectByName(bn);
          if (b) { b.getWorldPosition(v); if (v.y < minY) minY = v.y; }
        });
      }
      mixer.setTime(0);
      mocapY[name] = isFinite(minY) ? (mocapY[name] || 0) - minY : 0;
      var r1 = rootAt(name, 0);
      if (r1) model.position.set(r1[0], r1[1], r1[2]);
      model.updateMatrixWorld(true);
      return mocapY[name];
    }

    function setType(type) {
      var cfg = TYPES[type];
      state.unsupported = !cfg;
      state.type = type;
      state.t = 0;
      if (!state.ready || state.unsupported || !cfg || !actions[actionFor(cfg)]) {
        if (labelEl) labelEl.style.display = 'none';
        if (bar) bar.visible = false;
        return;
      }
      if (labelEl) labelEl.style.display = '';
      for (var k in actions) actions[k].stop();
      var an = actionFor(cfg);
      var a = actions[an];
      a.reset();
      a.setEffectiveWeight(1);
      a.play();
      if (cfg.hold != null) { a.paused = true; a.time = cfg.hold; mixer.update(0); }
      else { a.paused = false; a.time = 0; mixer.update(0); }
      if (bar) bar.visible = !!cfg.setup;
      if (state._lastClip !== cfg.clip) { state._lastClip = cfg.clip; }
      if (cfg.mocap) calibrateMocap(an);
      paintFor(type, 0);
      frame(type, true);
      render();
    }

    function setSpeed(s) { state.speed = s; if (mixer) mixer.timeScale = s; }

    function sideView() { state.front = !state.front; frame(state.type, true); }

    function resize() {
      if (!renderer) return;
      var w = container.clientWidth || 320, h = container.clientHeight || 220;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    }

    function render() { if (renderer && scene && camera) renderer.render(scene, camera); }

    state.probe = function () {
      var out = [];
      if (!model || !THREE) return out;
      var p = new THREE.Vector3();
      model.traverse(function (o) {
        if (o.isBone) { o.getWorldPosition(p); out.push([o.name, p.x, p.y, p.z]); }
      });
      return out;
    };

    function loop() {
      if (raf || !renderer) return;
      var tick = function () {
        raf = requestAnimationFrame(tick);
        if (!state.running || state.unsupported) return;
        var dt = Math.min(clock.getDelta(), 0.05);
        var cfg = TYPES[state.type];
        if (!cfg) return;
        var an = actionFor(cfg);
        var a = actions[an];
        if (!a) return;
        if (state.freeze) {
          if (mixer) mixer.setTime(0);
          if (a) { a.time = state.t; a.paused = false; mixer.update(0); }
          var rpf = rootAt(an, state.t);
          if (rpf && model) model.position.set(rpf[0], rpf[1], rpf[2]);
          if (performance.now() - lastPaint > 60) { lastPaint = performance.now(); paintFor(state.type, state.t); }
          controls.update(); render();
          return;
        }
        if (cfg.hold == null) {
          mixer.update(dt);
          var d = clipDur[an] || 1;
          state.t = a.time % d;
        } else {
          state.t = cfg.hold;
        }
        var rp = rootAt(an, state.t);
        if (rp && model) model.position.set(rp[0], rp[1], rp[2]);
        var now = performance.now();
        if (now - lastPaint > 80) { lastPaint = now; paintFor(state.type, state.t); }
        controls.update();
        render();
      };
      raf = requestAnimationFrame(tick);
    }

    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = null; }

    function dispose() {
      stopLoop();
      window.removeEventListener('resize', resize);
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      if (scene) scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      });
      if (labelEl && labelEl.parentNode) labelEl.parentNode.removeChild(labelEl);
      state.ready = false;
    }

    loadLibs()
      .then(function (T) {
        THREE = T; v3 = new THREE.Vector3(); box = new THREE.Box3();
        build();
        setTimeout(function () { if (state.ready) resize(); }, 260);
        return loadMeta();
      })
      .then(function (m) {
        meta = m;
        structs = m.structures || [];
        structs.forEach(function (s) { byId[s.id] = s; cellOf[s.id] = s.cell; });
        patches = m.patches || [];
        Object.keys(m.groups || {}).forEach(function (g) { groupCells[g] = m.groups[g]; });
        Object.keys(m.clips || {}).forEach(function (k) {
          clipDur[k] = m.clips[k].dur || 1;
          clipEffort[k] = m.clips[k].effort || null;
          clipUse[k] = m.clips[k].use || null;
          clipSetup[k] = m.clips[k].setup || null;
        });
        buildPalette();
        buildBase();
        return loadMocap().then(function (md) { mocapData = md; return loadModel(THREE); });
      })
      .then(function (gltf) {
        attachModel(gltf);
        window.addEventListener('resize', resize);
      })
      .catch(function (e) { state.failed = true; });

    window.__rig = state;
    state.setType = setType;
    state.setSpeed = setSpeed;
    state.sideView = sideView;
    state.resize = resize;
    state.dispose = dispose;
    state.hasCanvas = function () { return !!(renderer && renderer.domElement && renderer.domElement.parentNode); };
    state.paintFor = paintFor;
    state.frameFor = frame;
    return state;
  }

  window.PA_RIG3D = { mount: mount, webglOK: webglOK, TYPES: TYPES,
    supports: function (t) { return !!(TYPES[t] && TYPES[t].clip); } };
})();
