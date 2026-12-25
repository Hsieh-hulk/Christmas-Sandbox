/**
 * Phase 3 Models: All 10 Original Festive Yard Props
 * Gift Box, Street Lamp (glows at night!), Reindeer, Sleigh, Santa Claus,
 * Mini Pine Tree, Snow-Capped Fence (snappable), Wreath, Stocking, Toy Train.
 * Every prop rests flush on y = 0 (or hangs flush on walls) with tight compound colliders.
 */
(function (global) {
  'use strict';

  const Models = global.SandboxModels;
  const Textures = global.SandboxTextures;
  const registerModel = Models.registerModel;
  const enableShadows = Models.enableShadows;

  // ----- 1. Gift Box ('prop-gift') -----
  registerModel(
    'prop-gift',
    function (item) {
      const group = new THREE.Group();
      const boxCol = new THREE.Color(item.color || '#c62828');
      const boxMat = new THREE.MeshStandardMaterial({ color: boxCol, roughness: 0.42, metalness: 0.05 });
      // Contrast gold or festive red ribbon (avoid low-contrast gold-on-yellow for #ffd166)
      const boxHex = boxCol.getHex();
      const ribHex = (boxHex === 0xd4a024 || boxHex === 0xffd166) ? '#c62828' : '#f2c14e';
      const ribMat = Textures.getOrnamentMaterial(ribHex, 'metallic');

      const w = 0.56, h = 0.46, d = 0.56;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      body.position.y = h * 0.5;
      group.add(body);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.1, d + 0.05), boxMat);
      lid.position.y = h + 0.03;
      group.add(lid);

      // Cross ribbons
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.095, h + 0.1, d + 0.065), ribMat);
      r1.position.y = (h + 0.08) * 0.5;
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.065, h + 0.1, 0.095), ribMat);
      r2.position.y = (h + 0.08) * 0.5;
      group.add(r1, r2);

      // Top 3D ribbon bow
      const bowY = h + 0.11;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), ribMat);
      knot.position.y = bowY;
      group.add(knot);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 16), ribMat);
        loop.scale.set(1.25, 0.72, 0.55);
        loop.position.set(Math.cos(ang) * 0.095, bowY + 0.02, Math.sin(ang) * 0.095);
        loop.rotation.y = -ang;
        loop.rotation.z = 0.3;
        group.add(loop);
      }

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'box', center: [0, 0.26, 0], halfExtents: [0.31, 0.26, 0.31] },
        { type: 'sphere', center: [0, 0.58, 0], radius: 0.15 }
      ];
    }
  );

  // ----- 2. Vintage Street Lamp ('prop-lamp') — Illuminates snow at night! -----
  registerModel(
    'prop-lamp',
    function (item) {
      const group = new THREE.Group();
      const ironMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color || '#24292f'),
        roughness: 0.42,
        metalness: 0.72
      });
      const snowMat = Textures.getSnowMaterial(false);
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xffd27d,
        emissive: 0xff9d2e,
        emissiveIntensity: 0.45,
        roughness: 0.15,
        transparent: true,
        opacity: 0.92
      });

      // Stepped base pedestal
      const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 12), ironMat);
      base1.position.y = 0.11;
      const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.35, 12), ironMat);
      base2.position.y = 0.39;
      group.add(base1, base2);

      // Tall post
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.072, 1.75, 12), ironMat);
      pole.position.y = 1.42;
      group.add(pole);

      // Crossbar + mini festive wreath ring
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 8), ironMat);
      cross.rotation.z = Math.PI * 0.5;
      cross.position.y = 2.02;
      group.add(cross);

      // Lantern housing
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.09, 6), ironMat);
      collar.position.y = 2.32;
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.38, 6), glassMat);
      glass.position.y = 2.55;
      glass.userData.nightEmissive = true;
      glass.userData.nightEmissiveIntensity = 2.0;

      // 4 corner ribs around glass
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), ironMat);
        rib.position.set(Math.cos(a) * 0.16, 2.55, Math.sin(a) * 0.16);
        group.add(rib);
      }

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 6), ironMat);
      roof.position.y = 2.86;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), ironMat);
      finial.position.y = 3.0;

      // Snow puff on lamp cap
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 6), snowMat);
      snowCap.position.y = 2.91;

      group.add(collar, glass, roof, finial, snowCap);

      // Real warm street-lamp PointLight activated in Night Mode!
      const pLight = new THREE.PointLight(0xffb454, 0.0, 8.5, 1.7);
      pLight.position.set(0, 2.55, 0);
      pLight.userData.nightLight = true;
      pLight.userData.nightIntensity = 1.85;
      group.add(pLight);

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.28, 0], radius: 0.24, height: 0.56 },
        { type: 'cylinder', center: [0, 1.42, 0], radius: 0.09, height: 1.75 },
        { type: 'cylinder', center: [0, 2.64, 0], radius: 0.26, height: 0.72 }
      ];
    }
  );

  // ----- 3. Sculpted Reindeer ('prop-reindeer') -----
  registerModel(
    'prop-reindeer',
    function (item) {
      const group = new THREE.Group();
      const furMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color || '#8c532c'), roughness: 0.82 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: 0xc99c72, roughness: 0.86 });
      const hoofMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.6 });
      const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd9c2a3, roughness: 0.75 });
      const redNoseMat = new THREE.MeshStandardMaterial({
        color: 0xe63946,
        emissive: 0xff2a3c,
        emissiveIntensity: 0.35,
        roughness: 0.2
      });
      const collarMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5 });
      const bellMat = Textures.getOrnamentMaterial('#f0be4a', 'metallic');

      // 4 legs flush on y = 0
      const legOffsets = [[-0.14, 0.28], [0.14, 0.28], [-0.14, -0.28], [0.14, -0.28]];
      for (let i = 0; i < 4; i++) {
        const lx = legOffsets[i][0], lz = legOffsets[i][1];
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.54, 10), furMat);
        leg.position.set(lx, 0.32, lz);
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.08, 10), hoofMat);
        hoof.position.set(lx, 0.04, lz);
        group.add(leg, hoof);
      }

      // Rounded torso
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.44, 8, 14), furMat);
      body.rotation.x = Math.PI * 0.5;
      body.position.set(0, 0.66, 0);
      group.add(body);

      // Cute white-tan fluffy tail
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), bellyMat);
      tail.position.set(0, 0.74, -0.44);
      group.add(tail);

      // Arched neck + festive bell collar
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.42, 12), furMat);
      neck.position.set(0, 0.94, 0.3);
      neck.rotation.x = 0.28;
      group.add(neck);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 16), collarMat);
      collar.rotation.x = Math.PI * 0.5 + 0.28;
      collar.position.set(0, 0.88, 0.31);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), bellMat);
      bell.position.set(0, 0.82, 0.45);
      group.add(collar, bell);

      // Head + snout + Rudolph red nose + eyes + ears
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), furMat);
      head.scale.set(0.92, 0.92, 1.15);
      head.position.set(0, 1.14, 0.42);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), bellyMat);
      snout.scale.set(0.95, 0.82, 1.15);
      snout.position.set(0, 1.11, 0.58);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), redNoseMat);
      nose.position.set(0, 1.13, 0.68);
      nose.userData.nightEmissive = true;
      nose.userData.nightEmissiveIntensity = 1.6;
      group.add(head, snout, nose);

      for (let s = -1; s <= 1; s += 2) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), hoofMat);
        eye.position.set(s * 0.088, 1.18, 0.51);
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 8), furMat);
        ear.position.set(s * 0.13, 1.24, 0.38);
        ear.rotation.z = -s * 0.85;
        group.add(eye, ear);

        // Branching antlers!
        const antMain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.38, 8), antlerMat);
        antMain.position.set(s * 0.12, 1.42, 0.38);
        antMain.rotation.z = -s * 0.42;
        antMain.rotation.x = -0.18;
        const antB1 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.16, 6), antlerMat);
        antB1.position.set(s * 0.16, 1.44, 0.44);
        antB1.rotation.set(0.55, 0, -s * 0.25);
        const antB2 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.15, 6), antlerMat);
        antB2.position.set(s * 0.22, 1.54, 0.36);
        antB2.rotation.set(0.15, 0, -s * 0.85);
        group.add(antMain, antB1, antB2);
      }

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'box', center: [0, 0.44, 0], halfExtents: [0.22, 0.44, 0.44] },
        { type: 'box', center: [0, 1.25, 0.45], halfExtents: [0.24, 0.36, 0.24] }
      ];
    }
  );

  // ----- 4. Santa's Sleigh ('prop-sleigh') -----
  registerModel(
    'prop-sleigh',
    function (item) {
      const group = new THREE.Group();
      const bodyMat = Textures.getOrnamentMaterial(item.color || '#b8252a', 'glossy');
      const goldMat = Textures.getOrnamentMaterial('#f0be4a', 'metallic');
      const seatMat = new THREE.MeshStandardMaterial({ color: 0x6e1b20, roughness: 0.85 });

      // Two curved metallic runners flush at y = 0.025
      for (let s = -1; s <= 1; s += 2) {
        const rx = s * 0.44;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(rx, 0.03, -0.82),
          new THREE.Vector3(rx, 0.03, 0.0),
          new THREE.Vector3(rx, 0.03, 0.62),
          new THREE.Vector3(rx, 0.18, 0.92),
          new THREE.Vector3(rx, 0.44, 0.96),
          new THREE.Vector3(rx, 0.50, 0.80)
        ]);
        const runner = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.028, 8, false), goldMat);
        group.add(runner);

        // Support struts
        for (let z of [-0.52, 0.34]) {
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), goldMat);
          strut.position.set(rx, 0.16, z);
          group.add(strut);
        }
      }

      // Carriage floor
      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.32), bodyMat);
      floor.position.set(0, 0.3, -0.08);
      group.add(floor);

      // Left & right sculpted side panels with gold trim
      for (let s = -1; s <= 1; s += 2) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 1.32), bodyMat);
        side.position.set(s * 0.44, 0.52, -0.08);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.05, 1.36), goldMat);
        trim.position.set(s * 0.44, 0.76, -0.08);
        group.add(side, trim);
      }

      // Curved front dashboard & high backrest
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.44, 0.08), bodyMat);
      front.position.set(0, 0.54, 0.58);
      front.rotation.x = 0.28;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.68, 0.09), bodyMat);
      back.position.set(0, 0.68, -0.74);
      back.rotation.x = -0.22;
      const backTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.96, 10), goldMat);
      backTrim.rotation.z = Math.PI * 0.5;
      backTrim.position.set(0, 1.02, -0.82);

      // Cozy bench seat cushion
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.48), seatMat);
      seat.position.set(0, 0.44, -0.34);

      group.add(front, back, backTrim, seat);
      return enableShadows(group);
    },
    function () {
      return [
        { type: 'box', center: [0, 0.38, 0.04], halfExtents: [0.49, 0.38, 0.92] },
        { type: 'box', center: [0, 0.84, -0.74], halfExtents: [0.49, 0.22, 0.14] }
      ];
    }
  );

  // ----- 5. Santa Claus ('prop-santa') -----
  registerModel(
    'prop-santa',
    function (item) {
      const group = new THREE.Group();
      const coatMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color || '#c92a2a'), roughness: 0.78 });
      const furMat = new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.95 });
      const bootMat = new THREE.MeshStandardMaterial({ color: 0x1d1e22, roughness: 0.45 });
      const goldMat = Textures.getOrnamentMaterial('#f0be4a', 'metallic');
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd5b8, roughness: 0.65 });
      const sackMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.88 });

      // Boots flush at y = 0
      for (let s = -1; s <= 1; s += 2) {
        const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.24, 12), bootMat);
        boot.position.set(s * 0.13, 0.12, 0);
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), bootMat);
        toe.position.set(s * 0.13, 0.07, 0.07);
        group.add(boot, toe);
      }

      // Plump red coat torso + white fur bottom hem
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.35, 0.72, 18), coatMat);
      torso.position.y = 0.56;
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 10, 22), furMat);
      hem.rotation.x = Math.PI * 0.5;
      hem.position.y = 0.24;
      const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.08), furMat);
      frontTrim.position.set(0, 0.56, 0.29);

      // Belt & golden buckle
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.315, 0.095, 18), bootMat);
      belt.position.y = 0.52;
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.06), goldMat);
      buckle.position.set(0, 0.52, 0.31);
      group.add(torso, hem, frontTrim, belt, buckle);

      // Arms + mittens
      for (let s = -1; s <= 1; s += 2) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 6, 10), coatMat);
        arm.position.set(s * 0.31, 0.74, 0.04);
        arm.rotation.z = s * 0.55;
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.028, 8, 12), furMat);
        cuff.position.set(s * 0.41, 0.61, 0.05);
        cuff.rotation.y = Math.PI * 0.5;
        const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), bootMat);
        mitten.position.set(s * 0.45, 0.56, 0.06);
        group.add(arm, cuff, mitten);
      }

      // Head, rosy nose, eyes, fluffy beard
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), skinMat);
      head.position.y = 1.07;
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), furMat);
      beard.scale.set(1.05, 1.15, 0.85);
      beard.position.set(0, 0.94, 0.1);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf08080, roughness: 0.5 }));
      nose.position.set(0, 1.06, 0.19);
      for (let s = -1; s <= 1; s += 2) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), bootMat);
        eye.position.set(s * 0.065, 1.11, 0.165);
        group.add(eye);
      }

      // Santa Hat
      const hatTrim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 10, 18), furMat);
      hatTrim.rotation.x = Math.PI * 0.5;
      hatTrim.position.y = 1.19;
      const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 16), coatMat);
      hatCone.position.set(0.05, 1.35, -0.02);
      hatCone.rotation.z = -0.32;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), furMat);
      pom.position.set(0.14, 1.5, -0.02);
      group.add(head, beard, nose, hatTrim, hatCone, pom);

      // Gift sack resting beside Santa
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), sackMat);
      sack.scale.set(1.0, 1.2, 0.92);
      sack.position.set(-0.36, 0.28, -0.06);
      const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 8, 12), goldMat);
      sackTie.rotation.x = Math.PI * 0.5;
      sackTie.position.set(-0.36, 0.54, -0.06);
      group.add(sack, sackTie);

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.55, 0], radius: 0.38, height: 1.1 },
        { type: 'sphere', center: [0, 1.24, 0], radius: 0.24 },
        { type: 'sphere', center: [-0.36, 0.28, -0.06], radius: 0.25 }
      ];
    }
  );

  // ----- 6. Mini Pine Tree ('prop-minipine') -----
  registerModel(
    'prop-minipine',
    function (item) {
      const group = new THREE.Group();
      const trunkMat = Textures.getWoodMaterial('#613b22');
      const pineMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color || '#1e5936'), roughness: 0.85 });
      const snowMat = Textures.getSnowMaterial(false);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.26, 10), trunkMat);
      trunk.position.y = 0.13;
      group.add(trunk);

      const tiers = [
        [0.48, 0.52, 0.44],
        [0.37, 0.46, 0.72],
        [0.26, 0.40, 0.98],
        [0.15, 0.32, 1.20]
      ];
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t[0], t[1], 14), pineMat);
        cone.position.y = t[2];
        const cap = new THREE.Mesh(new THREE.ConeGeometry(t[0] * 0.72, t[1] * 0.42, 14), snowMat);
        cap.position.y = t[2] + t[1] * 0.31;
        group.add(cone, cap);
      }

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'cylinder', center: [0, 0.48, 0], radius: 0.46, height: 0.56 },
        { type: 'cylinder', center: [0, 1.04, 0], radius: 0.28, height: 0.58 }
      ];
    }
  );

  // ----- 7. Snow-Capped Wooden Fence ('prop-fence', width 1.4m, snappable!) -----
  registerModel(
    'prop-fence',
    function (item) {
      const group = new THREE.Group();
      const woodMat = Textures.getWoodMaterial(item.color || '#7c4c2b');
      const snowMat = Textures.getSnowMaterial(false);

      const w = 1.4, h = 0.72;
      // Two horizontal rails
      const rTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.065, 0.045), woodMat);
      rTop.position.set(0, 0.52, 0);
      const rBot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.065, 0.045), woodMat);
      rBot.position.set(0, 0.22, 0);
      group.add(rTop, rBot);

      // 6 vertical picket slats + pointed tops
      for (let i = 0; i < 6; i++) {
        const x = -0.62 + i * 0.248;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, h - 0.08, 0.042), woodMat);
        slat.position.set(x, (h - 0.08) * 0.5, 0.032);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.11, 4), woodMat);
        tip.rotation.y = Math.PI * 0.25;
        tip.position.set(x, h - 0.03, 0.032);
        group.add(slat, tip);

        // Soft snow cap on every picket tip
        const sCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), snowMat);
        sCap.scale.set(1.1, 0.65, 0.75);
        sCap.position.set(x, h + 0.02, 0.032);
        group.add(sCap);
      }

      // Snow ridge along top rail
      const railSnow = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, w - 0.12, 6, 8), snowMat);
      railSnow.rotation.z = Math.PI * 0.5;
      railSnow.position.set(0, 0.565, 0);
      group.add(railSnow);

      return enableShadows(group);
    },
    function () {
      return [{ type: 'box', center: [0, 0.37, 0.015], halfExtents: [0.7, 0.37, 0.065] }];
    }
  );

  // ----- 8. Christmas Wreath ('prop-wreath') — Hangs flush on wall/door or stands! -----
  registerModel(
    'prop-wreath',
    function (item) {
      const group = new THREE.Group();
      const pineMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color || '#247342'), roughness: 0.78 });
      const berryMat = Textures.getOrnamentMaterial('#e63946', 'glossy');
      const bowMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.48 });
      const goldMat = Textures.getOrnamentMaterial('#f0be4a', 'metallic');

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.078, 12, 24), pineMat);
      ring.position.z = 0.085;
      group.add(ring);

      // Decorative pine tufts + red holly berries + tiny gold baubles around ring
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 0.24;
        const b = new THREE.Mesh(new THREE.SphereGeometry(i % 3 === 0 ? 0.036 : 0.026, 8, 8), i % 3 === 0 ? goldMat : berryMat);
        b.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.155);
        group.add(b);
      }

      // Festive bow at bottom
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), bowMat);
      knot.position.set(0, -0.24, 0.165);
      group.add(knot);
      for (let s = -1; s <= 1; s += 2) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.022, 8, 14), bowMat);
        loop.scale.set(1.2, 0.78, 0.5);
        loop.position.set(s * 0.075, -0.23, 0.165);
        loop.rotation.z = -s * 0.2;
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.16, 0.014), bowMat);
        tail.position.set(s * 0.042, -0.33, 0.158);
        tail.rotation.z = s * 0.28;
        group.add(loop, tail);
      }

      return enableShadows(group);
    },
    function () {
      return [{ type: 'cylinder', center: [0, -0.02, 0.07], radius: 0.32, height: 0.14, rot: [Math.PI * 0.5, 0, 0] }];
    }
  );

  // ----- 9. Christmas Stocking ('prop-stocking') — Hangs flush on walls/chimney! -----
  registerModel(
    'prop-stocking',
    function (item) {
      const group = new THREE.Group();
      const sockMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color || '#d62828'), roughness: 0.85 });
      const cuffMat = new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.94 });
      const patchMat = new THREE.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.85 });

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.1, 0.11, 14), cuffMat);
      cuff.position.set(0, 0.16, 0.07);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.28, 14), sockMat);
      shaft.position.set(0, -0.02, 0.07);
      const heel = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), patchMat);
      heel.position.set(0, -0.17, 0.07);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.16, 8, 12), sockMat);
      foot.rotation.z = Math.PI * 0.5;
      foot.position.set(0.11, -0.18, 0.07);
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.083, 12, 10), cuffMat);
      toe.position.set(0.2, -0.18, 0.07);

      group.add(cuff, shaft, heel, foot, toe);
      return enableShadows(group);
    },
    function () {
      return [
        { type: 'box', center: [0, 0.01, 0.07], halfExtents: [0.11, 0.22, 0.095] },
        { type: 'box', center: [0.12, -0.18, 0.07], halfExtents: [0.15, 0.09, 0.09] }
      ];
    }
  );

  // ----- 10. Festive Steam Toy Train ('prop-train') -----
  registerModel(
    'prop-train',
    function (item) {
      const group = new THREE.Group();
      const redMat = Textures.getOrnamentMaterial(item.color || '#c92a2a', 'glossy');
      const greenMat = Textures.getOrnamentMaterial('#1e6b3a', 'glossy');
      const goldMat = Textures.getOrnamentMaterial('#f0be4a', 'metallic');
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.45, metalness: 0.4 });
      const steamMat = Textures.getSnowMaterial(false);
      const cabGlassMat = Textures.createWindowGlassMaterial('#ffd98c');

      // --- Locomotive Chassis (front is +Z) ---
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 1.06), darkMat);
      base.position.set(0, 0.18, 0.36);
      group.add(base);

      // Boiler cylinder + gold bands
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.62, 18), redMat);
      boiler.rotation.x = Math.PI * 0.5;
      boiler.position.set(0, 0.39, 0.54);
      const frontCap = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.05, 16), darkMat);
      frontCap.rotation.x = Math.PI * 0.5;
      frontCap.position.set(0, 0.39, 0.86);
      const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), cabGlassMat);
      headlight.position.set(0, 0.39, 0.89);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.016, 8, 18), goldMat);
      band.position.set(0, 0.39, 0.62);
      group.add(boiler, frontCap, headlight, band);

      // Smokestack + little puff of steam!
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.28, 12), darkMat);
      stack.position.set(0, 0.68, 0.72);
      const puff1 = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), steamMat);
      puff1.position.set(0, 0.87, 0.71);
      const puff2 = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), steamMat);
      puff2.position.set(0, 0.97, 0.64);
      group.add(stack, puff1, puff2);

      // Cowcatcher bumper
      const bumper = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 4), goldMat);
      bumper.rotation.x = Math.PI * 0.5;
      bumper.rotation.z = Math.PI * 0.25;
      bumper.position.set(0, 0.13, 0.94);
      group.add(bumper);

      // Driver Cab + glowing window + roof
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.38), greenMat);
      cab.position.set(0, 0.46, 0.06);
      const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.46), redMat);
      cabRoof.position.set(0, 0.73, 0.06);
      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.2), cabGlassMat);
      cabWin.position.set(0, 0.52, 0.06);
      group.add(cab, cabRoof, cabWin);

      // Coupler bar
      const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.24), darkMat);
      coupler.position.set(0, 0.17, -0.24);
      group.add(coupler);

      // --- Coupled Gift Cargo Car ---
      const carBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.74), darkMat);
      carBase.position.set(0, 0.18, -0.68);
      const carBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.68), greenMat);
      carBox.position.set(0, 0.34, -0.68);
      // Mini wrapped gifts peeking out of cargo car!
      const g1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), redMat);
      g1.position.set(-0.07, 0.52, -0.56);
      g1.rotation.y = 0.25;
      const g2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), goldMat);
      g2.position.set(0.08, 0.5, -0.78);
      g2.rotation.y = -0.3;
      group.add(carBase, carBox, g1, g2);

      // Rolling wheels flush on y = 0 (radius = 0.115 -> center y = 0.115)
      const wheelZs = [0.70, 0.42, 0.08, -0.48, -0.86];
      for (let i = 0; i < wheelZs.length; i++) {
        const r = i === 2 ? 0.135 : 0.11;
        for (let s = -1; s <= 1; s += 2) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 14), darkMat);
          w.rotation.z = Math.PI * 0.5;
          w.position.set(s * 0.245, r, wheelZs[i]);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.06, 10), goldMat);
          hub.rotation.z = Math.PI * 0.5;
          hub.position.set(s * 0.245, r, wheelZs[i]);
          group.add(w, hub);
        }
      }

      return enableShadows(group);
    },
    function () {
      return [
        { type: 'box', center: [0, 0.38, 0.42], halfExtents: [0.27, 0.38, 0.56] },
        { type: 'box', center: [0, 0.32, -0.68], halfExtents: [0.26, 0.32, 0.38] }
      ];
    }
  );
})(window);
