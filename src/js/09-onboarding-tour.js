/**
 * 1-Minute (60s) Cursor-Driven Guided Onboarding Tour Player
 * - Every tool switch, tab switch, color swatch click, house popover toggle,
 *   day/night toggle, and 3D placement is strictly triggered ONLY AFTER the
 *   virtual cursor smoothly glides onto that exact element and clicks it.
 * - Zero teleporting tools, zero silent color switches.
 * - Supports Pause/Resume (Space), Skip (Esc), Manual Replay (top-right ▶ or ? menu),
 *   and interactive progress scrubbing.
 * - First-visit only: marks INTRO_SEEN_KEY immediately on start so refreshing or
 *   revisiting never auto-plays again.
 */
(function (global) {
  'use strict';

  const INTRO_SEEN_KEY = 'christmas_sandbox_intro_seen_v1';
  const DURATION_SEC = 60.0;

  const CHAPTERS = [
    {
      start: 0.0,
      end: 7.0,
      title: '歡迎來到薑餅屋聖誕工坊',
      desc: '在畫面上左鍵拖曳可旋轉 3D 視角，滾輪可拉近或拉遠'
    },
    {
      start: 7.0,
      end: 21.0,
      title: '切換屋型，點選糖果與配色直接貼上',
      desc: '先點左下角選屋型、糖果或顏色，再點屋頂就能貼滿裝飾'
    },
    {
      start: 21.0,
      end: 32.0,
      title: '擠上立體糖霜花邊',
      desc: '先點「擠糖霜」並選純白色，在屋頂拖曳即可畫出立體花邊'
    },
    {
      start: 32.0,
      end: 45.0,
      title: '佈置庭院道具，放置前按 Q / E / R 旋轉',
      desc: '切到「庭院道具」點選路燈、禮物盒或馴鹿，放置前可按鍵轉向'
    },
    {
      start: 45.0,
      end: 53.0,
      title: '一鍵點亮聖誕夜，拍照留念並隨時重看',
      desc: '右上角可切換日夜光影、拍下 PNG 照片，或按「▶」隨時重看本教學'
    },
    {
      start: 53.0,
      end: 60.0,
      title: '開始發揮你的創意吧~',
      desc: '屬於你的聖誕工坊時刻到了！'
    }
  ];

  // Exact roof candies — each color/tool matches the swatch/tile the cursor clicked just prior
  const CANDY_SPECS = [
    { id: 'demo_candy_0', t: 11.2, rx: 0.52, rz: 0.98, type: 'candy-gumdrop', color: '#ef233c', scale: 1.24 },
    { id: 'demo_candy_1', t: 12.1, rx: 0.36, rz: 0.42, type: 'candy-gumdrop', color: '#ef233c', scale: 1.24 },
    { id: 'demo_candy_2', t: 16.0, rx: 0.84, rz: 0.14, type: 'candy-star', color: '#ffd166', scale: 1.24 },
    { id: 'demo_candy_3', t: 19.8, rx: 1.04, rz: 0.72, type: 'candy-peppermint', color: '#ff6fa5', scale: 1.18 }
  ];

  const YARD_SPECS = [
    { id: 'demo_yard_lamp', t: 35.0, type: 'prop-lamp', color: '#24292f', pos: [1.55, 0, 2.35], yaw: 0.35, scale: 0.95 },
    { id: 'demo_yard_gift1', t: 38.3, type: 'prop-gift', color: '#ef233c', pos: [2.15, 0, 1.95], yaw: -0.25, scale: 1.0 },
    { id: 'demo_yard_reindeer', t: 43.9, type: 'prop-reindeer', color: '#8c532c', pos: [-2.92, 0, 0.62], yaw: 1.17, scale: 0.9 }
  ];

  const REINDEER_GHOST_STEPS = [
    { t: 40.3, yaw: 0.45 },
    { t: 41.2, yaw: 0.71 },
    { t: 42.1, yaw: 0.97 },
    { t: 43.0, yaw: 1.75 },
    { t: 43.5, yaw: 1.17 }
  ];

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (e) {
      // Ignore storage failures in restricted/private browsers
    }
  }

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOut(t) {
    const x = clamp01(t);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  function lerpPt(a, b, t) {
    const u = easeInOut(t);
    return {
      x: lerp(a.x, b.x, u),
      y: lerp(a.y, b.y, u)
    };
  }

  function formatClock(sec) {
    const total = Math.max(0, Math.min(DURATION_SEC, Math.floor(sec)));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ':' + String(s).padStart(2, '0');
  }

  function eulerFromNormal(targetNormal, spin) {
    const up = new THREE.Vector3(0, 1, 0);
    const n = new THREE.Vector3(targetNormal[0], targetNormal[1], targetNormal[2]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, n);
    if (spin) {
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(n, spin));
    }
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    return [e.x, e.y, e.z];
  }

  function initTour() {
    const app = global.SandboxApp;
    if (!app || typeof app.enterDemoMode !== 'function') return;

    const overlay = document.getElementById('tour-overlay');
    const hudEl = document.getElementById('tour-hud');
    const stepBadge = document.getElementById('tour-step-badge');
    const titleEl = document.getElementById('tour-title');
    const descEl = document.getElementById('tour-desc');
    const playPauseBtn = document.getElementById('tour-play-pause');
    const timeEl = document.getElementById('tour-time');
    const progressTrack = document.getElementById('tour-progress-track');
    const progressRail = progressTrack ? progressTrack.querySelector('.tour-progress-rail') : null;
    const progressHover = document.getElementById('tour-progress-hover');
    const progressFill = document.getElementById('tour-progress-fill');
    const progressThumb = document.getElementById('tour-progress-thumb');
    const scrubTooltip = document.getElementById('tour-scrub-tooltip');
    const skipBtn = document.getElementById('tour-skip');
    const keyBadge = document.getElementById('tour-key-badge');
    const cursorEl = document.getElementById('tour-cursor');
    const finaleEl = document.getElementById('tour-finale');
    const startBtn = document.getElementById('tour-start-btn');
    const replayBtn = document.getElementById('tour-replay-btn');
    const helpReplayBtn = document.getElementById('btn-replay-tour');
    const topTourBtn = document.getElementById('btn-tour-play');
    const welcomeEl = document.getElementById('tour-welcome');
    const welcomeWatchBtn = document.getElementById('tour-welcome-watch');
    const welcomeStartBtn = document.getElementById('tour-welcome-start');

    if (!overlay || !progressTrack || !cursorEl || !finaleEl) return;

    // Build subtle chapter divider ticks along the progress rail
    CHAPTERS.forEach(function (ch, idx) {
      if (idx === 0 || !progressRail) return;
      const tick = document.createElement('span');
      tick.className = 'tour-chapter-dot';
      tick.style.left = ((ch.start / DURATION_SEC) * 100) + '%';
      tick.setAttribute('aria-hidden', 'true');
      progressRail.appendChild(tick);
    });

    // Runtime state
    let running = false;
    let paused = false;
    let welcomeOpen = false;
    let scrubbing = false;
    let wasPlayingBeforeScrub = false;
    let restoreOnExit = false;
    let currentTime = 0;
    let rafId = null;
    let lastFrameMs = 0;
    let activeChapterIdx = -1;
    let spotlightEl = null;
    let lastClickKey = '';

    // Cached geometry samples on the base cottage roof
    let candySamples = [];
    let icingPointsWorld = [];
    let icingNormal = [0, 1, 0];
    let icingParentId = null;

    // Trackers for incremental updates
    const spawnedIds = new Set();
    let icingCountShown = 0;
    let envNightApplied = null;
    let photoFlashed = false;
    let uiKeyApplied = '';
    let ghostYawApplied = null;

    function resetDemoTrackers() {
      spawnedIds.clear();
      icingCountShown = 0;
      envNightApplied = null;
      photoFlashed = false;
      uiKeyApplied = '';
      ghostYawApplied = null;
      lastClickKey = '';
      app.demoClearGhost();
    }

    function sampleBaseCottageGeometry() {
      candySamples = CANDY_SPECS.map(function (spec, idx) {
        const hit = app.demoRaycastRoof(spec.rx, spec.rz);
        return {
          spec: spec,
          hit: hit,
          spin: (idx % 2 === 0 ? 0.18 : -0.22)
        };
      });

      icingPointsWorld = [];
      icingNormal = [0, 1, 0];
      icingParentId = null;
      const sampleCount = 30;
      for (let i = 0; i < sampleCount; i++) {
        const u = i / (sampleCount - 1);
        const rz = lerp(1.22, -1.12, u);
        const rx = 1.50 + Math.sin(u * Math.PI * 5) * 0.09;
        const hit = app.demoRaycastRoof(rx, rz);
        if (hit) {
          if (!icingParentId) {
            icingParentId = hit.parentId;
            icingNormal = hit.normal.slice();
          }
          const off = 0.044 * 0.68;
          icingPointsWorld.push([
            hit.point[0] + hit.normal[0] * off,
            hit.point[1] + hit.normal[1] * off,
            hit.point[2] + hit.normal[2] * off
          ]);
        }
      }
    }

    function setSpotlight(selector) {
      const target = selector ? document.querySelector(selector) : null;
      if (spotlightEl === target) return;
      if (spotlightEl) spotlightEl.classList.remove('tour-spotlight-target');
      spotlightEl = target;
      if (spotlightEl) spotlightEl.classList.add('tour-spotlight-target');
    }

    function getElPt(selector, fallback) {
      const el = document.querySelector(selector);
      if (!el) return fallback;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return fallback;
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    }

    function placeCursor(pt, visible, clickKey) {
      if (!visible || !pt) {
        cursorEl.classList.remove('show');
        return;
      }
      cursorEl.style.transform = 'translate(' + Math.round(pt.x - 5) + 'px, ' + Math.round(pt.y - 3) + 'px)';
      cursorEl.classList.add('show');
      if (clickKey && clickKey !== lastClickKey) {
        lastClickKey = clickKey;
        cursorEl.classList.remove('click');
        void cursorEl.offsetWidth;
        cursorEl.classList.add('click');
      }
    }

    function applyUiState(state) {
      const key = [
        state.tab,
        state.mode,
        state.tool,
        state.color,
        state.housePopoverOpen ? '1' : '0',
        state.colorPopoverOpen ? '1' : '0'
      ].join('|');
      if (key === uiKeyApplied) return;
      uiKeyApplied = key;
      app.demoSetUiState(state);
    }

    function computeCameraForTime(t) {
      if (t < 7.0) {
        const u = easeInOut(t / 7.0);
        const theta = t < 3.6
          ? lerp(0.22, 0.85, easeInOut(t / 3.6))
          : lerp(0.85, 0.42, easeInOut((t - 3.6) / 3.4));
        return {
          target: [0, 0.58, 0],
          radius: lerp(11.4, 9.6, u),
          theta: theta,
          phi: lerp(1.09, 1.01, u)
        };
      }
      if (t < 21.0) {
        const u = easeInOut((t - 7.0) / 14.0);
        return {
          target: [0, 0.72, 0.1],
          radius: lerp(9.6, 9.45, u),
          theta: lerp(0.42, 0.34, u),
          phi: lerp(1.01, 0.96, u)
        };
      }
      if (t < 32.0) {
        const u = easeInOut((t - 21.0) / 11.0);
        const theta = t < 26.8
          ? lerp(0.34, 0.82, easeInOut((t - 21.0) / 5.8))
          : lerp(0.82, 0.58, easeInOut((t - 26.8) / 5.2));
        return {
          target: [0.22, 0.92, 0.0],
          radius: lerp(9.45, 9.15, u),
          theta: theta,
          phi: lerp(0.96, 0.94, u)
        };
      }
      if (t < 45.0) {
        const u = easeInOut((t - 32.0) / 13.0);
        const theta = t < 39.2
          ? lerp(0.58, 0.24, easeInOut((t - 32.0) / 7.2))
          : lerp(0.24, -0.34, easeInOut((t - 39.2) / 5.8));
        return {
          target: [0, 0.54, 0.35],
          radius: lerp(9.15, 10.6, u),
          theta: theta,
          phi: lerp(0.94, 1.05, u)
        };
      }
      if (t < 53.0) {
        const u = easeInOut((t - 45.0) / 8.0);
        return {
          target: [0, 0.62, 0.05],
          radius: lerp(10.6, 10.85, u),
          theta: lerp(-0.34, 0.48, u),
          phi: lerp(1.05, 1.06, u)
        };
      }
      const u = (t - 53.0) / 7.0;
      return {
        target: [0, 0.62, 0],
        radius: lerp(10.85, 10.1, easeInOut(u)),
        theta: lerp(0.48, 0.98, u),
        phi: 1.05
      };
    }

    // Pure function mapping timestamp t -> exact UI state (changes occur ONLY at click timestamps!)
    function computeUiStateAt(t) {
      let tab = 'decor';
      let mode = 'place';
      let tool = 'candy-gumdrop';
      let color = '#ef233c';
      let housePopoverOpen = false;
      let colorPopoverOpen = false;

      if (t >= 8.0 && t < 10.2) housePopoverOpen = true;

      if (t >= 13.1) tool = 'candy-star';
      if (t >= 14.0 && t < 14.9) colorPopoverOpen = true;
      if (t >= 14.9) color = '#ffd166';

      if (t >= 17.0) tool = 'candy-peppermint';
      if (t >= 17.9 && t < 18.7) colorPopoverOpen = true;
      if (t >= 18.7) color = '#ff6fa5';

      if (t >= 22.0) mode = 'icing';
      if (t >= 22.8 && t < 23.7) colorPopoverOpen = true;
      if (t >= 23.7) color = '#fffaf4';

      if (t >= 33.0) {
        tab = 'yard';
        mode = 'place';
      }
      if (t >= 33.9) tool = 'prop-lamp';
      if (t >= 35.9) tool = 'prop-gift';
      if (t >= 36.6 && t < 37.3) colorPopoverOpen = true;
      if (t >= 37.3) color = '#ef233c';
      if (t >= 39.2) tool = 'prop-reindeer';

      return { tab, mode, tool, color, housePopoverOpen, colorPopoverOpen };
    }

    function syncSceneToTime(t, allowPop) {
      // 1. Camera orbit first so screen projections use current matrix
      app.demoSetCamera(computeCameraForTime(t));

      // 2. Apply exact UI state strictly tied to cursor clicks
      // (Apply popovers before measuring swatch coordinates inside updateCursorAndSpotlight)
      const uiState = computeUiStateAt(t);
      applyUiState(uiState);

      // 3. Candies
      for (let i = 0; i < candySamples.length; i++) {
        const cs = candySamples[i];
        if (!cs.hit) continue;
        if (t >= cs.spec.t && !spawnedIds.has(cs.spec.id)) {
          spawnedIds.add(cs.spec.id);
          app.demoAddItem({
            id: cs.spec.id,
            category: 'candy',
            type: cs.spec.type,
            parentId: cs.hit.parentId,
            pos: cs.hit.point.slice(),
            rot: eulerFromNormal(cs.hit.normal, cs.spin),
            scale: [cs.spec.scale, cs.spec.scale, cs.spec.scale],
            color: cs.spec.color,
            material: 'glossy',
            params: {}
          }, allowPop);
        }
      }

      // 4. Piped 3D Icing Garland (24.8s - 31.2s)
      let desiredIcing = 0;
      if (t >= 24.8 && icingPointsWorld.length >= 2) {
        const u = clamp01((t - 24.8) / 6.4);
        desiredIcing = Math.max(2, Math.round(lerp(2, icingPointsWorld.length, u)));
      }
      if (desiredIcing !== icingCountShown) {
        icingCountShown = desiredIcing;
        if (desiredIcing >= 2) {
          const slice = icingPointsWorld.slice(0, desiredIcing);
          const origin = slice[0];
          const localPts = slice.map(function (p) {
            return [p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]];
          });
          if (!spawnedIds.has('demo_icing_0')) {
            spawnedIds.add('demo_icing_0');
            app.demoAddItem({
              id: 'demo_icing_0',
              category: 'icing',
              type: 'icing-freehand',
              parentId: icingParentId,
              pos: origin.slice(),
              rot: [0, 0, 0],
              scale: [1, 1, 1],
              color: '#fffaf4',
              material: 'default',
              params: { points: localPts, radius: 0.044, normal: icingNormal }
            }, false);
          } else {
            app.demoUpdateItem('demo_icing_0', function (it) {
              it.params.points = localPts;
            });
          }
        }
      }

      // 5. Yard props (lamp, gift, and reindeer AFTER ghost rotation finishes at 43.9s!)
      for (let i = 0; i < YARD_SPECS.length; i++) {
        const ys = YARD_SPECS[i];
        if (t >= ys.t && !spawnedIds.has(ys.id)) {
          spawnedIds.add(ys.id);
          app.demoAddItem({
            id: ys.id,
            category: 'prop',
            type: ys.type,
            parentId: null,
            pos: ys.pos.slice(),
            rot: [0, ys.yaw, 0],
            scale: [ys.scale, ys.scale, ys.scale],
            color: ys.color,
            material: 'glossy',
            params: {}
          }, allowPop);
        }
      }

      // 6. Reindeer translucent preview ghost & rotation BEFORE solid placement (40.3s - 43.9s)
      if (t >= 40.3 && t < 43.9) {
        let desiredYaw = REINDEER_GHOST_STEPS[0].yaw;
        for (let i = 0; i < REINDEER_GHOST_STEPS.length; i++) {
          if (t >= REINDEER_GHOST_STEPS[i].t) desiredYaw = REINDEER_GHOST_STEPS[i].yaw;
        }
        if (desiredYaw !== ghostYawApplied || !app.hasDemoGhost()) {
          ghostYawApplied = desiredYaw;
          app.demoSetGhost({
            id: '__demo_ghost__',
            category: 'prop',
            type: 'prop-reindeer',
            parentId: null,
            pos: [-2.92, 0, 0.62],
            rot: [0, desiredYaw, 0],
            scale: [0.9, 0.9, 0.9],
            color: '#8c532c',
            material: 'glossy',
            params: {}
          });
        }
      } else if (ghostYawApplied !== null || app.hasDemoGhost()) {
        ghostYawApplied = null;
        app.demoClearGhost();
      }

      // 7. Day / Night toggle strictly at click timestamp 46.2s
      const wantNight = t >= 46.2;
      if (wantNight !== envNightApplied) {
        envNightApplied = wantNight;
        app.demoSetEnvironment('warm-gold', wantNight ? 'night' : 'day', wantNight ? 2 : 1);
      }

      // 8. Camera shutter flash strictly at click timestamp 49.6s
      if (t >= 49.6 && t < 50.3 && allowPop && !photoFlashed) {
        photoFlashed = true;
        app.demoFlashCamera();
      } else if (t < 49.6) {
        photoFlashed = false;
      }

      // 9. Virtual Cursor, Spotlight, Key Badge & Finale Card
      updateCursorAndSpotlight(t);
    }

    function updateCursorAndSpotlight(t) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      // Key badge & Finale card visibility
      keyBadge.classList.toggle('show', t >= 40.3 && t < 43.9);
      const showFinale = t >= 55.0;
      finaleEl.classList.toggle('show', showFinale);
      if (hudEl) hudEl.classList.toggle('hidden-for-finale', showFinale);

      // Helper for projecting 3D points with current camera matrix
      const proj = function (worldPos) { return app.demoProjectToScreen(worldPos); };

      const houseBtnPt = getElPt('#btn-house-style', { x: vw * 0.28, y: vh - 96 });
      const colorBtnPt = getElPt('#btn-color-picker', { x: vw * 0.29, y: vh - 56 });
      const icingBtnPt = getElPt('#btn-tool-icing', { x: vw * 0.24, y: vh - 56 });
      const starBtnPt = getElPt('.tool-tile[data-tool="candy-star"]', { x: vw * 0.50, y: vh - 56 });
      const pepperBtnPt = getElPt('.tool-tile[data-tool="candy-peppermint"]', { x: vw * 0.38, y: vh - 56 });
      const yardTabPt = getElPt('.dock-tab[data-tab="yard"]', { x: vw * 0.41, y: vh - 96 });
      const lampBtnPt = getElPt('.tool-tile[data-tool="prop-lamp"]', { x: vw * 0.53, y: vh - 56 });
      const giftBtnPt = getElPt('.tool-tile[data-tool="prop-gift"]', { x: vw * 0.47, y: vh - 56 });
      const reindeerBtnPt = getElPt('.tool-tile[data-tool="prop-reindeer"]', { x: vw * 0.59, y: vh - 56 });
      const dayNightPt = getElPt('#btn-daynight', { x: vw - 188, y: 36 });
      const photoPt = getElPt('#btn-photo', { x: vw - 146, y: 36 });
      const tourPlayPt = getElPt('#btn-tour-play', { x: vw - 104, y: 36 });

      const c0 = candySamples[0] && candySamples[0].hit ? proj(candySamples[0].hit.point) : { x: vw * 0.52, y: vh * 0.36 };
      const c1 = candySamples[1] && candySamples[1].hit ? proj(candySamples[1].hit.point) : { x: vw * 0.42, y: vh * 0.36 };
      const c2 = candySamples[2] && candySamples[2].hit ? proj(candySamples[2].hit.point) : { x: vw * 0.56, y: vh * 0.28 };
      const c3 = candySamples[3] && candySamples[3].hit ? proj(candySamples[3].hit.point) : { x: vw * 0.58, y: vh * 0.34 };
      const lampSpot = proj([1.55, 0.35, 2.35]);
      const giftSpot = proj([2.15, 0.30, 1.95]);
      const reindeerSpot = proj([-2.92, 0.52, 0.62]);

      // Beat 1: Orbit gesture (0.0 - 7.0)
      if (t < 7.0) {
        setSpotlight(null);
        const startPt = { x: vw * 0.64, y: vh * 0.48 };
        const endPt = { x: vw * 0.36, y: vh * 0.48 };
        const u = clamp01(t / 5.2);
        placeCursor(lerpPt(startPt, endPt, u), true, null);
        return;
      }

      // Beat 2: House popover + 100% cursor-driven candies & colors (7.0 - 21.0)
      if (t < 8.0) {
        setSpotlight('#btn-house-style');
        placeCursor(lerpPt({ x: vw * 0.36, y: vh * 0.48 }, houseBtnPt, (t - 7.0) / 1.0), true, null);
        return;
      }
      if (t < 10.2) {
        setSpotlight('#btn-house-style');
        placeCursor(houseBtnPt, true, 'house_open');
        return;
      }
      if (t < 11.2) {
        setSpotlight('.tool-tile[data-tool="candy-gumdrop"]');
        placeCursor(lerpPt(houseBtnPt, c0, (t - 10.2) / 1.0), true, 'house_close');
        return;
      }
      if (t < 12.1) {
        setSpotlight('.tool-tile[data-tool="candy-gumdrop"]');
        placeCursor(lerpPt(c0, c1, (t - 11.2) / 0.9), true, 'candy_0');
        return;
      }
      if (t < 13.1) {
        setSpotlight('.tool-tile[data-tool="candy-star"]');
        placeCursor(lerpPt(c1, starBtnPt, (t - 12.1) / 1.0), true, 'candy_1');
        return;
      }
      if (t < 14.0) {
        setSpotlight('#btn-color-picker');
        placeCursor(lerpPt(starBtnPt, colorBtnPt, (t - 13.1) / 0.9), true, 'select_star');
        return;
      }
      if (t < 14.9) {
        const yellowSwPt = getElPt('.swatch-btn[data-hex="#ffd166"]', colorBtnPt);
        setSpotlight('.swatch-btn[data-hex="#ffd166"]');
        placeCursor(lerpPt(colorBtnPt, yellowSwPt, (t - 14.0) / 0.9), true, 'open_color_1');
        return;
      }
      if (t < 16.0) {
        setSpotlight('.tool-tile[data-tool="candy-star"]');
        const yellowSwPt = getElPt('.swatch-btn[data-hex="#ffd166"]', colorBtnPt);
        placeCursor(lerpPt(yellowSwPt, c2, (t - 14.9) / 1.1), true, 'pick_yellow');
        return;
      }
      if (t < 17.0) {
        setSpotlight('.tool-tile[data-tool="candy-peppermint"]');
        placeCursor(lerpPt(c2, pepperBtnPt, (t - 16.0) / 1.0), true, 'candy_2');
        return;
      }
      if (t < 17.9) {
        setSpotlight('#btn-color-picker');
        placeCursor(lerpPt(pepperBtnPt, colorBtnPt, (t - 17.0) / 0.9), true, 'select_pepper');
        return;
      }
      if (t < 18.7) {
        const pinkSwPt = getElPt('.swatch-btn[data-hex="#ff6fa5"]', colorBtnPt);
        setSpotlight('.swatch-btn[data-hex="#ff6fa5"]');
        placeCursor(lerpPt(colorBtnPt, pinkSwPt, (t - 17.9) / 0.8), true, 'open_color_2');
        return;
      }
      if (t < 19.8) {
        setSpotlight('.tool-tile[data-tool="candy-peppermint"]');
        const pinkSwPt = getElPt('.swatch-btn[data-hex="#ff6fa5"]', colorBtnPt);
        placeCursor(lerpPt(pinkSwPt, c3, (t - 18.7) / 1.1), true, 'pick_pink');
        return;
      }
      if (t < 21.0) {
        setSpotlight('.tool-tile[data-tool="candy-peppermint"]');
        placeCursor(c3, true, 'candy_3');
        return;
      }

      // Beat 3: Icing Piping (21.0 - 32.0)
      if (t < 22.0) {
        setSpotlight('#btn-tool-icing');
        placeCursor(lerpPt(c3, icingBtnPt, (t - 21.0) / 1.0), true, null);
        return;
      }
      if (t < 22.8) {
        setSpotlight('#btn-color-picker');
        placeCursor(lerpPt(icingBtnPt, colorBtnPt, (t - 22.0) / 0.8), true, 'select_icing');
        return;
      }
      if (t < 23.7) {
        const whiteSwPt = getElPt('.swatch-btn[data-hex="#fffaf4"]', colorBtnPt);
        setSpotlight('.swatch-btn[data-hex="#fffaf4"]');
        placeCursor(lerpPt(colorBtnPt, whiteSwPt, (t - 22.8) / 0.9), true, 'open_color_3');
        return;
      }
      if (t < 24.8) {
        setSpotlight('#btn-tool-icing');
        const whiteSwPt = getElPt('.swatch-btn[data-hex="#fffaf4"]', colorBtnPt);
        const icingStart = icingPointsWorld[0] ? proj(icingPointsWorld[0]) : c3;
        placeCursor(lerpPt(whiteSwPt, icingStart, (t - 23.7) / 1.1), true, 'pick_white');
        return;
      }
      if (t < 32.0) {
        setSpotlight('#btn-tool-icing');
        const idx = Math.max(0, Math.min(icingPointsWorld.length - 1, icingCountShown - 1));
        const tipPt = icingPointsWorld[idx] ? proj(icingPointsWorld[idx]) : c3;
        placeCursor(tipPt, true, 'icing_draw');
        return;
      }

      // Beat 4: Yard props & ghost rotation (32.0 - 45.0)
      const icingEndPt = icingPointsWorld[icingPointsWorld.length - 1]
        ? proj(icingPointsWorld[icingPointsWorld.length - 1])
        : { x: vw * 0.62, y: vh * 0.42 };
      if (t < 33.0) {
        setSpotlight('.dock-tab[data-tab="yard"]');
        placeCursor(lerpPt(icingEndPt, yardTabPt, (t - 32.0) / 1.0), true, null);
        return;
      }
      if (t < 33.9) {
        setSpotlight('.tool-tile[data-tool="prop-lamp"]');
        placeCursor(lerpPt(yardTabPt, lampBtnPt, (t - 33.0) / 0.9), true, 'yard_tab');
        return;
      }
      if (t < 35.0) {
        setSpotlight('.tool-tile[data-tool="prop-lamp"]');
        placeCursor(lerpPt(lampBtnPt, lampSpot, (t - 33.9) / 1.1), true, 'select_lamp');
        return;
      }
      if (t < 35.9) {
        setSpotlight('.tool-tile[data-tool="prop-gift"]');
        placeCursor(lerpPt(lampSpot, giftBtnPt, (t - 35.0) / 0.9), true, 'place_lamp');
        return;
      }
      if (t < 36.6) {
        setSpotlight('#btn-color-picker');
        placeCursor(lerpPt(giftBtnPt, colorBtnPt, (t - 35.9) / 0.7), true, 'select_gift');
        return;
      }
      if (t < 37.3) {
        const redSwPt = getElPt('.swatch-btn[data-hex="#ef233c"]', colorBtnPt);
        setSpotlight('.swatch-btn[data-hex="#ef233c"]');
        placeCursor(lerpPt(colorBtnPt, redSwPt, (t - 36.6) / 0.7), true, 'open_color_4');
        return;
      }
      if (t < 38.3) {
        setSpotlight('.tool-tile[data-tool="prop-gift"]');
        const redSwPt = getElPt('.swatch-btn[data-hex="#ef233c"]', colorBtnPt);
        placeCursor(lerpPt(redSwPt, giftSpot, (t - 37.3) / 1.0), true, 'pick_red');
        return;
      }
      if (t < 39.2) {
        setSpotlight('.tool-tile[data-tool="prop-reindeer"]');
        placeCursor(lerpPt(giftSpot, reindeerBtnPt, (t - 38.3) / 0.9), true, 'place_gift');
        return;
      }
      if (t < 40.3) {
        setSpotlight('.tool-tile[data-tool="prop-reindeer"]');
        placeCursor(lerpPt(reindeerBtnPt, reindeerSpot, (t - 39.2) / 1.1), true, 'select_reindeer');
        return;
      }
      if (t < 43.9) {
        setSpotlight(null);
        placeCursor(reindeerSpot, true, 'rot_' + ghostYawApplied);
        return;
      }
      if (t < 45.0) {
        setSpotlight(null);
        placeCursor(reindeerSpot, true, 'place_reindeer');
        return;
      }

      // Beat 5: Night toggle, Photo flash, Top-right replay button (45.0 - 53.0)
      if (t < 46.2) {
        setSpotlight('#btn-daynight');
        placeCursor(lerpPt(reindeerSpot, dayNightPt, (t - 45.0) / 1.2), true, null);
        return;
      }
      if (t < 48.6) {
        setSpotlight('#btn-daynight');
        placeCursor(dayNightPt, true, 'toggle_night');
        return;
      }
      if (t < 49.6) {
        setSpotlight('#btn-photo');
        placeCursor(lerpPt(dayNightPt, photoPt, (t - 48.6) / 1.0), true, null);
        return;
      }
      if (t < 51.0) {
        setSpotlight('#btn-tour-play');
        placeCursor(lerpPt(photoPt, tourPlayPt, (t - 49.6) / 1.4), true, 'click_photo');
        return;
      }
      if (t < 53.0) {
        setSpotlight('#btn-tour-play');
        placeCursor(tourPlayPt, true, null);
        return;
      }

      // Beat 6: Finale orbit (53.0 - 60.0)
      setSpotlight(null);
      placeCursor(null, false, null);
    }

    function chapterAt(sec) {
      let idx = 0;
      for (let i = 0; i < CHAPTERS.length; i++) {
        if (sec >= CHAPTERS[i].start) idx = i;
      }
      return { idx: idx, ch: CHAPTERS[idx] };
    }

    function ratioFromClientX(clientX) {
      const r = progressTrack.getBoundingClientRect();
      if (r.width <= 0) return 0;
      return clamp01((clientX - r.left) / r.width);
    }

    function updateHoverUI(ratio, show) {
      if (!show) {
        if (scrubTooltip) scrubTooltip.classList.remove('show');
        if (progressHover) progressHover.style.width = '0%';
        return;
      }
      const r = clamp01(ratio);
      const sec = r * DURATION_SEC;
      const pct = r * 100;
      if (progressHover) progressHover.style.width = pct.toFixed(2) + '%';
      if (scrubTooltip) {
        const info = chapterAt(sec);
        scrubTooltip.textContent = formatClock(sec) + ' · ' + info.ch.title;
        scrubTooltip.style.left = Math.max(12, Math.min(88, pct)).toFixed(2) + '%';
        scrubTooltip.classList.add('show');
      }
    }

    function updateHud(t) {
      const info = chapterAt(t);
      if (info.idx !== activeChapterIdx) {
        activeChapterIdx = info.idx;
        stepBadge.textContent = (info.idx + 1) + ' / ' + CHAPTERS.length;
        titleEl.textContent = info.ch.title;
        descEl.textContent = info.ch.desc;
      }
      const pct = (clamp01(t / DURATION_SEC) * 100).toFixed(2) + '%';
      progressFill.style.width = pct;
      if (progressThumb) progressThumb.style.left = pct;
      progressTrack.setAttribute('aria-valuenow', String(Math.round(t)));
      timeEl.textContent = formatClock(t) + ' / 1:00';
      playPauseBtn.textContent = paused ? '▶' : '⏸';
    }

    function seekTo(targetSec) {
      const clamped = Math.max(0, Math.min(DURATION_SEC, targetSec));
      const goingBackward = clamped < currentTime - 0.02;
      currentTime = clamped;
      if (goingBackward) {
        app.demoRemoveItemsByPrefix('demo_');
        resetDemoTrackers();
      }
      syncSceneToTime(currentTime, !goingBackward && !paused);
      updateHud(currentTime);
    }

    function tick(nowMs) {
      if (!running) return;
      rafId = requestAnimationFrame(tick);
      if (lastFrameMs === 0) lastFrameMs = nowMs;
      const dt = Math.min(0.08, (nowMs - lastFrameMs) / 1000);
      lastFrameMs = nowMs;

      if (!paused) {
        currentTime = Math.min(DURATION_SEC, currentTime + dt);
        syncSceneToTime(currentTime, true);
        updateHud(currentTime);
        if (currentTime >= DURATION_SEC) {
          paused = true;
          updateHud(currentTime);
        }
      }
    }

    function startTour(options) {
      const opts = options || {};
      restoreOnExit = Boolean(opts.restoreOnExit);
      if (running) {
        currentTime = 0;
        paused = false;
        activeChapterIdx = -1;
        app.demoLoadBaseCottage();
        sampleBaseCottageGeometry();
        resetDemoTrackers();
        lastFrameMs = 0;
        syncSceneToTime(0, true);
        updateHud(0);
        return;
      }

      running = true;
      paused = false;
      currentTime = 0;
      activeChapterIdx = -1;
      lastFrameMs = 0;

      // Mark seen immediately so refreshing mid-video or returning later never auto-plays again
      safeStorageSet(INTRO_SEEN_KEY, '1');

      app.enterDemoMode();
      app.demoLoadBaseCottage();
      sampleBaseCottageGeometry();
      resetDemoTrackers();

      overlay.classList.remove('hidden');
      document.body.classList.add('tour-active');
      if (hudEl) hudEl.classList.remove('hidden-for-finale');
      finaleEl.classList.remove('show');
      keyBadge.classList.remove('show');
      syncSceneToTime(0, true);
      updateHud(0);

      rafId = requestAnimationFrame(tick);
    }

    function stopTour() {
      if (!running) return;
      running = false;
      paused = false;
      scrubbing = false;
      wasPlayingBeforeScrub = false;
      progressTrack.classList.remove('scrubbing');
      updateHoverUI(0, false);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      app.demoClearGhost();
      setSpotlight(null);
      placeCursor(null, false, null);
      keyBadge.classList.remove('show');
      finaleEl.classList.remove('show');
      if (hudEl) hudEl.classList.remove('hidden-for-finale');
      document.body.classList.remove('tour-active');
      overlay.classList.add('hidden');
      safeStorageSet(INTRO_SEEN_KEY, '1');
      app.exitDemoMode(restoreOnExit);
    }

    function togglePause() {
      if (!running) return;
      if (currentTime >= DURATION_SEC) {
        seekTo(0);
        paused = false;
        lastFrameMs = 0;
        updateHud(currentTime);
        return;
      }
      paused = !paused;
      lastFrameMs = 0;
      updateHud(currentTime);
    }

    // Bind controls
    playPauseBtn.addEventListener('click', togglePause);
    skipBtn.addEventListener('click', stopTour);
    startBtn.addEventListener('click', stopTour);
    replayBtn.addEventListener('click', function () {
      startTour({ restoreOnExit: restoreOnExit });
    });

    if (helpReplayBtn) {
      helpReplayBtn.addEventListener('click', function () {
        const helpPop = document.getElementById('help-popover');
        if (helpPop) helpPop.classList.remove('open');
        startTour({ restoreOnExit: true });
      });
    }

    if (topTourBtn) {
      topTourBtn.addEventListener('click', function () {
        const helpPop = document.getElementById('help-popover');
        const morePop = document.getElementById('more-popover');
        if (helpPop) helpPop.classList.remove('open');
        if (morePop) morePop.classList.remove('open');
        startTour({ restoreOnExit: true });
      });
    }

    // YouTube-style pointer drag scrubbing + live hover preview tooltip
    progressTrack.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      try { progressTrack.setPointerCapture(ev.pointerId); } catch (e) {}
      scrubbing = true;
      wasPlayingBeforeScrub = !paused;
      paused = true;
      progressTrack.classList.add('scrubbing');
      const ratio = ratioFromClientX(ev.clientX);
      seekTo(ratio * DURATION_SEC);
      updateHoverUI(ratio, true);
    });

    progressTrack.addEventListener('pointermove', function (ev) {
      const ratio = ratioFromClientX(ev.clientX);
      updateHoverUI(ratio, true);
      if (scrubbing) {
        seekTo(ratio * DURATION_SEC);
      }
    });

    function endScrub(ev) {
      if (!scrubbing) return;
      scrubbing = false;
      progressTrack.classList.remove('scrubbing');
      if (ev && typeof ev.pointerId === 'number') {
        try { progressTrack.releasePointerCapture(ev.pointerId); } catch (e) {}
      }
      if (wasPlayingBeforeScrub && currentTime < DURATION_SEC) {
        paused = false;
        lastFrameMs = 0;
        updateHud(currentTime);
      }
      wasPlayingBeforeScrub = false;
    }

    progressTrack.addEventListener('pointerup', endScrub);
    progressTrack.addEventListener('pointercancel', endScrub);
    progressTrack.addEventListener('pointerleave', function () {
      if (!scrubbing) updateHoverUI(0, false);
    });

    function openWelcomePrompt() {
      if (!welcomeEl) return;
      welcomeOpen = true;
      safeStorageSet(INTRO_SEEN_KEY, '1');
      welcomeEl.classList.add('show');
    }

    function closeWelcomePrompt() {
      if (!welcomeEl) return;
      welcomeOpen = false;
      welcomeEl.classList.remove('show');
    }

    if (welcomeWatchBtn) {
      welcomeWatchBtn.addEventListener('click', function () {
        closeWelcomePrompt();
        startTour({ restoreOnExit: false });
      });
    }

    if (welcomeStartBtn) {
      welcomeStartBtn.addEventListener('click', function () {
        closeWelcomePrompt();
      });
    }

    window.addEventListener('keydown', function (ev) {
      if (welcomeOpen && ev.key === 'Escape') {
        ev.preventDefault();
        closeWelcomePrompt();
        return;
      }
      if (!running) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        stopTour();
      } else if (ev.code === 'Space') {
        ev.preventDefault();
        togglePause();
      }
    });

    // Expose controller for QA / automated E2E inspection
    global.SandboxTour = {
      start: startTour,
      stop: stopTour,
      seek: seekTo,
      pause: function () { paused = true; updateHud(currentTime); },
      resume: function () { paused = false; lastFrameMs = 0; updateHud(currentTime); },
      isWelcomeOpen: function () { return welcomeOpen; },
      openWelcome: openWelcomePrompt,
      closeWelcome: closeWelcomePrompt,
      getState: function () {
        return {
          running: running,
          paused: paused,
          currentTime: currentTime,
          duration: DURATION_SEC,
          chapterIndex: activeChapterIdx,
          restoreOnExit: restoreOnExit
        };
      }
    };

    // First-visit & query rules:
    // 1. ?tour=1 forces one-shot playback and strips query param so reloading won't replay
    // 2. First visit (no intro seen flag AND no autosaved scene) shows a friendly choice modal
    //    (Watch 1-minute guide OR start creating immediately) — never forces auto-play
    const params = new URLSearchParams(window.location.search);
    const forceTour = params.get('tour') === '1';
    const hasSeenIntro = Boolean(safeStorageGet(INTRO_SEEN_KEY));
    const hasAutosave = Boolean(global.SandboxStorage && safeStorageGet(global.SandboxStorage.STORAGE_KEY));

    if (forceTour) {
      startTour({ restoreOnExit: hasAutosave });
      try {
        params.delete('tour');
        const qs = params.toString();
        const cleanUrl = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
        window.history.replaceState(null, '', cleanUrl);
      } catch (e) {
        // Ignore history API restrictions on offline file:// URLs
      }
    } else if (!hasSeenIntro && !hasAutosave) {
      openWelcomePrompt();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(initTour, 0);
    });
  } else {
    setTimeout(initTour, 0);
  }
})(window);
