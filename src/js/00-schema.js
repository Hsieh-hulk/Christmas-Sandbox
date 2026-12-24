/**
 * Standalone Scene Data Format & Schema (v1)
 * Designed to be self-contained so future sharing / 360-viewer features can reuse it directly.
 */
(function (global) {
  'use strict';

  const FORMAT_ID = 'christmas-sandbox-scene';
  const SCHEMA_VERSION = 1;

  const ITEM_LIMITS = {
    total: 650,
    house: 90,
    opening: 50,
    icing: 240,
    candy: 340,
    tree: 24,
    'tree-ornament': 180,
    'tree-garland': 36,
    'tree-topper': 24,
    snowman: 36,
    'snowman-part': 120,
    prop: 120
  };

  const VALID_THEMES = ['warm-gold', 'colorful', 'frosty'];
  const VALID_TIMES = ['day', 'night'];

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    const ts = Date.now().toString(36).slice(-4);
    return (prefix || 'obj') + '_' + ts + '_' + rand;
  }

  function cloneVec3(v, fallback) {
    if (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) {
      return [
        Math.round(v[0] * 10000) / 10000,
        Math.round(v[1] * 10000) / 10000,
        Math.round(v[2] * 10000) / 10000
      ];
    }
    return fallback ? fallback.slice() : [0, 0, 0];
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createEmptyScene(phase) {
    const now = new Date().toISOString();
    return {
      meta: {
        format: FORMAT_ID,
        version: SCHEMA_VERSION,
        appPhase: phase || 3,
        createdAt: now,
        updatedAt: now
      },
      environment: {
        theme: 'warm-gold',
        timeOfDay: 'day',
        snowIntensity: 1
      },
      camera: {
        target: [0, 0.58, 0],
        radius: 10.8,
        theta: 0.38,
        phi: 1.07
      },
      items: []
    };
  }

  function normalizeItem(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.type !== 'string' || typeof raw.category !== 'string') {
      return null;
    }
    const item = {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : generateId(raw.category),
      category: raw.category,
      type: raw.type,
      parentId: typeof raw.parentId === 'string' && raw.parentId ? raw.parentId : null,
      pos: cloneVec3(raw.pos, [0, 0, 0]),
      rot: cloneVec3(raw.rot, [0, 0, 0]),
      scale: cloneVec3(raw.scale, [1, 1, 1]),
      color: typeof raw.color === 'string' ? raw.color : '#ffffff',
      material: typeof raw.material === 'string' ? raw.material : 'default',
      params: raw.params && typeof raw.params === 'object' ? deepClone(raw.params) : {}
    };
    return item;
  }

  function validateScene(data) {
    if (!data || typeof data !== 'object') {
      return { ok: false, error: '檔案格式錯誤：內容不是有效的 JSON 物件。' };
    }
    if (!data.meta || data.meta.format !== FORMAT_ID) {
      return { ok: false, error: '這不是「聖誕自由創造沙盒」的作品檔案。' };
    }
    if (typeof data.meta.version !== 'number' || data.meta.version > SCHEMA_VERSION) {
      return { ok: false, error: '作品檔案版本過新，無法載入。' };
    }
    if (!Array.isArray(data.items)) {
      return { ok: false, error: '作品資料缺少物件清單。' };
    }
    if (data.items.length > ITEM_LIMITS.total) {
      return { ok: false, error: '物件數量超過上限（' + ITEM_LIMITS.total + '）。' };
    }

    const base = createEmptyScene(data.meta.appPhase || 1);
    base.meta.createdAt = typeof data.meta.createdAt === 'string' ? data.meta.createdAt : base.meta.createdAt;
    base.meta.updatedAt = new Date().toISOString();
    if (typeof data.meta.houseStyle === 'string') {
      base.meta.houseStyle = data.meta.houseStyle;
    }

    if (data.environment && typeof data.environment === 'object') {
      if (VALID_THEMES.includes(data.environment.theme)) base.environment.theme = data.environment.theme;
      if (VALID_TIMES.includes(data.environment.timeOfDay)) base.environment.timeOfDay = data.environment.timeOfDay;
      if (typeof data.environment.snowIntensity === 'number' && isFinite(data.environment.snowIntensity)) {
        base.environment.snowIntensity = Math.max(0, Math.min(3, data.environment.snowIntensity));
      }
    }

    if (data.camera && typeof data.camera === 'object') {
      base.camera.target = cloneVec3(data.camera.target, base.camera.target);
      if (typeof data.camera.radius === 'number' && isFinite(data.camera.radius)) {
        base.camera.radius = Math.max(2.5, Math.min(28, data.camera.radius));
      }
      if (typeof data.camera.theta === 'number' && isFinite(data.camera.theta)) {
        base.camera.theta = data.camera.theta;
      }
      if (typeof data.camera.phi === 'number' && isFinite(data.camera.phi)) {
        base.camera.phi = Math.max(0.18, Math.min(1.48, data.camera.phi));
      }
    }

    const idSet = new Set();
    const cleaned = [];
    for (let i = 0; i < data.items.length; i++) {
      const it = normalizeItem(data.items[i]);
      if (!it) continue;
      if (idSet.has(it.id)) it.id = generateId(it.category);
      idSet.add(it.id);
      cleaned.push(it);
    }

    // Clear broken parent references cleanly
    for (let i = 0; i < cleaned.length; i++) {
      if (cleaned[i].parentId && !idSet.has(cleaned[i].parentId)) {
        cleaned[i].parentId = null;
      }
    }

    base.items = cleaned;
    return { ok: true, scene: base };
  }

  function serializeScene(sceneObj) {
    const validated = validateScene(sceneObj);
    if (!validated.ok) {
      throw new Error(validated.error);
    }
    return JSON.stringify(validated.scene, null, 2);
  }

  function deserializeScene(jsonText) {
    let parsed;
    try {
      parsed = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
    } catch (e) {
      return { ok: false, error: '無法解析作品檔（JSON 格式損毀）。' };
    }
    return validateScene(parsed);
  }

  global.ChristmasSandboxSchema = {
    FORMAT_ID: FORMAT_ID,
    SCHEMA_VERSION: SCHEMA_VERSION,
    ITEM_LIMITS: ITEM_LIMITS,
    VALID_THEMES: VALID_THEMES,
    VALID_TIMES: VALID_TIMES,
    generateId: generateId,
    cloneVec3: cloneVec3,
    deepClone: deepClone,
    createEmptyScene: createEmptyScene,
    normalizeItem: normalizeItem,
    validateScene: validateScene,
    serializeScene: serializeScene,
    deserializeScene: deserializeScene
  };
})(window);
