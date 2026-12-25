/**
 * Three.js Scene Core: Renderer, Camera + Smooth OrbitController, Lighting,
 * Sculpted Snow Baseplate, Themes, Day/Night, Starfield & Snowfall Particles.
 */
(function (global) {
  'use strict';

  const THEMES = {
    'warm-gold': {
      day: {
        skyTop: 0x6ba6e8,
        skyBottom: 0xdce6f5,
        fog: 0xd8e5f5,
        sunColor: 0xfff3de,
        sunIntensity: 1.05,
        hemiSky: 0xcbe2ff,
        hemiGround: 0xcbb8a8,
        hemiIntensity: 0.56,
        fillColor: 0xffd9b3,
        fillIntensity: 0.22
      },
      night: {
        skyTop: 0x0b1530,
        skyBottom: 0x223256,
        fog: 0x182542,
        sunColor: 0xb2d0ff,
        sunIntensity: 0.42,
        hemiSky: 0x354f85,
        hemiGround: 0x42322b,
        hemiIntensity: 0.45,
        fillColor: 0xffb86c,
        fillIntensity: 0.35
      }
    },
    'colorful': {
      day: {
        skyTop: 0x4ba3f2,
        skyBottom: 0xffeef2,
        fog: 0xf4f0f7,
        sunColor: 0xffffff,
        sunIntensity: 1.5,
        hemiSky: 0xd8f1ff,
        hemiGround: 0xf2d3d8,
        hemiIntensity: 0.78,
        fillColor: 0xffd6eb,
        fillIntensity: 0.32
      },
      night: {
        skyTop: 0x130b2e,
        skyBottom: 0x2e1f54,
        fog: 0x221740,
        sunColor: 0xc2b8ff,
        sunIntensity: 0.45,
        hemiSky: 0x4b3a8a,
        hemiGround: 0x422a38,
        hemiIntensity: 0.52,
        fillColor: 0xff8ec4,
        fillIntensity: 0.32
      }
    },
    'frosty': {
      day: {
        skyTop: 0x5c96cc,
        skyBottom: 0xe6f4ff,
        fog: 0xe4f1fb,
        sunColor: 0xeef8ff,
        sunIntensity: 1.38,
        hemiSky: 0xcce9ff,
        hemiGround: 0xb7d1e6,
        hemiIntensity: 0.82,
        fillColor: 0xaad9ff,
        fillIntensity: 0.38
      },
      night: {
        skyTop: 0x051424,
        skyBottom: 0x12324d,
        fog: 0x0d253b,
        sunColor: 0x99e0ff,
        sunIntensity: 0.48,
        hemiSky: 0x225a82,
        hemiGround: 0x1d3447,
        hemiIntensity: 0.54,
        fillColor: 0x70d8ff,
        fillIntensity: 0.36
      }
    }
  };

  function createSceneCore(canvas) {
    // Enable proper sRGB -> linear color management so hex colors (trees, candies, windows, sky) render rich and vibrant!
    if (THREE.ColorManagement) {
      THREE.ColorManagement.legacyMode = false;
      THREE.ColorManagement.enabled = true;
    }

    const renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      preserveDrawingBuffer: true, // Needed for clean photo snapshot!
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xf4e8dc, 0.014);

    // Procedural environment maps for crisp Day vs magical Night IBL!
    let dayEnvTex = null;
    let nightEnvTex = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const makeEnv = function (bgHex, warmHex, coolHex) {
        const es = new THREE.Scene();
        es.add(new THREE.Mesh(
          new THREE.SphereGeometry(20, 16, 12),
          new THREE.MeshBasicMaterial({ color: bgHex, side: THREE.BackSide })
        ));
        const wp = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: warmHex }));
        wp.position.set(10, 12, 8);
        wp.lookAt(0, 0, 0);
        es.add(wp);
        const cp = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: coolHex }));
        cp.position.set(-12, 10, -8);
        cp.lookAt(0, 0, 0);
        es.add(cp);
        return pmrem.fromScene(es, 0.04).texture;
      };
      dayEnvTex = makeEnv(0x88a5c4, 0xbfa88e, 0x7ea2c9);
      nightEnvTex = makeEnv(0x101c36, 0x3b2c44, 0x162d52);
      scene.environment = dayEnvTex;
      pmrem.dispose();
    } catch (e) {
      // Safe fallback without PMREM
    }

    const camera = new THREE.PerspectiveCamera(
      44,
      (canvas.clientWidth || window.innerWidth) / Math.max(1, canvas.clientHeight || window.innerHeight),
      0.1,
      140
    );

    // Custom smooth spherical OrbitController
    const orbit = {
      target: new THREE.Vector3(0, 0.58, 0),
      radius: 10.8,
      theta: 0.38,
      phi: 1.07,
      minRadius: 3.4,
      maxRadius: 18,
      minPhi: 0.22,
      maxPhi: 1.44,
      update: function () {
        this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius));
        this.phi = Math.max(this.minPhi, Math.min(this.maxPhi, this.phi));
        const sinPhi = Math.sin(this.phi);
        camera.position.set(
          this.target.x + this.radius * sinPhi * Math.sin(this.theta),
          this.target.y + this.radius * Math.cos(this.phi),
          this.target.z + this.radius * sinPhi * Math.cos(this.theta)
        );
        camera.lookAt(this.target);
      },
      pan: function (dx, dy) {
        const right = new THREE.Vector3();
        const up = new THREE.Vector3();
        camera.matrixWorld.extractBasis(right, up, new THREE.Vector3());
        const scale = this.radius * 0.0014;
        this.target.addScaledVector(right, -dx * scale);
        this.target.addScaledVector(up, dy * scale);
        // Clamp target reasonably around snow courtyard
        this.target.x = Math.max(-10, Math.min(10, this.target.x));
        this.target.y = Math.max(0.2, Math.min(8, this.target.y));
        this.target.z = Math.max(-10, Math.min(10, this.target.z));
        this.update();
      },
      getState: function () {
        return {
          target: [this.target.x, this.target.y, this.target.z],
          radius: this.radius,
          theta: this.theta,
          phi: this.phi
        };
      },
      setState: function (st) {
        if (!st) return;
        if (Array.isArray(st.target)) this.target.set(st.target[0], st.target[1], st.target[2]);
        if (typeof st.radius === 'number') this.radius = st.radius;
        if (typeof st.theta === 'number') this.theta = st.theta;
        if (typeof st.phi === 'number') this.phi = st.phi;
        this.update();
      }
    };
    orbit.update();

    // ----- Sky Gradient Dome -----
    const skyUniforms = {
      topColor: { value: new THREE.Color(0x6ea8df) },
      bottomColor: { value: new THREE.Color(0xfbe8d3) }
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: [
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 bottomColor;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  float h = clamp((normalize(vWorldPos).y + 0.35) / 1.15, 0.0, 1.0);',
        '  float t = smoothstep(0.0, 1.0, h);',
        '  gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);',
        '}'
      ].join('\n')
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(72, 24, 16), skyMat);
    scene.add(skyDome);

    // ----- Night Starfield + Moon -----
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.44;
      const r = 58 + Math.random() * 6;
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph) + 4;
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xfff8e6,
      size: 0.42,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0.0 })
    );
    moonMesh.position.set(-22, 28, -32);
    scene.add(moonMesh);

    // ----- Lighting -----
    const hemiLight = new THREE.HemisphereLight(0xdceeff, 0xd9bfa8, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff0d4, 1.45);
    sunLight.position.set(11, 18, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 48;
    const d = 13.5;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xffd2a1, 0.35);
    fillLight.position.set(-10, 7, -9);
    scene.add(fillLight);

    // Subtle warm central hearth glow at night
    const nightWarmGlow = new THREE.PointLight(0xffb45c, 0, 14, 1.8);
    nightWarmGlow.position.set(0, 2.2, 0.5);
    scene.add(nightWarmGlow);

    // Soft front-facing warm fill so gingerbread facade stays legible at night
    const nightFrontFill = new THREE.PointLight(0xffd29d, 0, 12, 1.6);
    nightFrontFill.position.set(1.8, 2.6, 5.0);
    scene.add(nightFrontFill);

    // ----- Soft Pillowy Floating Snow Island Baseplate -----
    const groundGroup = new THREE.Group();
    groundGroup.name = 'snow_baseplate';

    const snowMat = global.SandboxTextures.getSnowMaterial(true);

    // Smooth pillowy floating snow cushion (flat playable top at y = 0 up to r = 4.45, softly rounded rim!)
    const islandPts = [
      new THREE.Vector2(0.0, -0.72),
      new THREE.Vector2(2.4, -0.68),
      new THREE.Vector2(3.9, -0.56),
      new THREE.Vector2(4.65, -0.38),
      new THREE.Vector2(4.95, -0.20),
      new THREE.Vector2(4.92, -0.06),
      new THREE.Vector2(4.58, -0.004),
      new THREE.Vector2(4.25, 0.0),
      new THREE.Vector2(0.0, 0.0)
    ];
    const islandGeo = new THREE.LatheGeometry(islandPts, 72);
    const topDisc = new THREE.Mesh(islandGeo, snowMat);
    topDisc.receiveShadow = true;
    topDisc.name = 'ground_playable';
    groundGroup.add(topDisc);

    // Very subtle snow grid guide (hidden by default)
    const gridHelper = new THREE.GridHelper(10, 20, 0xb8cde0, 0xd8e5f2);
    gridHelper.position.y = 0.004;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.22;
    gridHelper.visible = false;
    groundGroup.add(gridHelper);

    scene.add(groundGroup);

    // ----- Snowfall Particle System -----
    const MAX_SNOW = 1400;
    const snowPositions = new Float32Array(MAX_SNOW * 3);
    const snowSpeeds = new Float32Array(MAX_SNOW);
    const snowPhases = new Float32Array(MAX_SNOW);
    for (let i = 0; i < MAX_SNOW; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 28;
      snowPositions[i * 3 + 1] = Math.random() * 16;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
      snowSpeeds[i] = 0.6 + Math.random() * 1.1;
      snowPhases[i] = Math.random() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));

    // Soft round snowflake sprite
    const sfCanvas = document.createElement('canvas');
    sfCanvas.width = 32;
    sfCanvas.height = 32;
    const sfCtx = sfCanvas.getContext('2d');
    const sfGrad = sfCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
    sfGrad.addColorStop(0, 'rgba(255,255,255,1)');
    sfGrad.addColorStop(0.5, 'rgba(245,252,255,0.75)');
    sfGrad.addColorStop(1, 'rgba(255,255,255,0)');
    sfCtx.fillStyle = sfGrad;
    sfCtx.fillRect(0, 0, 32, 32);
    const sfTex = new THREE.CanvasTexture(sfCanvas);

    const snowPartMat = new THREE.PointsMaterial({
      map: sfTex,
      color: 0xffffff,
      size: 0.22,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    const snowParticles = new THREE.Points(snowGeo, snowPartMat);
    snowParticles.frustumCulled = false;
    scene.add(snowParticles);

    const envState = {
      theme: 'warm-gold',
      timeOfDay: 'day',
      snowIntensity: 1
    };

    function applyEnvironment(theme, timeOfDay, snowIntensity) {
      if (theme && THEMES[theme]) envState.theme = theme;
      if (timeOfDay === 'day' || timeOfDay === 'night') envState.timeOfDay = timeOfDay;
      if (typeof snowIntensity === 'number') envState.snowIntensity = Math.max(0, Math.min(3, snowIntensity));

      const cfg = THEMES[envState.theme][envState.timeOfDay];
      const isNight = envState.timeOfDay === 'night';

      skyUniforms.topColor.value.setHex(cfg.skyTop);
      skyUniforms.bottomColor.value.setHex(cfg.skyBottom);
      scene.fog.color.setHex(cfg.fog);
      scene.fog.density = isNight ? 0.014 : 0.0055;

      sunLight.color.setHex(cfg.sunColor);
      sunLight.intensity = cfg.sunIntensity;
      sunLight.position.set(isNight ? -9 : 11, isNight ? 15 : 18, isNight ? -10 : 12);

      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;

      fillLight.color.setHex(cfg.fillColor);
      fillLight.intensity = cfg.fillIntensity;

      starMat.opacity = isNight ? 0.92 : 0.0;
      moonMesh.material.opacity = isNight ? 0.94 : 0.0;
      nightWarmGlow.intensity = isNight ? 0.85 : 0.0;
      nightFrontFill.intensity = isNight ? 0.65 : 0.0;
      renderer.toneMappingExposure = isNight ? 0.98 : 0.92;
      if (dayEnvTex && nightEnvTex) {
        scene.environment = isNight ? nightEnvTex : dayEnvTex;
      }

      global.SandboxTextures.setNightGlow(isNight);

      const counts = [0, 320, 760, MAX_SNOW];
      const idx = Math.round(envState.snowIntensity);
      snowGeo.setDrawRange(0, counts[idx] || 0);
      snowParticles.visible = idx > 0;
      snowPartMat.size = idx >= 3 ? 0.27 : 0.21;
    }

    applyEnvironment('warm-gold', 'day', 1);

    function updateSnow(dt, elapsed) {
      if (!snowParticles.visible) return;
      const intensity = envState.snowIntensity;
      const posAttr = snowGeo.attributes.position;
      const arr = posAttr.array;
      const drawCount = snowGeo.drawRange.count;
      const windX = intensity >= 3 ? 1.45 : (intensity >= 2 ? 0.55 : 0.18);
      const speedMul = intensity >= 3 ? 1.9 : (intensity >= 2 ? 1.25 : 0.85);

      for (let i = 0; i < drawCount; i++) {
        const idx = i * 3;
        arr[idx] += (Math.sin(elapsed * 0.9 + snowPhases[i]) * 0.35 + windX) * dt;
        arr[idx + 1] -= snowSpeeds[i] * speedMul * dt;
        arr[idx + 2] += Math.cos(elapsed * 0.7 + snowPhases[i]) * 0.25 * dt;

        if (arr[idx + 1] < 0.05) {
          arr[idx + 1] = 14 + Math.random() * 3;
          arr[idx] = (Math.random() - 0.5) * 26;
          arr[idx + 2] = (Math.random() - 0.5) * 26;
        }
        if (arr[idx] > 14) arr[idx] -= 28;
        if (arr[idx] < -14) arr[idx] += 28;
      }
      posAttr.needsUpdate = true;
    }

    function resize() {
      const w = canvas.parentElement ? canvas.parentElement.clientWidth : window.innerWidth;
      const h = canvas.parentElement ? canvas.parentElement.clientHeight : window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    window.addEventListener('resize', resize);

    return {
      renderer: renderer,
      scene: scene,
      camera: camera,
      orbit: orbit,
      groundMesh: topDisc,
      gridHelper: gridHelper,
      envState: envState,
      applyEnvironment: applyEnvironment,
      updateSnow: updateSnow,
      resize: resize
    };
  }

  global.SandboxSceneCore = {
    createSceneCore: createSceneCore,
    THEMES: THEMES
  };
})(window);
