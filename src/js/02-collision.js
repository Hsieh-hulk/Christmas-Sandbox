/**
 * Compound Shape Collision Engine
 * Every object defines one or more primitive local colliders (box/OBB, sphere, cylinder)
 * tightly fitted to its 3D silhouette.
 * - Full 3D SAT for OBB vs OBB
 * - Exact Sphere vs Sphere, Sphere vs OBB, Cylinder tests
 * - Attachment rules (decorations attach cleanly to parent surfaces)
 * - Snowball nesting rule (snowballs can slightly embed when stacked)
 * - Visual debug overlay toggle ("顯示碰撞框")
 */
(function (global) {
  'use strict';

  const GROUND_RADIUS = 4.45;
  const colliderRegistry = Object.create(null);

  function registerCollider(type, fn) {
    colliderRegistry[type] = fn;
  }

  function getLocalColliders(item) {
    const fn = colliderRegistry[item.type];
    if (fn) {
      return fn(item);
    }
    return [{ type: 'box', center: [0, 0.3, 0], halfExtents: [0.3, 0.3, 0.3], rot: [0, 0, 0] }];
  }

  // Compute item world Matrix4 from pos, rot, scale
  function makeItemMatrix(item) {
    const m = new THREE.Matrix4();
    const pos = new THREE.Vector3(item.pos[0], item.pos[1], item.pos[2]);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(item.rot[0], item.rot[1], item.rot[2], 'XYZ'));
    const scl = new THREE.Vector3(item.scale[0], item.scale[1], item.scale[2]);
    m.compose(pos, quat, scl);
    return m;
  }

  function buildWorldColliders(item) {
    const locals = getLocalColliders(item);
    const worldMat = makeItemMatrix(item);
    const sx = Math.abs(item.scale[0]);
    const sy = Math.abs(item.scale[1]);
    const sz = Math.abs(item.scale[2]);
    const uniformScale = (sx + sy + sz) / 3;
    const itemQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(item.rot[0], item.rot[1], item.rot[2], 'XYZ'));

    const out = [];
    for (let i = 0; i < locals.length; i++) {
      const lc = locals[i];
      const center = new THREE.Vector3(lc.center[0], lc.center[1], lc.center[2]).applyMatrix4(worldMat);
      const localQuat = lc.rot
        ? new THREE.Quaternion().setFromEuler(new THREE.Euler(lc.rot[0], lc.rot[1], lc.rot[2], 'XYZ'))
        : new THREE.Quaternion();
      const quat = itemQuat.clone().multiply(localQuat);

      if (lc.type === 'sphere') {
        out.push({
          type: 'sphere',
          center: center,
          radius: Math.max(0.01, lc.radius * uniformScale)
        });
      } else if (lc.type === 'cylinder') {
        const upAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
        const radScale = Math.sqrt(sx * sz);
        out.push({
          type: 'cylinder',
          center: center,
          quat: quat,
          axis: upAxis,
          radius: Math.max(0.01, lc.radius * radScale),
          halfHeight: Math.max(0.01, (lc.height * 0.5) * sy)
        });
      } else {
        // OBB
        const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(quat).normalize();
        const ay = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
        const az = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
        out.push({
          type: 'box',
          center: center,
          quat: quat,
          axes: [ax, ay, az],
          halfExtents: [
            Math.max(0.01, lc.halfExtents[0] * sx),
            Math.max(0.01, lc.halfExtents[1] * sy),
            Math.max(0.01, lc.halfExtents[2] * sz)
          ]
        });
      }
    }
    return out;
  }

  // ----- Primitive intersection math -----

  function shrinkOBB(obb, eps) {
    return {
      center: obb.center,
      axes: obb.axes,
      halfExtents: [
        Math.max(0.005, obb.halfExtents[0] - eps),
        Math.max(0.005, obb.halfExtents[1] - eps),
        Math.max(0.005, obb.halfExtents[2] - eps)
      ]
    };
  }

  // 15-axis 3D SAT for OBB vs OBB
  function intersectOBBvsOBB(a, b, eps) {
    const A = eps > 0 ? shrinkOBB(a, eps) : a;
    const B = eps > 0 ? shrinkOBB(b, eps) : b;

    const T = new THREE.Vector3().subVectors(B.center, A.center);
    const axesA = A.axes;
    const axesB = B.axes;
    const eA = A.halfExtents;
    const eB = B.halfExtents;

    const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const AbsR = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const EPS = 1e-5;

    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        R[i][j] = axesA[i].dot(axesB[j]);
        AbsR[i][j] = Math.abs(R[i][j]) + EPS;
      }
    }

    const tA = [T.dot(axesA[0]), T.dot(axesA[1]), T.dot(axesA[2])];

    // Test axes L = A0, A1, A2
    for (let i = 0; i < 3; i++) {
      const ra = eA[i];
      const rb = eB[0] * AbsR[i][0] + eB[1] * AbsR[i][1] + eB[2] * AbsR[i][2];
      if (Math.abs(tA[i]) > ra + rb) return false;
    }

    // Test axes L = B0, B1, B2
    for (let j = 0; j < 3; j++) {
      const ra = eA[0] * AbsR[0][j] + eA[1] * AbsR[1][j] + eA[2] * AbsR[2][j];
      const rb = eB[j];
      const proj = Math.abs(tA[0] * R[0][j] + tA[1] * R[1][j] + tA[2] * R[2][j]);
      if (proj > ra + rb) return false;
    }

    // Test 9 cross-product axes L = Ai x Bj
    let ra, rb, proj;
    // A0 x B0
    ra = eA[1] * AbsR[2][0] + eA[2] * AbsR[1][0];
    rb = eB[1] * AbsR[0][2] + eB[2] * AbsR[0][1];
    proj = Math.abs(tA[2] * R[1][0] - tA[1] * R[2][0]);
    if (proj > ra + rb) return false;

    // A0 x B1
    ra = eA[1] * AbsR[2][1] + eA[2] * AbsR[1][1];
    rb = eB[0] * AbsR[0][2] + eB[2] * AbsR[0][0];
    proj = Math.abs(tA[2] * R[1][1] - tA[1] * R[2][1]);
    if (proj > ra + rb) return false;

    // A0 x B2
    ra = eA[1] * AbsR[2][2] + eA[2] * AbsR[1][2];
    rb = eB[0] * AbsR[0][1] + eB[1] * AbsR[0][0];
    proj = Math.abs(tA[2] * R[1][2] - tA[1] * R[2][2]);
    if (proj > ra + rb) return false;

    // A1 x B0
    ra = eA[0] * AbsR[2][0] + eA[2] * AbsR[0][0];
    rb = eB[1] * AbsR[1][2] + eB[2] * AbsR[1][1];
    proj = Math.abs(tA[0] * R[2][0] - tA[2] * R[0][0]);
    if (proj > ra + rb) return false;

    // A1 x B1
    ra = eA[0] * AbsR[2][1] + eA[2] * AbsR[0][1];
    rb = eB[0] * AbsR[1][2] + eB[2] * AbsR[1][0];
    proj = Math.abs(tA[0] * R[2][1] - tA[2] * R[0][1]);
    if (proj > ra + rb) return false;

    // A1 x B2
    ra = eA[0] * AbsR[2][2] + eA[2] * AbsR[0][2];
    rb = eB[0] * AbsR[1][1] + eB[1] * AbsR[1][0];
    proj = Math.abs(tA[0] * R[2][2] - tA[2] * R[0][2]);
    if (proj > ra + rb) return false;

    // A2 x B0
    ra = eA[0] * AbsR[1][0] + eA[1] * AbsR[0][0];
    rb = eB[1] * AbsR[2][2] + eB[2] * AbsR[2][1];
    proj = Math.abs(tA[1] * R[0][0] - tA[0] * R[1][0]);
    if (proj > ra + rb) return false;

    // A2 x B1
    ra = eA[0] * AbsR[1][1] + eA[1] * AbsR[0][1];
    rb = eB[0] * AbsR[2][2] + eB[2] * AbsR[2][0];
    proj = Math.abs(tA[1] * R[0][1] - tA[0] * R[1][1]);
    if (proj > ra + rb) return false;

    // A2 x B2
    ra = eA[0] * AbsR[1][2] + eA[1] * AbsR[0][2];
    rb = eB[0] * AbsR[2][1] + eB[1] * AbsR[2][0];
    proj = Math.abs(tA[1] * R[0][2] - tA[0] * R[1][2]);
    if (proj > ra + rb) return false;

    return true;
  }

  function intersectSphereVsSphere(a, b, eps) {
    const rSum = Math.max(0.01, a.radius + b.radius - eps);
    return a.center.distanceToSquared(b.center) < rSum * rSum;
  }

  function closestPointOnOBB(pt, obb) {
    const d = new THREE.Vector3().subVectors(pt, obb.center);
    const closest = obb.center.clone();
    for (let i = 0; i < 3; i++) {
      let dist = d.dot(obb.axes[i]);
      if (dist > obb.halfExtents[i]) dist = obb.halfExtents[i];
      if (dist < -obb.halfExtents[i]) dist = -obb.halfExtents[i];
      closest.addScaledVector(obb.axes[i], dist);
    }
    return closest;
  }

  function intersectSphereVsOBB(sph, obb, eps) {
    const r = Math.max(0.005, sph.radius - eps);
    const closest = closestPointOnOBB(sph.center, obb);
    return closest.distanceToSquared(sph.center) < r * r;
  }

  function cylinderToOBB(cyl) {
    const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(cyl.quat).normalize();
    const ay = new THREE.Vector3(0, 1, 0).applyQuaternion(cyl.quat).normalize();
    const az = new THREE.Vector3(0, 0, 1).applyQuaternion(cyl.quat).normalize();
    return {
      type: 'box',
      center: cyl.center,
      quat: cyl.quat,
      axes: [ax, ay, az],
      halfExtents: [cyl.radius * 0.9, cyl.halfHeight, cyl.radius * 0.9]
    };
  }

  function intersectCylinderVsSphere(cyl, sph, eps) {
    const d = new THREE.Vector3().subVectors(sph.center, cyl.center);
    const axial = d.dot(cyl.axis);
    const clampedAxial = Math.max(-cyl.halfHeight, Math.min(cyl.halfHeight, axial));
    const axisPt = cyl.center.clone().addScaledVector(cyl.axis, clampedAxial);
    const radialVec = new THREE.Vector3().subVectors(sph.center, axisPt);
    const radialDist = radialVec.length();
    const rSum = Math.max(0.005, cyl.radius + sph.radius - eps);
    if (Math.abs(axial) <= cyl.halfHeight) {
      return radialDist < rSum;
    }
    const radialClamped = Math.min(radialDist, cyl.radius);
    const capPt = axisPt.clone();
    if (radialDist > 1e-5) {
      capPt.addScaledVector(radialVec, radialClamped / radialDist);
    }
    const r = Math.max(0.005, sph.radius - eps);
    return capPt.distanceToSquared(sph.center) < r * r;
  }

  function intersectCylinderVsCylinder(a, b, eps) {
    // Fast exact test when both axes are roughly vertical (common for trees, lamps, chimneys)
    if (Math.abs(a.axis.y) > 0.96 && Math.abs(b.axis.y) > 0.96) {
      const yOverlap = Math.abs(a.center.y - b.center.y) < (a.halfHeight + b.halfHeight - eps);
      if (!yOverlap) return false;
      const dx = a.center.x - b.center.x;
      const dz = a.center.z - b.center.z;
      const rSum = Math.max(0.01, a.radius + b.radius - eps);
      return (dx * dx + dz * dz) < rSum * rSum;
    }
    return intersectOBBvsOBB(cylinderToOBB(a), cylinderToOBB(b), eps);
  }

  function intersectPrimitives(a, b, eps) {
    if (a.type === 'sphere' && b.type === 'sphere') return intersectSphereVsSphere(a, b, eps);
    if (a.type === 'box' && b.type === 'box') return intersectOBBvsOBB(a, b, eps);
    if (a.type === 'sphere' && b.type === 'box') return intersectSphereVsOBB(a, b, eps);
    if (a.type === 'box' && b.type === 'sphere') return intersectSphereVsOBB(b, a, eps);
    if (a.type === 'cylinder' && b.type === 'sphere') return intersectCylinderVsSphere(a, b, eps);
    if (a.type === 'sphere' && b.type === 'cylinder') return intersectCylinderVsSphere(b, a, eps);
    if (a.type === 'cylinder' && b.type === 'cylinder') return intersectCylinderVsCylinder(a, b, eps);
    if (a.type === 'cylinder' && b.type === 'box') return intersectOBBvsOBB(cylinderToOBB(a), b, eps);
    if (a.type === 'box' && b.type === 'cylinder') return intersectOBBvsOBB(a, cylinderToOBB(b), eps);
    return false;
  }

  // ----- Domain Rules -----
  const SURFACE_ATTACH_CATS = new Set([
    'opening', 'icing', 'candy', 'tree-ornament', 'tree-garland', 'tree-topper', 'snowman-part'
  ]);

  function isSurfaceAttachment(item) {
    if (SURFACE_ATTACH_CATS.has(item.category)) return true;
    if ((item.type === 'prop-wreath' || item.type === 'prop-stocking') && item.parentId) return true;
    return false;
  }

  function isAncestor(itemsById, ancestorId, item) {
    let cur = item;
    let guard = 0;
    while (cur && cur.parentId && guard < 16) {
      if (cur.parentId === ancestorId) return true;
      cur = itemsById[cur.parentId];
      guard++;
    }
    return false;
  }

  function shouldSkipPair(a, b, itemsById) {
    if (a.id === b.id) return true;

    // Icing & garlands can be layered freely over walls, roofs, openings, candies, and trees
    if (a.category === 'icing' || b.category === 'icing') return true;
    if (a.category === 'tree-garland' || b.category === 'tree-garland') return true;

    // Child attached to parent (or ancestor) is allowed to sit on its carrier surface
    if (a.parentId === b.id || b.parentId === a.id) return true;
    if (isAncestor(itemsById, b.id, a) || isAncestor(itemsById, a.id, b)) return true;

    // Two attachments on different walls/roofs still shouldn't block unless overlapping significantly;
    // an attachment sitting on a wall may touch an adjacent snapped wall slightly, so skip attachment vs non-parent house parts if minor
    if (isSurfaceAttachment(a) && (b.category === 'house' || b.category === 'tree' || b.category === 'snowman')) {
      if (a.parentId) return true;
    }
    if (isSurfaceAttachment(b) && (a.category === 'house' || a.category === 'tree' || a.category === 'snowman')) {
      if (b.parentId) return true;
    }
    return false;
  }

  /**
   * Check whether `candidate` collides with any item in `existingItems` (excluding ids in `ignoreIds`).
   * Returns { collides: boolean, reason: string, hitIds: string[] }
   */
  function checkPlacement(candidate, existingItems, ignoreIds) {
    const ignore = ignoreIds || new Set();
    const hitIds = [];

    // Ground disc bounds check
    const rDist = Math.hypot(candidate.pos[0], candidate.pos[2]);
    if (rDist > GROUND_RADIUS) {
      return { collides: true, reason: '超出雪地底盤範圍', hitIds: [] };
    }
    if (candidate.pos[1] < -0.15) {
      return { collides: true, reason: '不能低於雪地表面', hitIds: [] };
    }

    // Icing and tree-garland never block placement on valid surfaces
    if (candidate.category === 'icing' || candidate.category === 'tree-garland') {
      return { collides: false, reason: '', hitIds: [] };
    }

    const itemsById = Object.create(null);
    for (let i = 0; i < existingItems.length; i++) {
      itemsById[existingItems[i].id] = existingItems[i];
    }
    itemsById[candidate.id] = candidate;

    const candCols = buildWorldColliders(candidate);

    for (let i = 0; i < existingItems.length; i++) {
      const other = existingItems[i];
      if (ignore.has(other.id)) continue;
      if (shouldSkipPair(candidate, other, itemsById)) continue;

      const otherCols = buildWorldColliders(other);

      // Special rule: Snowballs can slightly nest/embed into each other!
      if (candidate.category === 'snowman' && other.category === 'snowman') {
        const cA = candCols[0];
        const cB = otherCols[0];
        if (cA && cB && cA.type === 'sphere' && cB.type === 'sphere') {
          const dist = cA.center.distanceTo(cB.center);
          // Allow up to 42% of the smaller radius to embed, block deeper clipping
          const minAllowed = (cA.radius + cB.radius) - 0.42 * Math.min(cA.radius, cB.radius);
          if (dist < minAllowed) {
            hitIds.push(other.id);
          }
          continue;
        }
      }

      // Tolerance epsilon:
      // - Snapped house pieces touch cleanly at edges/seams (0.045m tolerance)
      // - Fences touch at posts (0.04m)
      // - Surface decorations allow slight snug proximity (0.02m)
      let eps = 0.025;
      if (candidate.category === 'house' && other.category === 'house') {
        eps = 0.055;
      } else if (candidate.type === 'prop-fence' && other.type === 'prop-fence') {
        eps = 0.045;
      } else if (isSurfaceAttachment(candidate) && isSurfaceAttachment(other)) {
        eps = 0.02;
      }

      let hit = false;
      for (let a = 0; a < candCols.length && !hit; a++) {
        for (let b = 0; b < otherCols.length && !hit; b++) {
          if (intersectPrimitives(candCols[a], otherCols[b], eps)) {
            hit = true;
          }
        }
      }
      if (hit) hitIds.push(other.id);
    }

    return {
      collides: hitIds.length > 0,
      reason: hitIds.length > 0 ? '物件位置重疊，無法放置' : '',
      hitIds: hitIds
    };
  }

  // ----- Debug Collider Wireframe Visualization ("顯示碰撞框") -----
  const matValidWire = new THREE.MeshBasicMaterial({
    color: 0x22e6a8,
    wireframe: true,
    transparent: true,
    opacity: 0.72,
    depthTest: true
  });
  const matValidFill = new THREE.MeshBasicMaterial({
    color: 0x22e6a8,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const matConflictWire = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    wireframe: true,
    transparent: true,
    opacity: 0.92
  });
  const matConflictFill = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  function createColliderDebugGroup(item, isConflict) {
    const group = new THREE.Group();
    group.name = 'collider_debug_' + item.id;
    const cols = buildWorldColliders(item);
    const wMat = isConflict ? matConflictWire : matValidWire;
    const fMat = isConflict ? matConflictFill : matValidFill;

    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      let geo;
      if (c.type === 'sphere') {
        geo = new THREE.SphereGeometry(c.radius, 14, 10);
      } else if (c.type === 'cylinder') {
        geo = new THREE.CylinderGeometry(c.radius, c.radius, c.halfHeight * 2, 14);
      } else {
        geo = new THREE.BoxGeometry(c.halfExtents[0] * 2, c.halfExtents[1] * 2, c.halfExtents[2] * 2);
      }
      const meshFill = new THREE.Mesh(geo, fMat);
      meshFill.position.copy(c.center);
      if (c.quat) meshFill.quaternion.copy(c.quat);
      const meshWire = new THREE.Mesh(geo, wMat);
      meshWire.position.copy(c.center);
      if (c.quat) meshWire.quaternion.copy(c.quat);

      group.add(meshFill);
      group.add(meshWire);
    }
    return group;
  }

  global.SandboxCollision = {
    GROUND_RADIUS: GROUND_RADIUS,
    registerCollider: registerCollider,
    getLocalColliders: getLocalColliders,
    buildWorldColliders: buildWorldColliders,
    checkPlacement: checkPlacement,
    createColliderDebugGroup: createColliderDebugGroup,
    isSurfaceAttachment: isSurfaceAttachment
  };
})(window);
