/**
 * Phase 1 Models: Gingerbread House Architecture, Doors & Windows,
 * 3D Piped Icing (Freehand, Scallop Lace, Dripping Icicles), and Candies.
 * Also registers exact compound colliders for every model type.
 */
(function (global) {
  'use strict';

  const builders = Object.create(null);

  function registerModel(type, builderFn, colliderFn) {
    builders[type] = builderFn;
    if (colliderFn && global.SandboxCollision) {
      global.SandboxCollision.registerCollider(type, colliderFn);
    }
  }

  function enableShadows(group) {
    group.traverse(function (obj) {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return group;
  }

  // ----- 1. Gingerbread Wall Panel ('wall') -----
  // Origin at bottom-center (y=0 rests flush on ground or lower wall)
  registerModel(
    'wall',
    function (item) {
      const p = item.params || {};
      const w = p.width || 2.4;
      const h = p.height || 1.8;
      const t = p.thickness || 0.18;

      const group = new THREE.Group();
      const gb = global.SandboxTextures.getGingerbreadTextures(item.color || '#b66b32');
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), gb.wallMaterials);
      mesh.position.y = h * 0.5;
      mesh.userData.attachSurface = true;
      group.add(mesh);

      // Subtle piped icing seam strip along very bottom base to look baked onto snow
      const baseIcing = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.02, 0.045, t + 0.025),
        global.SandboxTextures.getIcingMaterial('#fffaf3')
      );
      baseIcing.position.y = 0.0225;
      group.add(baseIcing);

      return enableShadows(group);
    },
    function (item) {
      const p = item.params || {};
      const w = p.width || 2.4;
      const h = p.height || 1.8;
      const t = p.thickness || 0.18;
      return [{ type: 'box', center: [0, h * 0.5, 0], halfExtents: [w * 0.5, h * 0.5, t * 0.5] }];
    }
  );

  // ----- 2. Gingerbread Gable Wall ('gable') -----
  // Triangular peak wall matching roof width & pitch angle (origin at bottom-center)
  registerModel(
    'gable',
    function (item) {
      const p = item.params || {};
      const w = p.width || 2.4;
      const pitchDeg = p.pitch || 38;
      const t = p.thickness || 0.18;
      const peakH = Math.max(0.35, (w * 0.5) * Math.tan(THREE.MathUtils.degToRad(pitchDeg)));

      const shape = new THREE.Shape();
      shape.moveTo(-w * 0.5, 0);
      shape.lineTo(w * 0.5, 0);
      shape.lineTo(0, peakH);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: t,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.01,
        bevelSegments: 2
      });
      extrudeGeo.translate(0, 0, -t * 0.5);

      // Normalize UVs to 0..1 for baked edge crust gradient
      const uv = extrudeGeo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (uv.getX(i) + w * 0.5) / w, uv.getY(i) / Math.max(0.1, peakH));
      }
      uv.needsUpdate = true;

      const gb = global.SandboxTextures.getGingerbreadTextures(item.color || '#b66b32');
      const mesh = new THREE.Mesh(extrudeGeo, [gb.faceMat, gb.cutMat]);
      mesh.userData.attachSurface = true;

      const group = new THREE.Group();
      group.add(mesh);
      return enableShadows(group);
    },
    function (item) {
      const p = item.params || {};
      const w = p.width || 2.4;
      const pitchDeg = p.pitch || 38;
      const t = p.thickness || 0.18;
      const peakH = Math.max(0.35, (w * 0.5) * Math.tan(THREE.MathUtils.degToRad(pitchDeg)));
      // Compound 3-tier stepped boxes hugging strictly inside the triangle outline
      return [
        { type: 'box', center: [0, peakH * 0.16, 0], halfExtents: [w * 0.41, peakH * 0.16, t * 0.5] },
        { type: 'box', center: [0, peakH * 0.48, 0], halfExtents: [w * 0.25, peakH * 0.16, t * 0.5] },
        { type: 'box', center: [0, peakH * 0.78, 0], halfExtents: [w * 0.11, peakH * 0.15, t * 0.5] }
      ];
    }
  );

  // ----- 3. Gingerbread Roof Slope Panel ('roof') -----
  // Single pitched roof slab (origin at ridge-center top pivot or lower-center; we put origin at panel center for clean rotation/pitch)
  // Actually: putting origin at the EAVE-TO-RIDGE midpoint along X=0, tilted around Z by pitchDeg!
  // Let's make 'roof-pair' (complete symmetrical pitched roof) AND 'roof' (single roof slab) so both single-slab & symmetrical assembly are super easy!
  registerModel(
    'roof',
    function (item) {
      const p = item.params || {};
      const length = p.length || 2.8;   // along Z (ridge length)
      const slope = p.slope || 1.85;    // slant width along roof slope
      const pitchDeg = p.pitch || 38;
      const t = p.thickness || 0.16;
      const side = p.side === 'left' ? -1 : 1; // +1 slopes down toward +X, -1 slopes down toward -X

      const group = new THREE.Group();
      const gb = global.SandboxTextures.getGingerbreadTextures(item.color || '#a85f2b');

      const slab = new THREE.Mesh(new THREE.BoxGeometry(slope, t, length), gb.roofMaterials);
      const rad = THREE.MathUtils.degToRad(pitchDeg) * (-side);
      slab.rotation.z = rad;
      slab.position.set(0, Math.abs(Math.sin(rad)) * slope * 0.5 + t * 0.5, 0);
      slab.userData.attachSurface = true;
      group.add(slab);

      // Optional snow/icing glaze edge cap along the ridge
      return enableShadows(group);
    },
    function (item) {
      const p = item.params || {};
      const length = p.length || 2.8;
      const slope = p.slope || 1.85;
      const pitchDeg = p.pitch || 38;
      const t = p.thickness || 0.16;
      const side = p.side === 'left' ? -1 : 1;
      const rad = THREE.MathUtils.degToRad(pitchDeg) * (-side);
      const cy = Math.abs(Math.sin(rad)) * slope * 0.5 + t * 0.5;
      return [{
        type: 'box',
        center: [0, cy, 0],
        halfExtents: [slope * 0.5, t * 0.5, length * 0.5],
        rot: [0, 0, rad]
      }];
    }
  );

  // Complete Symmetrical Pitched Roof ('roof-gable') — spans house width cleanly with adjustable pitch & overhang!
  // Origin at bottom wall-plate plane (y=0 sits directly on top of walls!)
  registerModel(
    'roof-gable',
    function (item) {
      const p = item.params || {};
      const span = p.width || 2.4;       // house wall-to-wall span along X
      const length = p.length || 2.85;   // ridge length along Z (includes front/back overhang)
      const pitchDeg = p.pitch || 38;
      const overhang = p.overhang || 0.34;
      const t = p.thickness || 0.16;

      const rad = THREE.MathUtils.degToRad(pitchDeg);
      const halfSpan = span * 0.5;
      const peakY = halfSpan * Math.tan(rad);
      const slopeLen = (halfSpan + overhang) / Math.cos(rad);

      const group = new THREE.Group();
      const gb = global.SandboxTextures.getGingerbreadTextures(item.color || '#a85f2b');

      // Right slope (+X): bottom surface rests cleanly on (0, peakY) -> (halfSpan, 0) -> eave!
      // Slope direction u = (cos, -sin), outward normal n = (sin, cos)
      const cx = Math.cos(rad) * (slopeLen * 0.5) + Math.sin(rad) * (t * 0.5);
      const cy = peakY - Math.sin(rad) * (slopeLen * 0.5) + Math.cos(rad) * (t * 0.5);
      const ridgeTopY = peakY + (t / Math.cos(rad));

      const rightSlab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, t, length), gb.roofMaterials);
      rightSlab.position.set(cx, cy, 0);
      rightSlab.rotation.z = -rad;
      rightSlab.userData.attachSurface = true;
      group.add(rightSlab);

      // Left slope (-X)
      const leftSlab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, t, length), gb.roofMaterials);
      leftSlab.position.set(-cx, cy, 0);
      leftSlab.rotation.z = rad;
      leftSlab.userData.attachSurface = true;
      group.add(leftSlab);

      // Glossy icing ridge beam sealing the top apex cleanly (zero seam crack!)
      const icingMat = global.SandboxTextures.getIcingMaterial('#fffaf4');
      const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, length + 0.04, 12), icingMat);
      ridgeCap.rotation.x = Math.PI * 0.5;
      ridgeCap.position.set(0, ridgeTopY - 0.02, 0);
      group.add(ridgeCap);

      // Soft rounded end-caps on ridge
      const capF = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), icingMat);
      capF.position.set(0, ridgeTopY - 0.02, (length + 0.04) * 0.5);
      const capB = capF.clone();
      capB.position.z = -(length + 0.04) * 0.5;
      group.add(capF, capB);

      return enableShadows(group);
    },
    function (item) {
      const p = item.params || {};
      const span = p.width || 2.4;
      const length = p.length || 2.85;
      const pitchDeg = p.pitch || 38;
      const overhang = p.overhang || 0.34;
      const t = p.thickness || 0.16;

      const rad = THREE.MathUtils.degToRad(pitchDeg);
      const halfSpan = span * 0.5;
      const peakY = halfSpan * Math.tan(rad);
      const slopeLen = (halfSpan + overhang) / Math.cos(rad);
      const cx = Math.cos(rad) * (slopeLen * 0.5) + Math.sin(rad) * (t * 0.5);
      const cy = peakY - Math.sin(rad) * (slopeLen * 0.5) + Math.cos(rad) * (t * 0.5);

      return [
        { type: 'box', center: [cx, cy, 0], halfExtents: [slopeLen * 0.5, t * 0.5, length * 0.5], rot: [0, 0, -rad] },
        { type: 'box', center: [-cx, cy, 0], halfExtents: [slopeLen * 0.5, t * 0.5, length * 0.5], rot: [0, 0, rad] }
      ];
    }
  );

  // ----- 4. Gingerbread Chimney ('chimney') -----
  registerModel(
    'chimney',
    function (item) {
      const group = new THREE.Group();
      const gb = global.SandboxTextures.getGingerbreadTextures(item.color || '#9d5526');
      const icingMat = global.SandboxTextures.getIcingMaterial('#fffaf4');

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.46), gb.wallMaterials);
      body.position.y = 0.475;
      body.userData.attachSurface = true;
      group.add(body);

      // Crown rim
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.56), gb.faceMat);
      rim.position.y = 0.96;
      group.add(rim);

      // Dark flue hollow inside top
      const flue = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.05, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.95 })
      );
      flue.position.y = 1.005;
      group.add(flue);

      // Frosting/snow drips around rim
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const dx = Math.cos(ang) * 0.25;
        const dz = Math.sin(ang) * 0.25;
        const drip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), icingMat);
        drip.scale.set(1, 1.35 + (i % 2) * 0.4, 1);
        drip.position.set(dx, 0.96, dz);
        group.add(drip);
      }
      return enableShadows(group);
    },
    function () {
      return [
        { type: 'box', center: [0, 0.48, 0], halfExtents: [0.24, 0.48, 0.24] },
        { type: 'box', center: [0, 0.96, 0], halfExtents: [0.29, 0.08, 0.29] }
      ];
    }
  );

  // ----- 5. Doors (Surface-attached to wall along +Z normal) -----
  // Origin at center-back (z = 0 lies flush on wall face, builds outward to +z)
  registerModel(
    'door-arch',
    function (item) {
      const group = new THREE.Group();
      const isPink = (item.color || '').toLowerCase() === '#f472a8' || (item.color || '').toLowerCase() === '#e85a93';
      const doorMat = isPink
        ? global.SandboxTextures.getIcingMaterial(item.color)
        : global.SandboxTextures.getWoodMaterial(item.color || '#7c3f21');
      const icingMat = global.SandboxTextures.getIcingMaterial('#fffaf4');
      const caneMat = global.SandboxTextures.getCandyCaneMaterial(isPink ? '#ff6ea1' : '#e63946');
      const knobMat = global.SandboxTextures.getOrnamentMaterial(isPink ? '#ef233c' : '#f0be4a', isPink ? 'glossy' : 'metallic');

      const w = 0.68, rectH = 0.68, archR = w * 0.5;
      const doorShape = new THREE.Shape();
      doorShape.moveTo(-w * 0.5, 0);
      doorShape.lineTo(w * 0.5, 0);
      doorShape.lineTo(w * 0.5, rectH);
      doorShape.absarc(0, rectH, archR, 0, Math.PI, false);
      doorShape.closePath();

      // Door panel recessed slightly inside frame
      const panelGeo = new THREE.ExtrudeGeometry(doorShape, {
        depth: 0.048,
        bevelEnabled: true,
        bevelSize: 0.01,
        bevelThickness: 0.01,
        bevelSegments: 2
      });
      const panel = new THREE.Mesh(panelGeo, doorMat);
      panel.position.set(0, -0.52, 0.006);
      group.add(panel);

      // Raised icing/candy arch frame around door
      const frameCurvePts = [];
      frameCurvePts.push(new THREE.Vector3(-w * 0.5 - 0.032, -0.52, 0.048));
      frameCurvePts.push(new THREE.Vector3(-w * 0.5 - 0.032, -0.52 + rectH, 0.048));
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI - (i / 14) * Math.PI;
        frameCurvePts.push(new THREE.Vector3(Math.cos(a) * (archR + 0.032), -0.52 + rectH + Math.sin(a) * (archR + 0.032), 0.048));
      }
      frameCurvePts.push(new THREE.Vector3(w * 0.5 + 0.032, -0.52, 0.048));
      const frameCurve = new THREE.CatmullRomCurve3(frameCurvePts);
      const frameMesh = new THREE.Mesh(new THREE.TubeGeometry(frameCurve, 40, 0.045, 10, false), isPink ? caneMat : icingMat);
      group.add(frameMesh);

      // Cute inner white icing arch detail
      const innerPts = [];
      innerPts.push(new THREE.Vector3(-w * 0.34, -0.44, 0.062));
      innerPts.push(new THREE.Vector3(-w * 0.34, -0.46 + rectH * 0.92, 0.062));
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI - (i / 10) * Math.PI;
        innerPts.push(new THREE.Vector3(Math.cos(a) * (w * 0.34), -0.46 + rectH * 0.92 + Math.sin(a) * (w * 0.34), 0.062));
      }
      innerPts.push(new THREE.Vector3(w * 0.34, -0.44, 0.062));
      const innerArch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts), 28, 0.016, 8, false), icingMat);
      group.add(innerArch);

      // Cute candy doorknob
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), knobMat);
      knob.position.set(0.14, -0.06, 0.088);
      group.add(knob);

      const step = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.055, 0.14), icingMat);
      step.position.set(0, -0.51, 0.06);
      group.add(step);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0.02, 0.06], halfExtents: [0.38, 0.55, 0.07] }];
    }
  );

  registerModel(
    'door-double',
    function (item) {
      const group = new THREE.Group();
      const woodMat = global.SandboxTextures.getWoodMaterial(item.color || '#8c2d2d');
      const icingMat = global.SandboxTextures.getIcingMaterial('#fffaf4');
      const goldMat = global.SandboxTextures.getOrnamentMaterial('#f0be4a', 'metallic');
      const glassMat = global.SandboxTextures.createWindowGlassMaterial('#ffdda6');

      const w = 0.88, h = 1.06;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.08, 0.055), icingMat);
      frame.position.set(0, 0, 0.025);
      group.add(frame);

      for (let s = -1; s <= 1; s += 2) {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, h - 0.04, 0.055), woodMat);
        leaf.position.set(s * w * 0.24, -0.01, 0.042);
        group.add(leaf);

        const pane = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, h * 0.34, 0.02), glassMat);
        pane.position.set(s * w * 0.24, 0.22, 0.068);
        group.add(pane);

        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), goldMat);
        knob.position.set(s * 0.06, -0.06, 0.088);
        group.add(knob);
      }

      const step = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.06, 0.16), icingMat);
      step.position.set(0, -h * 0.5 - 0.01, 0.07);
      group.add(step);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0, 0.06], halfExtents: [0.49, 0.57, 0.07] }];
    }
  );

  // ----- 6. Windows (Surface-attached to wall along +Z normal) -----
  registerModel(
    'window-square',
    function (item) {
      const group = new THREE.Group();
      const icingMat = global.SandboxTextures.getIcingMaterial(item.color || '#fffaf4');
      const glassMat = global.SandboxTextures.createWindowGlassMaterial('#ffdfa6');

      const w = 0.62, h = 0.62;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, h - 0.08, 0.03), glassMat);
      pane.position.set(0, 0, 0.022);
      group.add(pane);

      // Outer frame bars + puffy snow-draped top lintel & sill
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.07, 0.065), icingMat);
      topBar.position.set(0, h * 0.5, 0.038);
      for (let i = -2; i <= 2; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.052 + (i % 2 === 0 ? 0.01 : 0), 10, 8), icingMat);
        puff.scale.set(1.2, 0.85, 0.9);
        puff.position.set(i * (w * 0.24), h * 0.52, 0.052);
        group.add(puff);
      }
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.075, 0.12), icingMat);
      botBar.position.set(0, -h * 0.5, 0.058);
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.065, h, 0.06), icingMat);
      leftBar.position.set(-w * 0.5, 0, 0.035);
      const rightBar = leftBar.clone();
      rightBar.position.x = w * 0.5;

      // Cross mullions
      const vMul = new THREE.Mesh(new THREE.BoxGeometry(0.036, h - 0.06, 0.05), icingMat);
      vMul.position.set(0, 0, 0.038);
      const hMul = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.036, 0.05), icingMat);
      hMul.position.set(0, 0, 0.038);

      group.add(topBar, botBar, leftBar, rightBar, vMul, hMul);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0, 0.045], halfExtents: [0.35, 0.35, 0.055] }];
    }
  );

  registerModel(
    'window-arch',
    function (item) {
      const group = new THREE.Group();
      const icingMat = global.SandboxTextures.getIcingMaterial(item.color || '#fffaf4');
      const glassMat = global.SandboxTextures.createWindowGlassMaterial('#ffdfa6');

      const w = 0.56, r = w * 0.5, rectH = 0.38;
      const sh = new THREE.Shape();
      sh.moveTo(-r, -0.32);
      sh.lineTo(r, -0.32);
      sh.lineTo(r, -0.32 + rectH);
      sh.absarc(0, -0.32 + rectH, r, 0, Math.PI, false);
      sh.closePath();

      const pane = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }), glassMat);
      pane.position.z = 0.012;
      group.add(pane);

      // Piped arch border
      const pts = [new THREE.Vector3(-r, -0.32, 0.04), new THREE.Vector3(-r, -0.32 + rectH, 0.04)];
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI - (i / 12) * Math.PI;
        pts.push(new THREE.Vector3(Math.cos(a) * r, -0.32 + rectH + Math.sin(a) * r, 0.04));
      }
      pts.push(new THREE.Vector3(r, -0.32, 0.04));
      const archFrame = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.034, 8, false), icingMat);
      group.add(archFrame);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.065, 0.11), icingMat);
      sill.position.set(0, -0.33, 0.055);
      const vMul = new THREE.Mesh(new THREE.BoxGeometry(0.032, rectH + r - 0.04, 0.045), icingMat);
      vMul.position.set(0, -0.32 + (rectH + r) * 0.5, 0.038);
      const hMul = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.032, 0.045), icingMat);
      hMul.position.set(0, -0.32 + rectH, 0.038);
      group.add(sill, vMul, hMul);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0.01, 0.045], halfExtents: [0.33, 0.36, 0.055] }];
    }
  );

  registerModel(
    'window-round',
    function (item) {
      const group = new THREE.Group();
      const icingMat = global.SandboxTextures.getIcingMaterial(item.color || '#fffaf4');
      const glassMat = global.SandboxTextures.createWindowGlassMaterial('#ffdfa6');

      const r = 0.28;
      const pane = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.02, r - 0.02, 0.028, 22), glassMat);
      pane.rotation.x = Math.PI * 0.5;
      pane.position.z = 0.022;
      group.add(pane);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.036, 10, 24), icingMat);
      ring.position.z = 0.042;
      group.add(ring);

      const vMul = new THREE.Mesh(new THREE.BoxGeometry(0.03, r * 1.9, 0.042), icingMat);
      vMul.position.z = 0.038;
      const hMul = new THREE.Mesh(new THREE.BoxGeometry(r * 1.9, 0.03, 0.042), icingMat);
      hMul.position.z = 0.038;
      group.add(vMul, hMul);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, 0, 0.04], radius: 0.31, height: 0.09, rot: [Math.PI * 0.5, 0, 0] }];
    }
  );

  // ----- 7. 3D Piped Icing (Freehand, Scallop Lace, Dripping Icicles) -----
  // Points are stored in local coordinates relative to item.pos!
  function buildIcingTube(item, mode) {
    const p = item.params || {};
    const rawPts = Array.isArray(p.points) && p.points.length >= 2
      ? p.points
      : [[-0.5, 0, 0], [0.5, 0, 0]];
    const radius = p.radius || 0.038;
    const mat = global.SandboxTextures.getIcingMaterial(item.color || '#fffaf4');
    const group = new THREE.Group();

    const pts = rawPts.map(function (pt) {
      return new THREE.Vector3(pt[0], pt[1], pt[2]);
    });

    // Deduplicate near-identical consecutive points
    const cleanPts = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].distanceTo(cleanPts[cleanPts.length - 1]) > 0.015) {
        cleanPts.push(pts[i]);
      }
    }
    if (cleanPts.length < 2) {
      cleanPts.push(cleanPts[0].clone().add(new THREE.Vector3(0.04, 0, 0)));
    }

    const baseCurve = new THREE.CatmullRomCurve3(cleanPts);
    const totalLen = Math.max(0.05, baseCurve.getLength());

    if (mode === 'scallop') {
      // Wavy scallop lace along the dragged path!
      const waveCount = Math.max(3, Math.round(totalLen / 0.19));
      const samples = waveCount * 6;
      const wavePts = [];
      const downDir = p.waveDir
        ? new THREE.Vector3(p.waveDir[0], p.waveDir[1], p.waveDir[2]).normalize()
        : new THREE.Vector3(0, -1, 0);
      const normalDir = p.normal ? new THREE.Vector3(p.normal[0], p.normal[1], p.normal[2]).normalize() : new THREE.Vector3(0, 0, 1);

      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const pt = baseCurve.getPoint(u);
        const wave = Math.abs(Math.sin(u * waveCount * Math.PI));
        pt.addScaledVector(downDir, wave * radius * 2.8);
        pt.addScaledVector(normalDir, wave * radius * 0.4);
        wavePts.push(pt);
      }
      const scallopCurve = new THREE.CatmullRomCurve3(wavePts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(scallopCurve, Math.min(220, samples * 2), radius * 0.88, 8, false),
        mat
      );
      group.add(tube);

      if (!p.noRail) {
        const rail = new THREE.Mesh(
          new THREE.TubeGeometry(baseCurve, Math.min(120, Math.max(12, Math.round(totalLen * 24))), radius * 0.95, 8, false),
          mat
        );
        group.add(rail);
      }

      if (!p.noRail) {
        const dotGeo = new THREE.SphereGeometry(radius * 0.72, 8, 6);
        for (let w = 0; w < waveCount; w++) {
          const u = (w + 0.5) / waveCount;
          const pt = baseCurve.getPoint(u).addScaledVector(downDir, radius * 2.95).addScaledVector(normalDir, radius * 0.4);
          const dot = new THREE.Mesh(dotGeo, mat);
          dot.position.copy(pt);
          group.add(dot);
        }
      }
    } else if (mode === 'icicle') {
      // Glossy icing rail + organic hanging teardrops/icicles!
      const segs = Math.min(140, Math.max(12, Math.round(totalLen * 26)));
      const rail = new THREE.Mesh(new THREE.TubeGeometry(baseCurve, segs, radius * 1.08, 10, false), mat);
      group.add(rail);

      // Rounded ends
      const capGeo = new THREE.SphereGeometry(radius * 1.08, 10, 8);
      const capA = new THREE.Mesh(capGeo, mat);
      capA.position.copy(cleanPts[0]);
      const capB = new THREE.Mesh(capGeo, mat);
      capB.position.copy(cleanPts[cleanPts.length - 1]);
      group.add(capA, capB);

      const dripCount = Math.max(2, Math.round(totalLen / 0.14));
      for (let i = 0; i <= dripCount; i++) {
        const u = i / dripCount;
        const pt = baseCurve.getPoint(u);
        const dripLen = (0.09 + ((i * 37) % 10) * 0.016) * (radius / 0.038);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.72, dripLen, 8), mat);
        cone.rotation.x = Math.PI;
        cone.position.set(pt.x, pt.y - dripLen * 0.5, pt.z);
        group.add(cone);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.34, 8, 6), mat);
        tip.position.set(pt.x, pt.y - dripLen, pt.z);
        group.add(tip);
      }
    } else {
      // Freehand piped icing line (round glossy bead + hemispherical caps!)
      const segs = Math.min(180, Math.max(10, cleanPts.length * 4));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(baseCurve, segs, radius, 9, false), mat);
      group.add(tube);

      const capGeo = new THREE.SphereGeometry(radius, 9, 7);
      const capA = new THREE.Mesh(capGeo, mat);
      capA.position.copy(cleanPts[0]);
      const capB = new THREE.Mesh(capGeo, mat);
      capB.position.copy(cleanPts[cleanPts.length - 1]);
      group.add(capA, capB);
    }

    return enableShadows(group);
  }

  function icingCollider(item) {
    const p = item.params || {};
    const pts = Array.isArray(p.points) && p.points.length >= 2 ? p.points : [[0, 0, 0]];
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pts.length; i++) {
      for (let k = 0; k < 3; k++) {
        if (pts[i][k] < min[k]) min[k] = pts[i][k];
        if (pts[i][k] > max[k]) max[k] = pts[i][k];
      }
    }
    const r = (p.radius || 0.038) * 1.4;
    return [{
      type: 'box',
      center: [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5],
      halfExtents: [
        Math.max(r, (max[0] - min[0]) * 0.5 + r),
        Math.max(r, (max[1] - min[1]) * 0.5 + r),
        Math.max(r, (max[2] - min[2]) * 0.5 + r)
      ]
    }];
  }

  registerModel('icing-freehand', function (item) { return buildIcingTube(item, 'freehand'); }, icingCollider);
  registerModel('icing-scallop', function (item) { return buildIcingTube(item, 'scallop'); }, icingCollider);
  registerModel('icing-icicle', function (item) { return buildIcingTube(item, 'icicle'); }, icingCollider);

  // ----- 8. Candies (Origin at base-center y = 0, oriented along +Y surface normal!) -----
  // Gumdrop (translucent sugar-dusted dome)
  registerModel(
    'candy-gumdrop',
    function (item) {
      const group = new THREE.Group();
      const mat = global.SandboxTextures.getGumdropMaterial(item.color || '#e63946');
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.115, 0.0),
        new THREE.Vector2(0.11, 0.04),
        new THREE.Vector2(0.092, 0.12),
        new THREE.Vector2(0.055, 0.18),
        new THREE.Vector2(0.0, 0.20)
      ];
      const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), mat);
      group.add(mesh);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0.095, 0], radius: 0.115 }];
    }
  );

  // Peppermint Swirl Disc
  registerModel(
    'candy-peppermint',
    function (item) {
      const group = new THREE.Group();
      const faceMat = global.SandboxTextures.getPeppermintMaterial(item.color || '#d92638');
      const rimMat = global.SandboxTextures.getIcingMaterial('#fffdf9');
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.065, 24), [rimMat, faceMat, faceMat]);
      disc.position.y = 0.0325;
      group.add(disc);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, 0.035, 0], radius: 0.155, height: 0.07 }];
    }
  );

  // Candy Cane (3D bent striped tube)
  registerModel(
    'candy-cane',
    function (item) {
      const group = new THREE.Group();
      const mat = global.SandboxTextures.getCandyCaneMaterial(item.color || '#d92638');
      const pts = [];
      pts.push(new THREE.Vector3(0, 0, 0));
      pts.push(new THREE.Vector3(0, 0.34, 0));
      pts.push(new THREE.Vector3(0, 0.48, 0));
      for (let i = 1; i <= 10; i++) {
        const a = Math.PI - (i / 10) * Math.PI * 1.1;
        pts.push(new THREE.Vector3(0.09 + Math.cos(a) * 0.09, 0.48 + Math.sin(a) * 0.09, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.032, 10, false), mat);
      group.add(tube);

      const capA = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mat);
      capA.position.copy(pts[0]);
      const capB = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mat);
      capB.position.copy(pts[pts.length - 1]);
      group.add(capA, capB);
      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.26, 0], radius: 0.042, height: 0.52 },
        { type: 'sphere', center: [0.09, 0.52, 0], radius: 0.11 }
      ];
    }
  );

  // Sugar Pearl / Sprinkle Ball
  registerModel(
    'candy-pearl',
    function (item) {
      const group = new THREE.Group();
      const mat = global.SandboxTextures.getOrnamentMaterial(item.color || '#ffd166', 'glossy');
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), mat);
      ball.position.y = 0.055;
      group.add(ball);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0.055, 0], radius: 0.07 }];
    }
  );

  // Chocolate Dragee Button (M&M style)
  registerModel(
    'candy-button',
    function (item) {
      const group = new THREE.Group();
      const mat = global.SandboxTextures.getOrnamentMaterial(item.color || '#2a9d8f', 'glossy');
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), mat);
      btn.scale.set(1, 0.48, 1);
      btn.position.y = 0.042;
      group.add(btn);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, 0.042, 0], radius: 0.098, height: 0.085 }];
    }
  );

  // Wafer / Roof Shingle Biscuit Tile
  registerModel(
    'candy-wafer',
    function (item) {
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#d99b52'),
        roughness: 0.72,
        metalness: 0.02
      });
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.038, 0.18), mat);
      tile.position.y = 0.019;
      group.add(tile);

      // Subtle waffle ridges
      for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.01, 0.014), mat);
        rib.position.set(0, 0.041, i * 0.036);
        group.add(rib);
      }
      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0.024, 0], halfExtents: [0.125, 0.026, 0.095] }];
    }
  );

  // ----- 8b. New Cute Toy-Style Candies & One-Click Yard Models -----
  // Heart Candy ('candy-heart')
  registerModel(
    'candy-heart',
    function (item) {
      const group = new THREE.Group();
      const mat = global.SandboxTextures.getOrnamentMaterial(item.color || '#ef233c', 'glossy');
      const s = new THREE.Shape();
      s.moveTo(0, -0.11);
      s.bezierCurveTo(0.02, -0.09, 0.13, -0.01, 0.13, 0.055);
      s.bezierCurveTo(0.13, 0.115, 0.065, 0.13, 0.0, 0.072);
      s.bezierCurveTo(-0.065, 0.13, -0.13, 0.115, -0.13, 0.055);
      s.bezierCurveTo(-0.13, -0.01, -0.02, -0.09, 0, -0.11);
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.018,
        bevelSegments: 3
      });
      geo.rotateX(-Math.PI * 0.5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.022;
      group.add(mesh);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0.055, 0], radius: 0.12 }];
    }
  );

  // Star Candy ('candy-star')
  registerModel(
    'candy-star',
    function (item) {
      const group = new THREE.Group();
      const mat = global.SandboxTextures.getOrnamentMaterial(item.color || '#ffbe0b', 'glossy');
      const s = new THREE.Shape();
      const outer = 0.145, inner = 0.062;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.PI * 0.5;
        const r = i % 2 === 0 ? outer : inner;
        if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.042,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.014,
        bevelSegments: 2
      });
      geo.rotateX(-Math.PI * 0.5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.02;
      group.add(mesh);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0.05, 0], radius: 0.125 }];
    }
  );

  // Rainbow Sprinkles Cluster ('candy-sprinkles')
  registerModel(
    'candy-sprinkles',
    function (item) {
      const group = new THREE.Group();
      const colors = ['#ff4d6d', '#ffd166', '#2ec4b6', '#4cc9f0', '#9b5de5', '#ff9f1c', '#38b000'];
      const seedStr = (item.id || 'spr') + '';
      let h = 137;
      for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) % 9973;
      const rnd = function () { h = (h * 16807) % 2147483647; return (h - 1) / 2147483646; };

      const count = 11;
      for (let i = 0; i < count; i++) {
        const mat = global.SandboxTextures.getOrnamentMaterial(colors[i % colors.length], 'glossy');
        const pill = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.055, 4, 8), mat);
        const rad = 0.03 + rnd() * 0.14;
        const ang = (i / count) * Math.PI * 2 + rnd() * 0.4;
        pill.position.set(Math.cos(ang) * rad, 0.02 + rnd() * 0.012, Math.sin(ang) * rad);
        pill.rotation.set(Math.PI * 0.5 + (rnd() - 0.5) * 0.35, rnd() * Math.PI, rnd() * Math.PI);
        group.add(pill);
      }
      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, 0.025, 0], radius: 0.16, height: 0.05 }];
    }
  );

  // Swirl Lollipop ('candy-lollipop')
  registerModel(
    'candy-lollipop',
    function (item) {
      const group = new THREE.Group();
      const stickMat = global.SandboxTextures.getIcingMaterial('#fffdf9');
      const faceMat = global.SandboxTextures.getPeppermintMaterial(item.color || '#ef233c');
      const rimMat = global.SandboxTextures.getOrnamentMaterial(item.color || '#ef233c', 'glossy');

      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), stickMat);
      stick.position.y = 0.21;
      group.add(stick);

      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.058, 24), [rimMat, faceMat, faceMat]);
      disc.rotation.x = Math.PI * 0.5;
      disc.position.y = 0.54;
      group.add(disc);
      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.22, 0], radius: 0.04, height: 0.44 },
        { type: 'sphere', center: [0, 0.54, 0], radius: 0.17 }
      ];
    }
  );

  // Twisted Candy-Cane Corner Pillar ('candy-corner-pillar')
  registerModel(
    'candy-corner-pillar',
    function (item) {
      const p = item.params || {};
      const h = p.height || 1.72;
      const r = p.radius || 0.105;
      const mat = global.SandboxTextures.getTwistedColumnMaterial(p.palette || 'xmas');
      const group = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), mat);
      col.position.y = h * 0.5;
      group.add(col);
      const capTop = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      capTop.position.y = h;
      const capBot = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      capBot.position.y = 0.02;
      group.add(capTop, capBot);
      return enableShadows(group);
    },
    function (item) {
      const p = item.params || {};
      const h = p.height || 1.72;
      const r = p.radius || 0.105;
      return [{ type: 'cylinder', center: [0, h * 0.5, 0], radius: r, height: h }];
    }
  );

  // Gingerbread Cookie Brick Walkway ('cookie-path')
  registerModel(
    'cookie-path',
    function (item) {
      const group = new THREE.Group();
      const mat1 = new THREE.MeshStandardMaterial({ color: 0xc98332, roughness: 0.75 });
      const mat2 = new THREE.MeshStandardMaterial({ color: 0xb56d24, roughness: 0.78 });
      const rows = [
        [-0.36, 0.14], [0.0, 0.14], [0.36, 0.14],
        [-0.22, 0.38], [0.18, 0.38],
        [-0.38, 0.62], [0.0, 0.62], [0.38, 0.62],
        [-0.20, 0.86], [0.22, 0.86],
        [-0.32, 1.10], [0.08, 1.10]
      ];
      for (let i = 0; i < rows.length; i++) {
        const tile = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.045, 0.18), i % 2 === 0 ? mat1 : mat2);
        tile.position.set(rows[i][0], 0.022, rows[i][1]);
        tile.rotation.y = ((i % 3) - 1) * 0.04;
        group.add(tile);
      }
      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0.025, 0.62], halfExtents: [0.55, 0.03, 0.62] }];
    }
  );

  // Cute Stylized Decorated Christmas Tree ('yard-tree') — One-Click!
  registerModel(
    'yard-tree',
    function (item) {
      const group = new THREE.Group();
      const baseCol = new THREE.Color(item.color || '#28a745');
      const foliageMat = new THREE.MeshPhysicalMaterial({
        color: baseCol,
        roughness: 0.36,
        metalness: 0.02,
        clearcoat: 0.32,
        clearcoatRoughness: 0.35
      });
      const trunkMat = global.SandboxTextures.getWoodMaterial('#6e4226');

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.36, 12), trunkMat);
      trunk.position.y = 0.18;
      group.add(trunk);

      const tiers = [
        { y: 0.48, r: 0.68, h: 0.62 },
        { y: 0.92, r: 0.54, h: 0.58 },
        { y: 1.32, r: 0.39, h: 0.52 },
        { y: 1.66, r: 0.24, h: 0.42 }
      ];
      const baubleCols = ['#ff3b5c', '#ffd166', '#4cc9f0', '#9b5de5', '#ff9f1c'];
      let bIdx = 0;
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 24), foliageMat);
        cone.position.y = t.y;
        group.add(cone);

        // Soft rounded torus skirt for adorable toy-like clay puffiness!
        const skirt = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.88, t.r * 0.14, 10, 24), foliageMat);
        skirt.rotation.x = Math.PI * 0.5;
        skirt.position.y = t.y - t.h * 0.42;
        group.add(skirt);

        // Colorful round baubles tucked around the tier
        const count = i === 0 ? 6 : (i === 1 ? 5 : (i === 2 ? 4 : 0));
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + i * 0.7;
          const bMat = global.SandboxTextures.getOrnamentMaterial(baubleCols[bIdx % baubleCols.length], 'glossy');
          bIdx++;
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), bMat);
          ball.position.set(Math.cos(ang) * (t.r * 0.86), t.y - t.h * 0.22, Math.sin(ang) * (t.r * 0.86));
          group.add(ball);
        }
      }

      // Golden star topper
      const starMat = global.SandboxTextures.getOrnamentMaterial('#ffd166', 'glossy');
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
      star.scale.set(1, 1.15, 0.5);
      star.position.y = 1.94;
      group.add(star);

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.55, 0], radius: 0.68, height: 0.75 },
        { type: 'cylinder', center: [0, 1.35, 0], radius: 0.42, height: 0.9 }
      ];
    }
  );

  // Cute Standing Gingerbread Man Cookie ('yard-gingerbread') — One-Click!
  registerModel(
    'yard-gingerbread',
    function (item) {
      const group = new THREE.Group();
      const gb = global.SandboxTextures.getGingerbreadTextures('#c2702c');
      const icingMat = global.SandboxTextures.getIcingMaterial('#fffaf4');
      const accentHex = item.color || '#ef233c';
      const btnMat1 = global.SandboxTextures.getOrnamentMaterial(accentHex, 'glossy');
      const isTeal = accentHex.toLowerCase() === '#2ec4b6';
      const btnMat2 = global.SandboxTextures.getOrnamentMaterial(isTeal ? '#ffd166' : '#2ec4b6', 'glossy');

      // Legs resting flush on y = 0
      for (let s = -1; s <= 1; s += 2) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 6, 12), gb.faceMat);
        leg.position.set(s * 0.10, 0.13, 0);
        leg.rotation.z = s * 0.14;
        group.add(leg);
      }
      // Rounded biscuit torso
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.16, 8, 14), gb.faceMat);
      body.scale.set(1.05, 1.0, 0.55);
      body.position.set(0, 0.36, 0);
      group.add(body);
      // Outstretched arms
      const arms = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 6, 12), gb.faceMat);
      arms.rotation.z = Math.PI * 0.5;
      arms.position.set(0, 0.42, 0);
      group.add(arms);
      // Cute round head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), gb.faceMat);
      head.scale.set(1.0, 0.96, 0.56);
      head.position.set(0, 0.62, 0);
      group.add(head);

      // Icing eyes, rosy smile & colorful candy buttons
      for (let s = -1; s <= 1; s += 2) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), icingMat);
        eye.position.set(s * 0.052, 0.64, 0.082);
        group.add(eye);
      }
      const smile = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.013, 8, 14, Math.PI), icingMat);
      smile.rotation.z = Math.PI;
      smile.position.set(0, 0.59, 0.082);
      group.add(smile);

      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), btnMat1);
      b1.position.set(0, 0.40, 0.082);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), btnMat2);
      b2.position.set(0, 0.30, 0.082);
      group.add(b1, b2);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0.39, 0], halfExtents: [0.24, 0.39, 0.11] }];
    }
  );

  // Cute Complete Snowman ('yard-snowman') — One-Click!
  registerModel(
    'yard-snowman',
    function (item) {
      const group = new THREE.Group();
      const snowMat = global.SandboxTextures.getSnowMaterial(false);
      const scarfCol = item.color || '#4cc9f0';
      const scarfMat = global.SandboxTextures.getOrnamentMaterial(scarfCol, 'matte');
      const coalMat = new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.45 });
      const noseMat = new THREE.MeshStandardMaterial({ color: 0xff7b00, roughness: 0.4 });

      const bot = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), snowMat);
      bot.position.y = 0.24;
      const mid = new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 14), snowMat);
      mid.position.y = 0.58;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), snowMat);
      head.position.y = 0.85;
      group.add(bot, mid, head);

      // Cozy scarf ring + tail
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 10, 20), scarfMat);
      scarf.rotation.x = Math.PI * 0.5;
      scarf.position.y = 0.72;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.028), scarfMat);
      tail.position.set(0.09, 0.63, 0.14);
      tail.rotation.z = -0.25;
      group.add(scarf, tail);

      // Eyes + Carrot nose + Buttons
      for (let s = -1; s <= 1; s += 2) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), coalMat);
        eye.position.set(s * 0.048, 0.88, 0.128);
        group.add(eye);
      }
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 10), noseMat);
      nose.rotation.x = Math.PI * 0.5;
      nose.position.set(0, 0.84, 0.175);
      group.add(nose);

      for (let i = 0; i < 2; i++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), coalMat);
        btn.position.set(0, 0.59 - i * 0.09, 0.19);
        group.add(btn);
      }

      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, 0.5, 0], radius: 0.27, height: 1.0 }];
    }
  );

  // ----- House Presets Generator (5 Cute Styles!) -----
  function buildRoofScallopRows(roofId, ox, oz, W, D, H, PITCH, overhang, roofT) {
    const genId = global.ChristmasSandboxSchema.generateId;
    const rad = THREE.MathUtils.degToRad(PITCH);
    const items = [];
    const halfLen = (D + 0.64) * 0.5;
    const eaveX = W * 0.5 + overhang + Math.sin(rad) * roofT * 0.5;
    const eaveY = H - overhang * Math.tan(rad) + Math.cos(rad) * roofT * 0.5;
    const peakY = H + W * 0.5 * Math.tan(rad) + roofT / Math.cos(rad) - 0.02;

    // Thick white puffy icing eaves + front & back gable verge scallops
    items.push({
      id: genId('icing'), category: 'icing', type: 'icing-scallop', parentId: roofId,
      pos: [ox, 0, oz + halfLen + 0.02], rot: [0, 0, 0], scale: [1, 1, 1],
      color: '#fffaf4', material: 'default',
      params: { points: [[-eaveX, eaveY, 0], [0, peakY, 0], [eaveX, eaveY, 0]], radius: 0.055, normal: [0, 0, 1] }
    });
    items.push({
      id: genId('icing'), category: 'icing', type: 'icing-scallop', parentId: roofId,
      pos: [ox, 0, oz - halfLen - 0.02], rot: [0, 0, 0], scale: [1, 1, 1],
      color: '#fffaf4', material: 'default',
      params: { points: [[-eaveX, eaveY, 0], [0, peakY, 0], [eaveX, eaveY, 0]], radius: 0.055, normal: [0, 0, -1] }
    });
    items.push({
      id: genId('icing'), category: 'icing', type: 'icing-scallop', parentId: roofId,
      pos: [ox + eaveX, eaveY, oz], rot: [0, 0, 0], scale: [1, 1, 1],
      color: '#fffaf4', material: 'default',
      params: { points: [[0, 0, -halfLen], [0, 0, 0], [0, 0, halfLen]], radius: 0.048, normal: [1, 0, 0] }
    });
    items.push({
      id: genId('icing'), category: 'icing', type: 'icing-scallop', parentId: roofId,
      pos: [ox - eaveX, eaveY, oz], rot: [0, 0, 0], scale: [1, 1, 1],
      color: '#fffaf4', material: 'default',
      params: { points: [[0, 0, -halfLen], [0, 0, 0], [0, 0, halfLen]], radius: 0.048, normal: [-1, 0, 0] }
    });

    // Cute scalloped roof piping rows waving DOWN the roof slope (just like the reference screenshot!)
    const rowFracs = [0.22, 0.46, 0.70];
    for (let s = -1; s <= 1; s += 2) {
      const nX = s * Math.sin(rad);
      const nY = Math.cos(rad);
      const slopeDown = [s * Math.cos(rad), -Math.sin(rad), 0];
      for (let rIdx = 0; rIdx < rowFracs.length; rIdx++) {
        const f = rowFracs[rIdx];
        const rx = s * (f * (W * 0.5 + overhang * 0.68)) + nX * (roofT + 0.025);
        const ry = peakY - (f * (W * 0.5 + overhang * 0.68)) * Math.tan(rad) + nY * 0.025;
        items.push({
          id: genId('icing'), category: 'icing', type: 'icing-scallop', parentId: roofId,
          pos: [ox + rx, ry, oz], rot: [0, 0, 0], scale: [1, 1, 1],
          color: '#fffaf4', material: 'default',
          params: {
            points: [[0, 0, -halfLen + 0.18], [0, 0, 0], [0, 0, halfLen - 0.18]],
            radius: 0.032,
            normal: [nX, nY, 0],
            waveDir: slopeDown,
            noRail: true
          }
        });
      }
    }
    return items;
  }

  function createHousePreset(styleId, offsetX, offsetZ) {
    const style = styleId || 'cottage';
    const ox = offsetX || 0;
    const oz = offsetZ || 0;
    const genId = global.ChristmasSandboxSchema.generateId;

    if (style === 'empty') {
      return [];
    }

    const items = [];
    const gbCol = style === 'cabin' ? '#b8682b' : (style === 'tower' ? '#c97c38' : '#c67532');
    const roofCol = style === 'manor' ? '#b06028' : '#b8682b';

    let W = 2.9, D = 2.5, H = 1.72, T = 0.18, PITCH = 39, overhang = 0.36;
    if (style === 'manor') {
      W = 3.5; D = 2.6; H = 2.25; PITCH = 34; overhang = 0.34;
    } else if (style === 'tower') {
      W = 2.1; D = 2.1; H = 2.75; PITCH = 52; overhang = 0.32;
    } else if (style === 'cabin') {
      W = 2.35; D = 2.1; H = 1.48; PITCH = 44; overhang = 0.38;
    }

    const frontId = genId('wall');
    const backId = genId('wall');
    const leftId = genId('wall');
    const rightId = genId('wall');
    const gableFId = genId('gable');
    const gableBId = genId('gable');
    const roofId = genId('roof');

    // 4 walls meeting flush
    items.push({
      id: frontId, category: 'house', type: 'wall', parentId: null,
      pos: [ox, 0, oz + D * 0.5], rot: [0, 0, 0], scale: [1, 1, 1],
      color: gbCol, material: 'default', params: { width: W, height: H, thickness: T }
    });
    items.push({
      id: backId, category: 'house', type: 'wall', parentId: null,
      pos: [ox, 0, oz - D * 0.5], rot: [0, Math.PI, 0], scale: [1, 1, 1],
      color: gbCol, material: 'default', params: { width: W, height: H, thickness: T }
    });
    items.push({
      id: leftId, category: 'house', type: 'wall', parentId: null,
      pos: [ox - (W * 0.5 - T * 0.5), 0, oz], rot: [0, -Math.PI * 0.5, 0], scale: [1, 1, 1],
      color: gbCol, material: 'default', params: { width: D - T, height: H, thickness: T }
    });
    items.push({
      id: rightId, category: 'house', type: 'wall', parentId: null,
      pos: [ox + (W * 0.5 - T * 0.5), 0, oz], rot: [0, Math.PI * 0.5, 0], scale: [1, 1, 1],
      color: gbCol, material: 'default', params: { width: D - T, height: H, thickness: T }
    });

    // Twisted Candy-Cane Corner Columns (signature cottage charm!)
    const cornerCoords = [
      [-W * 0.5, D * 0.5, 'pastel'],
      [W * 0.5, D * 0.5, 'xmas'],
      [-W * 0.5, -D * 0.5, 'xmas'],
      [W * 0.5, -D * 0.5, 'pastel']
    ];
    for (let i = 0; i < cornerCoords.length; i++) {
      items.push({
        id: genId('house'), category: 'house', type: 'candy-corner-pillar', parentId: null,
        pos: [ox + cornerCoords[i][0], 0, oz + cornerCoords[i][1]], rot: [0, 0, 0], scale: [1, 1, 1],
        color: '#ffffff', material: 'default', params: { height: H - 0.04, radius: 0.105, palette: cornerCoords[i][2] }
      });
    }

    // Front & back gables
    items.push({
      id: gableFId, category: 'house', type: 'gable', parentId: null,
      pos: [ox, H, oz + D * 0.5], rot: [0, 0, 0], scale: [1, 1, 1],
      color: gbCol, material: 'default', params: { width: W, pitch: PITCH, thickness: T }
    });
    items.push({
      id: gableBId, category: 'house', type: 'gable', parentId: null,
      pos: [ox, H, oz - D * 0.5], rot: [0, Math.PI, 0], scale: [1, 1, 1],
      color: gbCol, material: 'default', params: { width: W, pitch: PITCH, thickness: T }
    });

    // Symmetrical pitched roof
    const roofT = 0.16;
    items.push({
      id: roofId, category: 'house', type: 'roof-gable', parentId: null,
      pos: [ox, H, oz], rot: [0, 0, 0], scale: [1, 1, 1],
      color: roofCol, material: 'default', params: { width: W, length: D + 0.64, pitch: PITCH, overhang: overhang, thickness: roofT }
    });

    // Chimney on manor & cabin
    if (style === 'manor' || style === 'cabin') {
      const rad = THREE.MathUtils.degToRad(PITCH);
      const chX = W * 0.24;
      const chRoofY = H + (W * 0.5 - chX) * Math.tan(rad) - 0.12;
      items.push({
        id: genId('chimney'), category: 'house', type: 'chimney', parentId: roofId,
        pos: [ox + chX, chRoofY, oz - 0.35], rot: [0, 0, 0], scale: [1, 1, 1],
        color: '#a35627', material: 'default', params: {}
      });
    }

    // Front Door + Cookie Walkway
    const frontZ = oz + D * 0.5 + T * 0.5;
    if (style === 'manor') {
      items.push({
        id: genId('opening'), category: 'opening', type: 'door-double', parentId: frontId,
        pos: [ox, 0.55, frontZ], rot: [0, 0, 0], scale: [1, 1, 1],
        color: '#c9384a', material: 'default', params: {}
      });
    } else {
      items.push({
        id: genId('opening'), category: 'opening', type: 'door-arch', parentId: frontId,
        pos: [ox, 0.54, frontZ], rot: [0, 0, 0], scale: [1, 1, 1],
        color: style === 'cabin' ? '#8c4a26' : '#e85a93', material: 'default', params: {}
      });
    }

    // Cute cookie brick walkway leading out from the front door!
    items.push({
      id: genId('house'), category: 'house', type: 'cookie-path', parentId: null,
      pos: [ox, 0, frontZ + 0.08], rot: [0, 0, 0], scale: [1, 1, 1],
      color: '#dfa044', material: 'default', params: {}
    });

    // Front Glowing Windows
    if (style === 'cottage' || style === 'manor') {
      const winOffset = W * 0.31;
      items.push({
        id: genId('opening'), category: 'opening', type: 'window-square', parentId: frontId,
        pos: [ox - winOffset, 0.88, frontZ], rot: [0, 0, 0], scale: [0.92, 0.92, 0.92],
        color: '#fffaf4', material: 'default', params: {}
      });
      items.push({
        id: genId('opening'), category: 'opening', type: 'window-square', parentId: frontId,
        pos: [ox + winOffset, 0.88, frontZ], rot: [0, 0, 0], scale: [0.92, 0.92, 0.92],
        color: '#fffaf4', material: 'default', params: {}
      });
    }
    if (style === 'manor') {
      items.push({
        id: genId('opening'), category: 'opening', type: 'window-arch', parentId: frontId,
        pos: [ox - 0.9, 1.72, frontZ], rot: [0, 0, 0], scale: [0.85, 0.85, 0.85],
        color: '#fffaf4', material: 'default', params: {}
      });
      items.push({
        id: genId('opening'), category: 'opening', type: 'window-arch', parentId: frontId,
        pos: [ox, 1.72, frontZ], rot: [0, 0, 0], scale: [0.85, 0.85, 0.85],
        color: '#fffaf4', material: 'default', params: {}
      });
      items.push({
        id: genId('opening'), category: 'opening', type: 'window-arch', parentId: frontId,
        pos: [ox + 0.9, 1.72, frontZ], rot: [0, 0, 0], scale: [0.85, 0.85, 0.85],
        color: '#fffaf4', material: 'default', params: {}
      });
    }
    if (style === 'tower') {
      items.push({
        id: genId('opening'), category: 'opening', type: 'window-arch', parentId: frontId,
        pos: [ox, 1.85, frontZ], rot: [0, 0, 0], scale: [0.95, 0.95, 0.95],
        color: '#fffaf4', material: 'default', params: {}
      });
    }

    // Round glowing attic window on front gable!
    const gableWinY = H + Math.min(0.62, W * 0.16);
    items.push({
      id: genId('opening'), category: 'opening', type: 'window-round', parentId: gableFId,
      pos: [ox, gableWinY, frontZ], rot: [0, 0, 0], scale: [0.9, 0.9, 0.9],
      color: '#fffaf4', material: 'default', params: {}
    });

    // Side glowing windows
    items.push({
      id: genId('opening'), category: 'opening', type: 'window-square', parentId: rightId,
      pos: [ox + W * 0.5, Math.min(1.05, H * 0.54), oz], rot: [0, Math.PI * 0.5, 0], scale: [0.95, 0.95, 0.95],
      color: '#fffaf4', material: 'default', params: {}
    });
    items.push({
      id: genId('opening'), category: 'opening', type: 'window-square', parentId: leftId,
      pos: [ox - W * 0.5, Math.min(1.05, H * 0.54), oz], rot: [0, -Math.PI * 0.5, 0], scale: [0.95, 0.95, 0.95],
      color: '#fffaf4', material: 'default', params: {}
    });

    // Puffy white icing trims & roof scallop waves!
    const roofIcings = buildRoofScallopRows(roofId, ox, oz, W, D, H, PITCH, overhang, roofT);
    for (let i = 0; i < roofIcings.length; i++) items.push(roofIcings[i]);

    // A couple starter yard companions on Cottage so the first glance looks magical!
    if (style === 'cottage') {
      items.push({
        id: genId('prop'), category: 'prop', type: 'yard-tree', parentId: null,
        pos: [ox + 2.45, 0, oz + 1.15], rot: [0, 0.4, 0], scale: [0.92, 0.92, 0.92],
        color: '#229c46', material: 'default', params: {}
      });
      items.push({
        id: genId('prop'), category: 'prop', type: 'yard-snowman', parentId: null,
        pos: [ox - 2.05, 0, oz + 1.65], rot: [0, 0.42, 0], scale: [0.88, 0.88, 0.88],
        color: '#3a86ff', material: 'default', params: {}
      });
    }

    return items;
  }

  function createStarterHouseItems(offsetX, offsetZ) {
    return createHousePreset('cottage', offsetX, offsetZ);
  }

  function buildModel(item) {
    const fn = builders[item.type];
    let group;
    if (fn) {
      group = fn(item);
    } else {
      group = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.4, 0.4),
        new THREE.MeshStandardMaterial({ color: item.color || '#cccccc' })
      );
      box.position.y = 0.2;
      group.add(box);
    }
    group.position.set(item.pos[0], item.pos[1], item.pos[2]);
    group.rotation.set(item.rot[0], item.rot[1], item.rot[2], 'XYZ');
    group.scale.set(item.scale[0], item.scale[1], item.scale[2]);
    group.userData.itemId = item.id;
    group.userData.itemType = item.type;
    group.userData.itemCategory = item.category;
    group.traverse(function (ch) {
      ch.userData.itemId = item.id;
    });
    return group;
  }

  global.SandboxModels = {
    registerModel: registerModel,
    enableShadows: enableShadows,
    buildModel: buildModel,
    createStarterHouseItems: createStarterHouseItems,
    createHousePreset: createHousePreset,
    hasModel: function (type) { return !!builders[type]; }
  };
})(window);
