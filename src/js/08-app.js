/**
 * Simple & Joyful Gingerbread House Builder Controller
 * - Effortless controls: Left-click to place/erase, Left-drag to orbit, Scroll to zoom
 * - Freehand 3D icing piping directly on house surfaces
 * - 5 House Style templates + "Surprise Me" festive decorator
 * - Juicy spring pop-in animations, Undo/Redo, Autosave, Day/Night, Photo PNG & JSON Export/Import
 */
(function (global) {
  'use strict';

  const Schema = global.ChristmasSandboxSchema;
  const Collision = global.SandboxCollision;
  const Models = global.SandboxModels;

  const COLOR_SWATCHES = [
    { hex: '#ef233c', name: '聖誕紅' },
    { hex: '#ff6fa5', name: '糖霜粉' },
    { hex: '#ff8c24', name: '甜橘' },
    { hex: '#ffd166', name: '奶油黃' },
    { hex: '#2eb85c', name: '松樹綠' },
    { hex: '#2ec4b6', name: '薄荷青' },
    { hex: '#3a86ff', name: '天空藍' },
    { hex: '#9b5de5', name: '葡萄紫' },
    { hex: '#fffaf4', name: '純白糖霜' },
    { hex: '#8d5524', name: '焦糖棕' }
  ];

  const HOUSE_LABELS = {
    cottage: '經典小屋',
    manor: '雙層洋房',
    tower: '童話尖塔',
    cabin: '迷你木屋',
    empty: '空白雪地'
  };

  const TOOL_LABELS = {
    'candy-gumdrop': '軟糖',
    'candy-peppermint': '薄荷糖',
    'candy-pearl': '糖球',
    'candy-heart': '愛心糖',
    'candy-star': '星星糖',
    'candy-sprinkles': '彩糖粒',
    'candy-cane': '拐杖糖',
    'candy-lollipop': '棒棒糖',
    'yard-tree': '聖誕樹',
    'yard-gingerbread': '薑餅人',
    'yard-snowman': '雪人',
    'prop-gift': '禮物盒',
    'prop-lamp': '復古路燈',
    'prop-reindeer': '馴鹿',
    'prop-sleigh': '雪橇',
    'prop-santa': '聖誕老人',
    'prop-minipine': '小松樹',
    'prop-fence': '積雪木柵欄',
    'prop-wreath': '聖誕花圈',
    'prop-stocking': '聖誕襪',
    'prop-train': '蒸氣小火車',
    'icing-freehand': '糖霜'
  };

  const SNOW_NAMES = ['關閉', '微雪', '中雪', '大雪'];
  const THEME_ORDER = ['warm-gold', 'colorful', 'frosty'];
  const THEME_NAMES = {
    'warm-gold': '暖金',
    'colorful': '繽紛',
    'frosty': '冰雪'
  };
  const WALL_HANG_TOOLS = new Set(['prop-wreath', 'prop-stocking']);
  const FIXED_COLOR_TOOLS = new Set([
    'yard-tree',
    'candy-sprinkles',
    'prop-lamp',
    'prop-reindeer',
    'prop-santa',
    'prop-minipine',
    'prop-fence',
    'prop-wreath'
  ]);
  const FIXED_TOOL_COLORS = {
    'yard-tree': '#28a745',
    'prop-lamp': '#24292f',
    'prop-reindeer': '#8c532c',
    'prop-santa': '#c92a2a',
    'prop-minipine': '#1e5936',
    'prop-fence': '#7c4c2b',
    'prop-wreath': '#247342'
  };
  const PROP_SCALES = {
    'prop-sleigh': 0.9,
    'prop-train': 0.9,
    'prop-santa': 0.9,
    'prop-reindeer': 0.9,
    'prop-gift': 1.0,
    'prop-lamp': 1.0,
    'prop-minipine': 1.0,
    'prop-fence': 1.0
  };
  const FENCE_SPAN = 1.38;
  const FENCE_SNAP_DIST = 0.65;

  function isGroundProp(tool) {
    return typeof tool === 'string' && (tool.startsWith('yard-') || tool.startsWith('prop-'));
  }

  // Core house types protected from accidental eraser clicks
  const HOUSE_CORE_CATS = new Set(['house', 'opening']);

  function initApp() {
    const canvas = document.getElementById('scene-canvas');
    const core = global.SandboxSceneCore.createSceneCore(canvas);

    let sceneData = Schema.createEmptyScene(3);
    let currentHouseStyle = 'cottage';
    const meshesById = Object.create(null);
    const itemsGroup = new THREE.Group();
    itemsGroup.name = 'sandbox_items';
    core.scene.add(itemsGroup);

    // Pop-in spring animations: id -> { mesh, targetScale, startTime, duration }
    const popAnims = Object.create(null);

    // Tool State
    let isDemoMode = false;
    let savedBeforeDemo = null;
    let mode = 'place'; // 'place' | 'icing' | 'eraser'
    let activeTab = 'decor'; // 'decor' | 'yard'
    let activeTool = 'candy-gumdrop';
    let activeCategory = 'candy';
    let activeColor = '#ef233c';
    let icingRadius = 0.042;
    let previewYawOffset = 0;

    // Ghost Preview
    let ghostGroup = null;
    let ghostItem = null;
    let ghostValid = true;
    let ghostCacheKey = '';
    const redGhostMat = new THREE.MeshBasicMaterial({
      color: 0xff3b4e,
      transparent: true,
      opacity: 0.52,
      depthWrite: false
    });

    // Eraser Hover Highlight
    let hoveredEraseId = null;

    // Drawing Icing State
    let isDrawingIcing = false;
    let drawParentId = null;
    let drawNormalWorld = null;
    let drawPointsWorld = [];
    let drawPreviewMesh = null;

    // Unified Pointer State (short click = place/erase, drag = orbit!)
    let pointerDown = false;
    let pointerButton = -1;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let didDragOrbit = false;
    let isPanning = false;
    const activePointers = new Map();
    let lastPinchDist = null;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Toast Helper
    const toastEl = document.getElementById('toast');
    let toastTimer = null;
    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastEl.classList.remove('show');
      }, 1800);
    }

    function getItemById(id) {
      for (let i = 0; i < sceneData.items.length; i++) {
        if (sceneData.items[i].id === id) return sceneData.items[i];
      }
      return null;
    }

    function isRemovableItem(item) {
      if (!item) return false;
      return !HOUSE_CORE_CATS.has(item.category);
    }

    function disposeObject(obj, disposeMaterials) {
      obj.traverse(function (ch) {
        if (ch.isMesh) {
          if (ch.geometry) ch.geometry.dispose();
          if (disposeMaterials && ch.material) {
            if (Array.isArray(ch.material)) {
              ch.material.forEach(function (m) {
                if (m && m !== redGhostMat && typeof m.dispose === 'function') m.dispose();
              });
            } else if (ch.material !== redGhostMat && typeof ch.material.dispose === 'function') {
              ch.material.dispose();
            }
          }
        }
      });
    }

    function syncObjectNightState(obj, isNight) {
      obj.traverse(function (ch) {
        if (ch.userData && ch.userData.nightLight) {
          ch.intensity = isNight ? (ch.userData.nightIntensity || 1.4) : 0.0;
        }
        if (ch.userData && ch.userData.nightEmissive) {
          ch.material.emissiveIntensity = isNight ? (ch.userData.nightEmissiveIntensity || 1.8) : 0.35;
        }
      });
    }

    function rebuildItemMesh(item, withPop, popDelayMs) {
      if (meshesById[item.id]) {
        itemsGroup.remove(meshesById[item.id]);
        disposeObject(meshesById[item.id], false);
      }
      const mesh = Models.buildModel(item);
      syncObjectNightState(mesh, core.envState.timeOfDay === 'night');
      meshesById[item.id] = mesh;
      itemsGroup.add(mesh);

      if (withPop) {
        mesh.scale.set(0.01, 0.01, 0.01);
        popAnims[item.id] = {
          mesh: mesh,
          target: item.scale.slice(),
          start: performance.now() + (popDelayMs || 0),
          duration: 280
        };
      }
      return mesh;
    }

    function rebuildAllMeshes() {
      while (itemsGroup.children.length > 0) {
        const ch = itemsGroup.children[0];
        itemsGroup.remove(ch);
        disposeObject(ch);
      }
      for (const k in meshesById) delete meshesById[k];
      for (const k in popAnims) delete popAnims[k];
      for (let i = 0; i < sceneData.items.length; i++) {
        rebuildItemMesh(sceneData.items[i], false);
      }
      syncEnvironmentUI();
    }

    // ----- History & Storage -----
    function getSceneSnapshot() {
      sceneData.meta.houseStyle = currentHouseStyle;
      sceneData.environment = {
        theme: core.envState.theme,
        timeOfDay: core.envState.timeOfDay,
        snowIntensity: core.envState.snowIntensity
      };
      sceneData.camera = core.orbit.getState();
      sceneData.meta.updatedAt = new Date().toISOString();
      return sceneData;
    }

    function applySceneSnapshot(snap) {
      sceneData = Schema.deepClone(snap);
      if (sceneData.meta && sceneData.meta.houseStyle && HOUSE_LABELS[sceneData.meta.houseStyle]) {
        currentHouseStyle = sceneData.meta.houseStyle;
        syncHouseStyleUI();
      }
      if (sceneData.environment) {
        core.applyEnvironment(
          sceneData.environment.theme,
          sceneData.environment.timeOfDay,
          sceneData.environment.snowIntensity
        );
      }
      rebuildAllMeshes();
    }

    const storage = global.SandboxStorage.createHistoryStorage(
      getSceneSnapshot,
      applySceneSnapshot,
      function (st) {
        document.getElementById('btn-undo').disabled = !st.canUndo;
        document.getElementById('btn-redo').disabled = !st.canRedo;
      },
      function () { return !isDemoMode; }
    );

    // ----- Raycasting & Placement Helpers -----
    function getPointerNdc(ev) {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, core.camera);
    }

    function getWorldNormal(hit) {
      const n = hit.face ? hit.face.normal.clone() : new THREE.Vector3(0, 1, 0);
      const normalMat = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
      return n.applyMatrix3(normalMat).normalize();
    }

    function raycastItems(filterFn) {
      const targets = [];
      for (let i = 0; i < sceneData.items.length; i++) {
        const it = sceneData.items[i];
        if (filterFn && !filterFn(it)) continue;
        if (meshesById[it.id]) targets.push(meshesById[it.id]);
      }
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length === 0) return null;
      const h = hits[0];
      const itemId = h.object.userData.itemId;
      return {
        point: h.point.clone(),
        normal: getWorldNormal(h),
        itemId: itemId,
        item: getItemById(itemId),
        object: h.object
      };
    }

    function raycastGround() {
      const pt = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(groundPlane, pt)) return null;
      if (Math.hypot(pt.x, pt.z) > Collision.GROUND_RADIUS + 0.35) return null;
      return pt;
    }

    function raycastIcingSurface() {
      const hit = raycastItems(function (it) {
        return it.category === 'house' || it.category === 'opening';
      });
      if (hit) return hit;
      const gp = raycastGround();
      if (gp && Math.hypot(gp.x, gp.z) <= Collision.GROUND_RADIUS - 0.1) {
        return {
          point: new THREE.Vector3(gp.x, 0.005, gp.z),
          normal: new THREE.Vector3(0, 1, 0),
          itemId: null
        };
      }
      return null;
    }

    function eulerFromNormal(localAxis, targetNormal, extraSpin) {
      const q = new THREE.Quaternion().setFromUnitVectors(localAxis, targetNormal);
      if (extraSpin) {
        const spinQ = new THREE.Quaternion().setFromAxisAngle(targetNormal, extraSpin);
        q.premultiply(spinQ);
      }
      const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
      return [e.x, e.y, e.z];
    }

    function computeCandidateAtPointer(ev, jitter) {
      getPointerNdc(ev);
      const isWallHang = WALL_HANG_TOOLS.has(activeTool);
      const isYard = isGroundProp(activeTool);
      const isUprightCandy = activeTool === 'candy-cane' || activeTool === 'candy-lollipop';

      let scaleVal = PROP_SCALES[activeTool] || 1.0;
      if (activeTool === 'candy-pearl') scaleVal = 1.25;
      if (activeTool === 'candy-gumdrop') scaleVal = 1.15;
      if (activeTool === 'candy-peppermint') scaleVal = 1.08;
      if (jitter && !isYard) scaleVal *= (0.93 + Math.random() * 0.16);

      const itemColor = FIXED_TOOL_COLORS[activeTool] || activeColor;

      const cand = {
        id: '__ghost__',
        category: activeCategory,
        type: activeTool,
        parentId: null,
        pos: [0, 0, 0],
        rot: [0, 0, 0],
        scale: [scaleVal, scaleVal, scaleVal],
        color: itemColor,
        material: 'glossy',
        params: {}
      };

      // Wall-hanging props (wreath, stocking): attach flush to walls/doors, else stand upright on snow
      if (isWallHang) {
        const wallHit = raycastItems(function (it) {
          return it.category === 'house' || it.category === 'opening';
        });
        if (wallHit && Math.abs(wallHit.normal.y) < 0.55) {
          cand.parentId = wallHit.itemId;
          cand.pos = [
            wallHit.point.x + wallHit.normal.x * 0.01,
            wallHit.point.y,
            wallHit.point.z + wallHit.normal.z * 0.01
          ];
          cand.rot = [0, Math.atan2(wallHit.normal.x, wallHit.normal.z), 0];
          cand.scale = [1, 1, 1];
          return { cand: cand, onSurface: true };
        }
        const gp = raycastGround();
        if (!gp) return null;
        cand.pos = [gp.x, activeTool === 'prop-wreath' ? 0.30 : 0.24, gp.z];
        const camYaw = Math.atan2(core.camera.position.x - gp.x, core.camera.position.z - gp.z);
        cand.rot = [0, camYaw + previewYawOffset, 0];
        cand.scale = [1, 1, 1];
        return { cand: cand, onSurface: true };
      }

      if (isYard) {
        // Gingerbread man can either stand on snow OR hug a house wall!
        if (activeTool === 'yard-gingerbread') {
          const wallHit = raycastItems(function (it) { return it.type === 'wall' || it.type === 'gable'; });
          if (wallHit && Math.abs(wallHit.normal.y) < 0.45) {
            cand.parentId = wallHit.itemId;
            cand.pos = [wallHit.point.x + wallHit.normal.x * 0.04, wallHit.point.y - 0.35, wallHit.point.z + wallHit.normal.z * 0.04];
            cand.rot = [0, Math.atan2(wallHit.normal.x, wallHit.normal.z), 0];
            cand.scale = [0.68, 0.68, 0.68];
            return { cand: cand, onSurface: true };
          }
        }
        const gp = raycastGround();
        if (!gp) return null;
        cand.pos = [gp.x, 0, gp.z];
        // Face gently toward camera so props greet the viewer!
        const camYaw = Math.atan2(core.camera.position.x - gp.x, core.camera.position.z - gp.z);
        cand.rot = [0, camYaw + (jitter ? (Math.random() - 0.5) * 0.3 : 0) + previewYawOffset, 0];

        // Fence endpoint snapping along local X axis (±1.38)
        if (activeTool === 'prop-fence') {
          let bestDist = FENCE_SNAP_DIST;
          let snapPos = null;
          let snapYaw = null;
          for (let i = 0; i < sceneData.items.length; i++) {
            const it = sceneData.items[i];
            if (it.type !== 'prop-fence') continue;
            const fyaw = it.rot[1] || 0;
            const dx = Math.cos(fyaw) * FENCE_SPAN;
            const dz = -Math.sin(fyaw) * FENCE_SPAN;
            for (let s = -1; s <= 1; s += 2) {
              const ex = it.pos[0] + dx * s;
              const ez = it.pos[2] + dz * s;
              if (Math.hypot(ex, ez) > Collision.GROUND_RADIUS) continue;
              const d = Math.hypot(gp.x - ex, gp.z - ez);
              if (d < bestDist) {
                bestDist = d;
                snapPos = [ex, 0, ez];
                snapYaw = fyaw + previewYawOffset;
              }
            }
          }
          if (snapPos) {
            cand.pos = snapPos;
            cand.rot = [0, snapYaw, 0];
          }
        }
        return { cand: cand, onSurface: true };
      }

      // Candies: attach to house/opening surfaces first, else place on snow island!
      const hit = raycastItems(function (it) {
        return it.category === 'house' || it.category === 'opening';
      });
      if (hit) {
        cand.parentId = hit.itemId;
        if (isUprightCandy) {
          const yaw = Math.abs(hit.normal.y) < 0.5
            ? Math.atan2(hit.normal.x, hit.normal.z)
            : (jitter ? Math.random() * Math.PI * 2 : 0.4);
          cand.pos = [hit.point.x + hit.normal.x * 0.03, hit.point.y, hit.point.z + hit.normal.z * 0.03];
          cand.rot = [0, yaw, 0];
        } else {
          cand.pos = [hit.point.x, hit.point.y, hit.point.z];
          const spin = jitter ? (Math.random() - 0.5) * 0.6 : 0;
          cand.rot = eulerFromNormal(new THREE.Vector3(0, 1, 0), hit.normal, spin);
        }
        return { cand: cand, onSurface: true };
      }

      const gp = raycastGround();
      if (!gp) return null;
      cand.pos = [gp.x, 0, gp.z];
      cand.rot = [0, jitter ? Math.random() * Math.PI * 2 : 0.3, 0];
      return { cand: cand, onSurface: true };
    }

    function clearGhost() {
      if (ghostGroup) {
        core.scene.remove(ghostGroup);
        disposeObject(ghostGroup, true);
        ghostGroup = null;
      }
      ghostItem = null;
      ghostCacheKey = '';
    }

    function updateGhostAtPointer(ev) {
      if (mode !== 'place') {
        clearGhost();
        return;
      }
      const res = computeCandidateAtPointer(ev, false);
      if (!res) {
        clearGhost();
        return;
      }
      const cand = res.cand;
      const distR = Math.hypot(cand.pos[0], cand.pos[2]);
      let valid = distR <= Collision.GROUND_RADIUS;

      // Only run solid overlap check for big yard props on snow; wall-attached props & candies can attach cleanly!
      if (valid && isGroundProp(activeTool) && !cand.parentId) {
        const chk = Collision.checkPlacement(cand, sceneData.items, null);
        if (chk.collides) valid = false;
      }

      ghostItem = cand;
      ghostValid = valid;

      const cacheKey = activeTool + '|' + cand.color + '|' + (valid ? '1' : '0');
      if (!ghostGroup || ghostCacheKey !== cacheKey) {
        if (ghostGroup) {
          core.scene.remove(ghostGroup);
          disposeObject(ghostGroup, true);
        }
        ghostGroup = Models.buildModel(cand);
        ghostGroup.traverse(function (ch) {
          if (ch.isMesh) {
            ch.castShadow = false;
            ch.receiveShadow = false;
            if (!valid) {
              ch.material = redGhostMat;
            } else if (Array.isArray(ch.material)) {
              ch.material = ch.material.map(function (m) {
                const c = m.clone();
                c.transparent = true;
                c.opacity = 0.65;
                return c;
              });
            } else {
              const c = ch.material.clone();
              c.transparent = true;
              c.opacity = 0.65;
              ch.material = c;
            }
          }
        });
        ghostCacheKey = cacheKey;
        core.scene.add(ghostGroup);
      }
      ghostGroup.position.set(cand.pos[0], cand.pos[1], cand.pos[2]);
      ghostGroup.rotation.set(cand.rot[0], cand.rot[1], cand.rot[2]);
      ghostGroup.scale.set(cand.scale[0], cand.scale[1], cand.scale[2]);
    }

    // ----- Eraser Hover Highlight -----
    function setEraserHighlight(itemId) {
      if (hoveredEraseId === itemId) return;
      if (hoveredEraseId && meshesById[hoveredEraseId]) {
        const oldItem = getItemById(hoveredEraseId);
        if (oldItem) meshesById[hoveredEraseId].scale.set(oldItem.scale[0], oldItem.scale[1], oldItem.scale[2]);
      }
      hoveredEraseId = itemId;
      if (hoveredEraseId && meshesById[hoveredEraseId]) {
        const curItem = getItemById(hoveredEraseId);
        if (curItem) {
          meshesById[hoveredEraseId].scale.set(curItem.scale[0] * 1.14, curItem.scale[1] * 1.14, curItem.scale[2] * 1.14);
        }
      }
    }

    // ----- 3D Icing Drawing -----
    function clearDrawPreview() {
      if (drawPreviewMesh) {
        core.scene.remove(drawPreviewMesh);
        disposeObject(drawPreviewMesh);
        drawPreviewMesh = null;
      }
    }

    function buildDrawIcingItem() {
      if (drawPointsWorld.length < 2) return null;
      const origin = drawPointsWorld[0];
      const localPts = drawPointsWorld.map(function (p) {
        return [p.x - origin.x, p.y - origin.y, p.z - origin.z];
      });
      return {
        id: '__draw__',
        category: 'icing',
        type: 'icing-freehand',
        parentId: drawParentId,
        pos: [origin.x, origin.y, origin.z],
        rot: [0, 0, 0],
        scale: [1, 1, 1],
        color: activeColor,
        material: 'default',
        params: {
          points: localPts,
          radius: icingRadius,
          normal: drawNormalWorld ? [drawNormalWorld.x, drawNormalWorld.y, drawNormalWorld.z] : [0, 0, 1]
        }
      };
    }

    function updateDrawPreview() {
      clearDrawPreview();
      const previewItem = buildDrawIcingItem();
      if (!previewItem) return;
      drawPreviewMesh = Models.buildModel(previewItem);
      core.scene.add(drawPreviewMesh);
    }

    // ----- Pointer Interaction on Canvas -----
    canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

    canvas.addEventListener('pointerdown', function (ev) {
      if (isDemoMode) return;
      closeAllPopovers();
      canvas.setPointerCapture(ev.pointerId);
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        isDrawingIcing = false;
        clearDrawPreview();
        clearGhost();
        return;
      }
      pointerDown = true;
      pointerButton = ev.button;
      downX = ev.clientX;
      downY = ev.clientY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      didDragOrbit = false;
      isPanning = (ev.button === 1) || (ev.button === 2 && ev.shiftKey);

      if (ev.button === 2 || ev.button === 1) {
        clearGhost();
        canvas.classList.add('orbiting');
        return;
      }

      // Left press in Icing mode: draw on house surfaces OR snow ground!
      if (ev.button === 0 && mode === 'icing') {
        getPointerNdc(ev);
        const hit = raycastIcingSurface();
        if (hit) {
          const startPt = hit.point.clone().addScaledVector(hit.normal, icingRadius * 0.65);
          isDrawingIcing = true;
          drawParentId = hit.itemId;
          drawNormalWorld = hit.normal.clone();
          drawPointsWorld = [startPt];
          return;
        }
      }
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (isDemoMode) return;
      if (activePointers.has(ev.pointerId)) {
        activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null && dist > 1) {
          core.orbit.radius *= lastPinchDist / dist;
          core.orbit.update();
        }
        lastPinchDist = dist;
        didDragOrbit = true;
        return;
      }

      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;

      if (pointerDown) {
        if (isDrawingIcing) {
          getPointerNdc(ev);
          const hit = raycastIcingSurface();
          if (hit) {
            const pt = hit.point.clone().addScaledVector(hit.normal, icingRadius * 0.65);
            const last = drawPointsWorld[drawPointsWorld.length - 1];
            if (pt.distanceTo(last) > 0.045 && drawPointsWorld.length < 110) {
              drawPointsWorld.push(pt);
              updateDrawPreview();
            }
          }
          return;
        }

        if (isPanning) {
          core.orbit.pan(dx, dy);
          didDragOrbit = true;
          return;
        }

        const totalMove = Math.hypot(ev.clientX - downX, ev.clientY - downY);
        if (pointerButton === 2 || totalMove > 5) {
          didDragOrbit = true;
          clearGhost();
          canvas.classList.add('orbiting');
          core.orbit.theta -= dx * 0.0072;
          core.orbit.phi -= dy * 0.0068;
          core.orbit.update();
        }
        return;
      }

      // Hover state when not dragging
      if (mode === 'place') {
        updateGhostAtPointer(ev);
      } else if (mode === 'eraser') {
        getPointerNdc(ev);
        const hit = raycastItems(isRemovableItem);
        setEraserHighlight(hit && hit.item ? hit.item.id : null);
      }
    });

    function handlePointerRelease(ev) {
      if (isDemoMode) return;
      if (ev && activePointers.has(ev.pointerId)) {
        activePointers.delete(ev.pointerId);
      } else if (!ev) {
        activePointers.clear();
      }
      if (activePointers.size < 2) {
        lastPinchDist = null;
      }
      if (!pointerDown) return;
      const wasLeft = pointerButton === 0;
      const wasDrag = didDragOrbit;
      pointerDown = false;
      pointerButton = -1;
      isPanning = false;
      canvas.classList.remove('orbiting');

      // Finish icing stroke
      if (isDrawingIcing) {
        isDrawingIcing = false;
        const newItem = buildDrawIcingItem();
        clearDrawPreview();
        if (newItem && drawPointsWorld.length >= 2) {
          const span = drawPointsWorld[0].distanceTo(drawPointsWorld[drawPointsWorld.length - 1]);
          if (span > 0.04 || drawPointsWorld.length >= 3) {
            if (sceneData.items.length < Schema.ITEM_LIMITS.total) {
              storage.pushCheckpoint(getSceneSnapshot());
              newItem.id = Schema.generateId('icing');
              sceneData.items.push(newItem);
              rebuildItemMesh(newItem, false);
              storage.scheduleAutoSave();
            }
          }
        }
        drawPointsWorld = [];
        return;
      }

      // Short left click -> Place decoration OR Erase decoration!
      if (wasLeft && !wasDrag && ev) {
        if (mode === 'eraser') {
          getPointerNdc(ev);
          const hit = raycastItems(isRemovableItem);
          if (hit && hit.item) {
            const removeId = hit.item.id;
            setEraserHighlight(null);
            storage.pushCheckpoint(getSceneSnapshot());
            sceneData.items = sceneData.items.filter(function (it) { return it.id !== removeId; });
            if (meshesById[removeId]) {
              itemsGroup.remove(meshesById[removeId]);
              disposeObject(meshesById[removeId], false);
              delete meshesById[removeId];
            }
            delete popAnims[removeId];
            storage.scheduleAutoSave();
          } else {
            const wallHit = raycastItems(null);
            if (wallHit) showToast('橡皮擦只會移除糖果、糖霜與庭院裝飾喔！');
          }
          return;
        }

        if (mode === 'place') {
          const res = computeCandidateAtPointer(ev, true);
          if (!res) return;
          const cand = res.cand;
          if (Math.hypot(cand.pos[0], cand.pos[2]) > Collision.GROUND_RADIUS) {
            showToast('請放在雪地或薑餅屋上喔！');
            return;
          }
          if (isGroundProp(activeTool) && !cand.parentId) {
            const chk = Collision.checkPlacement(cand, sceneData.items, null);
            if (chk.collides) {
              showToast('這裡已經有物件了，換個空位試試！');
              return;
            }
          }
          if (sceneData.items.length >= Schema.ITEM_LIMITS.total) {
            showToast('裝飾已經滿滿的囉！');
            return;
          }
          storage.pushCheckpoint(getSceneSnapshot());
          cand.id = Schema.generateId(cand.category);
          sceneData.items.push(cand);
          rebuildItemMesh(cand, true, 0);
          clearGhost();
          storage.scheduleAutoSave();
          return;
        }
      }
    }

    canvas.addEventListener('pointerup', handlePointerRelease);
    canvas.addEventListener('pointercancel', function () { handlePointerRelease(null); });
    canvas.addEventListener('pointerleave', function () {
      if (!pointerDown) {
        clearGhost();
        setEraserHighlight(null);
      }
    });

    canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      if (isDemoMode) return;
      core.orbit.radius *= (1 + ev.deltaY * 0.001);
      core.orbit.update();
    }, { passive: false });

    function getDefaultCameraForStyle(styleId) {
      if (styleId === 'tower') {
        return { target: [0, 1.15, 0], radius: 11.4, theta: 0.38, phi: 1.08 };
      }
      if (styleId === 'manor') {
        return { target: [0, 0.82, 0], radius: 11.4, theta: 0.38, phi: 1.07 };
      }
      return { target: [0, 0.58, 0], radius: 10.8, theta: 0.38, phi: 1.07 };
    }

    // ----- House Style Switching & Reset -----
    function applyHouseStyle(styleId, saveUndo) {
      if (saveUndo) storage.pushCheckpoint(getSceneSnapshot());
      if (mode === 'eraser') {
        mode = 'place';
      }
      currentHouseStyle = styleId;
      sceneData.items = Models.createHousePreset(styleId, 0, 0);
      rebuildAllMeshes();
      syncHouseStyleUI();
      updateToolUI();
      storage.scheduleAutoSave();

      // Frame camera pleasantly so the entire floating snow island sits cleanly above the dock!
      core.orbit.setState(getDefaultCameraForStyle(styleId));
    }

    function syncHouseStyleUI() {
      document.getElementById('house-style-label').textContent = HOUSE_LABELS[currentHouseStyle] || '經典小屋';
      document.querySelectorAll('.house-opt').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-style') === currentHouseStyle);
      });
    }

    // ----- "給我驚喜" (Surprise Me!) Festive Auto-Decorator -----
    function runSurpriseMe() {
      storage.pushCheckpoint(getSceneSnapshot());

      // Start fresh from current house preset so repeated clicks always feel sparkling new!
      const baseItems = Models.createHousePreset(currentHouseStyle, 0, 0);
      // Keep only core house & roof icing (replace starter yard items with fresh playful layout)
      sceneData.items = baseItems.filter(function (it) {
        return it.category === 'house' || it.category === 'opening' || it.category === 'icing';
      });
      rebuildAllMeshes();
      // CRITICAL: update world matrices immediately so raycasting hits actual roof/wall positions!
      core.scene.updateMatrixWorld(true);

      const candyTypes = ['candy-gumdrop', 'candy-peppermint', 'candy-pearl', 'candy-heart', 'candy-star', 'candy-sprinkles'];
      const festiveColors = ['#ef233c', '#ff6fa5', '#ff8c24', '#ffd166', '#2eb85c', '#2ec4b6', '#3a86ff', '#9b5de5'];
      const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
      const added = [];

      // Collect roof & wall meshes to raycast accurate surface candies!
      const roofMeshes = sceneData.items
        .filter(function (it) { return it.type === 'roof-gable'; })
        .map(function (it) { return meshesById[it.id]; })
        .filter(Boolean);

      // 1. Scatter 20-24 colorful candies across BOTH roof slopes (inset from eaves icing trim!)
      if (roofMeshes.length > 0) {
        const downRay = new THREE.Raycaster();
        const usedPts = [];
        for (let attempt = 0; attempt < 90 && added.length < 24; attempt++) {
          const rx = (Math.random() - 0.5) * 2.8;
          const rz = (Math.random() - 0.5) * 2.2;
          downRay.set(new THREE.Vector3(rx, 8, rz), new THREE.Vector3(0, -1, 0));
          const hits = downRay.intersectObjects(roofMeshes, true);
          if (hits.length === 0) continue;
          const h = hits[0];
          const n = getWorldNormal(h);
          if (n.y < 0.45) continue;
          let tooClose = false;
          for (let u = 0; u < usedPts.length; u++) {
            if (usedPts[u].distanceTo(h.point) < 0.44) { tooClose = true; break; }
          }
          if (tooClose) continue;
          usedPts.push(h.point.clone());

          const type = pick(candyTypes);
          const sc = (type === 'candy-pearl' ? 1.35 : 1.15) * (0.92 + Math.random() * 0.28);
          added.push({
            id: Schema.generateId('candy'),
            category: 'candy',
            type: type,
            parentId: h.object.userData.itemId || null,
            pos: [h.point.x, h.point.y, h.point.z],
            rot: eulerFromNormal(new THREE.Vector3(0, 1, 0), n, Math.random() * Math.PI),
            scale: [sc, sc, sc],
            color: pick(festiveColors),
            material: 'glossy',
            params: {}
          });
        }
      }

      // 2. Place cute yard companions cleanly on the snow island (clear of walls & bottom dock!)
      const minR = currentHouseStyle === 'empty' ? 0.5 : 2.65;
      const maxR = 3.85;
      const centerpiece = pick([
        { type: 'prop-reindeer', cat: 'prop', count: 1 },
        { type: 'prop-santa', cat: 'prop', count: 1 },
        { type: 'prop-train', cat: 'prop', count: 1 }
      ]);
      const yardPlan = [
        { type: 'yard-tree', cat: 'prop', count: 2 },
        { type: 'yard-snowman', cat: 'prop', count: 2 },
        { type: 'yard-gingerbread', cat: 'prop', count: 1 },
        { type: 'prop-gift', cat: 'prop', count: 1 },
        { type: 'prop-lamp', cat: 'prop', count: 1 },
        centerpiece,
        { type: 'candy-cane', cat: 'candy', count: 2 },
        { type: 'candy-lollipop', cat: 'candy', count: 2 }
      ];

      for (let g = 0; g < yardPlan.length; g++) {
        const spec = yardPlan[g];
        for (let k = 0; k < spec.count; k++) {
          for (let tries = 0; tries < 40; tries++) {
            const ang = Math.random() * Math.PI * 2;
            const r = minR + Math.random() * (maxR - minR);
            const px = Math.cos(ang) * r;
            const pz = Math.sin(ang) * r;
            // Keep clear of house footprint, back-left & left-eave blind spots, walkway & bottom dock shadow zone
            if (currentHouseStyle !== 'empty') {
              if (Math.abs(px) < 2.05 && Math.abs(pz) < 1.85) continue;
              if (Math.abs(px) < 0.95 && pz > 0.8 && pz < 3.2) continue;
              if (pz > 2.65) continue;
              if (pz <= -1.35 && Math.abs(px) <= 2.35) continue;
              if (px < -1.55 && pz < 0.35) continue;
            }

            const sc = spec.type === 'yard-tree'
              ? (0.78 + Math.random() * 0.24)
              : (spec.type === 'prop-lamp' ? 0.92 : (PROP_SCALES[spec.type] || (spec.type.startsWith('candy-') ? (1.15 + Math.random() * 0.25) : (0.82 + Math.random() * 0.16))));
            const yaw = spec.type === 'candy-cane'
              ? 0.25 + (Math.random() - 0.5) * 0.8
              : Math.atan2(px, pz) + (Math.random() - 0.5) * 0.4;
            const propColor = FIXED_TOOL_COLORS[spec.type] || pick(festiveColors);
            const cand = {
              id: Schema.generateId(spec.cat),
              category: spec.cat,
              type: spec.type,
              parentId: null,
              pos: [px, 0, pz],
              rot: [0, yaw, 0],
              scale: [sc, sc, sc],
              color: propColor,
              material: 'glossy',
              params: {}
            };
            const chk = Collision.checkPlacement(cand, sceneData.items.concat(added), null);
            if (!chk.collides) {
              added.push(cand);
              break;
            }
          }
        }
      }

      // Add with delightful staggered pop-in!
      for (let i = 0; i < added.length; i++) {
        sceneData.items.push(added[i]);
        rebuildItemMesh(added[i], true, i * 16);
      }
      storage.scheduleAutoSave();
      showToast('✨ 驚喜裝飾完成！不喜歡可再點一次或按復原');
    }

    // ----- Photo Snapshot -----
    function takePhotoSnapshot() {
      clearGhost();
      setEraserHighlight(null);
      core.renderer.render(core.scene, core.camera);

      const src = core.renderer.domElement;
      const outC = document.createElement('canvas');
      outC.width = src.width;
      outC.height = src.height;
      const ctx = outC.getContext('2d');
      ctx.drawImage(src, 0, 0);

      // Subtle corner watermark
      const wmSize = Math.max(16, Math.round(outC.height * 0.022));
      const pad = Math.round(wmSize * 1.15);
      const year = new Date().getFullYear();
      ctx.save();
      ctx.font = '600 ' + wmSize + 'px "Microsoft JhengHei", "PingFang TC", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(25, 20, 18, 0.45)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = 'rgba(255, 252, 247, 0.85)';
      ctx.fillText('薑餅屋聖誕工坊 · ' + year, outC.width - pad, outC.height - pad);
      ctx.restore();

      const flash = document.getElementById('flash-overlay');
      flash.style.opacity = '0.72';
      setTimeout(function () { flash.style.opacity = '0'; }, 90);

      const url = outC.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'gingerbread-house-' + Date.now() + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('📷 已存成 PNG 照片！');
    }

    // ----- UI Wiring -----
    const housePopover = document.getElementById('house-popover');
    const colorPopover = document.getElementById('color-popover');
    const morePopover = document.getElementById('more-popover');
    const helpPopover = document.getElementById('help-popover');
    const btnHouseStyle = document.getElementById('btn-house-style');
    const btnIcing = document.getElementById('btn-tool-icing');
    const btnEraser = document.getElementById('btn-eraser');
    const btnColorPicker = document.getElementById('btn-color-picker');
    const colorDotPreview = document.getElementById('color-dot-preview');
    const colorDotCanvas = document.getElementById('color-dot-canvas');

    function paintSwatchCanvas(cv, hex) {
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const w = cv.width;
      const h = cv.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.5 - 1;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, w, h);

      // Subtle glossy top-left highlight (kept off center pixel so center matches true hex)
      const gloss = ctx.createRadialGradient(w * 0.28, h * 0.24, 1, w * 0.28, h * 0.24, w * 0.34);
      gloss.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
      gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(0, 0, w, h);

      // Subtle inner edge ring so pure white #fffaf4 reads clearly on any background
      ctx.strokeStyle = 'rgba(74, 53, 37, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function setColorPreviewHex(hex) {
      paintSwatchCanvas(colorDotCanvas, hex);
    }

    function closeAllPopovers() {
      housePopover.classList.remove('open');
      colorPopover.classList.remove('open');
      morePopover.classList.remove('open');
      helpPopover.classList.remove('open');
      btnHouseStyle.classList.remove('open');
    }

    function updateToolUI() {
      document.querySelectorAll('.tool-tile[data-tool]').forEach(function (btn) {
        const isMatch = mode === 'place' && btn.getAttribute('data-tool') === activeTool;
        btn.classList.toggle('active', isMatch);
      });
      btnIcing.classList.toggle('active', mode === 'icing');
      btnEraser.classList.toggle('active-eraser', mode === 'eraser');

      const isFixedColor = mode === 'place' && FIXED_COLOR_TOOLS.has(activeTool);
      btnColorPicker.classList.toggle('color-muted', isFixedColor);
      btnColorPicker.title = isFixedColor ? '此道具使用固定配色' : '切換糖霜與糖果顏色';
      const fixedHint = document.getElementById('color-fixed-hint');
      if (fixedHint) fixedHint.classList.toggle('hidden', !isFixedColor);

      canvas.classList.toggle('mode-icing', mode === 'icing');
      canvas.classList.toggle('mode-eraser', mode === 'eraser');
      if (mode !== 'place') clearGhost();
      if (mode !== 'eraser') setEraserHighlight(null);
    }

    function selectDecorationTool(tool, cat) {
      mode = 'place';
      activeTool = tool;
      activeCategory = cat;
      previewYawOffset = 0;
      updateToolUI();
    }

    function setActiveTab(tabId) {
      activeTab = tabId;
      document.querySelectorAll('.dock-tab').forEach(function (tab) {
        const isAct = tab.getAttribute('data-tab') === tabId;
        tab.classList.toggle('active', isAct);
        tab.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });
      let firstTileInTab = null;
      let activeInTab = false;
      document.querySelectorAll('.tool-tile[data-group]').forEach(function (tile) {
        const show = tile.getAttribute('data-group') === tabId;
        tile.classList.toggle('hidden', !show);
        if (show) {
          if (!firstTileInTab) firstTileInTab = tile;
          if (tile.getAttribute('data-tool') === activeTool) activeInTab = true;
        }
      });
      if (mode === 'place' && !activeInTab && firstTileInTab) {
        selectDecorationTool(firstTileInTab.getAttribute('data-tool'), firstTileInTab.getAttribute('data-cat'));
      }
    }

    document.querySelectorAll('.dock-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        closeAllPopovers();
        setActiveTab(tab.getAttribute('data-tab'));
      });
    });

    // Build Color Swatch Popover (true-color <canvas> circles immune to dark-mode CSS inversion)
    const swatchGrid = document.getElementById('swatch-grid');
    COLOR_SWATCHES.forEach(function (sw) {
      const b = document.createElement('button');
      b.className = 'swatch-btn' + (sw.hex === activeColor ? ' active' : '');
      b.setAttribute('data-hex', sw.hex);
      b.title = sw.name;
      b.setAttribute('aria-label', sw.name);
      const swCv = document.createElement('canvas');
      swCv.width = 64;
      swCv.height = 64;
      swCv.setAttribute('aria-hidden', 'true');
      paintSwatchCanvas(swCv, sw.hex);
      b.appendChild(swCv);
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        activeColor = sw.hex;
        setColorPreviewHex(sw.hex);
        swatchGrid.querySelectorAll('.swatch-btn').forEach(function (el) { el.classList.remove('active'); });
        b.classList.add('active');
        colorPopover.classList.remove('open');
      });
      swatchGrid.appendChild(b);
    });
    setColorPreviewHex(activeColor);

    // Icing size pills inside color popover
    document.querySelectorAll('.size-pill').forEach(function (pill) {
      pill.addEventListener('click', function (ev) {
        ev.stopPropagation();
        icingRadius = parseFloat(pill.getAttribute('data-size')) || 0.042;
        document.querySelectorAll('.size-pill').forEach(function (el) { el.classList.remove('active'); });
        pill.classList.add('active');
      });
    });

    // Bind decoration tiles
    document.querySelectorAll('.tool-tile[data-tool]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeAllPopovers();
        selectDecorationTool(btn.getAttribute('data-tool'), btn.getAttribute('data-cat'));
      });
    });

    // Bind Icing tool
    btnIcing.addEventListener('click', function () {
      closeAllPopovers();
      mode = 'icing';
      updateToolUI();
      showToast('✍️ 在屋頂、牆面或雪地上拖曳即可擠糖霜');
    });

    // Bind Color picker button
    document.getElementById('btn-color-picker').addEventListener('click', function (ev) {
      ev.stopPropagation();
      const willOpen = !colorPopover.classList.contains('open');
      closeAllPopovers();
      if (willOpen) colorPopover.classList.add('open');
    });

    // Bind House Style dropdown
    btnHouseStyle.addEventListener('click', function (ev) {
      ev.stopPropagation();
      const willOpen = !housePopover.classList.contains('open');
      closeAllPopovers();
      if (willOpen) {
        housePopover.classList.add('open');
        btnHouseStyle.classList.add('open');
      }
    });

    document.querySelectorAll('.house-opt').forEach(function (opt) {
      opt.addEventListener('click', function (ev) {
        ev.stopPropagation();
        const styleId = opt.getAttribute('data-style');
        closeAllPopovers();
        applyHouseStyle(styleId, true);
        showToast('🏠 已切換為「' + (HOUSE_LABELS[styleId] || styleId) + '」');
      });
    });

    // Bind Action Buttons
    document.getElementById('btn-undo').addEventListener('click', function () {
      closeAllPopovers();
      if (storage.undo()) showToast('↩️ 已復原');
    });

    document.getElementById('btn-redo').addEventListener('click', function () {
      closeAllPopovers();
      if (storage.redo()) showToast('↪️ 已重做');
    });

    document.getElementById('btn-reset').addEventListener('click', function () {
      closeAllPopovers();
      applyHouseStyle(currentHouseStyle, true);
      showToast('↺ 已重設裝飾（可按復原找回）');
    });

    btnEraser.addEventListener('click', function () {
      closeAllPopovers();
      if (mode === 'eraser') {
        mode = 'place';
      } else {
        mode = 'eraser';
        showToast('🧽 橡皮擦模式：點擊裝飾即可移除');
      }
      updateToolUI();
    });

    document.getElementById('btn-surprise').addEventListener('click', function () {
      closeAllPopovers();
      runSurpriseMe();
    });

    // Top-right utilities
    function syncEnvironmentUI() {
      const btnDN = document.getElementById('btn-daynight');
      const isNight = core.envState.timeOfDay === 'night';
      btnDN.textContent = isNight ? '🌙' : '☀️';
      btnDN.classList.toggle('active', isNight);
      document.getElementById('theme-label').textContent = THEME_NAMES[core.envState.theme] || '暖金';
      document.getElementById('snow-label').textContent = SNOW_NAMES[Math.round(core.envState.snowIntensity)] || '微雪';

      syncObjectNightState(itemsGroup, isNight);
    }

    document.getElementById('btn-daynight').addEventListener('click', function () {
      closeAllPopovers();
      const nextTime = core.envState.timeOfDay === 'day' ? 'night' : 'day';
      core.applyEnvironment(core.envState.theme, nextTime, core.envState.snowIntensity);
      syncEnvironmentUI();
      storage.scheduleAutoSave();
      showToast(nextTime === 'night' ? '🌙 切換至溫馨聖誕夜' : '☀️ 切換至晴朗冬日');
    });

    document.getElementById('btn-photo').addEventListener('click', function () {
      closeAllPopovers();
      takePhotoSnapshot();
    });

    document.getElementById('btn-help').addEventListener('click', function (ev) {
      ev.stopPropagation();
      const willOpen = !helpPopover.classList.contains('open');
      closeAllPopovers();
      if (willOpen) helpPopover.classList.add('open');
    });

    document.getElementById('btn-more').addEventListener('click', function (ev) {
      ev.stopPropagation();
      const willOpen = !morePopover.classList.contains('open');
      closeAllPopovers();
      if (willOpen) morePopover.classList.add('open');
    });

    document.getElementById('btn-theme-cycle').addEventListener('click', function (ev) {
      ev.stopPropagation();
      const curIdx = THEME_ORDER.indexOf(core.envState.theme);
      const nextTheme = THEME_ORDER[(curIdx + 1) % THEME_ORDER.length];
      core.applyEnvironment(nextTheme, core.envState.timeOfDay, core.envState.snowIntensity);
      syncEnvironmentUI();
      storage.scheduleAutoSave();
      showToast('🎨 已切換為「' + THEME_NAMES[nextTheme] + '」色調');
    });

    document.getElementById('btn-snow-cycle').addEventListener('click', function (ev) {
      ev.stopPropagation();
      const nextSnow = (Math.round(core.envState.snowIntensity) + 1) % 4;
      core.applyEnvironment(core.envState.theme, core.envState.timeOfDay, nextSnow);
      syncEnvironmentUI();
      storage.scheduleAutoSave();
    });

    document.getElementById('btn-cam-reset').addEventListener('click', function () {
      closeAllPopovers();
      core.orbit.setState(getDefaultCameraForStyle(currentHouseStyle));
    });

    document.getElementById('btn-export').addEventListener('click', function () {
      closeAllPopovers();
      storage.exportToFile();
      showToast('💾 已匯出作品檔案');
    });

    const fileInput = document.getElementById('file-import');
    document.getElementById('btn-import').addEventListener('click', function () {
      closeAllPopovers();
      fileInput.value = '';
      fileInput.click();
    });
    fileInput.addEventListener('change', function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        const res = storage.importFromText(String(reader.result || ''));
        if (res.ok) {
          syncEnvironmentUI();
          showToast('📂 已載入作品！');
        } else {
          showToast(res.error || '匯入失敗');
        }
      };
      reader.readAsText(file, 'utf-8');
    });

    // Close popovers when clicking outside
    document.addEventListener('click', function (ev) {
      if (!ev.target.closest('.dock') && !ev.target.closest('.top-utils') && !ev.target.closest('#more-popover') && !ev.target.closest('#help-popover')) {
        closeAllPopovers();
      }
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', function (ev) {
      if (isDemoMode) return;
      if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
      const key = ev.key.toLowerCase();
      if ((ev.ctrlKey || ev.metaKey) && key === 'z' && !ev.shiftKey) {
        ev.preventDefault();
        if (storage.undo()) showToast('↩️ 已復原');
      } else if ((ev.ctrlKey || ev.metaKey) && (key === 'y' || (key === 'z' && ev.shiftKey))) {
        ev.preventDefault();
        if (storage.redo()) showToast('↪️ 已重做');
      } else if (ev.key === 'Escape') {
        closeAllPopovers();
      } else if (!ev.ctrlKey && !ev.metaKey && mode === 'place' && (key === 'q' || key === 'e' || key === 'r')) {
        const delta = key === 'q' ? -Math.PI / 12 : (key === 'e' ? Math.PI / 12 : Math.PI / 4);
        previewYawOffset += delta;
        if (ghostGroup && ghostItem) {
          ghostItem.rot[1] += delta;
          ghostGroup.rotation.y = ghostItem.rot[1];
        }
      }
    });

    // ----- Animation Loop -----
    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const now = performance.now();

      core.updateSnow(dt, elapsed);

      // Update spring pop-in animations
      for (const id in popAnims) {
        const a = popAnims[id];
        if (now < a.start) continue;
        const t = Math.min(1, (now - a.start) / a.duration);
        // Overshoot spring curve
        const ease = t < 1
          ? 1 + 1.65 * Math.pow(t - 1, 3) + 0.65 * Math.pow(t - 1, 2)
          : 1;
        const k = Math.max(0.01, ease);
        a.mesh.scale.set(a.target[0] * k, a.target[1] * k, a.target[2] * k);
        if (t >= 1) {
          a.mesh.scale.set(a.target[0], a.target[1], a.target[2]);
          delete popAnims[id];
        }
      }

      core.renderer.render(core.scene, core.camera);
    }

    // ----- Initial Boot: Load Saved Scene OR Spawn Adorable Cottage Immediately! -----
    const saved = storage.loadAutoSave();
    if (saved && Array.isArray(saved.items) && saved.items.length > 0 && saved.meta && saved.meta.houseStyle) {
      applySceneSnapshot(saved);
      if (saved.camera) core.orbit.setState(saved.camera);
    } else {
      applyHouseStyle('cottage', false);
    }

    updateToolUI();
    syncEnvironmentUI();
    animate();

    function enterDemoMode() {
      savedBeforeDemo = {
        scene: Schema.deepClone(getSceneSnapshot()),
        mode: mode,
        activeTab: activeTab,
        activeTool: activeTool,
        activeCategory: activeCategory,
        activeColor: activeColor
      };
      isDemoMode = true;
      closeAllPopovers();
      clearGhost();
      setEraserHighlight(null);
      clearDrawPreview();
    }

    function exitDemoMode(restoreSaved) {
      isDemoMode = false;
      closeAllPopovers();
      clearGhost();
      setEraserHighlight(null);
      clearDrawPreview();

      if (restoreSaved && savedBeforeDemo) {
        applySceneSnapshot(savedBeforeDemo.scene);
        if (savedBeforeDemo.scene.camera) {
          core.orbit.setState(savedBeforeDemo.scene.camera);
        }
        mode = savedBeforeDemo.mode;
        activeTab = savedBeforeDemo.activeTab;
        activeTool = savedBeforeDemo.activeTool;
        activeCategory = savedBeforeDemo.activeCategory;
        activeColor = savedBeforeDemo.activeColor;
        setColorPreviewHex(activeColor);
        swatchGrid.querySelectorAll('.swatch-btn').forEach(function (el) {
          el.classList.toggle('active', el.getAttribute('data-hex') === activeColor);
        });
        setActiveTab(activeTab);
        updateToolUI();
        syncEnvironmentUI();
      } else {
        currentHouseStyle = 'cottage';
        sceneData.items = Models.createHousePreset('cottage', 0, 0);
        core.applyEnvironment('warm-gold', 'day', 1);
        rebuildAllMeshes();
        syncHouseStyleUI();
        core.orbit.setState(getDefaultCameraForStyle('cottage'));
        mode = 'place';
        activeColor = '#ef233c';
        setColorPreviewHex(activeColor);
        swatchGrid.querySelectorAll('.swatch-btn').forEach(function (el) {
          el.classList.toggle('active', el.getAttribute('data-hex') === activeColor);
        });
        setActiveTab('decor');
        selectDecorationTool('candy-gumdrop', 'candy');
        storage.clearHistory();
      }
      savedBeforeDemo = null;
    }

    function demoLoadBaseCottage() {
      clearGhost();
      currentHouseStyle = 'cottage';
      sceneData.items = Models.createHousePreset('cottage', 0, 0);
      core.applyEnvironment('warm-gold', 'day', 1);
      rebuildAllMeshes();
      syncHouseStyleUI();
      core.scene.updateMatrixWorld(true);
    }

    function demoSetGhost(itemSpec) {
      if (!itemSpec) {
        clearGhost();
        return;
      }
      const cacheKey = 'demo|' + itemSpec.type + '|' + (itemSpec.color || '#ffffff');
      if (!ghostGroup || ghostCacheKey !== cacheKey) {
        if (ghostGroup) {
          core.scene.remove(ghostGroup);
          disposeObject(ghostGroup, true);
        }
        ghostGroup = Models.buildModel(itemSpec);
        ghostGroup.traverse(function (ch) {
          if (ch.isMesh) {
            ch.castShadow = false;
            ch.receiveShadow = false;
            if (Array.isArray(ch.material)) {
              ch.material = ch.material.map(function (m) {
                const c = m.clone();
                c.transparent = true;
                c.opacity = 0.62;
                return c;
              });
            } else {
              const c = ch.material.clone();
              c.transparent = true;
              c.opacity = 0.62;
              ch.material = c;
            }
          }
        });
        ghostCacheKey = cacheKey;
        core.scene.add(ghostGroup);
      }
      ghostItem = Schema.deepClone(itemSpec);
      ghostGroup.position.set(itemSpec.pos[0], itemSpec.pos[1], itemSpec.pos[2]);
      ghostGroup.rotation.set(itemSpec.rot[0], itemSpec.rot[1], itemSpec.rot[2]);
      ghostGroup.scale.set(itemSpec.scale[0], itemSpec.scale[1], itemSpec.scale[2]);
    }

    function demoRaycastRoof(rx, rz) {
      core.scene.updateMatrixWorld(true);
      const roofMeshes = sceneData.items
        .filter(function (it) { return it.type === 'roof-gable'; })
        .map(function (it) { return meshesById[it.id]; })
        .filter(Boolean);
      if (roofMeshes.length === 0) return null;
      const downRay = new THREE.Raycaster(new THREE.Vector3(rx, 8, rz), new THREE.Vector3(0, -1, 0));
      const hits = downRay.intersectObjects(roofMeshes, true);
      if (hits.length === 0) return null;
      const h = hits[0];
      const n = getWorldNormal(h);
      return {
        point: [h.point.x, h.point.y, h.point.z],
        normal: [n.x, n.y, n.z],
        parentId: h.object.userData.itemId || null
      };
    }

    function demoAddItem(itemSpec, withPop) {
      const item = Schema.deepClone(itemSpec);
      if (!item.id) item.id = Schema.generateId(item.category || 'demo');
      sceneData.items.push(item);
      rebuildItemMesh(item, Boolean(withPop), 0);
      return item.id;
    }

    function demoUpdateItem(id, updaterFn) {
      const item = getItemById(id);
      if (!item) return false;
      updaterFn(item);
      rebuildItemMesh(item, false, 0);
      return true;
    }

    function demoRemoveItemsByPrefix(prefix) {
      const keep = [];
      for (let i = 0; i < sceneData.items.length; i++) {
        const it = sceneData.items[i];
        if (typeof it.id === 'string' && it.id.indexOf(prefix) === 0) {
          if (meshesById[it.id]) {
            itemsGroup.remove(meshesById[it.id]);
            disposeObject(meshesById[it.id], false);
            delete meshesById[it.id];
          }
          delete popAnims[it.id];
        } else {
          keep.push(it);
        }
      }
      sceneData.items = keep;
    }

    function demoProjectToScreen(worldPos) {
      core.camera.updateMatrixWorld();
      const rect = canvas.getBoundingClientRect();
      const v = new THREE.Vector3(worldPos[0], worldPos[1], worldPos[2]);
      v.project(core.camera);
      return {
        x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-v.y * 0.5 + 0.5) * rect.height
      };
    }

    function demoSetUiState(opts) {
      if (!opts) return;
      if (opts.tab) {
        activeTab = opts.tab;
        document.querySelectorAll('.dock-tab').forEach(function (tab) {
          const isAct = tab.getAttribute('data-tab') === opts.tab;
          tab.classList.toggle('active', isAct);
          tab.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        document.querySelectorAll('.tool-tile[data-group]').forEach(function (tile) {
          tile.classList.toggle('hidden', tile.getAttribute('data-group') !== opts.tab);
        });
      }
      if (opts.mode) mode = opts.mode;
      if (opts.tool) activeTool = opts.tool;
      if (opts.color) {
        activeColor = opts.color;
        setColorPreviewHex(opts.color);
        swatchGrid.querySelectorAll('.swatch-btn').forEach(function (el) {
          el.classList.toggle('active', el.getAttribute('data-hex') === opts.color);
        });
      }
      if (typeof opts.housePopoverOpen === 'boolean') {
        housePopover.classList.toggle('open', opts.housePopoverOpen);
        btnHouseStyle.classList.toggle('open', opts.housePopoverOpen);
      }
      if (typeof opts.colorPopoverOpen === 'boolean') {
        colorPopover.classList.toggle('open', opts.colorPopoverOpen);
      }
      updateToolUI();
    }

    function demoFlashCamera() {
      const flash = document.getElementById('flash-overlay');
      if (!flash) return;
      flash.style.opacity = '0.68';
      setTimeout(function () { flash.style.opacity = '0'; }, 100);
    }

    global.SandboxApp = {
      getState: function () { return sceneData; },
      applyHouseStyle: applyHouseStyle,
      runSurpriseMe: runSurpriseMe,
      getDefaultCameraForStyle: getDefaultCameraForStyle,
      setCamera: function (st) { core.orbit.setState(st); },
      setEnvironment: function (theme, timeOfDay, snow) {
        core.applyEnvironment(theme, timeOfDay, snow);
        syncEnvironmentUI();
        storage.saveNow();
      },
      enterDemoMode: enterDemoMode,
      exitDemoMode: exitDemoMode,
      isDemoMode: function () { return isDemoMode; },
      demoLoadBaseCottage: demoLoadBaseCottage,
      demoRaycastRoof: demoRaycastRoof,
      demoAddItem: demoAddItem,
      demoUpdateItem: demoUpdateItem,
      demoRemoveItemsByPrefix: demoRemoveItemsByPrefix,
      demoSetEnvironment: function (theme, timeOfDay, snow) {
        core.applyEnvironment(theme, timeOfDay, snow);
        syncEnvironmentUI();
      },
      demoSetCamera: function (st) { core.orbit.setState(st); },
      demoProjectToScreen: demoProjectToScreen,
      demoSetUiState: demoSetUiState,
      demoSetGhost: demoSetGhost,
      demoClearGhost: clearGhost,
      hasDemoGhost: function () { return Boolean(ghostGroup); },
      getDemoGhostYaw: function () { return ghostItem ? ghostItem.rot[1] : null; },
      demoFlashCamera: demoFlashCamera
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window);
