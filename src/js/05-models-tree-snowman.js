/**
 * Phase 2 Models: Customizable Bare Christmas Tree, Ornaments (4 finishes),
 * Spiral Garlands & Twinkling Fairy Lights, Star & Angel Toppers,
 * Stackable Snowballs & Snowman Accessories.
 * Registers accurate compound colliders for every single model.
 */
(function (global) {
  'use strict';

  const Models = global.SandboxModels;
  const Textures = global.SandboxTextures;
  const registerModel = Models.registerModel;
  const enableShadows = Models.enableShadows;

  // Helper: create a scalloped pine bough tier cone (organic fluted pine branches, not a plain smooth cone!)
  function createScallopedPineTier(radius, height, radialSegs, fluteCount, fluteDepth) {
    const geo = new THREE.ConeGeometry(radius, height, radialSegs, 4, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.01) {
        const ang = Math.atan2(z, x);
        // Stronger fluting near the bottom skirt of each tier
        const hNorm = (height * 0.5 - y) / height; // 0 at apex, 1 at skirt
        const wave = Math.sin(ang * fluteCount) * fluteDepth * hNorm;
        const droop = Math.pow(hNorm, 1.8) * 0.08 * height;
        const scale = (r + wave) / r;
        pos.setXYZ(i, x * scale, y - droop, z * scale);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  // ----- 1. Customizable Bare Christmas Tree ('tree-pine') -----
  registerModel(
    'tree-pine',
    function (item) {
      const p = item.params || {};
      const H = p.treeHeight || 2.8;
      const W = p.treeWidth || 1.0;
      const style = p.treeStyle || 'green';
      const isSnowy = style === 'snowy';

      const group = new THREE.Group();
      const trunkMat = Textures.getWoodMaterial('#5c3820');
      const pineMat = Textures.getPineMaterial(style);
      const snowMat = Textures.getSnowMaterial(false);

      // Sturdy wooden trunk rooted cleanly at y = 0
      const trunkH = H * 0.24;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11 * W, 0.18 * W, trunkH + 0.15, 12),
        trunkMat
      );
      trunk.position.y = (trunkH + 0.15) * 0.5;
      group.add(trunk);

      // Soft snow mound collar around base of trunk so it sits firmly in snow
      const collar = new THREE.Mesh(new THREE.SphereGeometry(0.32 * W, 14, 10), snowMat);
      collar.scale.set(1.2, 0.34, 1.2);
      collar.position.y = 0.04;
      group.add(collar);

      // 6 layered scalloped pine foliage tiers from bottom to tip
      const tierCount = 6;
      const foliageStart = H * 0.15;
      const foliageSpan = H - foliageStart;

      for (let i = 0; i < tierCount; i++) {
        const t = i / (tierCount - 1); // 0 bottom -> 1 top
        const tierR = (1.08 * W) * (1 - t * 0.74);
        const tierH = (foliageSpan / tierCount) * (1.72 - t * 0.2);
        const tierY = foliageStart + t * (foliageSpan * 0.84) + tierH * 0.42;

        const fluteCount = Math.max(7, 13 - i);
        const coneGeo = createScallopedPineTier(tierR, tierH, fluteCount * 2, fluteCount, tierR * 0.11);
        const tierMesh = new THREE.Mesh(coneGeo, pineMat);
        tierMesh.position.y = tierY;
        tierMesh.rotation.y = i * 0.55;
        tierMesh.userData.attachSurface = true;
        group.add(tierMesh);

        // Soft snow accents perched on branch tips
        if (isSnowy || i >= 1) {
          const snowCapR = tierR * (isSnowy ? 0.96 : 0.78);
          const snowCapH = tierH * (isSnowy ? 0.56 : 0.36);
          const snowGeo = createScallopedPineTier(snowCapR, snowCapH, fluteCount * 2, fluteCount, snowCapR * 0.08);
          const snowCap = new THREE.Mesh(snowGeo, snowMat);
          snowCap.position.y = tierY + tierH * (isSnowy ? 0.24 : 0.34);
          snowCap.rotation.y = i * 0.55;
          group.add(snowCap);
        }
      }

      return enableShadows(group);
    },
    function (item) {
      const p = item.params || {};
      const H = p.treeHeight || 2.8;
      const W = p.treeWidth || 1.0;
      const trunkH = H * 0.2;
      // Compound stacked cylinders tightly hugging trunk + conical pine tiers!
      return [
        { type: 'cylinder', center: [0, trunkH * 0.5, 0], radius: 0.22 * W, height: trunkH },
        { type: 'cylinder', center: [0, H * 0.32, 0], radius: 0.96 * W, height: H * 0.26 },
        { type: 'cylinder', center: [0, H * 0.58, 0], radius: 0.68 * W, height: H * 0.26 },
        { type: 'cylinder', center: [0, H * 0.84, 0], radius: 0.36 * W, height: H * 0.26 }
      ];
    }
  );

  // ----- 2. Tree Ornaments (Support 4 finishes: glossy, matte, metallic, glass) -----
  // Bauble ('orn-bauble')
  registerModel(
    'orn-bauble',
    function (item) {
      const group = new THREE.Group();
      const mat = Textures.getOrnamentMaterial(item.color || '#d92638', item.material || 'glossy');
      const capMat = Textures.getOrnamentMaterial('#f0be4a', 'metallic');

      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), mat);
      group.add(ball);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.04, 10), capMat);
      cap.position.y = 0.115;
      group.add(cap);

      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12), capMat);
      loop.position.y = 0.145;
      group.add(loop);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0, 0], radius: 0.12 }];
    }
  );

  // Bell ('orn-bell')
  registerModel(
    'orn-bell',
    function (item) {
      const group = new THREE.Group();
      const mat = Textures.getOrnamentMaterial(item.color || '#f0be4a', item.material || 'metallic');
      const bowMat = Textures.getOrnamentMaterial('#d92638', 'matte');

      const pts = [
        new THREE.Vector2(0.0, 0.12),
        new THREE.Vector2(0.055, 0.11),
        new THREE.Vector2(0.075, 0.04),
        new THREE.Vector2(0.115, -0.08),
        new THREE.Vector2(0.125, -0.10),
        new THREE.Vector2(0.10, -0.105)
      ];
      const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), mat);
      group.add(bell);

      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mat);
      clapper.position.y = -0.105;
      group.add(clapper);

      // Tiny festive bow on top
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), bowMat);
      knot.position.y = 0.135;
      group.add(knot);
      for (let s = -1; s <= 1; s += 2) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), bowMat);
        wing.scale.set(1.25, 0.65, 0.45);
        wing.position.set(s * 0.045, 0.14, 0);
        wing.rotation.z = -s * 0.25;
        group.add(wing);
      }

      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, 0.01, 0], radius: 0.12, height: 0.26 }];
    }
  );

  // Gingerbread Man Ornament ('orn-gingerbread')
  registerModel(
    'orn-gingerbread',
    function (item) {
      const group = new THREE.Group();
      const gb = Textures.getGingerbreadTextures(item.color || '#b66b32');
      const icingMat = Textures.getIcingMaterial('#fffaf4');
      const btnMat = Textures.getOrnamentMaterial('#e63946', item.material || 'glossy');

      // Head
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.038, 16), gb.faceMat);
      head.rotation.x = Math.PI * 0.5;
      head.position.y = 0.11;
      group.add(head);

      // Torso
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.036), gb.faceMat);
      body.position.y = -0.005;
      group.add(body);

      // Arms
      const arms = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.14, 6, 8), gb.faceMat);
      arms.rotation.z = Math.PI * 0.5;
      arms.position.y = 0.025;
      group.add(arms);

      // Legs
      for (let s = -1; s <= 1; s += 2) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.08, 6, 8), gb.faceMat);
        leg.position.set(s * 0.038, -0.095, 0);
        leg.rotation.z = s * 0.18;
        group.add(leg);
      }

      // Icing eyes + smile + buttons
      const eyeGeo = new THREE.SphereGeometry(0.011, 8, 6);
      const eL = new THREE.Mesh(eyeGeo, icingMat);
      eL.position.set(-0.024, 0.12, 0.021);
      const eR = eL.clone();
      eR.position.x = 0.024;
      group.add(eL, eR);

      const smile = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12, Math.PI), icingMat);
      smile.rotation.z = Math.PI;
      smile.position.set(0, 0.098, 0.021);
      group.add(smile);

      for (let i = 0; i < 2; i++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), btnMat);
        btn.position.set(0, 0.018 - i * 0.042, 0.022);
        group.add(btn);
      }

      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0.01, 0], halfExtents: [0.11, 0.16, 0.035] }];
    }
  );

  // Candy Cane Tree Ornament ('orn-cane')
  registerModel(
    'orn-cane',
    function (item) {
      const group = new THREE.Group();
      const mat = Textures.getCandyCaneMaterial(item.color || '#d92638');
      const pts = [new THREE.Vector3(0, -0.15, 0), new THREE.Vector3(0, 0.05, 0)];
      for (let i = 1; i <= 9; i++) {
        const a = Math.PI - (i / 9) * Math.PI * 1.1;
        pts.push(new THREE.Vector3(0.055 + Math.cos(a) * 0.055, 0.05 + Math.sin(a) * 0.055, 0));
      }
      const cane = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.02, 8, false), mat);
      group.add(cane);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0.03, -0.02, 0], halfExtents: [0.09, 0.15, 0.03] }];
    }
  );

  // Festive Ribbon Bow ('orn-bow')
  registerModel(
    'orn-bow',
    function (item) {
      const group = new THREE.Group();
      const mat = Textures.getOrnamentMaterial(item.color || '#e63946', item.material || 'glossy');

      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mat);
      group.add(knot);

      for (let s = -1; s <= 1; s += 2) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.022, 8, 16), mat);
        loop.scale.set(1.2, 0.82, 0.55);
        loop.position.set(s * 0.072, 0.012, 0);
        loop.rotation.z = -s * 0.2;
        group.add(loop);

        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.14, 0.014), mat);
        tail.position.set(s * 0.042, -0.075, 0);
        tail.rotation.z = s * 0.34;
        group.add(tail);
      }

      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, -0.02, 0], halfExtents: [0.14, 0.12, 0.045] }];
    }
  );

  // ----- 3. Tree Garlands & Fairy Lights ('garland-ribbon', 'garland-lights') -----
  const LIGHT_PALETTES = {
    warm: [0xffe49e, 0xffd166, 0xfff3cc],
    multicolor: [0xff4d6d, 0xffd166, 0x2ec4b6, 0x4cc9f0, 0xc77dff],
    ice: [0xd9f4ff, 0x72d6ff, 0xffffff],
    rose: [0xffa6c9, 0xffd6a5, 0xfff0f5]
  };

  function garlandCollider(item) {
    const pts = (item.params && item.params.points) || [[0, 0, 0]];
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pts.length; i++) {
      for (let k = 0; k < 3; k++) {
        if (pts[i][k] < min[k]) min[k] = pts[i][k];
        if (pts[i][k] > max[k]) max[k] = pts[i][k];
      }
    }
    return [{
      type: 'box',
      center: [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5],
      halfExtents: [
        Math.max(0.1, (max[0] - min[0]) * 0.5),
        Math.max(0.1, (max[1] - min[1]) * 0.5),
        Math.max(0.1, (max[2] - min[2]) * 0.5)
      ]
    }];
  }

  registerModel(
    'garland-ribbon',
    function (item) {
      const p = item.params || {};
      const raw = Array.isArray(p.points) && p.points.length >= 2 ? p.points : [[0, 0, 0], [0.5, 0.5, 0]];
      const pts = raw.map(function (v) { return new THREE.Vector3(v[0], v[1], v[2]); });
      const curve = new THREE.CatmullRomCurve3(pts);
      const mat = Textures.getOrnamentMaterial(item.color || '#f0be4a', 'metallic');
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(200, pts.length * 4), 0.034, 8, false), mat);
      const group = new THREE.Group();
      group.add(tube);
      return enableShadows(group);
    },
    garlandCollider
  );

  registerModel(
    'garland-lights',
    function (item) {
      const p = item.params || {};
      const raw = Array.isArray(p.points) && p.points.length >= 2 ? p.points : [[0, 0, 0], [0.5, 0.5, 0]];
      const pts = raw.map(function (v) { return new THREE.Vector3(v[0], v[1], v[2]); });
      const curve = new THREE.CatmullRomCurve3(pts);

      const group = new THREE.Group();
      const wireMat = new THREE.MeshStandardMaterial({ color: 0x183824, roughness: 0.8 });
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(180, pts.length * 3), 0.011, 6, false), wireMat);
      group.add(wire);

      const palKey = p.lightColor || 'warm';
      const pal = LIGHT_PALETTES[palKey] || LIGHT_PALETTES.warm;
      const len = curve.getLength();
      const bulbCount = Math.min(72, Math.max(8, Math.round(len / 0.24)));
      const bulbGeo = new THREE.SphereGeometry(0.036, 10, 8);
      const bulbs = [];

      for (let i = 0; i <= bulbCount; i++) {
        const u = i / bulbCount;
        const pos = curve.getPoint(u);
        const colHex = pal[i % pal.length];
        const bMat = new THREE.MeshStandardMaterial({
          color: colHex,
          emissive: colHex,
          emissiveIntensity: 1.4,
          roughness: 0.15
        });
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        bulb.position.copy(pos);
        group.add(bulb);
        bulbs.push(bulb);
      }

      // Soft night point light near center of light string
      const mid = curve.getPoint(0.5);
      const pLight = new THREE.PointLight(pal[0], 0.0, 5.5, 2.0);
      pLight.position.copy(mid);
      pLight.userData.nightLight = true;
      pLight.userData.nightIntensity = 1.1;
      group.add(pLight);

      group.userData.fairyBulbs = bulbs;
      group.userData.lightPattern = p.lightPattern || 'twinkle';
      return group;
    },
    garlandCollider
  );

  // ----- 4. Tree Toppers ('topper-star', 'topper-angel') -----
  registerModel(
    'topper-star',
    function (item) {
      const group = new THREE.Group();
      const col = new THREE.Color(item.color || '#ffd166');
      const starMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.78
      });

      const shape = new THREE.Shape();
      const spikes = 5, outerR = 0.28, innerR = 0.115;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const ang = (i / (spikes * 2)) * Math.PI * 2 + Math.PI * 0.5;
        const x = Math.cos(ang) * r;
        const y = Math.sin(ang) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      shape.closePath();

      const starGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelSize: 0.022,
        bevelThickness: 0.025,
        bevelSegments: 2
      });
      starGeo.translate(0, 0, -0.0225);

      const star = new THREE.Mesh(starGeo, starMat);
      star.position.y = 0.27;
      star.userData.nightEmissive = true;
      star.userData.nightEmissiveIntensity = 1.85;
      group.add(star);

      // Coiled stem base
      const stem = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 10), starMat);
      stem.position.y = 0.05;
      group.add(stem);

      const glow = new THREE.PointLight(col, 0.0, 4.5, 2.0);
      glow.position.y = 0.3;
      glow.userData.nightLight = true;
      glow.userData.nightIntensity = 1.25;
      group.add(glow);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0.26, 0], radius: 0.28 }];
    }
  );

  registerModel(
    'topper-angel',
    function (item) {
      const group = new THREE.Group();
      const robeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#fff6e5'),
        roughness: 0.42,
        metalness: 0.12
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf4c44e,
        emissive: 0xffc947,
        emissiveIntensity: 0.4,
        roughness: 0.22,
        metalness: 0.8
      });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdfc4, roughness: 0.65 });

      // Flared gown
      const gown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 16), robeMat);
      gown.position.y = 0.19;
      group.add(gown);

      // Gold sash
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 8, 16), goldMat);
      sash.rotation.x = Math.PI * 0.5;
      sash.position.y = 0.26;
      group.add(sash);

      // Head + golden halo
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), skinMat);
      head.position.y = 0.43;
      group.add(head);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.013, 8, 18), goldMat);
      halo.rotation.x = Math.PI * 0.5;
      halo.position.y = 0.53;
      halo.userData.nightEmissive = true;
      halo.userData.nightEmissiveIntensity = 2.0;
      group.add(halo);

      // Sculpted wings
      for (let s = -1; s <= 1; s += 2) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), robeMat);
        wing.scale.set(1.25, 0.72, 0.22);
        wing.position.set(s * 0.14, 0.34, -0.06);
        wing.rotation.z = s * 0.35;
        wing.rotation.y = -s * 0.3;
        group.add(wing);
      }

      const glow = new THREE.PointLight(0xffe6a3, 0.0, 4.5, 2.0);
      glow.position.y = 0.44;
      glow.userData.nightLight = true;
      glow.userData.nightIntensity = 1.1;
      group.add(glow);

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.2, 0], radius: 0.18, height: 0.4 },
        { type: 'sphere', center: [0, 0.44, 0], radius: 0.12 }
      ];
    }
  );

  // ----- 5. Snowman: Stackable Snowball ('snowball') -----
  // Origin at bottom-center (y = 0 rests flush on snow ground!)
  registerModel(
    'snowball',
    function (item) {
      const p = item.params || {};
      const r = p.radius || 0.48;
      const group = new THREE.Group();
      const snowMat = Textures.getSnowMaterial(false);

      const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), snowMat);
      sphere.scale.set(1.0, 0.94, 1.0);
      sphere.position.y = r * 0.94;
      sphere.userData.attachSurface = true;
      group.add(sphere);

      return enableShadows(group);
    },
    function (item) {
      const p = item.params || {};
      const r = p.radius || 0.48;
      return [{ type: 'sphere', center: [0, r * 0.94, 0], radius: r * 0.97 }];
    }
  );

  // ----- 6. Snowman Accessories ('snowman-part') -----
  // Coal Eyes ('sm-eyes') — oriented outward along +Z
  registerModel(
    'sm-eyes',
    function (item) {
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#202226'),
        roughness: 0.35,
        metalness: 0.15
      });
      for (let s = -1; s <= 1; s += 2) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mat);
        eye.position.set(s * 0.088, 0, 0.015);
        group.add(eye);
      }
      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0, 0.015], halfExtents: [0.13, 0.04, 0.04] }];
    }
  );

  // Carrot Nose ('sm-nose') — protrudes cleanly along +Z
  registerModel(
    'sm-nose',
    function (item) {
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#f26419'),
        roughness: 0.65
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 14), mat);
      cone.rotation.x = Math.PI * 0.5;
      cone.position.z = 0.11;
      group.add(cone);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, 0, 0.11], radius: 0.044, height: 0.24, rot: [Math.PI * 0.5, 0, 0] }];
    }
  );

  // Coal Smile Mouth ('sm-mouth')
  registerModel(
    'sm-mouth',
    function (item) {
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#202226'),
        roughness: 0.45
      });
      for (let i = -2; i <= 2; i++) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat);
        const x = i * 0.046;
        const y = (i * i) * 0.011 - 0.02;
        dot.position.set(x, y, 0.012);
        group.add(dot);
      }
      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0, 0.015], halfExtents: [0.12, 0.045, 0.03] }];
    }
  );

  // Button ('sm-button')
  registerModel(
    'sm-button',
    function (item) {
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#202226'),
        roughness: 0.35
      });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 16), mat);
      disc.rotation.x = Math.PI * 0.5;
      disc.position.z = 0.01;
      group.add(disc);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0, 0.012], radius: 0.048 }];
    }
  );

  // Knitted Scarf ('sm-scarf') — wraps neck & drapes down front!
  registerModel(
    'sm-scarf',
    function (item) {
      const group = new THREE.Group();
      const mat = Textures.getScarfMaterial(item.color || '#c62828');

      // Neck ring
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.068, 12, 26), mat);
      collar.rotation.x = Math.PI * 0.5;
      group.add(collar);

      // Draped front scarf tail
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.12, -0.02, 0.28),
        new THREE.Vector3(0.16, -0.22, 0.33),
        new THREE.Vector3(0.19, -0.44, 0.30)
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.052, 8, false), mat);
      tail.scale.set(1.2, 1.0, 0.48);
      group.add(tail);

      // Secondary shorter tail
      const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.032), mat);
      tail2.position.set(0.05, -0.14, 0.31);
      tail2.rotation.z = -0.18;
      group.add(tail2);

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0, 0], radius: 0.35, height: 0.14 },
        { type: 'box', center: [0.14, -0.24, 0.3], halfExtents: [0.09, 0.22, 0.06] }
      ];
    }
  );

  // Top Hat ('sm-hat-top')
  registerModel(
    'sm-hat-top',
    function (item) {
      const group = new THREE.Group();
      const hatMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#22242a'),
        roughness: 0.78
      });
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.45 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.65 });

      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.33, 0.04, 22), hatMat);
      brim.position.y = 0.02;
      group.add(brim);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.34, 22), hatMat);
      crown.position.y = 0.21;
      group.add(crown);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.20, 0.065, 22), bandMat);
      band.position.y = 0.075;
      group.add(band);

      // Tiny holly berries & leaves on hatband
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), bandMat);
      berry.position.set(0.16, 0.09, 0.14);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.015), leafMat);
      leaf.position.set(0.19, 0.1, 0.12);
      leaf.rotation.set(0, 0.6, 0.3);
      group.add(berry, leaf);

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.03, 0], radius: 0.33, height: 0.06 },
        { type: 'cylinder', center: [0, 0.21, 0], radius: 0.22, height: 0.34 }
      ];
    }
  );

  // Knit Beanie Hat ('sm-hat-beanie')
  registerModel(
    'sm-hat-beanie',
    function (item) {
      const group = new THREE.Group();
      const mat = Textures.getScarfMaterial(item.color || '#c62828');
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.92 });

      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 10, 22), whiteMat);
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.y = 0.035;
      group.add(cuff);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mat);
      dome.scale.set(1, 1.15, 1);
      dome.position.y = 0.03;
      group.add(dome);

      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), whiteMat);
      pom.position.y = 0.34;
      group.add(pom);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'sphere', center: [0, 0.16, 0], radius: 0.27 }];
    }
  );

  // Santa Hat ('sm-hat-santa')
  registerModel(
    'sm-hat-santa',
    function (item) {
      const group = new THREE.Group();
      const redMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color || '#d62828'), roughness: 0.8 });
      const furMat = new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.95 });

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.062, 10, 22), furMat);
      trim.rotation.x = Math.PI * 0.5;
      trim.position.y = 0.03;
      group.add(trim);

      // Curved drooping cone
      const coneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.04, 0),
        new THREE.Vector3(0.05, 0.26, 0),
        new THREE.Vector3(0.24, 0.34, 0.02),
        new THREE.Vector3(0.32, 0.18, 0.04)
      ]);
      // Build tapered tube using cones + spheres for smooth classic silhouette
      const baseCone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.34, 18), redMat);
      baseCone.position.set(0.03, 0.19, 0);
      baseCone.rotation.z = -0.22;
      group.add(baseCone);

      const tailTube = new THREE.Mesh(new THREE.TubeGeometry(coneCurve, 18, 0.065, 10, false), redMat);
      group.add(tailTube);

      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), furMat);
      pom.position.set(0.33, 0.17, 0.04);
      group.add(pom);

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.15, 0], radius: 0.27, height: 0.32 },
        { type: 'sphere', center: [0.3, 0.2, 0.03], radius: 0.1 }
      ];
    }
  );

  // Forked Twig Arm ('sm-arm') — extends along +X
  registerModel(
    'sm-arm',
    function (item) {
      const group = new THREE.Group();
      const woodMat = Textures.getWoodMaterial(item.color || '#6b4226');

      const main = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.54, 8), woodMat);
      main.rotation.z = -Math.PI * 0.5;
      main.position.x = 0.27;
      group.add(main);

      // 3 forked twig fingers
      const f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.018, 0.18, 6), woodMat);
      f1.position.set(0.56, 0.06, 0);
      f1.rotation.z = -1.05;
      const f2 = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.017, 0.16, 6), woodMat);
      f2.position.set(0.54, -0.05, 0.03);
      f2.rotation.z = -2.1;
      const f3 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.13, 6), woodMat);
      f3.position.set(0.45, 0.07, -0.02);
      f3.rotation.z = -0.8;

      group.add(f1, f2, f3);
      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0.32, 0, 0], halfExtents: [0.32, 0.07, 0.05] }];
    }
  );
})(window);
