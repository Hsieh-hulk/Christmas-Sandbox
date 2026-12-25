/**
 * Undo/Redo History Stack + LocalStorage Auto-Persistence + JSON Export/Import
 * Captures complete item arrays (so parent deletion cascading to children restores cleanly on Undo).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'christmas_sandbox_autosave_v1';
  const MAX_HISTORY = 60;

  function createHistoryStorage(getSceneSnapshot, applySceneSnapshot, onStatusChange, shouldAllowAutoSave) {
    let undoStack = [];
    let redoStack = [];
    let saveTimer = null;

    function canSave() {
      return typeof shouldAllowAutoSave === 'function' ? Boolean(shouldAllowAutoSave()) : true;
    }

    function clone(obj) {
      return global.ChristmasSandboxSchema.deepClone(obj);
    }

    function notify() {
      if (typeof onStatusChange === 'function') {
        onStatusChange({
          canUndo: undoStack.length > 0,
          canRedo: redoStack.length > 0
        });
      }
    }

    function pushCheckpoint(beforeSnapshot) {
      const snap = clone(beforeSnapshot || getSceneSnapshot());
      undoStack.push(snap);
      if (undoStack.length > MAX_HISTORY) undoStack.shift();
      redoStack = [];
      notify();
    }

    function undo() {
      if (undoStack.length === 0) return false;
      const current = clone(getSceneSnapshot());
      redoStack.push(current);
      const prev = undoStack.pop();
      applySceneSnapshot(prev);
      scheduleAutoSave();
      notify();
      return true;
    }

    function redo() {
      if (redoStack.length === 0) return false;
      const current = clone(getSceneSnapshot());
      undoStack.push(current);
      const next = redoStack.pop();
      applySceneSnapshot(next);
      scheduleAutoSave();
      notify();
      return true;
    }

    function saveNow() {
      if (!canSave()) return false;
      try {
        const snap = getSceneSnapshot();
        if (!snap) return false;
        const json = global.ChristmasSandboxSchema.serializeScene(snap);
        localStorage.setItem(STORAGE_KEY, json);
        return true;
      } catch (e) {
        console.warn('AutoSave failed:', e);
        return false;
      }
    }

    function scheduleAutoSave() {
      if (!canSave()) return;
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        saveTimer = null;
        saveNow();
      }, 280);
    }

    function loadAutoSave() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const res = global.ChristmasSandboxSchema.deserializeScene(raw);
        if (res.ok) return res.scene;
      } catch (e) {
        console.warn('Load autosave failed:', e);
      }
      return null;
    }

    function exportToFile() {
      const snap = getSceneSnapshot();
      const json = global.ChristmasSandboxSchema.serializeScene(snap);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const d = new Date();
      const stamp = d.getFullYear() +
        String(d.getMonth() + 1).padStart(2, '0') +
        String(d.getDate()).padStart(2, '0') + '-' +
        String(d.getHours()).padStart(2, '0') +
        String(d.getMinutes()).padStart(2, '0');
      a.href = url;
      a.download = 'christmas-sandbox-' + stamp + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    function importFromText(text) {
      const res = global.ChristmasSandboxSchema.deserializeScene(text);
      if (!res.ok) return res;
      pushCheckpoint(getSceneSnapshot());
      applySceneSnapshot(res.scene);
      saveNow();
      return { ok: true, scene: res.scene };
    }

    window.addEventListener('beforeunload', function () {
      saveNow();
    });

    return {
      pushCheckpoint: pushCheckpoint,
      undo: undo,
      redo: redo,
      saveNow: saveNow,
      scheduleAutoSave: scheduleAutoSave,
      loadAutoSave: loadAutoSave,
      exportToFile: exportToFile,
      importFromText: importFromText,
      clearHistory: function () {
        undoStack = [];
        redoStack = [];
        notify();
      }
    };
  }

  global.SandboxStorage = {
    STORAGE_KEY: STORAGE_KEY,
    createHistoryStorage: createHistoryStorage
  };
})(window);
