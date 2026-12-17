import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Mesh, Raycaster, Vector3, type Group } from 'three'
import { cabins } from '../src/domain.ts'
import { cabin, kit, overlapsPool, sites, treeHeight } from '../src/map3d/models.ts'

test('Границы бассейнов учитывают ширину крон и поворот настила', () => {
  assert.ok(overlapsPool(13.568, -2.456, 0), 'Ель в воде у A-03')
  assert.ok(overlapsPool(14.815, -2.101, 0.994), 'Ветви над бортиком A-03')
  const parts = kit()
  try {
    for (const [i, { pool }] of sites.entries()) {
      if (!pool) continue
      const { group } = cabin(parts.batch(), i)
      const edge = pool.x + pool.deckWidth / 2
      const { x, z } = group.localToWorld(new Vector3(edge, 0, pool.z))
      const outside = group.localToWorld(new Vector3(edge + 0.4, 0, pool.z))
      const gap = Math.hypot(outside.x - x, outside.z - z)
      assert.equal(overlapsPool(outside.x, outside.z, gap - 0.01), false, cabins[i].id)
      assert.ok(overlapsPool(outside.x, outside.z, gap + 0.01), cabins[i].id)
    }
  } finally {
    parts.dispose()
  }
})

test('Кроны перед A-03 не закрывают воду со стартового ракурса', () => {
  const { x, z, yaw, scale, pool } = sites[2]
  assert.ok(pool)
  const edge = z + ((pool.z + pool.deckDepth / 2) * Math.cos(yaw) - pool.x * Math.sin(yaw)) * scale
  for (const [tx, tz, height] of [
    [12.25, 3.64, 4.9],
    [13.539, 0.5, 2.983],
  ]) {
    const tip = treeHeight(tx, tz, height)
    assert.ok(tz - (tip * 45) / (34 - 1.5) > edge)
  }
  assert.equal(treeHeight(x, z - 5, 7), 7)
})

test('Каждому домику соответствует объёмная модель с меткой над фасадом', () => {
  assert.equal(sites.length, cabins.length)
  const parts = kit()
  try {
    const models = sites.map((_, i) => cabin(parts.batch(), i))
    const groups = models.map(({ group }) => group)
    for (const [i, { group, anchor }] of models.entries()) {
      const bounds = new Box3().setFromObject(group)
      assert.ok(!bounds.isEmpty())
      assert.ok(anchor.y > bounds.max.y, cabins[i].id)
      const start = group.localToWorld(new Vector3(0, 1.8, 4))
      const direction = new Vector3(0, 0, -1).transformDirection(group.matrixWorld)
      const hit = new Raycaster(start, direction).intersectObjects(groups)[0]
      assert.equal(hit?.object.parent, group, cabins[i].id)
    }
  } finally {
    parts.dispose()
  }
})

function checkWindow(group: Group, x: number, y: number, z: number) {
  group.updateMatrixWorld(true)
  const start = group.localToWorld(new Vector3(x, y, z + 0.13))
  const dir = new Vector3(0, 0, -1).transformDirection(group.matrixWorld)
  const hits = new Raycaster(start, dir).intersectObject(group)
  const pane = hits[0]?.object
  assert.ok(pane instanceof Mesh && pane.material.transparent, 'Первым должно быть стекло')
  assert.ok(Math.abs(group.worldToLocal(hits[0].point.clone()).z - z) < 0.001)
  const interior = hits.find((hit) => hit.object !== pane)
  assert.ok(interior && interior.distance - hits[0].distance > 0.22, 'За стеклом должна быть глубина')
  assert.ok(interior.distance < 3.25, 'Внутри должна быть мебель')
}

test('Остекление домиков и бань отделено от предметов интерьера', () => {
  const parts = kit()
  try {
    for (const i of sites.keys()) {
      const { group } = cabin(parts.batch(), i)
      checkWindow(group, 0.39, 1.04, 1.86)
      if (i === 0) checkWindow(group, 3.98, 1.03, 0.66 + 1.15)
      if (i === 4) checkWindow(group, 4.85, 1.03, 3.07 + 1.15)
    }
  } finally {
    parts.dispose()
  }
})
