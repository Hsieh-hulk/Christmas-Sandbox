/**
 * Main Application Controller
 * Handles catalog tabs, interactive placement with auto-snapping, live collision feedback,
 * freehand/trim 3D icing piping, tree garland dragging, cascade parent-child transform/delete,
 * inspector editing, autosave, and photo snapshot.
 */
(function (global) {
  'use strict';

  const Schema = global.ChristmasSandboxSchema;
  const Collision = global.SandboxCollision;
  const Models = global.SandboxModels;
  const Textures = global.SandboxTextures;

  // Color Palettes
  const PALETTES = {
    gingerbread: ['#b66b32', '#9e5624', '#c97e3f', '#7d411c', '#d49a5a', '#633318'],
    door: ['#7c3f21', '#8c2d2d', '#24593c', '#3d5a80', '#b66b32', '#5c3d2e'],
    icing: ['#fffaf4', '#ffb7c5', '#b5ead7', '#ffe699', '#a8d8ff', '#8d5524', '#e63946', '#2a9d8f'],
    candy: ['#e63946', '#2a9d8f', '#f4a261', '#ffd166', '#9b5de5', '#ff6b9d', '#4cc9f0', '#ffffff'],
    ornament: ['#d92638', '#f0be4a', '#2a9d8f', '#3a86ff', '#ff6b9d', '#9b5de5', '#e9ecef', '#ff7b00'],
    scarf: ['#c62828', '#1b6b45', '#2b59c3', '#e09f3e', '#8e3b8e', '#e76f51'],
    prop: ['#c62828', '#1d6f42', '#d4a024', '#2c5aa0', '#8d4b2b', '#e76f51', '#f4f7fb']
  };

  // Scale limits per category (limited range per spec!)
  const SCALE_LIMITS = {
    house: { min: 0.7, max: 1.4 },
    opening: { min: 0.7, max: 1.35 },
    icing: { min: 0.75, max: 1.4 },
    candy: { min: 0.65, max: 1.6 },
    tree: { min: 0.7, max: 1.5 },
    'tree-ornament': { min: 0.65, max: 1.55 },
    'tree-garland': { min: 0.8, max: 1.3 },
    'tree-topper': { min: 0.7, max: 1.5 },
    snowman: { min: 0.6, max: 1.5 },
    'snowman-part': { min: 0.65, max: 1.5 },
    prop: { min: 0.65, max: 1.5 }
  };

  // Friendly labels in Traditional Chinese
  const TYPE_LABELS = {
    'wall': '薑餅牆片',
    'gable': '三角形山牆',
    'roof-gable': '雙坡斜屋頂',
    'roof': '單坡屋頂片',
    'chimney': '薑餅煙囪',
    'door-arch': '拱形大門',
    'door-double': '雙開聖誕門',
    'window-square': '方格暖光窗',
    'window-arch': '拱形暖光窗',
    'window-round': '圓形閣樓窗',
    'icing-freehand': '手繪立體糖霜',
    'icing-scallop': '波浪花邊糖霜',
    'icing-icicle': '垂滴冰柱糖霜',
    'candy-gumdrop': '糖粒軟糖',
    'candy-peppermint': '螺旋薄荷糖',
    'candy-cane': '條紋拐杖糖',
    'candy-pearl': '珠光糖珠',
    'candy-button': '繽紛彩糖豆',
    'candy-wafer': '威化餅乾瓦',
    'tree-pine': '聖誕松樹',
    'orn-bauble': '聖誕彩球',
    'orn-bell': '金色鈴鐺',
    'orn-gingerbread': '薑餅人吊飾',
    'orn-cane': '拐杖糖吊飾',
    'orn-bow': '絲帶蝴蝶結',
    'garland-ribbon': '繞樹彩帶',
    'garland-lights': '發光燈串',
    'topper-star': '樹頂星星',
    'topper-angel': '樹頂天使',
    'snowball': '雪球',
    'sm-eyes': '煤炭眼睛',
    'sm-nose': '紅蘿蔔鼻子',
    'sm-mouth': '微笑嘴巴',
    'sm-button': '胸前鈕扣',
    'sm-scarf': '針織圍巾',
    'sm-hat-top': '紳士高禮帽',
    'sm-hat-beanie': '毛球毛線帽',
    'sm-hat-santa': '聖誕紅帽',
    'sm-arm': '樹枝手臂',
    'prop-gift': '禮物盒',
    'prop-lamp': '復古路燈',
    'prop-reindeer': '馴鹿麋鹿',
    'prop-sleigh': '聖誕雪橇',
    'prop-santa': '聖誕老人',
    'prop-minipine': '小松樹',
    'prop-fence': '積雪木柵欄',
    'prop-wreath': '聖誕花圈',
    'prop-stocking': '聖誕襪',
    'prop-train': '蒸氣小火車'
  };

  function getPaletteForItem(item) {
    if (item.category === 'house') return PALETTES.gingerbread;
    if (item.type && item.type.startsWith('door')) return PALETTES.door;
    if (item.category === 'opening' || item.category === 'icing') return PALETTES.icing;
    if (item.category === 'candy') return PALETTES.candy;
    if (item.category === 'tree-ornament' || item.category === 'tree-garland' || item.category === 'tree-topper') return PALETTES.ornament;
    if (item.category === 'snowman-part') return PALETTES.scarf;
    return PALETTES.prop;
  }

  function initApp() {
    const canvas = document.getElementById('scene-canvas');
    const core = global.SandboxSceneCore.createSceneCore(canvas);

    // State
    let sceneData = Schema.createEmptyScene(1);
    const meshesById = Object.create(null);
    const itemsGroup = new THREE.Group();
    itemsGroup.name = 'sandbox_items';
    core.scene.add(itemsGroup);

    const colliderOverlayGroup = new THREE.Group();
    colliderOverlayGroup.name = 'collider_overlay';
    colliderOverlayGroup.visible = false;
    core.scene.add(colliderOverlayGroup);

    const selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.54, 32),
      new THREE.MeshBasicMaterial({ color: 0xf5c16c, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthTest: false })
    );
    selectionRing.rotation.x = -Math.PI * 0.5;
    selectionRing.visible = false;
    core.scene.add(selectionRing);

    const snapIndicator = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x45f5b8, transparent: true, opacity: 0.9, depthTest: false })
    );
    snapIndicator.visible = false;
    core.scene.add(snapIndicator);

    let showColliders = false;
    let autoSnap = true;
    let activeTab = 'house';
    let mode = 'select'; // 'select' | 'place' | 'icing-draw' | 'garland-draw'
    let selectedId = null;

    // Active placement config
    const placeConfig = {
      category: 'house',
      type: 'wall',
      color: '#b66b32',
      material: 'glossy',
      rotY: 0,
      params: {
        width: 2.4,
        height: 1.75,
        length: 2.8,
        slope: 1.85,
        pitch: 38,
        thickness: 0.18,
        overhang: 0.34,
        radius: 0.038,
        // Tree defaults (Phase 2)
        treeHeight: 2.8,
        treeWidth: 1.0,
        treeStyle: 'green',
        lightColor: 'warm',
        lightPattern: 'twinkle',
        // Snowball defaults (Phase 2)
        ballRadius: 0.48
      }
    };

    // Live Ghost preview
    let ghostGroup = null;
    let ghostItem = null;
    let ghostValid = true;
    let ghostReason = '';

    // Drawing state (icing & tree garland)
    let isDrawing = false;
    let drawStartWorld = null;
    let drawNormalWorld = null;
    let drawParentId = null;
    let drawPointsWorld = [];
    let drawPreviewMesh = null;

    // Dragging existing selected object state
    let isDraggingItem = false;
    let dragBeforeSnapshot = null;
    let dragMoved = false;
    let dragOriginalItem = null;
    let dragOriginalChildren = null;

    // Camera orbit pointer state
    let isOrbiting = false;
    let isPanning = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    // Raycaster helpers
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Toast helper
    const toastEl = document.getElementById('toast');
    let toastTimer = null;
    function showToast(msg, isWarn) {
      toastEl.textContent = msg;
      toastEl.classList.toggle('warn', !!isWarn);
      toastEl.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastEl.classList.remove('show');
      }, 2400);
    }

    function updateModeChip(text, isError) {
      const el = document.getElementById('mode-status');
      el.textContent = text;
      el.classList.toggle('error', !!isError);
    }

    function getItemById(id) {
      for (let i = 0; i < sceneData.items.length; i++) {
        if (sceneData.items[i].id === id) return sceneData.items[i];
      }
      return null;
    }

    function getDescendants(rootId) {
      const out = [];
      const queue = [rootId];
      const visited = new Set([rootId]);
      while (queue.length > 0) {
        const cur = queue.shift();
        for (let i = 0; i < sceneData.items.length; i++) {
          const it = sceneData.items[i];
          if (it.parentId === cur && !visited.has(it.id)) {
            visited.add(it.id);
            out.push(it);
            queue.push(it.id);
          }
        }
      }
      return out;
    }

    function getItemCountByCategory(cat) {
      let c = 0;
      for (let i = 0; i < sceneData.items.length; i++) {
        if (sceneData.items[i].category === cat) c++;
      }
      return c;
    }

    // ----- Rebuild / Sync Meshes & Colliders -----
    function disposeObject(obj) {
      obj.traverse(function (ch) {
        if (ch.isMesh && ch.geometry) {
          ch.geometry.dispose();
        }
      });
    }

    function rebuildItemMesh(item) {
      if (meshesById[item.id]) {
        itemsGroup.remove(meshesById[item.id]);
        disposeObject(meshesById[item.id]);
      }
      const mesh = Models.buildModel(item);
      meshesById[item.id] = mesh;
      itemsGroup.add(mesh);
      return mesh;
    }

    function rebuildAllMeshes() {
      while (itemsGroup.children.length > 0) {
        const ch = itemsGroup.children[0];
        itemsGroup.remove(ch);
        disposeObject(ch);
      }
      for (const k in meshesById) delete meshesById[k];
      for (let i = 0; i < sceneData.items.length; i++) {
        rebuildItemMesh(sceneData.items[i]);
      }
      rebuildColliderOverlay();
      updateItemCountBadge();
      updateSelectionVisual();
    }

    function rebuildColliderOverlay() {
      while (colliderOverlayGroup.children.length > 0) {
        const ch = colliderOverlayGroup.children[0];
        colliderOverlayGroup.remove(ch);
        disposeObject(ch);
      }
      if (!showColliders) return;
      for (let i = 0; i < sceneData.items.length; i++) {
        const dbg = Collision.createColliderDebugGroup(sceneData.items[i], false);
        colliderOverlayGroup.add(dbg);
      }
      if (ghostItem && ghostGroup && ghostGroup.visible) {
        const gDbg = Collision.createColliderDebugGroup(ghostItem, !ghostValid);
        colliderOverlayGroup.add(gDbg);
      }
    }

    function updateItemCountBadge() {
      const badge = document.getElementById('item-count-badge');
      badge.textContent = sceneData.items.length + ' 件物件';
    }

    function updateSelectionVisual() {
      const item = selectedId ? getItemById(selectedId) : null;
      if (!item || !meshesById[item.id]) {
        selectionRing.visible = false;
        return;
      }
      const box = new THREE.Box3().setFromObject(meshesById[item.id]);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const rad = Math.max(0.28, Math.hypot(size.x, size.z) * 0.56);
      selectionRing.position.set(center.x, Math.max(0.025, box.min.y + 0.02), center.z);
      selectionRing.scale.set(rad / 0.5, rad / 0.5, 1);
      selectionRing.visible = true;
    }

    // ----- History & Storage Wiring -----
    function getSceneSnapshot() {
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
      if (sceneData.environment) {
        core.applyEnvironment(
          sceneData.environment.theme,
          sceneData.environment.timeOfDay,
          sceneData.environment.snowIntensity
        );
        syncEnvironmentUI();
      }
      if (selectedId && !getItemById(selectedId)) {
        selectedId = null;
      }
      rebuildAllMeshes();
      renderInspector();
    }

    const storage = global.SandboxStorage.createHistoryStorage(
      getSceneSnapshot,
      applySceneSnapshot,
      function (st) {
        document.getElementById('btn-undo').disabled = !st.canUndo;
        document.getElementById('btn-redo').disabled = !st.canRedo;
      }
    );

    // ----- Ghost Preview Helpers -----
    const redGhostMat = new THREE.MeshBasicMaterial({
      color: 0xff3b4e,
      transparent: true,
      opacity: 0.56,
      depthWrite: false
    });

    function clearGhost() {
      if (ghostGroup) {
        core.scene.remove(ghostGroup);
        disposeObject(ghostGroup);
        ghostGroup = null;
      }
      ghostItem = null;
      snapIndicator.visible = false;
      if (showColliders) rebuildColliderOverlay();
    }

    function makeGhostCandidate() {
      const p = placeConfig.params;
      const params = {};
      if (placeConfig.type === 'wall') {
        params.width = p.width;
        params.height = p.height;
        params.thickness = p.thickness;
      } else if (placeConfig.type === 'gable') {
        params.width = p.width;
        params.pitch = p.pitch;
        params.thickness = p.thickness;
      } else if (placeConfig.type === 'roof-gable') {
        params.width = p.width;
        params.length = p.length;
        params.pitch = p.pitch;
        params.overhang = p.overhang;
        params.thickness = 0.16;
      } else if (placeConfig.type === 'roof') {
        params.length = p.length;
        params.slope = p.slope;
        params.pitch = p.pitch;
        params.thickness = 0.16;
      } else if (placeConfig.type === 'tree-pine') {
        params.treeHeight = p.treeHeight;
        params.treeWidth = p.treeWidth;
        params.treeStyle = p.treeStyle;
      } else if (placeConfig.type === 'snowball') {
        params.radius = p.ballRadius;
      }

      return {
        id: '__ghost__',
        category: placeConfig.category,
        type: placeConfig.type,
        parentId: null,
        pos: [0, 0, 0],
        rot: [0, placeConfig.rotY, 0],
        scale: [1, 1, 1],
        color: placeConfig.color,
        material: placeConfig.material || 'default',
        params: params
      };
    }

    function buildGhostMesh(item, isValid) {
      if (ghostGroup) {
        core.scene.remove(ghostGroup);
        disposeObject(ghostGroup);
      }
      ghostGroup = Models.buildModel(item);
      ghostGroup.traverse(function (ch) {
        if (ch.isMesh) {
          ch.castShadow = false;
          ch.receiveShadow = false;
          if (!isValid) {
            ch.material = redGhostMat;
          } else {
            if (Array.isArray(ch.material)) {
              ch.material = ch.material.map(function (m) {
                const c = m.clone();
                c.transparent = true;
                c.opacity = 0.72;
                return c;
              });
            } else {
              const c = ch.material.clone();
              c.transparent = true;
              c.opacity = 0.72;
              ch.material = c;
            }
          }
        }
      });
      core.scene.add(ghostGroup);
    }

    // ----- Auto-Snapping Math -----
    function computeWallEndpoints(item) {
      const w = (item.params && item.params.width) || 2.4;
      const yaw = item.rot[1];
      const dx = Math.cos(yaw) * (w * 0.5);
      const dz = -Math.sin(yaw) * (w * 0.5);
      return [
        new THREE.Vector3(item.pos[0] - dx, item.pos[1], item.pos[2] - dz),
        new THREE.Vector3(item.pos[0] + dx, item.pos[1], item.pos[2] + dz)
      ];
    }

    function snapHousePiece(cand, rawGroundPt) {
      snapIndicator.visible = false;
      if (!autoSnap) {
        cand.pos = [rawGroundPt.x, 0, rawGroundPt.z];
        cand.rot = [0, placeConfig.rotY, 0];
        return;
      }

      const walls = sceneData.items.filter(function (it) { return it.type === 'wall'; });
      const snapDist = 0.65;

      // 1. Gable snaps directly to top of a wall!
      if (cand.type === 'gable') {
        let bestWall = null;
        let bestD = 1.6;
        for (let i = 0; i < walls.length; i++) {
          const w = walls[i];
          const d = Math.hypot(rawGroundPt.x - w.pos[0], rawGroundPt.z - w.pos[2]);
          if (d < bestD) {
            bestD = d;
            bestWall = w;
          }
        }
        if (bestWall) {
          const wh = (bestWall.params.height || 1.75) * bestWall.scale[1];
          cand.pos = [bestWall.pos[0], bestWall.pos[1] + wh, bestWall.pos[2]];
          cand.rot = [0, bestWall.rot[1], 0];
          cand.params.width = (bestWall.params.width || 2.4) * bestWall.scale[0];
          snapIndicator.position.set(cand.pos[0], cand.pos[1], cand.pos[2]);
          snapIndicator.visible = true;
          return;
        }
      }

      // 2. Symmetrical Roof-Gable snaps centered on top of walls!
      if (cand.type === 'roof-gable') {
        // Check if cursor is near a cluster of walls; snap to bounding box center & top Y!
        let nearWalls = [];
        for (let i = 0; i < walls.length; i++) {
          const w = walls[i];
          const d = Math.hypot(rawGroundPt.x - w.pos[0], rawGroundPt.z - w.pos[2]);
          if (d < 2.6) nearWalls.push(w);
        }
        if (nearWalls.length >= 2) {
          let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, topY = 0;
          for (let i = 0; i < nearWalls.length; i++) {
            const pts = computeWallEndpoints(nearWalls[i]);
            for (let k = 0; k < 2; k++) {
              minX = Math.min(minX, pts[k].x);
              maxX = Math.max(maxX, pts[k].x);
              minZ = Math.min(minZ, pts[k].z);
              maxZ = Math.max(maxZ, pts[k].z);
            }
            topY = Math.max(topY, nearWalls[i].pos[1] + (nearWalls[i].params.height || 1.75) * nearWalls[i].scale[1]);
          }
          const cx = (minX + maxX) * 0.5;
          const cz = (minZ + maxZ) * 0.5;
          cand.pos = [cx, topY, cz];
          cand.rot = [0, placeConfig.rotY, 0];
          snapIndicator.position.set(cx, topY, cz);
          snapIndicator.visible = true;
          return;
        } else if (nearWalls.length === 1) {
          const w = nearWalls[0];
          const topY = w.pos[1] + (w.params.height || 1.75) * w.scale[1];
          cand.pos = [w.pos[0], topY, w.pos[2]];
          cand.rot = [0, w.rot[1], 0];
          snapIndicator.position.set(cand.pos[0], cand.pos[1], cand.pos[2]);
          snapIndicator.visible = true;
          return;
        }
      }

      // 3. Single roof slab snaps onto top of nearest wall!
      if (cand.type === 'roof') {
        let bestWall = null;
        let bestD = 1.6;
        for (let i = 0; i < walls.length; i++) {
          const w = walls[i];
          const d = Math.hypot(rawGroundPt.x - w.pos[0], rawGroundPt.z - w.pos[2]);
          if (d < bestD) { bestD = d; bestWall = w; }
        }
        if (bestWall) {
          const wh = (bestWall.params.height || 1.75) * bestWall.scale[1];
          cand.pos = [bestWall.pos[0], bestWall.pos[1] + wh, bestWall.pos[2]];
          cand.rot = [0, placeConfig.rotY, 0];
          snapIndicator.position.set(cand.pos[0], cand.pos[1], cand.pos[2]);
          snapIndicator.visible = true;
          return;
        }
      }

      // 4. Wall-to-wall endpoint snapping (corners & straight extensions!)
      if (cand.type === 'wall' && walls.length > 0) {
        const wLen = cand.params.width || 2.4;
        const yaw = placeConfig.rotY;
        const dx = Math.cos(yaw) * (wLen * 0.5);
        const dz = -Math.sin(yaw) * (wLen * 0.5);
        const myEnds = [
          new THREE.Vector3(rawGroundPt.x - dx, 0, rawGroundPt.z - dz),
          new THREE.Vector3(rawGroundPt.x + dx, 0, rawGroundPt.z + dz)
        ];

        let bestShift = null;
        let bestDist = snapDist;
        let bestPt = null;

        for (let i = 0; i < walls.length; i++) {
          const otherEnds = computeWallEndpoints(walls[i]);
          for (let a = 0; a < 2; a++) {
            for (let b = 0; b < 2; b++) {
              const d = Math.hypot(myEnds[a].x - otherEnds[b].x, myEnds[a].z - otherEnds[b].z);
              if (d < bestDist) {
                bestDist = d;
                bestShift = [otherEnds[b].x - myEnds[a].x, otherEnds[b].z - myEnds[a].z];
                bestPt = otherEnds[b];
              }
            }
          }
        }

        if (bestShift) {
          cand.pos = [rawGroundPt.x + bestShift[0], bestPt.y, rawGroundPt.z + bestShift[1]];
          cand.rot = [0, yaw, 0];
          snapIndicator.position.set(bestPt.x, bestPt.y + 0.2, bestPt.z);
          snapIndicator.visible = true;
          return;
        }
      }

      // 5. Fence endpoint snapping (Phase 3)
      if (cand.type === 'prop-fence') {
        const fences = sceneData.items.filter(function (it) { return it.type === 'prop-fence'; });
        const fLen = 1.4;
        const yaw = placeConfig.rotY;
        const dx = Math.cos(yaw) * (fLen * 0.5);
        const dz = -Math.sin(yaw) * (fLen * 0.5);
        const myEnds = [
          new THREE.Vector3(rawGroundPt.x - dx, 0, rawGroundPt.z - dz),
          new THREE.Vector3(rawGroundPt.x + dx, 0, rawGroundPt.z + dz)
        ];
        let bestShift = null, bestDist = 0.55, bestPt = null;
        for (let i = 0; i < fences.length; i++) {
          const fy = fences[i].rot[1];
          const fdx = Math.cos(fy) * (fLen * 0.5) * fences[i].scale[0];
          const fdz = -Math.sin(fy) * (fLen * 0.5) * fences[i].scale[0];
          const oEnds = [
            new THREE.Vector3(fences[i].pos[0] - fdx, 0, fences[i].pos[2] - fdz),
            new THREE.Vector3(fences[i].pos[0] + fdx, 0, fences[i].pos[2] + fdz)
          ];
          for (let a = 0; a < 2; a++) {
            for (let b = 0; b < 2; b++) {
              const d = Math.hypot(myEnds[a].x - oEnds[b].x, myEnds[a].z - oEnds[b].z);
              if (d < bestDist) {
                bestDist = d;
                bestShift = [oEnds[b].x - myEnds[a].x, oEnds[b].z - myEnds[a].z];
                bestPt = oEnds[b];
              }
            }
          }
        }
        if (bestShift) {
          cand.pos = [rawGroundPt.x + bestShift[0], 0, rawGroundPt.z + bestShift[1]];
          cand.rot = [0, yaw, 0];
          snapIndicator.position.set(bestPt.x, 0.35, bestPt.z);
          snapIndicator.visible = true;
          return;
        }
      }

      // Default ground placement (soft 0.2m grid snap when autoSnap is on for house walls)
      if (cand.category === 'house' && autoSnap) {
        cand.pos = [Math.round(rawGroundPt.x * 5) / 5, 0, Math.round(rawGroundPt.z * 5) / 5];
      } else {
        cand.pos = [rawGroundPt.x, 0, rawGroundPt.z];
      }
      cand.rot = [0, placeConfig.rotY, 0];
    }

    // Helper: compute world-space hit normal from raycast intersection
    function getWorldNormal(hit) {
      const n = hit.face ? hit.face.normal.clone() : new THREE.Vector3(0, 1, 0);
      const normalMat = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
      return n.applyMatrix3(normalMat).normalize();
    }

    function getPointerNdc(ev) {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, core.camera);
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
      const ok = raycaster.ray.intersectPlane(groundPlane, pt);
      return ok ? pt : null;
    }

    // Align quaternion so local axis `localAxis` points along `targetNormal`
    function eulerFromNormal(localAxis, targetNormal, extraSpin) {
      const q = new THREE.Quaternion().setFromUnitVectors(localAxis, targetNormal);
      if (extraSpin) {
        const spinQ = new THREE.Quaternion().setFromAxisAngle(targetNormal, extraSpin);
        q.premultiply(spinQ);
      }
      const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
      return [e.x, e.y, e.z];
    }

    // Compute candidate transform for current pointer position in 'place' mode
    function updateGhostAtPointer(ev) {
      getPointerNdc(ev);
      const cand = makeGhostCandidate();
      let validSurface = true;
      let surfaceReason = '';

      // Category-specific placement rules:
      if (cand.category === 'opening') {
        // Doors and windows attach to walls/gables
        const hit = raycastItems(function (it) {
          return it.type === 'wall' || it.type === 'gable';
        });
        if (!hit || Math.abs(hit.normal.y) > 0.45) {
          validSurface = false;
          surfaceReason = '請將門窗移至薑餅牆面上';
          const gp = raycastGround();
          if (gp) cand.pos = [gp.x, 0.7, gp.z];
        } else {
          cand.parentId = hit.itemId;
          const posY = cand.type.startsWith('door') && autoSnap
            ? Math.max(0.55, hit.item.pos[1] + 0.55)
            : hit.point.y;
          cand.pos = [hit.point.x, posY, hit.point.z];
          // Orient +Z outward along wall normal
          const yaw = Math.atan2(hit.normal.x, hit.normal.z);
          cand.rot = [0, yaw, 0];
        }
      } else if (cand.category === 'candy') {
        // Candies attach to house pieces, openings, or ground
        const hit = raycastItems(function (it) {
          return it.category === 'house' || it.category === 'opening';
        });
        if (hit) {
          cand.parentId = hit.itemId;
          cand.pos = [hit.point.x, hit.point.y, hit.point.z];
          if (cand.type === 'candy-cane') {
            // Keep candy canes upright on walls/ground!
            const yaw = Math.abs(hit.normal.y) < 0.5 ? Math.atan2(hit.normal.x, hit.normal.z) : placeConfig.rotY;
            cand.pos = [hit.point.x + hit.normal.x * 0.04, hit.point.y, hit.point.z + hit.normal.z * 0.04];
            cand.rot = [0, yaw + placeConfig.rotY, 0];
          } else {
            cand.rot = eulerFromNormal(new THREE.Vector3(0, 1, 0), hit.normal, placeConfig.rotY);
          }
        } else {
          const gp = raycastGround();
          if (gp) {
            cand.pos = [gp.x, 0, gp.z];
            cand.rot = [0, placeConfig.rotY, 0];
          }
        }
      } else if (cand.type === 'chimney') {
        const hit = raycastItems(function (it) { return it.type === 'roof-gable' || it.type === 'roof'; });
        if (hit) {
          cand.parentId = hit.itemId;
          cand.pos = [hit.point.x, hit.point.y - 0.14, hit.point.z];
          cand.rot = [0, placeConfig.rotY, 0];
        } else {
          const gp = raycastGround();
          if (gp) { cand.pos = [gp.x, 0, gp.z]; cand.rot = [0, placeConfig.rotY, 0]; }
        }
      } else if (cand.category === 'tree-ornament') {
        const hit = raycastItems(function (it) { return it.category === 'tree'; });
        if (!hit) {
          validSurface = false;
          surfaceReason = '請將吊飾移至聖誕樹枝葉上';
          const gp = raycastGround();
          if (gp) cand.pos = [gp.x, 1.2, gp.z];
        } else {
          cand.parentId = hit.itemId;
          const outDir = new THREE.Vector3(hit.point.x - hit.item.pos[0], 0, hit.point.z - hit.item.pos[2]).normalize();
          cand.pos = [hit.point.x + outDir.x * 0.04, hit.point.y, hit.point.z + outDir.z * 0.04];
          cand.rot = [0, Math.atan2(outDir.x, outDir.z) + placeConfig.rotY, 0];
        }
      } else if (cand.category === 'tree-topper') {
        const trees = sceneData.items.filter(function (it) { return it.category === 'tree'; });
        const hit = raycastItems(function (it) { return it.category === 'tree'; });
        let targetTree = hit ? hit.item : null;
        if (!targetTree && trees.length > 0) {
          const gp = raycastGround();
          if (gp) {
            let minD = 2.5;
            for (let i = 0; i < trees.length; i++) {
              const d = Math.hypot(gp.x - trees[i].pos[0], gp.z - trees[i].pos[2]);
              if (d < minD) { minD = d; targetTree = trees[i]; }
            }
          }
        }
        if (!targetTree) {
          validSurface = false;
          surfaceReason = '請先放置一棵聖誕樹，再放上樹頂飾品';
          const gp = raycastGround();
          if (gp) cand.pos = [gp.x, 1.5, gp.z];
        } else {
          const th = ((targetTree.params && targetTree.params.treeHeight) || 2.8) * targetTree.scale[1];
          cand.parentId = targetTree.id;
          cand.pos = [targetTree.pos[0], targetTree.pos[1] + th + 0.02, targetTree.pos[2]];
          cand.rot = [0, placeConfig.rotY, 0];
          snapIndicator.position.set(cand.pos[0], cand.pos[1], cand.pos[2]);
          snapIndicator.visible = true;
        }
      } else if (cand.category === 'snowman') {
        // Stackable snowball: raycast onto existing snowball OR ground!
        const hit = raycastItems(function (it) { return it.category === 'snowman'; });
        const r = (cand.params.radius || 0.48);
        if (hit && hit.item) {
          const baseBall = hit.item;
          const baseR = ((baseBall.params && baseBall.params.radius) || 0.48) * baseBall.scale[1];
          cand.parentId = baseBall.id;
          // Embed nicely by ~24% of smaller radius for natural snowman fusion!
          const embed = 0.28 * Math.min(r, baseR);
          const dir = hit.point.clone().sub(new THREE.Vector3(baseBall.pos[0], baseBall.pos[1] + baseR * 0.94, baseBall.pos[2]));
          if (autoSnap && dir.y > 0.12) {
            // Stack neatly right on top with natural slight embedding
            cand.pos = [baseBall.pos[0], baseBall.pos[1] + baseR * 1.88 - embed, baseBall.pos[2]];
            snapIndicator.position.set(cand.pos[0], cand.pos[1], cand.pos[2]);
            snapIndicator.visible = true;
          } else {
            dir.normalize();
            const centerDist = (baseR + r) * 0.94 - embed;
            const cPos = new THREE.Vector3(baseBall.pos[0], baseBall.pos[1] + baseR * 0.94, baseBall.pos[2]).addScaledVector(dir, centerDist);
            cand.pos = [cPos.x, Math.max(0, cPos.y - r * 0.94), cPos.z];
          }
        } else {
          const gp = raycastGround();
          if (gp) cand.pos = [gp.x, 0, gp.z];
        }
      } else if (cand.category === 'snowman-part') {
        const hit = raycastItems(function (it) { return it.category === 'snowman'; });
        if (!hit || !hit.item) {
          validSurface = false;
          surfaceReason = '請將雪人配件移至雪球表面';
          const gp = raycastGround();
          if (gp) cand.pos = [gp.x, 0.8, gp.z];
        } else {
          const ball = hit.item;
          const br = ((ball.params && ball.params.radius) || 0.48) * ball.scale[1];
          const ballCenter = new THREE.Vector3(ball.pos[0], ball.pos[1] + br * 0.94, ball.pos[2]);
          cand.parentId = ball.id;
          if (cand.type.startsWith('sm-hat')) {
            // Snap hat cleanly to crown of snowball!
            cand.pos = [ballCenter.x, ballCenter.y + br * 0.84, ballCenter.z];
            cand.rot = [0, placeConfig.rotY, 0];
            const s = Math.max(0.65, Math.min(1.45, br / 0.34));
            cand.scale = [s, s, s];
          } else if (cand.type === 'sm-scarf') {
            // Snap scarf neatly around the snowman neck seam (whether clicking head bottom or torso top!)
            const clickedUpper = hit.point.y > ballCenter.y + br * 0.15;
            const neckY = clickedUpper ? (ball.pos[1] + br * 1.68) : (ball.pos[1] + br * 0.14);
            cand.pos = [ballCenter.x, neckY, ballCenter.z];
            cand.rot = [0, placeConfig.rotY, 0];
            const s = Math.max(0.68, Math.min(1.35, br / 0.34));
            cand.scale = [s, s, s];
          } else if (cand.type === 'sm-arm') {
            const outDir = hit.point.clone().sub(ballCenter).normalize();
            cand.pos = [hit.point.x - outDir.x * 0.03, hit.point.y, hit.point.z - outDir.z * 0.03];
            cand.rot = eulerFromNormal(new THREE.Vector3(1, 0, 0), outDir, placeConfig.rotY);
          } else {
            // Eyes, nose, mouth, button: flush on front face normal (+Z outward)
            const outDir = hit.point.clone().sub(ballCenter).normalize();
            cand.pos = [hit.point.x, hit.point.y, hit.point.z];
            cand.rot = eulerFromNormal(new THREE.Vector3(0, 0, 1), outDir, 0);
          }
        }
      } else if (cand.type === 'prop-wreath' || cand.type === 'prop-stocking') {
        // Can hang on wall/door/chimney OR stand on ground!
        const hit = raycastItems(function (it) {
          return it.category === 'house' || it.category === 'opening';
        });
        if (hit && Math.abs(hit.normal.y) < 0.5) {
          cand.parentId = hit.itemId;
          cand.pos = [hit.point.x + hit.normal.x * 0.025, hit.point.y, hit.point.z + hit.normal.z * 0.025];
          cand.rot = [0, Math.atan2(hit.normal.x, hit.normal.z), 0];
        } else {
          const gp = raycastGround();
          if (gp) {
            cand.pos = [gp.x, 0.32, gp.z];
            cand.rot = [0, placeConfig.rotY, 0];
          }
        }
      } else {
        // House walls/gables/roofs, trees, ground props
        const gp = raycastGround();
        if (gp) {
          snapHousePiece(cand, gp);
        }
      }

      const check = validSurface
        ? Collision.checkPlacement(cand, sceneData.items, null)
        : { collides: true, reason: surfaceReason, hitIds: [] };

      ghostItem = cand;
      ghostValid = !check.collides;
      ghostReason = check.reason;

      buildGhostMesh(cand, ghostValid);
      if (showColliders) rebuildColliderOverlay();

      const label = TYPE_LABELS[cand.type] || cand.type;
      if (!ghostValid) {
        updateModeChip('⛔ ' + label + ' — ' + ghostReason, true);
      } else {
        updateModeChip('✨ 放置模式：' + label + '（左鍵放下｜Q/E 旋轉｜Esc 取消）', false);
      }
    }

    // ----- 3D Icing & Garland Drawing -----
    function clearDrawPreview() {
      if (drawPreviewMesh) {
        core.scene.remove(drawPreviewMesh);
        disposeObject(drawPreviewMesh);
        drawPreviewMesh = null;
      }
    }

    function buildDrawPreviewItem() {
      if (drawPointsWorld.length < 2) return null;
      const origin = drawPointsWorld[0];
      const localPts = drawPointsWorld.map(function (p) {
        return [p.x - origin.x, p.y - origin.y, p.z - origin.z];
      });
      if (mode === 'garland-draw') {
        return {
          id: '__draw__',
          category: 'tree-garland',
          type: placeConfig.type,
          parentId: drawParentId,
          pos: [origin.x, origin.y, origin.z],
          rot: [0, 0, 0],
          scale: [1, 1, 1],
          color: placeConfig.color,
          material: 'default',
          params: {
            points: localPts,
            lightColor: placeConfig.params.lightColor || '#ffe082',
            lightPattern: placeConfig.params.lightPattern || 'twinkle'
          }
        };
      }
      return {
        id: '__draw__',
        category: 'icing',
        type: placeConfig.type,
        parentId: drawParentId,
        pos: [origin.x, origin.y, origin.z],
        rot: [0, 0, 0],
        scale: [1, 1, 1],
        color: placeConfig.color,
        material: 'default',
        params: {
          points: localPts,
          radius: placeConfig.params.radius || 0.038,
          normal: drawNormalWorld ? [drawNormalWorld.x, drawNormalWorld.y, drawNormalWorld.z] : [0, 0, 1]
        }
      };
    }

    function updateDrawPreview() {
      clearDrawPreview();
      const previewItem = buildDrawPreviewItem();
      if (!previewItem) return;
      drawPreviewMesh = Models.buildModel(previewItem);
      core.scene.add(drawPreviewMesh);
    }

    // Generate automatic spiral garland points around a tree between two vertical heights!
    function buildTreeSpiralPoints(treeItem, startPt, endPt) {
      const th = ((treeItem.params && treeItem.params.treeHeight) || 2.8) * treeItem.scale[1];
      const tw = ((treeItem.params && treeItem.params.treeWidth) || 1.0) * treeItem.scale[0];
      const baseX = treeItem.pos[0], baseY = treeItem.pos[1], baseZ = treeItem.pos[2];

      const y0 = Math.max(baseY + 0.42, Math.min(baseY + th - 0.25, startPt.y));
      const y1 = Math.max(baseY + 0.42, Math.min(baseY + th - 0.25, endPt.y));
      const a0 = Math.atan2(startPt.z - baseZ, startPt.x - baseX);
      const a1Raw = Math.atan2(endPt.z - baseZ, endPt.x - baseX);
      const turns = Math.max(1.2, Math.abs(y1 - y0) / (th * 0.26));
      const dir = (a1Raw - a0) >= 0 ? 1 : -1;

      const pts = [];
      const steps = Math.max(20, Math.round(turns * 20));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const y = y0 + (y1 - y0) * u;
        const tNorm = Math.max(0, Math.min(1, (y - (baseY + 0.35)) / Math.max(0.5, th - 0.35)));
        const r = (1.12 * tw * (1 - tNorm * 0.84)) + 0.06;
        const ang = a0 + dir * turns * Math.PI * 2 * u;
        pts.push(new THREE.Vector3(baseX + Math.cos(ang) * r, y, baseZ + Math.sin(ang) * r));
      }
      return pts;
    }

    // ----- Cascade Transform for Parent + Descendants -----
    function applyDeltaTransformToItem(item, deltaMatrix) {
      const mat = new THREE.Matrix4().compose(
        new THREE.Vector3(item.pos[0], item.pos[1], item.pos[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(item.rot[0], item.rot[1], item.rot[2], 'XYZ')),
        new THREE.Vector3(item.scale[0], item.scale[1], item.scale[2])
      );
      mat.premultiply(deltaMatrix);
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3();
      mat.decompose(p, q, s);
      const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
      item.pos = [p.x, p.y, p.z];
      item.rot = [e.x, e.y, e.z];
      item.scale = [s.x, s.y, s.z];
    }

    function moveItemAndChildren(item, newPos, newRot) {
      const oldMat = new THREE.Matrix4().compose(
        new THREE.Vector3(item.pos[0], item.pos[1], item.pos[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(item.rot[0], item.rot[1], item.rot[2], 'XYZ')),
        new THREE.Vector3(1, 1, 1)
      );
      const newMat = new THREE.Matrix4().compose(
        new THREE.Vector3(newPos[0], newPos[1], newPos[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(newRot[0], newRot[1], newRot[2], 'XYZ')),
        new THREE.Vector3(1, 1, 1)
      );
      const delta = newMat.clone().multiply(oldMat.clone().invert());

      item.pos = newPos.slice();
      item.rot = newRot.slice();
      rebuildItemMesh(item);

      const children = getDescendants(item.id);
      for (let i = 0; i < children.length; i++) {
        applyDeltaTransformToItem(children[i], delta);
        rebuildItemMesh(children[i]);
      }
    }

    // ----- Pointer Events on Canvas -----
    canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

    canvas.addEventListener('pointerdown', function (ev) {
      canvas.setPointerCapture(ev.pointerId);
      lastMouseX = ev.clientX;
      lastMouseY = ev.clientY;

      // Right button or middle button -> Orbit / Pan
      if (ev.button === 2 || ev.button === 1) {
        if (ev.shiftKey || ev.button === 1) {
          isPanning = true;
        } else {
          isOrbiting = true;
        }
        canvas.classList.add('dragging');
        return;
      }

      if (ev.button !== 0) return;

      // Left button in PLACE mode -> commit item if valid
      if (mode === 'place') {
        updateGhostAtPointer(ev);
        if (!ghostItem) return;
        if (!ghostValid) {
          showToast(ghostReason || '此位置重疊，無法放下', true);
          return;
        }
        const limit = Schema.ITEM_LIMITS[ghostItem.category] || 100;
        if (sceneData.items.length >= Schema.ITEM_LIMITS.total || getItemCountByCategory(ghostItem.category) >= limit) {
          showToast('此類型物件已達數量上限', true);
          return;
        }

        storage.pushCheckpoint(getSceneSnapshot());
        const newItem = Schema.deepClone(ghostItem);
        newItem.id = Schema.generateId(newItem.category);
        sceneData.items.push(newItem);
        rebuildItemMesh(newItem);
        if (showColliders) rebuildColliderOverlay();
        updateItemCountBadge();
        storage.scheduleAutoSave();
        showToast('已放置：' + (TYPE_LABELS[newItem.type] || newItem.type));
        return;
      }

      // Left button in ICING DRAW mode -> start drawing on house surface
      if (mode === 'icing-draw') {
        getPointerNdc(ev);
        const hit = raycastItems(function (it) {
          return it.category === 'house' || it.category === 'opening';
        });
        if (!hit) {
          showToast('請在薑餅屋的牆面、屋頂或門窗上按住拖曳來畫糖霜', true);
          return;
        }
        const r = placeConfig.params.radius || 0.038;
        const startPt = hit.point.clone().addScaledVector(hit.normal, r * 0.65);
        isDrawing = true;
        drawStartWorld = startPt;
        drawNormalWorld = hit.normal.clone();
        drawParentId = hit.itemId;
        drawPointsWorld = [startPt.clone()];
        return;
      }

      // Left button in GARLAND DRAW mode -> start wrapping on a Christmas tree (also resolves hits on tree ornaments!)
      if (mode === 'garland-draw') {
        getPointerNdc(ev);
        const hit = raycastItems(function (it) {
          return it.category === 'tree' || it.category === 'tree-ornament' || it.category === 'tree-topper';
        });
        if (!hit || !hit.item) {
          showToast('請在聖誕樹上按住上下拖曳來繞上燈串或彩帶', true);
          return;
        }
        const treeId = hit.item.category === 'tree' ? hit.item.id : hit.item.parentId;
        if (!treeId || !getItemById(treeId)) {
          showToast('請在聖誕樹上按住上下拖曳來繞上燈串或彩帶', true);
          return;
        }
        isDrawing = true;
        drawStartWorld = hit.point.clone();
        drawParentId = treeId;
        drawPointsWorld = [hit.point.clone()];
        return;
      }

      // Left button in SELECT mode -> select or start dragging
      getPointerNdc(ev);
      const hit = raycastItems(null);
      if (hit && hit.item) {
        selectedId = hit.item.id;
        updateSelectionVisual();
        renderInspector();

        // Start drag move for non-icing/non-garland items
        if (hit.item.category !== 'icing' && hit.item.category !== 'tree-garland') {
          isDraggingItem = true;
          dragMoved = false;
          dragBeforeSnapshot = Schema.deepClone(getSceneSnapshot());
          dragOriginalItem = Schema.deepClone(hit.item);
          dragOriginalChildren = getDescendants(hit.item.id).map(Schema.deepClone);
        }
      } else {
        selectedId = null;
        updateSelectionVisual();
        renderInspector();
      }
    });

    canvas.addEventListener('pointermove', function (ev) {
      const dx = ev.clientX - lastMouseX;
      const dy = ev.clientY - lastMouseY;
      lastMouseX = ev.clientX;
      lastMouseY = ev.clientY;

      if (isOrbiting) {
        core.orbit.theta -= dx * 0.007;
        core.orbit.phi -= dy * 0.007;
        core.orbit.update();
        return;
      }
      if (isPanning) {
        core.orbit.pan(dx, dy);
        return;
      }

      if (mode === 'place') {
        updateGhostAtPointer(ev);
        return;
      }

      if (mode === 'icing-draw' && isDrawing) {
        getPointerNdc(ev);
        const hit = raycastItems(function (it) {
          return it.category === 'house' || it.category === 'opening';
        });
        if (!hit) return;
        const r = placeConfig.params.radius || 0.038;
        const pt = hit.point.clone().addScaledVector(hit.normal, r * 0.65);

        if (placeConfig.type === 'icing-freehand') {
          const last = drawPointsWorld[drawPointsWorld.length - 1];
          if (pt.distanceTo(last) > 0.055 && drawPointsWorld.length < 95) {
            drawPointsWorld.push(pt);
            updateDrawPreview();
          }
        } else {
          // Scallop / Icicle trim: straight drag from start to end (auto-levels gently when near horizontal!)
          if (autoSnap && Math.abs(pt.y - drawStartWorld.y) < 0.16) {
            pt.y = drawStartWorld.y;
          }
          drawPointsWorld = [drawStartWorld.clone(), pt];
          updateDrawPreview();
        }
        return;
      }

      if (mode === 'garland-draw' && isDrawing) {
        getPointerNdc(ev);
        const treeItem = getItemById(drawParentId);
        if (!treeItem) return;
        const hit = raycastItems(function (it) { return it.id === drawParentId; });
        let endPt = hit ? hit.point.clone() : null;
        if (!endPt) {
          // Project ray onto vertical cylinder plane through tree center
          const camDir = new THREE.Vector3();
          core.camera.getWorldDirection(camDir);
          camDir.y = 0;
          camDir.normalize();
          const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.negate(), new THREE.Vector3(treeItem.pos[0], 1, treeItem.pos[2]));
          const pt = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(pl, pt)) endPt = pt;
        }
        if (endPt && endPt.distanceTo(drawStartWorld) > 0.12) {
          drawPointsWorld = buildTreeSpiralPoints(treeItem, drawStartWorld, endPt);
          updateDrawPreview();
        }
        return;
      }

      if (mode === 'select' && isDraggingItem && selectedId) {
        const item = getItemById(selectedId);
        if (!item) return;
        getPointerNdc(ev);

        let targetPos = null;
        let targetRot = item.rot.slice();
        const ignoreIds = new Set([item.id]);
        getDescendants(item.id).forEach(function (d) { ignoreIds.add(d.id); });

        if (item.category === 'opening' || (item.category === 'candy' && item.parentId)) {
          const hit = raycastItems(function (it) { return !ignoreIds.has(it.id) && (it.category === 'house' || it.category === 'opening'); });
          if (hit) {
            item.parentId = hit.itemId;
            targetPos = [hit.point.x, hit.point.y, hit.point.z];
            if (item.category === 'opening') {
              targetRot = [0, Math.atan2(hit.normal.x, hit.normal.z), 0];
            } else if (item.type !== 'candy-cane') {
              targetRot = eulerFromNormal(new THREE.Vector3(0, 1, 0), hit.normal, 0);
            }
          }
        } else if (item.category === 'tree-ornament') {
          const hit = raycastItems(function (it) { return it.category === 'tree'; });
          if (hit) {
            item.parentId = hit.itemId;
            const outDir = new THREE.Vector3(hit.point.x - hit.item.pos[0], 0, hit.point.z - hit.item.pos[2]).normalize();
            targetPos = [hit.point.x + outDir.x * 0.04, hit.point.y, hit.point.z + outDir.z * 0.04];
            targetRot = [0, Math.atan2(outDir.x, outDir.z), 0];
          }
        } else if (item.category === 'snowman-part') {
          const hit = raycastItems(function (it) { return it.category === 'snowman'; });
          if (hit) {
            item.parentId = hit.itemId;
            const br = ((hit.item.params && hit.item.params.radius) || 0.48) * hit.item.scale[1];
            const bc = new THREE.Vector3(hit.item.pos[0], hit.item.pos[1] + br, hit.item.pos[2]);
            const outDir = hit.point.clone().sub(bc).normalize();
            targetPos = [hit.point.x, hit.point.y, hit.point.z];
            if (!item.type.startsWith('sm-hat') && item.type !== 'sm-scarf') {
              targetRot = eulerFromNormal(new THREE.Vector3(0, 0, 1), outDir, 0);
            }
          }
        } else {
          // Drag parallel to horizontal plane at item's current Y
          const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -item.pos[1]);
          const pt = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(dragPlane, pt)) {
            targetPos = [pt.x, item.pos[1], pt.z];
          }
        }

        if (targetPos) {
          const testCand = Schema.deepClone(item);
          testCand.pos = targetPos;
          testCand.rot = targetRot;
          const chk = Collision.checkPlacement(testCand, sceneData.items, ignoreIds);
          if (!chk.collides) {
            moveItemAndChildren(item, targetPos, targetRot);
            dragMoved = true;
            updateSelectionVisual();
            if (showColliders) rebuildColliderOverlay();
            updateModeChip('↔️ 移動中：' + (TYPE_LABELS[item.type] || item.type), false);
          } else {
            updateModeChip('⛔ ' + chk.reason, true);
          }
        }
      }
    });

    function finishPointerInteraction() {
      isOrbiting = false;
      isPanning = false;
      canvas.classList.remove('dragging');

      if (isDrawing) {
        isDrawing = false;
        const newItem = buildDrawPreviewItem();
        clearDrawPreview();
        if (newItem && drawPointsWorld.length >= 2) {
          const len = drawPointsWorld[0].distanceTo(drawPointsWorld[drawPointsWorld.length - 1]);
          if (len > 0.06 || drawPointsWorld.length >= 4) {
            storage.pushCheckpoint(getSceneSnapshot());
            newItem.id = Schema.generateId(newItem.category);
            sceneData.items.push(newItem);
            rebuildItemMesh(newItem);
            if (showColliders) rebuildColliderOverlay();
            updateItemCountBadge();
            storage.scheduleAutoSave();
            showToast('已加上：' + (TYPE_LABELS[newItem.type] || newItem.type));
          }
        }
        drawPointsWorld = [];
      }

      if (isDraggingItem) {
        isDraggingItem = false;
        if (dragMoved && dragBeforeSnapshot) {
          storage.pushCheckpoint(dragBeforeSnapshot);
          storage.scheduleAutoSave();
        }
        dragBeforeSnapshot = null;
        dragOriginalItem = null;
        dragOriginalChildren = null;
        if (mode === 'select') {
          updateModeChip('🖱️ 選取模式 — 點選物件可移動、旋轉、縮放、換色', false);
        }
      }
    }

    canvas.addEventListener('pointerup', finishPointerInteraction);
    canvas.addEventListener('pointercancel', finishPointerInteraction);

    canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      core.orbit.radius *= (1 + ev.deltaY * 0.0011);
      core.orbit.update();
    }, { passive: false });

    // ----- Mode Switching -----
    function setSelectMode() {
      mode = 'select';
      clearGhost();
      clearDrawPreview();
      canvas.classList.remove('mode-place', 'mode-icing');
      document.getElementById('btn-select-mode').classList.add('active');
      updateModeChip('🖱️ 選取模式 — 點選物件可移動、旋轉、縮放、換色', false);
      renderTabContent();
    }

    function setPlaceMode(category, type, defaultColor) {
      mode = 'place';
      clearDrawPreview();
      placeConfig.category = category;
      placeConfig.type = type;
      if (defaultColor) placeConfig.color = defaultColor;
      canvas.classList.add('mode-place');
      canvas.classList.remove('mode-icing');
      document.getElementById('btn-select-mode').classList.remove('active');
      updateModeChip('✨ 放置模式：' + (TYPE_LABELS[type] || type) + '（移動至場景點擊放下）', false);
      renderTabContent();
    }

    function setIcingDrawMode(type) {
      mode = 'icing-draw';
      clearGhost();
      placeConfig.category = 'icing';
      placeConfig.type = type;
      if (!PALETTES.icing.includes(placeConfig.color)) placeConfig.color = '#fffaf4';
      canvas.classList.remove('mode-place');
      canvas.classList.add('mode-icing');
      document.getElementById('btn-select-mode').classList.remove('active');
      const hint = type === 'icing-freehand'
        ? '✍️ 糖霜手繪：在牆面或屋頂上按住左鍵拖曳寫字/畫圖案'
        : '🎀 糖霜花邊：在屋簷或窗框上按住左鍵一拉成花邊';
      updateModeChip(hint, false);
      renderTabContent();
    }

    function setGarlandDrawMode(type) {
      mode = 'garland-draw';
      clearGhost();
      placeConfig.category = 'tree-garland';
      placeConfig.type = type;
      canvas.classList.remove('mode-place');
      canvas.classList.add('mode-icing');
      document.getElementById('btn-select-mode').classList.remove('active');
      updateModeChip('✨ 繞樹拖曳：在聖誕樹上按住左鍵上下拖曳繞上' + (TYPE_LABELS[type] || '裝飾'), false);
      renderTabContent();
    }

    // ----- Selected Item Editing Actions -----
    function rotateSelectedOrGhost(deltaDeg) {
      const rad = THREE.MathUtils.degToRad(deltaDeg);
      if (mode === 'place') {
        placeConfig.rotY = (placeConfig.rotY + rad) % (Math.PI * 2);
        if (ghostItem) {
          ghostItem.rot[1] = placeConfig.rotY;
          const chk = Collision.checkPlacement(ghostItem, sceneData.items, null);
          ghostValid = !chk.collides;
          ghostReason = chk.reason;
          buildGhostMesh(ghostItem, ghostValid);
          if (showColliders) rebuildColliderOverlay();
        }
        return;
      }
      if (!selectedId) return;
      const item = getItemById(selectedId);
      if (!item) return;
      const before = Schema.deepClone(getSceneSnapshot());
      const newRot = [item.rot[0], item.rot[1] + rad, item.rot[2]];
      const ignoreIds = new Set([item.id]);
      getDescendants(item.id).forEach(function (d) { ignoreIds.add(d.id); });
      const testCand = Schema.deepClone(item);
      testCand.rot = newRot;
      const chk = Collision.checkPlacement(testCand, sceneData.items, ignoreIds);
      if (chk.collides) {
        showToast('旋轉後會與其他物件重疊', true);
        return;
      }
      storage.pushCheckpoint(before);
      moveItemAndChildren(item, item.pos, newRot);
      updateSelectionVisual();
      if (showColliders) rebuildColliderOverlay();
      storage.scheduleAutoSave();
    }

    function deleteSelected() {
      if (!selectedId) return;
      const item = getItemById(selectedId);
      if (!item) return;
      const desc = getDescendants(item.id);
      const removeIds = new Set([item.id]);
      desc.forEach(function (d) { removeIds.add(d.id); });

      storage.pushCheckpoint(getSceneSnapshot());
      sceneData.items = sceneData.items.filter(function (it) { return !removeIds.has(it.id); });
      selectedId = null;
      rebuildAllMeshes();
      renderInspector();
      storage.scheduleAutoSave();

      if (desc.length > 0) {
        showToast('已移除「' + (TYPE_LABELS[item.type] || item.type) + '」與 ' + desc.length + ' 個附著裝飾（可復原）');
      } else {
        showToast('已移除「' + (TYPE_LABELS[item.type] || item.type) + '」');
      }
    }

    function updateSelectedColor(hex) {
      if (!selectedId) return;
      const item = getItemById(selectedId);
      if (!item) return;
      storage.pushCheckpoint(getSceneSnapshot());
      item.color = hex;
      rebuildItemMesh(item);
      renderInspector();
      storage.scheduleAutoSave();
    }

    function updateSelectedMaterial(matName) {
      if (!selectedId) return;
      const item = getItemById(selectedId);
      if (!item) return;
      storage.pushCheckpoint(getSceneSnapshot());
      item.material = matName;
      rebuildItemMesh(item);
      renderInspector();
      storage.scheduleAutoSave();
    }

    function updateSelectedScale(val) {
      if (!selectedId) return;
      const item = getItemById(selectedId);
      if (!item) return;
      const lim = SCALE_LIMITS[item.category] || { min: 0.65, max: 1.5 };
      const s = Math.max(lim.min, Math.min(lim.max, val));
      const ignoreIds = new Set([item.id]);
      getDescendants(item.id).forEach(function (d) { ignoreIds.add(d.id); });
      const testCand = Schema.deepClone(item);
      testCand.scale = [s, s, s];
      const chk = Collision.checkPlacement(testCand, sceneData.items, ignoreIds);
      if (chk.collides) {
        showToast('縮放後會與周圍物件重疊', true);
        return false;
      }
      item.scale = [s, s, s];
      rebuildItemMesh(item);
      updateSelectionVisual();
      if (showColliders) rebuildColliderOverlay();
      storage.scheduleAutoSave();
      return true;
    }

    // ----- Starter House Preset -----
    function spawnStarterHouse() {
      const starterItems = Models.createStarterHouseItems(0, 0);
      // Check if center is occupied
      let blocked = false;
      for (let i = 0; i < starterItems.length; i++) {
        if (starterItems[i].category === 'house') {
          const chk = Collision.checkPlacement(starterItems[i], sceneData.items, null);
          if (chk.collides) { blocked = true; break; }
        }
      }
      if (blocked) {
        showToast('雪地中央已有物件，請先移開或清空再叫出薑餅小屋', true);
        return;
      }
      storage.pushCheckpoint(getSceneSnapshot());
      for (let i = 0; i < starterItems.length; i++) {
        sceneData.items.push(starterItems[i]);
      }
      rebuildAllMeshes();
      storage.scheduleAutoSave();
      core.orbit.setState({ target: [0, 1.35, 0], radius: 9.8, theta: 0.52, phi: 1.12 });
      showToast('🏠 已生成可自由拆改的經典薑餅小屋！');
    }

    // ----- Photo Snapshot -----
    function takePhotoSnapshot() {
      const prevColliders = colliderOverlayGroup.visible;
      const prevRing = selectionRing.visible;
      const prevSnap = snapIndicator.visible;
      const prevGrid = core.gridHelper.visible;
      const prevGhost = ghostGroup ? ghostGroup.visible : false;

      colliderOverlayGroup.visible = false;
      selectionRing.visible = false;
      snapIndicator.visible = false;
      core.gridHelper.visible = false;
      if (ghostGroup) ghostGroup.visible = false;

      core.renderer.render(core.scene, core.camera);

      // Composite clean photo with festive subtle corner caption
      const src = core.renderer.domElement;
      const outC = document.createElement('canvas');
      outC.width = src.width;
      outC.height = src.height;
      const ctx = outC.getContext('2d');
      ctx.drawImage(src, 0, 0);

      // Subtle warm vignette + corner watermark
      const grad = ctx.createRadialGradient(outC.width * 0.5, outC.height * 0.5, outC.width * 0.35, outC.width * 0.5, outC.height * 0.5, outC.width * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(15,8,12,0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outC.width, outC.height);

      ctx.font = '600 ' + Math.max(18, Math.round(outC.width * 0.016)) + 'px "Microsoft JhengHei", sans-serif';
      ctx.fillStyle = 'rgba(255, 246, 232, 0.85)';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8;
      ctx.textAlign = 'right';
      ctx.fillText('🎄 聖誕自由創造沙盒 2026', outC.width - 28, outC.height - 24);

      // Restore visibility
      colliderOverlayGroup.visible = prevColliders;
      selectionRing.visible = prevRing;
      snapIndicator.visible = prevSnap;
      core.gridHelper.visible = prevGrid;
      if (ghostGroup) ghostGroup.visible = prevGhost;

      // Flash feedback + download PNG
      const flash = document.getElementById('flash-overlay');
      flash.style.opacity = '0.75';
      setTimeout(function () { flash.style.opacity = '0'; }, 90);

      const url = outC.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'christmas-sandbox-photo-' + Date.now() + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('📷 已拍下聖誕場景並存成 PNG 圖檔！');
    }

    // ----- Dynamic Tabs & Craft Catalog UI -----
    function getAvailableTabs() {
      const tabs = [
        { id: 'house', icon: '🏠', label: '拼屋' },
        { id: 'opening', icon: '🚪', label: '門窗' },
        { id: 'icing', icon: '🧁', label: '糖霜' },
        { id: 'candy', icon: '🍬', label: '糖果' }
      ];
      if (Models.hasModel('tree-pine')) {
        tabs.push({ id: 'tree', icon: '🎄', label: '聖誕樹' });
      }
      if (Models.hasModel('snowball')) {
        tabs.push({ id: 'snowman', icon: '⛄', label: '雪人' });
      }
      if (Models.hasModel('prop-gift')) {
        tabs.push({ id: 'props', icon: '🎁', label: '道具' });
        tabs.push({ id: 'mood', icon: '✨', label: '氛圍' });
      }
      return tabs;
    }

    function renderTabs() {
      const bar = document.getElementById('tab-bar');
      const tabs = getAvailableTabs();
      bar.innerHTML = '';
      tabs.forEach(function (t) {
        const btn = document.createElement('button');
        btn.className = 'tab-btn' + (activeTab === t.id ? ' active' : '');
        btn.innerHTML = '<span class="tab-ico">' + t.icon + '</span><span>' + t.label + '</span>';
        btn.addEventListener('click', function () {
          activeTab = t.id;
          renderTabs();
          renderTabContent();
        });
        bar.appendChild(btn);
      });
    }

    function makeItemCard(icon, title, desc, isActive, onClick) {
      const btn = document.createElement('button');
      btn.className = 'item-card' + (isActive ? ' active' : '');
      btn.innerHTML = '<div class="card-top"><span>' + icon + '</span><span>' + title + '</span></div>' +
        '<div class="card-desc">' + desc + '</div>';
      btn.addEventListener('click', onClick);
      return btn;
    }

    function makeSlider(label, value, min, max, step, unit, onChange) {
      const wrap = document.createElement('div');
      wrap.className = 'slider-row';
      const head = document.createElement('div');
      head.className = 'slider-head';
      const strong = document.createElement('strong');
      strong.textContent = Number(value).toFixed(step < 0.1 ? 2 : (step < 1 ? 1 : 0)) + (unit || '');
      head.innerHTML = '<span>' + label + '</span>';
      head.appendChild(strong);

      const input = document.createElement('input');
      input.type = 'range';
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = value;
      input.addEventListener('input', function () {
        const v = parseFloat(input.value);
        strong.textContent = v.toFixed(step < 0.1 ? 2 : (step < 1 ? 1 : 0)) + (unit || '');
        onChange(v);
      });

      wrap.appendChild(head);
      wrap.appendChild(input);
      return wrap;
    }

    function makeColorSwatches(colors, currentHex, onPick) {
      const row = document.createElement('div');
      row.className = 'swatch-row';
      colors.forEach(function (hex) {
        const b = document.createElement('button');
        b.className = 'swatch' + (currentHex && currentHex.toLowerCase() === hex.toLowerCase() ? ' active' : '');
        b.style.background = hex;
        b.title = hex;
        b.setAttribute('aria-label', '顏色 ' + hex);
        b.addEventListener('click', function () {
          onPick(hex);
          row.querySelectorAll('.swatch').forEach(function (s) { s.classList.remove('active'); });
          b.classList.add('active');
        });
        row.appendChild(b);
      });
      return row;
    }

    function renderTabContent() {
      const el = document.getElementById('tab-content');
      el.innerHTML = '';

      if (activeTab === 'house') {
        const starterBtn = document.createElement('button');
        starterBtn.className = 'primary quick-action-btn';
        starterBtn.textContent = '🏠 一鍵叫出現成薑餅小屋（可自由改）';
        starterBtn.addEventListener('click', spawnStarterHouse);
        el.appendChild(starterBtn);

        const title = document.createElement('div');
        title.className = 'section-title';
        title.textContent = '薑餅片組裝（自動吸附）';
        el.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'item-grid';
        const houseCards = [
          ['🧱', '薑餅牆片', '端點自動對齊轉角', 'wall', '#b66b32'],
          ['🔺', '三角山牆', '自動吸附於牆頂端', 'gable', '#b66b32'],
          ['⛺', '雙坡斜屋頂', '自動跨牆覆蓋', 'roof-gable', '#a35a26'],
          ['📐', '單坡屋頂片', '自由拼接斜屋頂', 'roof', '#a35a26'],
          ['🧱', '薑餅煙囪', '可放屋頂或雪地', 'chimney', '#9d5526']
        ];
        houseCards.forEach(function (c) {
          grid.appendChild(makeItemCard(c[0], c[1], c[2], mode === 'place' && placeConfig.type === c[3], function () {
            setPlaceMode('house', c[3], c[4]);
          }));
        });
        el.appendChild(grid);

        const box = document.createElement('div');
        box.className = 'control-box';

        const snapLabel = document.createElement('label');
        snapLabel.className = 'checkbox-row';
        snapLabel.innerHTML = '<span>🧲 自動吸附對齊牆角與屋頂</span>';
        const snapCb = document.createElement('input');
        snapCb.type = 'checkbox';
        snapCb.checked = autoSnap;
        snapCb.addEventListener('change', function () { autoSnap = snapCb.checked; });
        snapLabel.appendChild(snapCb);
        box.appendChild(snapLabel);

        box.appendChild(makeSlider('寬度', placeConfig.params.width, 1.2, 4.0, 0.1, ' m', function (v) { placeConfig.params.width = v; }));
        box.appendChild(makeSlider('牆面高度', placeConfig.params.height, 1.2, 3.0, 0.05, ' m', function (v) { placeConfig.params.height = v; }));
        box.appendChild(makeSlider('屋頂長度', placeConfig.params.length, 1.4, 4.2, 0.1, ' m', function (v) { placeConfig.params.length = v; }));
        box.appendChild(makeSlider('屋頂斜度', placeConfig.params.pitch, 20, 55, 1, '°', function (v) { placeConfig.params.pitch = v; }));

        const cTitle = document.createElement('div');
        cTitle.className = 'slider-head';
        cTitle.innerHTML = '<span>薑餅烘烤深淺</span>';
        box.appendChild(cTitle);
        box.appendChild(makeColorSwatches(PALETTES.gingerbread, placeConfig.color, function (hex) { placeConfig.color = hex; }));
        el.appendChild(box);
      } else if (activeTab === 'opening') {
        const title = document.createElement('div');
        title.className = 'section-title';
        title.textContent = '開門與開窗（貼於牆面）';
        el.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'item-grid';
        const items = [
          ['🚪', '拱形大門', '糖霜拱框＋暖光圓窗', 'door-arch', '#7c3f21'],
          ['🚪', '雙開大門', '紅木雙扇節慶大門', 'door-double', '#8c2d2d'],
          ['🪟', '方格暖光窗', '經典十字窗格＋窗台', 'window-square', '#fffaf4'],
          ['🪟', '拱形暖光窗', '童話圓拱窗框', 'window-arch', '#fffaf4'],
          ['⭕', '圓形閣樓窗', '適合山牆閣樓', 'window-round', '#fffaf4']
        ];
        items.forEach(function (c) {
          grid.appendChild(makeItemCard(c[0], c[1], c[2], mode === 'place' && placeConfig.type === c[3], function () {
            setPlaceMode('opening', c[3], c[4]);
          }));
        });
        el.appendChild(grid);

        const box = document.createElement('div');
        box.className = 'control-box';
        const ct = document.createElement('div');
        ct.className = 'slider-head';
        ct.innerHTML = '<span>門板 / 窗框顏色</span>';
        box.appendChild(ct);
        const pal = placeConfig.type.startsWith('door') ? PALETTES.door : PALETTES.icing;
        box.appendChild(makeColorSwatches(pal, placeConfig.color, function (hex) { placeConfig.color = hex; }));
        el.appendChild(box);
      } else if (activeTab === 'icing') {
        const title = document.createElement('div');
        title.className = 'section-title';
        title.textContent = '立體擠花糖霜';
        el.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'item-grid';
        grid.appendChild(makeItemCard('✍️', '自由手繪', '按住拖曳寫名字或畫圖案', mode === 'icing-draw' && placeConfig.type === 'icing-freehand', function () {
          setIcingDrawMode('icing-freehand');
        }));
        grid.appendChild(makeItemCard('🎀', '波浪花邊', '沿屋簷或窗框一拉成花邊', mode === 'icing-draw' && placeConfig.type === 'icing-scallop', function () {
          setIcingDrawMode('icing-scallop');
        }));
        grid.appendChild(makeItemCard('❄️', '垂滴冰柱', '沿屋簷一拉形成垂滴糖霜', mode === 'icing-draw' && placeConfig.type === 'icing-icicle', function () {
          setIcingDrawMode('icing-icicle');
        }));
        el.appendChild(grid);

        const box = document.createElement('div');
        box.className = 'control-box';
        box.appendChild(makeSlider('糖霜粗細', placeConfig.params.radius, 0.02, 0.075, 0.005, ' m', function (v) { placeConfig.params.radius = v; }));
        const ct = document.createElement('div');
        ct.className = 'slider-head';
        ct.innerHTML = '<span>糖霜口味色彩</span>';
        box.appendChild(ct);
        box.appendChild(makeColorSwatches(PALETTES.icing, placeConfig.color, function (hex) { placeConfig.color = hex; }));
        el.appendChild(box);
      } else if (activeTab === 'candy') {
        const title = document.createElement('div');
        title.className = 'section-title';
        title.textContent = '糖果裝飾（可貼牆/屋頂/地面）';
        el.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'item-grid';
        const candies = [
          ['🍬', '糖粒軟糖', '半透明微晶糖粒質感', 'candy-gumdrop', '#e63946'],
          ['🍥', '螺旋薄荷糖', '紅白/綠白亮面圓糖', 'candy-peppermint', '#d92638'],
          ['🦯', '條紋拐杖糖', '立體彎曲紅白拐杖', 'candy-cane', '#d92638'],
          ['⚪', '珠光糖珠', '圓潤光澤糖豆點綴', 'candy-pearl', '#ffd166'],
          ['🟢', '繽紛彩糖豆', '扁圓巧克力彩糖豆', 'candy-button', '#2a9d8f'],
          ['🧇', '威化餅乾瓦', '格紋餅乾屋瓦片', 'candy-wafer', '#d99b52']
        ];
        candies.forEach(function (c) {
          grid.appendChild(makeItemCard(c[0], c[1], c[2], mode === 'place' && placeConfig.type === c[3], function () {
            setPlaceMode('candy', c[3], c[4]);
          }));
        });
        el.appendChild(grid);

        const box = document.createElement('div');
        box.className = 'control-box';
        const ct = document.createElement('div');
        ct.className = 'slider-head';
        ct.innerHTML = '<span>糖果色彩</span>';
        box.appendChild(ct);
        box.appendChild(makeColorSwatches(PALETTES.candy, placeConfig.color, function (hex) { placeConfig.color = hex; }));
        el.appendChild(box);
      } else if (activeTab === 'tree') {
        // Phase 2: Christmas Tree tab
        const t1 = document.createElement('div');
        t1.className = 'section-title';
        t1.textContent = '1. 放置光禿聖誕樹';
        el.appendChild(t1);

        const gridBase = document.createElement('div');
        gridBase.className = 'item-grid';
        gridBase.appendChild(makeItemCard('🌲', '深綠松樹', '層次針葉＋微積雪', mode === 'place' && placeConfig.type === 'tree-pine' && placeConfig.params.treeStyle === 'green', function () {
          placeConfig.params.treeStyle = 'green';
          setPlaceMode('tree', 'tree-pine', '#1b4d2e');
        }));
        gridBase.appendChild(makeItemCard('❄️', '雪白松樹', '厚雪覆蓋銀白松樹', mode === 'place' && placeConfig.type === 'tree-pine' && placeConfig.params.treeStyle === 'snowy', function () {
          placeConfig.params.treeStyle = 'snowy';
          setPlaceMode('tree', 'tree-pine', '#d8e8e5');
        }));
        el.appendChild(gridBase);

        const treeBox = document.createElement('div');
        treeBox.className = 'control-box';
        treeBox.appendChild(makeSlider('樹的高度', placeConfig.params.treeHeight, 1.8, 4.4, 0.1, ' m', function (v) { placeConfig.params.treeHeight = v; }));
        treeBox.appendChild(makeSlider('樹身胖瘦', placeConfig.params.treeWidth, 0.7, 1.45, 0.05, 'x', function (v) { placeConfig.params.treeWidth = v; }));
        el.appendChild(treeBox);

        const t2 = document.createElement('div');
        t2.className = 'section-title';
        t2.textContent = '2. 掛樹飾品與樹頂';
        el.appendChild(t2);

        const gridOrn = document.createElement('div');
        gridOrn.className = 'item-grid';
        const orns = [
          ['🔴', '聖誕彩球', '4 種材質自由切換', 'tree-ornament', 'orn-bauble', '#d92638'],
          ['🔔', '金色鈴鐺', '立體響鈴吊飾', 'tree-ornament', 'orn-bell', '#f0be4a'],
          ['🍪', '薑餅人', '微笑糖霜小薑餅人', 'tree-ornament', 'orn-gingerbread', '#b66b32'],
          ['🦯', '拐杖糖飾', '迷你條紋拐杖糖', 'tree-ornament', 'orn-cane', '#d92638'],
          ['🎀', '蝴蝶結', '節慶緞帶蝴蝶結', 'tree-ornament', 'orn-bow', '#e63946'],
          ['⭐', '樹頂星星', '自動吸附至樹頂發光', 'tree-topper', 'topper-star', '#ffd166'],
          ['👼', '樹頂天使', '金色光環立體天使', 'tree-topper', 'topper-angel', '#fff6e5']
        ];
        orns.forEach(function (c) {
          gridOrn.appendChild(makeItemCard(c[0], c[1], c[2], mode === 'place' && placeConfig.type === c[4], function () {
            setPlaceMode(c[3], c[4], c[5]);
          }));
        });
        el.appendChild(gridOrn);

        const ornBox = document.createElement('div');
        ornBox.className = 'control-box';
        const mHead = document.createElement('div');
        mHead.className = 'slider-head';
        mHead.innerHTML = '<span>飾品材質</span>';
        ornBox.appendChild(mHead);

        const matRow = document.createElement('div');
        matRow.className = 'pill-row';
        [['glossy', '亮面'], ['matte', '霧面'], ['metallic', '金屬'], ['glass', '玻璃']].forEach(function (m) {
          const b = document.createElement('button');
          b.textContent = m[1];
          if (placeConfig.material === m[0]) b.classList.add('active');
          b.addEventListener('click', function () {
            placeConfig.material = m[0];
            renderTabContent();
          });
          matRow.appendChild(b);
        });
        ornBox.appendChild(matRow);
        ornBox.appendChild(makeColorSwatches(PALETTES.ornament, placeConfig.color, function (hex) { placeConfig.color = hex; }));
        el.appendChild(ornBox);

        const t3 = document.createElement('div');
        t3.className = 'section-title';
        t3.textContent = '3. 沿樹拖曳繞上燈串與彩帶';
        el.appendChild(t3);

        const gridGar = document.createElement('div');
        gridGar.className = 'item-grid';
        gridGar.appendChild(makeItemCard('💡', '發光燈串', '沿樹上下拖曳螺旋纏繞', mode === 'garland-draw' && placeConfig.type === 'garland-lights', function () {
          setGarlandDrawMode('garland-lights');
        }));
        gridGar.appendChild(makeItemCard('🎗️', '繞樹彩帶', '沿樹拖曳纏繞節慶緞帶', mode === 'garland-draw' && placeConfig.type === 'garland-ribbon', function () {
          setGarlandDrawMode('garland-ribbon');
        }));
        el.appendChild(gridGar);

        const lightBox = document.createElement('div');
        lightBox.className = 'control-box';
        const lh = document.createElement('div');
        lh.className = 'slider-head';
        lh.innerHTML = '<span>燈串顏色與閃爍方式</span>';
        lightBox.appendChild(lh);

        const lColRow = document.createElement('div');
        lColRow.className = 'pill-row';
        [['warm', '暖白'], ['multicolor', '七彩'], ['ice', '冰藍'], ['rose', '粉金']].forEach(function (lc) {
          const b = document.createElement('button');
          b.textContent = lc[1];
          if (placeConfig.params.lightColor === lc[0]) b.classList.add('active');
          b.addEventListener('click', function () {
            placeConfig.params.lightColor = lc[0];
            renderTabContent();
          });
          lColRow.appendChild(b);
        });
        lightBox.appendChild(lColRow);

        const lPatRow = document.createElement('div');
        lPatRow.className = 'pill-row';
        [['steady', '恆亮'], ['breathe', '呼吸'], ['twinkle', '閃爍'], ['chase', '追逐']].forEach(function (lp) {
          const b = document.createElement('button');
          b.textContent = lp[1];
          if (placeConfig.params.lightPattern === lp[0]) b.classList.add('active');
          b.addEventListener('click', function () {
            placeConfig.params.lightPattern = lp[0];
            renderTabContent();
          });
          lPatRow.appendChild(b);
        });
        lightBox.appendChild(lPatRow);
        el.appendChild(lightBox);
      } else if (activeTab === 'snowman') {
        // Phase 2: Snowman tab
        const t1 = document.createElement('div');
        t1.className = 'section-title';
        t1.textContent = '1. 滾雪球自由堆疊（可微嵌合）';
        el.appendChild(t1);

        const gridBall = document.createElement('div');
        gridBall.className = 'item-grid';
        gridBall.appendChild(makeItemCard('⚪', '大雪球', '底座雪球 (R=0.52m)', mode === 'place' && placeConfig.type === 'snowball' && placeConfig.params.ballRadius >= 0.48, function () {
          placeConfig.params.ballRadius = 0.52;
          setPlaceMode('snowman', 'snowball', '#f7faff');
        }));
        gridBall.appendChild(makeItemCard('⚪', '中雪球', '身體雪球 (R=0.39m)', mode === 'place' && placeConfig.type === 'snowball' && placeConfig.params.ballRadius < 0.48 && placeConfig.params.ballRadius >= 0.34, function () {
          placeConfig.params.ballRadius = 0.39;
          setPlaceMode('snowman', 'snowball', '#f7faff');
        }));
        gridBall.appendChild(makeItemCard('⚪', '小雪球', '雪人頭部 (R=0.29m)', mode === 'place' && placeConfig.type === 'snowball' && placeConfig.params.ballRadius < 0.34, function () {
          placeConfig.params.ballRadius = 0.29;
          setPlaceMode('snowman', 'snowball', '#f7faff');
        }));
        el.appendChild(gridBall);

        const ballBox = document.createElement('div');
        ballBox.className = 'control-box';
        ballBox.appendChild(makeSlider('自訂雪球半徑', placeConfig.params.ballRadius, 0.2, 0.65, 0.02, ' m', function (v) { placeConfig.params.ballRadius = v; }));
        el.appendChild(ballBox);

        const t2 = document.createElement('div');
        t2.className = 'section-title';
        t2.textContent = '2. 雪人五官與穿搭配件';
        el.appendChild(t2);

        const gridPart = document.createElement('div');
        gridPart.className = 'item-grid';
        const parts = [
          ['👀', '煤炭眼睛', '雙眼貼附頭部雪球', 'sm-eyes', '#232328'],
          ['🥕', '紅蘿蔔鼻', '立體橘紅胡蘿蔔', 'sm-nose', '#f26419'],
          ['😊', '微笑嘴巴', '煤炭圓點微笑弧線', 'sm-mouth', '#232328'],
          ['⚫', '胸前鈕扣', '圓潤鈕扣（可換色）', 'sm-button', '#232328'],
          ['🧣', '針織圍巾', '環繞頸部＋垂墜尾端', 'sm-scarf', '#c62828'],
          ['🎩', '紳士高禮帽', '黑帽配紅帶與冬青葉', 'sm-hat-top', '#22242a'],
          ['🧶', '毛球毛線帽', '保暖條紋針織毛帽', 'sm-hat-beanie', '#c62828'],
          ['🎅', '聖誕紅帽', '經典紅白絨球帽', 'sm-hat-santa', '#d62828'],
          ['🌿', '樹枝手臂', '分叉枯木手臂', 'sm-arm', '#6b4226']
        ];
        parts.forEach(function (p) {
          gridPart.appendChild(makeItemCard(p[0], p[1], p[2], mode === 'place' && placeConfig.type === p[3], function () {
            setPlaceMode('snowman-part', p[3], p[4]);
          }));
        });
        el.appendChild(gridPart);

        const scBox = document.createElement('div');
        scBox.className = 'control-box';
        const scTitle = document.createElement('div');
        scTitle.className = 'slider-head';
        scTitle.innerHTML = '<span>圍巾 / 帽子 / 鈕扣色票</span>';
        scBox.appendChild(scTitle);
        scBox.appendChild(makeColorSwatches(PALETTES.scarf, placeConfig.color, function (hex) { placeConfig.color = hex; }));
        el.appendChild(scBox);
      } else if (activeTab === 'props') {
        // Phase 3: Yard Props tab
        const title = document.createElement('div');
        title.className = 'section-title';
        title.textContent = '庭院周邊道具（自由擺放）';
        el.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'item-grid';
        const props = [
          ['🎁', '禮物盒', '十字緞帶與蝴蝶結', 'prop-gift', '#c62828'],
          ['🏮', '復古路燈', '夜晚自動亮起暖光', 'prop-lamp', '#24292f'],
          ['🦌', '馴鹿麋鹿', '立體鹿角與小紅鼻', 'prop-reindeer', '#8c532c'],
          ['🛷', '聖誕雪橇', '金屬彎橇與紅金車身', 'prop-sleigh', '#b8252a'],
          ['🎅', '聖誕老人', '紅袍白鬚與禮物袋', 'prop-santa', '#c92a2a'],
          ['🌲', '小松樹', '小巧積雪常青松樹', 'prop-minipine', '#1e5936'],
          ['🪵', '積雪木柵欄', '端點自動吸附成排', 'prop-fence', '#7c4c2b'],
          ['🌿', '聖誕花圈', '可掛門牆或立於庭院', 'prop-wreath', '#1e5b34'],
          ['🧦', '聖誕襪', '可掛牆面與煙囪旁', 'prop-stocking', '#d62828'],
          ['🚂', '蒸氣小火車', '火車頭與禮物車廂', 'prop-train', '#c92a2a']
        ];
        props.forEach(function (p) {
          grid.appendChild(makeItemCard(p[0], p[1], p[2], mode === 'place' && placeConfig.type === p[3], function () {
            setPlaceMode('prop', p[3], p[4]);
          }));
        });
        el.appendChild(grid);

        const pBox = document.createElement('div');
        pBox.className = 'control-box';
        const pt = document.createElement('div');
        pt.className = 'slider-head';
        pt.innerHTML = '<span>道具主色</span>';
        pBox.appendChild(pt);
        pBox.appendChild(makeColorSwatches(PALETTES.prop, placeConfig.color, function (hex) { placeConfig.color = hex; }));
        el.appendChild(pBox);
      } else if (activeTab === 'mood') {
        // Phase 3: Theme, Day/Night, Snowfall, Photo tab
        const t1 = document.createElement('div');
        t1.className = 'section-title';
        t1.textContent = '整體氛圍色調';
        el.appendChild(t1);

        const themeBox = document.createElement('div');
        themeBox.className = 'control-box';
        const themeRow = document.createElement('div');
        themeRow.className = 'pill-row';
        [['warm-gold', '✨ 暖金'], ['colorful', '🎨 繽紛'], ['frosty', '❄️ 冰雪']].forEach(function (th) {
          const b = document.createElement('button');
          b.textContent = th[1];
          if (core.envState.theme === th[0]) b.classList.add('active');
          b.addEventListener('click', function () {
            core.applyEnvironment(th[0], core.envState.timeOfDay, core.envState.snowIntensity);
            syncEnvironmentUI();
            storage.scheduleAutoSave();
            renderTabContent();
          });
          themeRow.appendChild(b);
        });
        themeBox.appendChild(themeRow);

        const dnTitle = document.createElement('div');
        dnTitle.className = 'slider-head';
        dnTitle.innerHTML = '<span>日夜光影</span>';
        themeBox.appendChild(dnTitle);

        const dnRow = document.createElement('div');
        dnRow.className = 'pill-row';
        [['day', '☀️ 晴朗冬日'], ['night', '🌙 溫馨聖誕夜']].forEach(function (dn) {
          const b = document.createElement('button');
          b.textContent = dn[1];
          if (core.envState.timeOfDay === dn[0]) b.classList.add('active');
          b.addEventListener('click', function () {
            core.applyEnvironment(core.envState.theme, dn[0], core.envState.snowIntensity);
            syncEnvironmentUI();
            storage.scheduleAutoSave();
            renderTabContent();
          });
          dnRow.appendChild(b);
        });
        themeBox.appendChild(dnRow);

        const snowNames = ['無飄雪', '微雪紛飛', '中雪飄落', '暴風大雪'];
        themeBox.appendChild(makeSlider('飄雪強度（' + snowNames[Math.round(core.envState.snowIntensity)] + '）', core.envState.snowIntensity, 0, 3, 1, '', function (v) {
          core.applyEnvironment(core.envState.theme, core.envState.timeOfDay, v);
          storage.scheduleAutoSave();
          renderTabContent();
        }));
        el.appendChild(themeBox);

        const t2 = document.createElement('div');
        t2.className = 'section-title';
        t2.textContent = '留念拍照';
        el.appendChild(t2);

        const photoBtn = document.createElement('button');
        photoBtn.className = 'primary quick-action-btn';
        photoBtn.textContent = '📷 拍下目前視角並存成 PNG';
        photoBtn.addEventListener('click', takePhotoSnapshot);
        el.appendChild(photoBtn);
      }
    }

    // ----- Right Inspector UI -----
    function renderInspector() {
      const el = document.getElementById('inspector-content');
      el.innerHTML = '';

      const item = selectedId ? getItemById(selectedId) : null;
      if (!item) {
        el.innerHTML =
          '<div class="section-title">屬性與微調面板</div>' +
          '<div class="inspector-empty">' +
          '點選場景中的任何物件即可：<br>' +
          '• <strong>直接左鍵拖曳</strong>自由移動位置<br>' +
          '• 調整 <strong>旋轉角度</strong> 與 <strong>縮放大小</strong><br>' +
          '• 即時 <strong>更換顏色</strong> 或 <strong>飾品材質</strong><br>' +
          '• 刪除（若為牆片/屋頂會連動移除表面裝飾，且可一鍵復原）' +
          '</div>';
        return;
      }

      const head = document.createElement('div');
      head.className = 'badge-row';
      head.innerHTML = '<strong style="color:var(--accent-gold);font-size:13.5px;">' + (TYPE_LABELS[item.type] || item.type) + '</strong>';
      const descCount = getDescendants(item.id).length;
      if (descCount > 0) {
        const sp = document.createElement('span');
        sp.className = 'stat-pill';
        sp.textContent = '附著 ' + descCount + ' 件';
        head.appendChild(sp);
      }
      el.appendChild(head);

      // Rotation buttons
      const rotTitle = document.createElement('div');
      rotTitle.className = 'slider-head';
      rotTitle.innerHTML = '<span>旋轉角度</span><strong>' + Math.round(THREE.MathUtils.radToDeg(item.rot[1])) + '°</strong>';
      el.appendChild(rotTitle);

      const rotRow = document.createElement('div');
      rotRow.className = 'pill-row';
      [[-45, '-45°'], [-15, '-15°'], [15, '+15°'], [45, '+45°'], [90, '+90°']].forEach(function (r) {
        const b = document.createElement('button');
        b.textContent = r[1];
        b.addEventListener('click', function () {
          rotateSelectedOrGhost(r[0]);
          renderInspector();
        });
        rotRow.appendChild(b);
      });
      el.appendChild(rotRow);

      // Scale slider (within bounded range)
      const lim = SCALE_LIMITS[item.category] || { min: 0.65, max: 1.5 };
      if (item.category !== 'icing' && item.category !== 'tree-garland') {
        let scaleSaved = false;
        const scaleWrap = makeSlider('縮放比例', item.scale[0], lim.min, lim.max, 0.05, 'x', function (v) {
          if (!scaleSaved) {
            storage.pushCheckpoint(getSceneSnapshot());
            scaleSaved = true;
          }
          updateSelectedScale(v);
        });
        el.appendChild(scaleWrap);
      }

      // Color Swatches
      const colTitle = document.createElement('div');
      colTitle.className = 'slider-head';
      colTitle.innerHTML = '<span>更換顏色</span>';
      el.appendChild(colTitle);
      el.appendChild(makeColorSwatches(getPaletteForItem(item), item.color, updateSelectedColor));

      // Material finish switcher for tree ornaments
      if (item.category === 'tree-ornament') {
        const mTitle = document.createElement('div');
        mTitle.className = 'slider-head';
        mTitle.innerHTML = '<span>飾品材質</span>';
        el.appendChild(mTitle);
        const mRow = document.createElement('div');
        mRow.className = 'pill-row';
        [['glossy', '亮面'], ['matte', '霧面'], ['metallic', '金屬'], ['glass', '玻璃']].forEach(function (m) {
          const b = document.createElement('button');
          b.textContent = m[1];
          if ((item.material || 'glossy') === m[0]) b.classList.add('active');
          b.addEventListener('click', function () { updateSelectedMaterial(m[0]); });
          mRow.appendChild(b);
        });
        el.appendChild(mRow);
      }

      // Light pattern switcher for garland-lights
      if (item.type === 'garland-lights') {
        const lTitle = document.createElement('div');
        lTitle.className = 'slider-head';
        lTitle.innerHTML = '<span>燈串閃爍方式</span>';
        el.appendChild(lTitle);
        const lRow = document.createElement('div');
        lRow.className = 'pill-row';
        [['steady', '恆亮'], ['breathe', '呼吸'], ['twinkle', '閃爍'], ['chase', '追逐']].forEach(function (lp) {
          const b = document.createElement('button');
          b.textContent = lp[1];
          if (((item.params && item.params.lightPattern) || 'twinkle') === lp[0]) b.classList.add('active');
          b.addEventListener('click', function () {
            storage.pushCheckpoint(getSceneSnapshot());
            item.params.lightPattern = lp[0];
            rebuildItemMesh(item);
            renderInspector();
            storage.scheduleAutoSave();
          });
          lRow.appendChild(b);
        });
        el.appendChild(lRow);
      }

      // Focus camera & Delete buttons
      const actRow = document.createElement('div');
      actRow.className = 'pill-row';
      actRow.style.marginTop = '6px';

      const focusBtn = document.createElement('button');
      focusBtn.textContent = '🔍 拉近檢視';
      focusBtn.addEventListener('click', function () {
        core.orbit.target.set(item.pos[0], item.pos[1] + 0.6, item.pos[2]);
        core.orbit.radius = Math.min(core.orbit.radius, 4.6);
        core.orbit.update();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'danger';
      delBtn.textContent = '🗑️ 刪除';
      delBtn.addEventListener('click', deleteSelected);

      actRow.appendChild(focusBtn);
      actRow.appendChild(delBtn);
      el.appendChild(actRow);
    }

    function syncEnvironmentUI() {
      const btnDN = document.getElementById('btn-daynight');
      if (core.envState.timeOfDay === 'night') {
        btnDN.textContent = '🌙 夜晚';
        btnDN.classList.add('active');
      } else {
        btnDN.textContent = '☀️ 白天';
        btnDN.classList.remove('active');
      }
      // Update dynamic night lights inside scene props (e.g. street lamps, tree toppers)
      itemsGroup.traverse(function (obj) {
        if (obj.userData && obj.userData.nightLight) {
          obj.intensity = core.envState.timeOfDay === 'night' ? (obj.userData.nightIntensity || 1.4) : 0.0;
        }
        if (obj.userData && obj.userData.nightEmissive) {
          obj.material.emissiveIntensity = core.envState.timeOfDay === 'night' ? (obj.userData.nightEmissiveIntensity || 1.8) : 0.35;
        }
      });
    }

    // ----- Top Toolbar Event Bindings -----
    document.getElementById('btn-select-mode').addEventListener('click', setSelectMode);

    document.getElementById('btn-undo').addEventListener('click', function () {
      if (storage.undo()) showToast('↩️ 已復原上一步');
    });
    document.getElementById('btn-redo').addEventListener('click', function () {
      if (storage.redo()) showToast('↪️ 已重做');
    });

    document.getElementById('btn-colliders').addEventListener('click', function () {
      showColliders = !showColliders;
      colliderOverlayGroup.visible = showColliders;
      this.classList.toggle('active', showColliders);
      rebuildColliderOverlay();
      showToast(showColliders ? '📦 已開啟複合碰撞框檢視' : '已隱藏碰撞框');
    });

    document.getElementById('btn-grid').addEventListener('click', function () {
      core.gridHelper.visible = !core.gridHelper.visible;
      this.classList.toggle('active', core.gridHelper.visible);
    });

    document.getElementById('btn-cam-front').addEventListener('click', function () {
      core.orbit.setState({ target: [0, 1.35, 0], radius: 9.6, theta: 0.0, phi: 1.24 });
    });
    document.getElementById('btn-cam-close').addEventListener('click', function () {
      if (selectedId) {
        const it = getItemById(selectedId);
        if (it) {
          core.orbit.setState({ target: [it.pos[0], it.pos[1] + 0.65, it.pos[2]], radius: 4.0, theta: core.orbit.theta, phi: 1.15 });
          return;
        }
      }
      core.orbit.radius = Math.max(3.6, core.orbit.radius * 0.58);
      core.orbit.update();
    });
    document.getElementById('btn-cam-top').addEventListener('click', function () {
      core.orbit.setState({ target: [0, 0.4, 0], radius: 13.5, theta: 0.0, phi: 0.24 });
    });
    document.getElementById('btn-cam-reset').addEventListener('click', function () {
      core.orbit.setState({ target: [0, 1.35, 0], radius: 11.5, theta: 0.62, phi: 1.08 });
    });

    document.getElementById('btn-daynight').addEventListener('click', function () {
      const nextTime = core.envState.timeOfDay === 'day' ? 'night' : 'day';
      core.applyEnvironment(core.envState.theme, nextTime, core.envState.snowIntensity);
      syncEnvironmentUI();
      storage.scheduleAutoSave();
      if (activeTab === 'mood') renderTabContent();
      showToast(nextTime === 'night' ? '🌙 已切換至溫馨聖誕夜' : '☀️ 已切換至晴朗冬日');
    });

    document.getElementById('btn-photo').addEventListener('click', takePhotoSnapshot);

    document.getElementById('btn-export').addEventListener('click', function () {
      storage.exportToFile();
      showToast('💾 已匯出作品檔案（.json）');
    });

    const fileInput = document.getElementById('file-import');
    document.getElementById('btn-import').addEventListener('click', function () {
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
          showToast('📂 已載入作品檔（共 ' + res.scene.items.length + ' 件物件）');
        } else {
          showToast(res.error || '匯入失敗', true);
        }
      };
      reader.readAsText(file, 'utf-8');
    });

    // Native <dialog> confirmation for Clear
    const clearDialog = document.getElementById('clear-dialog');
    document.getElementById('btn-clear').addEventListener('click', function () {
      if (sceneData.items.length === 0) {
        showToast('雪地已經是空的囉！');
        return;
      }
      if (typeof clearDialog.showModal === 'function') {
        clearDialog.showModal();
      } else {
        clearDialog.setAttribute('open', '');
      }
    });
    document.getElementById('btn-clear-cancel').addEventListener('click', function () {
      clearDialog.close();
    });
    document.getElementById('btn-clear-confirm').addEventListener('click', function () {
      clearDialog.close();
      storage.pushCheckpoint(getSceneSnapshot());
      sceneData.items = [];
      selectedId = null;
      rebuildAllMeshes();
      renderInspector();
      storage.saveNow();
      showToast('❄️ 已清空雪地場景（可按復原找回）');
    });

    // ----- Keyboard Shortcuts -----
    window.addEventListener('keydown', function (ev) {
      if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !ev.shiftKey) {
        ev.preventDefault();
        if (storage.undo()) showToast('↩️ 已復原');
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === 'y' || (ev.key.toLowerCase() === 'z' && ev.shiftKey))) {
        ev.preventDefault();
        if (storage.redo()) showToast('↪️ 已重做');
        return;
      }
      if (ev.key === 'Escape') {
        if (mode !== 'select') setSelectMode();
        else if (selectedId) { selectedId = null; updateSelectionVisual(); renderInspector(); }
      } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
        if (selectedId) { ev.preventDefault(); deleteSelected(); }
      } else if (ev.key.toLowerCase() === 'q') {
        rotateSelectedOrGhost(-15);
      } else if (ev.key.toLowerCase() === 'e') {
        rotateSelectedOrGhost(15);
      } else if (ev.key.toLowerCase() === 'r') {
        rotateSelectedOrGhost(90);
      } else if (ev.key.toLowerCase() === 'c') {
        document.getElementById('btn-colliders').click();
      }
    });

    // ----- Animation Loop (Snow + Twinkling Fairy Lights) -----
    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      core.updateSnow(dt, elapsed);

      // Animate fairy lights twinkling/breathing/chasing on trees
      const isNight = core.envState.timeOfDay === 'night';
      const baseMul = isNight ? 2.1 : 0.75;
      itemsGroup.traverse(function (obj) {
        if (obj.userData && obj.userData.fairyBulbs) {
          const bulbs = obj.userData.fairyBulbs;
          const pattern = obj.userData.lightPattern || 'twinkle';
          for (let i = 0; i < bulbs.length; i++) {
            const b = bulbs[i];
            let k = 1.0;
            if (pattern === 'breathe') {
              k = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.2));
            } else if (pattern === 'twinkle') {
              k = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(elapsed * 4.5 + i * 1.7));
            } else if (pattern === 'chase') {
              const phase = ((elapsed * 6 - i * 0.45) % (Math.PI * 2));
              k = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(phase)), 3);
            }
            b.material.emissiveIntensity = baseMul * k;
          }
        }
      });

      core.renderer.render(core.scene, core.camera);
    }

    // ----- Initial Load (Restore Autosave or Start Clean Empty Snow Baseplate) -----
    const saved = storage.loadAutoSave();
    if (saved) {
      applySceneSnapshot(saved);
      if (saved.camera) core.orbit.setState(saved.camera);
      syncEnvironmentUI();
      showToast('✨ 已自動還原上次的作品（' + saved.items.length + ' 件物件）');
    } else {
      syncEnvironmentUI();
      updateItemCountBadge();
    }

    renderTabs();
    renderTabContent();
    renderInspector();
    animate();

    // Expose safe debug/testing API on window for automated verification
    global.SandboxApp = {
      getState: function () { return sceneData; },
      spawnStarterHouse: spawnStarterHouse,
      setCamera: function (st) { core.orbit.setState(st); },
      toggleColliders: function (on) {
        showColliders = typeof on === 'boolean' ? on : !showColliders;
        colliderOverlayGroup.visible = showColliders;
        document.getElementById('btn-colliders').classList.toggle('active', showColliders);
        rebuildColliderOverlay();
      },
      setEnvironment: function (theme, timeOfDay, snow) {
        core.applyEnvironment(theme, timeOfDay, snow);
        syncEnvironmentUI();
        storage.saveNow();
      },
      addItemDirect: function (item) {
        const full = Schema.normalizeItem(item);
        const chk = Collision.checkPlacement(full, sceneData.items, null);
        if (chk.collides) return { ok: false, reason: chk.reason };
        storage.pushCheckpoint(getSceneSnapshot());
        sceneData.items.push(full);
        rebuildItemMesh(full);
        if (showColliders) rebuildColliderOverlay();
        updateItemCountBadge();
        storage.saveNow();
        return { ok: true, id: full.id };
      },
      selectItem: function (id) {
        selectedId = id;
        updateSelectionVisual();
        renderInspector();
      },
      deleteSelected: deleteSelected,
      undo: function () { return storage.undo(); },
      redo: function () { return storage.redo(); },
      saveNow: function () { return storage.saveNow(); },
      syncEnvironmentUI: syncEnvironmentUI
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window);
