/**
 * Procedural High-Craft Textures & PBR Materials
 * - Gingerbread: baked caramelized crust edge, air pores, biscuit crumb cut-edge
 * - Icing: thick glossy royal icing
 * - Sugar candy: micro-crystal grain + translucent jewel look
 * - Peppermint swirl, candy cane stripes, snow sparkle, pine needles, knit scarf, wood
 */
(function (global) {
  'use strict';

  const cache = {};

  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function toTexture(canvas, repeatX, repeatY, isColor) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeatX || repeatY) tex.repeat.set(repeatX || 1, repeatY || 1);
    if (isColor !== false) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // ----- 1. Gingerbread Baked Face & Cut-Edge Textures -----
  function getGingerbreadTextures(tintHex) {
    const key = 'gb_' + (tintHex || 'classic');
    if (cache[key]) return cache[key];

    const baseCol = new THREE.Color(tintHex || '#b66b32');
    const hsl = {};
    baseCol.getHSL(hsl);

    const colToCss = (h, s, l) => {
      const c = new THREE.Color().setHSL(h, Math.max(0, Math.min(1, s)), Math.max(0, Math.min(1, l)));
      return '#' + c.getHexString();
    };

    const faceC = makeCanvas(512, 512);
    const fCtx = faceC.getContext('2d');
    const bumpC = makeCanvas(512, 512);
    const bCtx = bumpC.getContext('2d');

    // Warm baked base
    fCtx.fillStyle = colToCss(hsl.h, hsl.s, hsl.l);
    fCtx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, 512, 512);

    const rnd = seededRandom(20261224);

    // Subtle organic baked mottling
    for (let i = 0; i < 160; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const r = 14 + rnd() * 48;
      const g = fCtx.createRadialGradient(x, y, 0, x, y, r);
      const lighter = rnd() > 0.45;
      g.addColorStop(0, lighter ? 'rgba(235, 175, 110, 0.08)' : 'rgba(95, 42, 12, 0.09)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      fCtx.fillStyle = g;
      fCtx.beginPath();
      fCtx.arc(x, y, r, 0, Math.PI * 2);
      fCtx.fill();

      const bg = bCtx.createRadialGradient(x, y, 0, x, y, r);
      bg.addColorStop(0, lighter ? 'rgba(210,210,210,0.08)' : 'rgba(90,90,90,0.08)');
      bg.addColorStop(1, 'rgba(144,144,144,0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Fine biscuit grain & cinnamon spice flecks
    for (let i = 0; i < 3600; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const sz = 0.8 + rnd() * 1.8;
      const dark = rnd() > 0.35;
      fCtx.fillStyle = dark ? 'rgba(68, 28, 8, 0.22)' : 'rgba(242, 198, 145, 0.16)';
      fCtx.fillRect(x, y, sz, sz);
      bCtx.fillStyle = dark ? 'rgba(55,55,55,0.25)' : 'rgba(210,210,210,0.2)';
      bCtx.fillRect(x, y, sz, sz);
    }

    // Characteristic baked gingerbread air pores (recessed tiny holes)
    for (let i = 0; i < 420; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const r = 1.0 + rnd() * 2.4;
      fCtx.fillStyle = 'rgba(58, 22, 6, 0.45)';
      fCtx.beginPath();
      fCtx.arc(x, y, r, 0, Math.PI * 2);
      fCtx.fill();
      // tiny highlight rim
      fCtx.strokeStyle = 'rgba(230, 175, 115, 0.22)';
      fCtx.lineWidth = 0.7;
      fCtx.beginPath();
      fCtx.arc(x + 0.4, y + 0.4, r, 0, Math.PI);
      fCtx.stroke();

      bCtx.fillStyle = 'rgba(25, 25, 25, 0.75)';
      bCtx.beginPath();
      bCtx.arc(x, y, r * 1.05, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Caramelized toasted crust border (baked edge darkening around perimeter!)
    const drawEdge = (x0, y0, x1, y1) => {
      const gr = fCtx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(66, 24, 5, 0.62)');
      gr.addColorStop(0.35, 'rgba(92, 38, 10, 0.28)');
      gr.addColorStop(1, 'rgba(92, 38, 10, 0)');
      fCtx.fillStyle = gr;
      fCtx.fillRect(0, 0, 512, 512);
    };
    drawEdge(0, 0, 62, 0);
    drawEdge(512, 0, 450, 0);
    drawEdge(0, 0, 0, 62);
    drawEdge(0, 512, 0, 450);

    // Cut edge texture (lighter crumbly interior biscuit slice)
    const cutC = makeCanvas(256, 256);
    const cCtx = cutC.getContext('2d');
    const cutBumpC = makeCanvas(256, 256);
    const cbCtx = cutBumpC.getContext('2d');

    cCtx.fillStyle = colToCss(hsl.h, hsl.s * 0.9, Math.min(0.68, hsl.l + 0.08));
    cCtx.fillRect(0, 0, 256, 256);
    cbCtx.fillStyle = '#888888';
    cbCtx.fillRect(0, 0, 256, 256);

    // Subtle darker crust stripes along top/bottom of cut edge
    const cTop = cCtx.createLinearGradient(0, 0, 0, 32);
    cTop.addColorStop(0, 'rgba(72, 28, 7, 0.55)');
    cTop.addColorStop(1, 'rgba(72, 28, 7, 0)');
    cCtx.fillStyle = cTop;
    cCtx.fillRect(0, 0, 256, 32);
    const cBot = cCtx.createLinearGradient(0, 256, 0, 224);
    cBot.addColorStop(0, 'rgba(72, 28, 7, 0.55)');
    cBot.addColorStop(1, 'rgba(72, 28, 7, 0)');
    cCtx.fillStyle = cBot;
    cCtx.fillRect(0, 224, 256, 32);

    for (let i = 0; i < 1800; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const r = 0.8 + rnd() * 2.0;
      const isHole = rnd() > 0.45;
      cCtx.fillStyle = isHole ? 'rgba(80, 34, 10, 0.35)' : 'rgba(248, 206, 152, 0.25)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();
      cbCtx.fillStyle = isHole ? 'rgba(20,20,20,0.65)' : 'rgba(225,225,225,0.45)';
      cbCtx.beginPath();
      cbCtx.arc(x, y, r, 0, Math.PI * 2);
      cbCtx.fill();
    }

    const faceTex = toTexture(faceC, 1, 1, true);
    faceTex.wrapS = THREE.ClampToEdgeWrapping;
    faceTex.wrapT = THREE.ClampToEdgeWrapping;
    const faceBump = toTexture(bumpC, 1, 1, false);
    const cutTex = toTexture(cutC, 2, 1, true);
    const cutBump = toTexture(cutBumpC, 2, 1, false);

    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      bumpMap: faceBump,
      bumpScale: 0.018,
      roughness: 0.84,
      metalness: 0.02
    });

    const cutMat = new THREE.MeshStandardMaterial({
      map: cutTex,
      bumpMap: cutBump,
      bumpScale: 0.028,
      roughness: 0.92,
      metalness: 0.0
    });

    const res = {
      faceMat: faceMat,
      cutMat: cutMat,
      // For BoxGeometry: [+x, -x, +y, -y, +z, -z]
      wallMaterials: [cutMat, cutMat, cutMat, cutMat, faceMat, faceMat],
      // For Roof BoxGeometry (wide X, thin Y, deep Z): top/bottom (+y/-y) are baked faces, sides are cut edges!
      roofMaterials: [cutMat, cutMat, faceMat, faceMat, cutMat, cutMat]
    };
    cache[key] = res;
    return res;
  }

  // ----- 2. Glossy Royal Icing Material -----
  function getIcingMaterial(colorHex) {
    const key = 'icing_' + (colorHex || '#fffaf4');
    if (cache[key]) return cache[key];
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex || '#fffaf4'),
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
      reflectivity: 0.65
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 3. Sugar Grain Bump Map & Translucent Candy Material -----
  function getSugarBumpTexture() {
    if (cache.sugarBump) return cache.sugarBump;
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    const rnd = seededRandom(777);
    for (let i = 0; i < 4800; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const sz = 1 + rnd() * 2.2;
      const v = Math.floor(150 + rnd() * 105);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(x, y, sz, sz);
    }
    cache.sugarBump = toTexture(c, 3, 3, false);
    return cache.sugarBump;
  }

  function getGumdropMaterial(colorHex) {
    const key = 'gumdrop_' + (colorHex || '#e63946');
    if (cache[key]) return cache[key];
    const col = new THREE.Color(colorHex || '#e63946');
    const mat = new THREE.MeshPhysicalMaterial({
      color: col,
      emissive: col.clone().multiplyScalar(0.05),
      roughness: 0.3,
      metalness: 0.0,
      clearcoat: 0.6,
      clearcoatRoughness: 0.24,
      bumpMap: getSugarBumpTexture(),
      bumpScale: 0.018,
      transparent: true,
      opacity: 0.92
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 4. Peppermint Swirl Texture -----
  function getPeppermintMaterial(stripeHex) {
    const key = 'peppermint_' + (stripeHex || '#d92638');
    if (cache[key]) return cache[key];
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(0, 0, 256, 256);

    const cx = 128, cy = 128, maxR = 126;
    const arms = 6;
    ctx.fillStyle = stripeHex || '#d92638';
    for (let a = 0; a < arms; a++) {
      const baseAngle = (a / arms) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let t = 0; t <= 1; t += 0.05) {
        const r = t * maxR;
        const ang = baseAngle + t * 1.45;
        ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      }
      for (let t = 1; t >= 0; t -= 0.05) {
        const r = t * maxR;
        const ang = baseAngle + (Math.PI / arms) * 0.92 + t * 1.45;
        ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
    }

    const tex = toTexture(c, 1, 1, true);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 5. Candy Cane Striped Material -----
  function getCandyCaneMaterial(stripeHex) {
    const key = 'cane_' + (stripeHex || '#d92638');
    if (cache[key]) return cache[key];
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = stripeHex || '#d92638';
    ctx.lineWidth = 34;
    for (let i = -256; i < 512; i += 85) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    for (let i = -256; i < 512; i += 85) {
      ctx.beginPath();
      ctx.moveTo(i + 22, 0);
      ctx.lineTo(i + 278, 256);
      ctx.stroke();
    }

    const tex = toTexture(c, 4, 1, true);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.16,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 5b. Twisted Multicolor Candy Column Material -----
  function getTwistedColumnMaterial(paletteKey) {
    const key = 'twist_' + (paletteKey || 'xmas');
    if (cache[key]) return cache[key];
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const cols = paletteKey === 'pastel'
      ? ['#fffdf9', '#ff6fa5', '#fffdf9', '#49b6ff']
      : ['#fffdf9', '#e63946', '#fffdf9', '#2eb85c'];
    const bandW = 64;
    for (let i = -4; i < 12; i++) {
      ctx.fillStyle = cols[((i % cols.length) + cols.length) % cols.length];
      ctx.beginPath();
      ctx.moveTo(i * bandW, 0);
      ctx.lineTo((i + 1) * bandW, 0);
      ctx.lineTo((i + 1) * bandW + 256, 256);
      ctx.lineTo(i * bandW + 256, 256);
      ctx.closePath();
      ctx.fill();
    }
    const tex = toTexture(c, 1, 2.2, true);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.16,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 6. Snow Ground & Snowball Material -----
  function getSnowMaterial(isGround) {
    const key = isGround ? 'snow_ground' : 'snow_ball';
    if (cache[key]) return cache[key];

    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    const rnd = seededRandom(isGround ? 1225 : 1226);

    for (let i = 0; i < 120; i++) {
      const x = rnd() * 512, y = rnd() * 512, r = 20 + rnd() * 65;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rnd() > 0.5 ? 'rgba(175,175,175,0.16)' : 'rgba(95,95,95,0.16)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Micro ice crystal sparkles
    for (let i = 0; i < 5000; i++) {
      const x = rnd() * 512, y = rnd() * 512;
      const v = rnd() > 0.85 ? 245 : Math.floor(110 + rnd() * 50);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    const bump = toTexture(c, isGround ? 6 : 2, isGround ? 6 : 2, false);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isGround ? '#f3f7fc' : '#f7faff'),
      bumpMap: bump,
      bumpScale: isGround ? 0.045 : 0.025,
      roughness: isGround ? 0.78 : 0.72,
      metalness: 0.04
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 7. Wood Grain Material -----
  function getWoodMaterial(colorHex) {
    const key = 'wood_' + (colorHex || '#7a4b2a');
    if (cache[key]) return cache[key];

    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = colorHex || '#7a4b2a';
    ctx.fillRect(0, 0, 256, 256);
    const rnd = seededRandom(404);
    for (let i = 0; i < 90; i++) {
      const y = rnd() * 256;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(42, 20, 8, 0.16)' : 'rgba(255, 220, 180, 0.09)';
      ctx.lineWidth = 1 + rnd() * 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + (rnd() - 0.5) * 8, 170, y + (rnd() - 0.5) * 8, 256, y);
      ctx.stroke();
    }

    const tex = toTexture(c, 1, 1, true);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.8,
      metalness: 0.04
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 8. Pine Foliage Material (Deep Green or Snow-Flocked White Pine) -----
  function getPineMaterial(style) {
    const key = 'pine_' + (style || 'green');
    if (cache[key]) return cache[key];

    const isSnowy = style === 'snowy';
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = isSnowy ? '#cad9d4' : '#1b4d2e';
    ctx.fillRect(0, 0, 256, 256);

    const rnd = seededRandom(isSnowy ? 901 : 900);
    for (let i = 0; i < 2200; i++) {
      const x = rnd() * 256, y = rnd() * 256;
      const len = 5 + rnd() * 11;
      const ang = Math.PI * 0.5 + (rnd() - 0.5) * 1.05;
      if (isSnowy) {
        ctx.strokeStyle = rnd() > 0.35 ? 'rgba(246, 252, 255, 0.78)' : 'rgba(56, 102, 82, 0.45)';
      } else {
        ctx.strokeStyle = rnd() > 0.82 ? 'rgba(235, 246, 252, 0.42)' : (rnd() > 0.45 ? 'rgba(15, 58, 30, 0.6)' : 'rgba(42, 108, 58, 0.55)');
      }
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Snow gradient along outer/lower tips (v ~ 0)
    const tipGrad = ctx.createLinearGradient(0, 170, 0, 256);
    tipGrad.addColorStop(0, 'rgba(245, 250, 255, 0)');
    tipGrad.addColorStop(1, isSnowy ? 'rgba(250, 253, 255, 0.92)' : 'rgba(240, 248, 255, 0.55)');
    ctx.fillStyle = tipGrad;
    ctx.fillRect(0, 170, 256, 86);

    const tex = toTexture(c, 3, 1, true);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: isSnowy ? 0.76 : 0.85,
      metalness: 0.02
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 9. Ornament Finish Material (Glossy, Matte, Metallic, Glass) -----
  function getOrnamentMaterial(colorHex, finish) {
    const f = finish || 'glossy';
    const key = 'orn_' + (colorHex || '#e63946') + '_' + f;
    if (cache[key]) return cache[key];

    const col = new THREE.Color(colorHex || '#e63946');
    let mat;
    if (f === 'matte') {
      mat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.82,
        metalness: 0.04
      });
    } else if (f === 'metallic') {
      mat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.18,
        metalness: 0.88
      });
    } else if (f === 'glass') {
      mat = new THREE.MeshPhysicalMaterial({
        color: col,
        emissive: col.clone().multiplyScalar(0.1),
        roughness: 0.06,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.66
      });
    } else {
      // glossy
      mat = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08
      });
    }
    cache[key] = mat;
    return mat;
  }

  // ----- 10. Knit Scarf Texture -----
  function getScarfMaterial(colorHex) {
    const key = 'scarf_' + (colorHex || '#c62828');
    if (cache[key]) return cache[key];
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = colorHex || '#c62828';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.72)';
    ctx.fillRect(0, 26, 128, 12);
    ctx.fillRect(0, 88, 128, 12);
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 4, y + 4);
        ctx.lineTo(x + 8, y);
        ctx.stroke();
      }
    }
    const tex = toTexture(c, 3, 1, true);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.9,
      metalness: 0.0
    });
    cache[key] = mat;
    return mat;
  }

  // ----- 11. Window Glass Material (dynamically glows at night!) -----
  const windowGlassMats = [];
  let currentIsNight = false;

  function createWindowGlassMaterial(tintHex) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tintHex || '#ffd666'),
      emissive: new THREE.Color('#ff9f1c'),
      emissiveIntensity: currentIsNight ? 1.45 : 0.65,
      roughness: 0.25,
      metalness: 0.0
    });
    windowGlassMats.push(mat);
    return mat;
  }

  function setNightGlow(isNight) {
    currentIsNight = !!isNight;
    for (let i = 0; i < windowGlassMats.length; i++) {
      windowGlassMats[i].emissiveIntensity = currentIsNight ? 1.45 : 0.65;
      windowGlassMats[i].color.set(currentIsNight ? '#ffbd3d' : '#ffd86b');
    }
  }

  global.SandboxTextures = {
    getGingerbreadTextures: getGingerbreadTextures,
    getIcingMaterial: getIcingMaterial,
    getSugarBumpTexture: getSugarBumpTexture,
    getGumdropMaterial: getGumdropMaterial,
    getPeppermintMaterial: getPeppermintMaterial,
    getCandyCaneMaterial: getCandyCaneMaterial,
    getTwistedColumnMaterial: getTwistedColumnMaterial,
    getSnowMaterial: getSnowMaterial,
    getWoodMaterial: getWoodMaterial,
    getPineMaterial: getPineMaterial,
    getOrnamentMaterial: getOrnamentMaterial,
    getScarfMaterial: getScarfMaterial,
    createWindowGlassMaterial: createWindowGlassMaterial,
    setNightGlow: setNightGlow
  };
})(window);
