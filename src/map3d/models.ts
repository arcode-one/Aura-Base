import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { waterKit } from './water.ts'
import { atmosphere } from './atmosphere.ts'
import { wind } from './wind.ts'
import { furnish, roomKit, steamRoom, pendants, type Room } from './rooms.ts'
import type { Surfaces } from './surfaces'

function poolPlan(x: number, width: number) {
  return { x, z: 5.23, width, deckWidth: width + 0.75, deckDepth: 2.75 }
}

// Локальная ось Z проходит через вход. Сохраняем план и направления фасадов 2D-карты.
export const sites = [
  { x: -10.44, z: -7.65, yaw: 0.23, scale: 0.93 },
  { x: 0, z: -8.7, yaw: -0.18, scale: 1.01 },
  { x: 10.3, z: -7.65, yaw: 0.16, scale: 0.96, pool: poolPlan(1.38, 3.6) },
  { x: -7.44, z: 6.25, yaw: 0.32, scale: 1.08, pool: poolPlan(0, 4.15) },
  { x: 7.44, z: 6.37, yaw: -0.32, scale: 1.04, pool: poolPlan(1.15, 4.15) },
]

const decks = sites.flatMap(({ x, z, yaw, scale, pool }) => {
  if (!pool) return []
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return [
    {
      x: x + (pool.x * c + pool.z * s) * scale,
      z: z + (pool.z * c - pool.x * s) * scale,
      halfWidth: (pool.deckWidth * scale) / 2,
      halfDepth: (pool.deckDepth * scale) / 2,
      c,
      s,
    },
  ]
})

// Считаем расстояние до настила в осях повёрнутого бассейна.
export function overlapsPool(x: number, z: number, radius: number) {
  return decks.some((deck) => {
    const dx = x - deck.x,
      dz = z - deck.z
    const u = Math.max(0, Math.abs(dx * deck.c - dz * deck.s) - deck.halfWidth)
    const v = Math.max(0, Math.abs(dz * deck.c + dx * deck.s) - deck.halfDepth)
    return u * u + v * v <= radius * radius
  })
}

// Со стартового ракурса верхушки перед бассейном должны быть ниже его ближнего края.
export function treeHeight(x: number, z: number, height: number) {
  for (const deck of decks) {
    const c = Math.abs(deck.c),
      s = Math.abs(deck.s)
    if (Math.abs(x - deck.x) > deck.halfWidth * c + deck.halfDepth * s) continue
    const gap = z - deck.z - deck.halfDepth * c - deck.halfWidth * s
    if (gap > 0) height = Math.min(height, Math.max(0.9, gap * 0.66))
  }
  return height
}

export function kit(materials?: Surfaces) {
  const time = { value: 0 }
  const air = atmosphere(time)
  const rooms = roomKit(materials?.trees)
  const geometry = {
    box: new BoxGeometry(),
    cushion: new RoundedBoxGeometry(1, 1, 1, 2, 0.17),
    sphere: new SphereGeometry(1, 18, 12),
    wood: new BoxGeometry(),
    roof: new BoxGeometry(),
    disc: new CylinderGeometry(1, 1, 1, 32),
    trunk: new CylinderGeometry(0.19, 1, 1, 9, 5),
    rock: new IcosahedronGeometry(1, 2),
  }
  const positions = geometry.rock.getAttribute('position')
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i),
      z = positions.getZ(i)
    const bulge =
      1 + 0.088 * Math.sin(6 * x + 2 * z) * Math.cos(6 * y + z) + 0.064 * Math.cos(4 * z - 3 * y)
    positions.setXYZ(i, x * bulge, y * bulge, z * bulge)
  }
  const stone = new MeshLambertMaterial({ map: materials?.granite ?? null })
  const matte = new MeshLambertMaterial({ side: DoubleSide })
  const bark = new MeshLambertMaterial()
  wind(bark, time, 'trunk')
  const lit = new MeshBasicMaterial({ side: DoubleSide })
  lit.color.setRGB(2.65, 1.88, 1.17)
  const timber = new MeshLambertMaterial({ map: materials?.wood ?? null })
  const metal = new MeshPhongMaterial({
    map: materials?.metal ?? null,
    shininess: 24,
    specular: 0x333944,
  })
  const water = waterKit(time)
  const instances: InstancedMesh[] = []
  function batch() {
    const group = new Group()
    const parts = new Map<
      string,
      { shape: keyof typeof geometry; lit: boolean; items: { item: Object3D; color: number }[] }
    >()
    function part(
      shape: keyof typeof geometry,
      color: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      glow = false,
    ) {
      const key = shape + glow
      if (!parts.has(key)) parts.set(key, { shape, lit: glow, items: [] })
      const item = new Object3D()
      item.position.set(x, y, z)
      item.scale.set(w, h, d)
      parts.get(key)!.items.push({ item, color })
      return item.rotation
    }
    function box(
      color: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      glow = false,
    ) {
      return part('box', color, x, y, z, w, h, d, glow)
    }
    function wood(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
      return part('wood', color, x, y, z, w, h, d)
    }
    function poolWater(x: number, z: number, width: number) {
      water.add(group, x, z, width)
    }
    function hotWater(x: number, z: number) {
      water.add(group, x, z)
      air.steam(group, x, z)
    }
    function finish() {
      const tint = new Color()
      for (const { shape, lit: bright, items } of parts.values()) {
        const material = bright
          ? lit
          : shape === 'roof'
            ? metal
            : shape === 'wood'
              ? timber
              : shape === 'rock'
                ? stone
                : shape === 'trunk'
                  ? bark
                  : matte
        const mesh = new InstancedMesh(geometry[shape], material, items.length)
        items.forEach(({ item, color }, i) => {
          item.updateMatrix()
          mesh.setMatrixAt(i, item.matrix)
          mesh.setColorAt(i, tint.setHex(color))
        })
        mesh.castShadow = !bright && shape !== 'rock'
        mesh.receiveShadow = !bright
        instances.push(mesh)
        group.add(mesh)
      }
      parts.clear()
      return group
    }
    function room(x = 0, z = 0): Room {
      return rooms.build(group, x, z)
    }
    return { box, wood, part, poolWater, hotWater, finish, room }
  }
  function dispose() {
    rooms.dispose()
    for (const mesh of instances) mesh.dispose()
    for (const g of Object.values(geometry)) g.dispose()
    water.dispose()
    air.dispose()
    for (const m of [lit, matte, timber, metal, stone, bark]) m.dispose()
  }
  return { batch, dispose, water, air, time }
}

type Batch = ReturnType<ReturnType<typeof kit>['batch']>
const brown = 0x9f7756,
  frame = 0x352921,
  metal = 0x26323d,
  light = 0xffd497

function sauna({ box, wood, room, part }: Batch, x: number, z: number, rustic = false) {
  steamRoom(room(x, z))
  wood(brown, x, 0.088, z, 2.14, 0.176, 2.33)
  wood(brown, x, 1.31, z - 1.11, 2.1, 2.35, 0.08)
  for (const s of [-1, 1]) {
    wood(0xba8d6a, x + s * 1.03, 1.31, z, 0.056, 2.35, 2.3)
    box(0x231e19, x + s * 0.977, 1.284, z + 1.155, 0.076, 2.25, 0.092)
    box(0x231e19, x + s * 0.36, 1.284, z + 1.162, 0.041, 2.23, 0.069)
  }
  for (const y of [0.196, 2.393]) box(0x231e19, x, y, z + 1.16, 2.04, 0.081, 0.099)
  box(0x9f8050, x + 0.27, 1.23, z + 1.211, 0.036, 0.34, 0.049)
  box(light, x, 1.797, z - 0.978, 1.78, 0.026, 0.025, true)
  box(light, x - 0.74, 1.655, z - 0.492, 0.13, 0.29, 0.09, true)
  if (rustic) {
    for (const side of [-1, 1])
      part('roof', metal, x + side * 0.61, 2.62, z, 1.4, 0.12, 2.68).z = -side * 0.4
    wood(brown, x, 2.51, z, 1.1, 0.44, 2.32)
  } else part('roof', metal, x, 2.55, z, 2.42, 0.16, 2.56)
  box(metal, x - 0.64, 2.95, z - 0.3, 0.23, 1.26, 0.23)
}
function spa({ part, wood, hotWater }: Batch, x: number, z: number, sideEntry = false) {
  wood(0x71492f, x, 0.24, z, 2.15, 0.43, 2.11)
  part('disc', brown, x, 0.82, z, 0.93, 0.93, 0.93)
  for (let n = 0; n < 28; n++) {
    const a = (n * Math.PI) / 14
    wood(
      n % 3 ? 0xb68654 : 0x966742,
      x + 0.93 * Math.sin(a),
      0.94,
      z + 0.93 * Math.cos(a),
      0.193,
      1.02,
      0.042,
    ).y = a
  }
  for (const y of [0.59, 1.23]) part('disc', metal, x, y, z, 0.98, 0.065, 0.98)
  hotWater(x, z)
  part('disc', metal, x + 0.68, 1.65, z - 0.68, 0.068, 2.6, 0.068)
  for (let n = 0; n < 3; n++) {
    const r = 1.016 + n * 0.24
    wood(brown, x + (sideEntry ? r : 0), 0.76 - n * 0.24, z + (sideEntry ? 0 : r), 0.74, 0.08, 0.25).y =
      sideEntry ? Math.PI / 2 : 0
  }
  for (const s of [-1, 1]) {
    wood(
      brown,
      x + (sideEntry ? 1.25 : s * 0.31),
      0.418,
      z + (sideEntry ? -s * 0.31 : 1.25),
      0.075,
      0.093,
      1.015,
    ).set(0.78, sideEntry ? Math.PI / 2 : 0, 0, 'YXZ')
  }
}
function pool(
  { wood, box, poolWater }: Batch,
  { x, z, width, deckWidth, deckDepth }: ReturnType<typeof poolPlan>,
) {
  const half = width / 2
  wood(0x684431, x, 0.16, z, deckWidth, 0.31, deckDepth)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      wood(0xa08266, x, 0.341, z + sign * (1.093 + i * 0.112), deckWidth, 0.057, 0.107)
      wood(0x94765a, x + sign * (half + 0.092 + i * 0.113), 0.341, z, 0.108, 0.057, 2.067)
    }
  }
  box(0x654730, x, 0.34, z, width + 0.18, 0.03, 2.18)
  poolWater(x, z, width)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      box(frame, x + sx * (half + 0.18), 0.46, z + sz * 1.17, 0.09, 0.28, 0.09)
      box(light, x + sx * (half + 0.18), 0.65, z + sz * 1.17, 0.075, 0.12, 0.075, true)
    }
}
function chair({ box, part }: Batch, x: number, z: number) {
  for (const s of [-1, 1]) {
    box(frame, x + s * 0.36, 0.86, z, 0.055, 0.05, 0.73)
    for (const t of [-1, 1]) box(frame, x + s * 0.36, 0.62, z + t * 0.29, 0.041, 0.49, 0.045)
  }
  part('cushion', 0xd0b798, x, 0.69, z, 0.69, 0.13, 0.66)
  part('cushion', 0xb59e8a, x, 0.96, z - 0.32, 0.69, 0.59, 0.132).x = -0.26
  part('cushion', 0x907661, x, 0.87, z - 0.18, 0.49, 0.229, 0.168).x = -0.27
}
function pergola(b: Batch) {
  const { wood, box } = b
  wood(brown, -3.15, 0.22, 0.63, 2.76, 0.34, 3.8)
  for (const z of [-1.17, 2.45]) wood(brown, -4.43, 1.55, z, 0.12, 2.75, 0.12)
  for (let j = 0; j < 9; j++) wood(brown, -2.87, 2.86, -1.23 + j * 0.47, 3.4, 0.08, 0.13)
  wood(brown, -4.43, 2.8, 0.67, 0.15, 0.17, 4.0)
  for (let j = 0; j < 7; j++) {
    const x = -1.57 - j * 0.43,
      y = 2.65 - 0.19 * Math.sin((Math.PI * j) / 6)
    box(frame, x, (y + 2.86) * 0.5, 2.45, 0.015, 2.86 - y, 0.015)
    b.part('sphere', light, x, y, 2.45, 0.045, 0.056, 0.045, true)
  }
  chair(b, -3.25, 0.3)
}

export function cabin(b: Batch, i: number) {
  const { box, part, room, wood } = b
  furnish(room(), i)
  const base = 0.4,
    w = 2.51,
    h = 5.56,
    rise = Math.hypot(w, h),
    angle = Math.atan2(w, h)
  wood(0x513924, 0, 0.16, -0.05, 5.75, 0.32, 6.85)
  for (let n = 0; n < 41; n++)
    wood(n % 3 ? 0x886849 : 0x92745b, 0, 0.35, 3.271 - n * 0.166, 5.72, 0.1, 0.161)
  for (const side of [-1, 1]) {
    // Задний фронтон набирается из досок по реальному уклону крыши.
    for (let k = 1; k <= 15; k++) {
      const height = h * (1 - k / 16)
      wood(brown, (side * (k - 0.5) * w) / 16, base + height * 0.5, -2.974, w / 16 - 0.005, height, 0.07)
    }
    // Глубокие свесы, деревянная подшивка, фальцы и врезанные светильники.
    part('roof', 0x2b3643, (side * w) / 2, base + h / 2, -0.56, 0.18, rise + 0.5, 5.5).z = side * angle
    for (let k = 0; k < 19; k++)
      box(
        0x35414a,
        side * (w / 2 + 0.096),
        base + h / 2,
        -3.28 + k * 0.301,
        0.034,
        rise + 0.4,
        0.022,
      ).z = side * angle
    if (i === 1 || i === 4) {
      for (const z of [-1.4, -0.5]) {
        box(0x11151a, side * (w * 0.66 + 0.13), base + h * 0.34, z, 0.13, 1.25, 0.79).z = side * angle
        // Ламели на мансардных окнах.
        for (let j = 0; j < 12; j++) {
          const t = (j - 5.5) * 0.09
          const colour = j < 4 ? 0x6d4321 : j < 9 ? 0x89562b : 0xb1783d
          box(
            colour,
            side * (w * 0.66 + 0.2 - t * Math.sin(angle)),
            base + h * 0.34 + t * Math.cos(angle),
            z,
            0.024,
            0.081,
            0.62,
            true,
          ).z = side * angle
        }
      }
    }
    for (const z of [2.22, -3.35]) {
      wood(
        brown,
        side * (w / 2 - 0.1),
        base + h / 2,
        z - Math.sign(z) * 0.18,
        0.1,
        rise + 0.45,
        0.36,
      ).z = side * angle
      box(0x1b1c20, (side * w) / 2, base + h / 2, z, 0.19, rise + 0.47, 0.14).z = side * angle
      for (let j = 1; j <= 6; j++) {
        const t = j / 7
        box(
          light,
          side * (w * t - 0.14),
          base + h * (1 - t),
          z - Math.sign(z) * 0.076,
          0.05,
          0.05,
          0.05,
          true,
        )
      }
    }
    if (side < 0 || (i !== 1 && i !== 3)) chair(b, side * 1.72, 2.69)
    box(frame, side * 2.7, 0.68, 3.16, 0.085, 0.62, 0.085)
    box(light, side * 2.7, 1.06, 3.16, 0.082, 0.16, 0.082, true)
  }
  box(0x131e27, 0, h + base + 0.08, -0.55, 0.22, 0.18, 5.75)
  // Все переплёты находятся в одной плоскости. Верхние концы упираются в скаты.
  const steel = 0x211c19
  for (const y of [0.437, 2.594, 4.23]) {
    box(steel, 0, y, 1.877, 2 * w * (1 - (y - base) / h) - 0.13, y === 2.594 ? 0.131 : 0.074, 0.105)
  }
  for (const x of [-1.4, -0.705, 0, 0.705, 1.4]) {
    const height = h * (1 - (Math.abs(x) + 0.1) / w)
    box(steel, x, base + height / 2, 1.883, x === 0 ? 0.073 : 0.059, height, 0.104)
  }
  for (const s of [-1, 1]) {
    box(steel, s * (w * 0.5 - 0.087), base + h / 2, 1.88, 0.087, rise - 0.18, 0.101).z = s * angle
    box(0x917349, s * 0.09, 1.46, 1.977, 0.027, 0.41, 0.054)
    if (i === 0 || i === 4) {
      for (let j = 1; j <= 12; j++) {
        const t = j / 13
        part('sphere', light, s * (w * t - 0.112), base + h * (1 - t), 2.209, 0.027, 0.029, 0.028, true)
      }
    }
  }
  for (const [x, y, z] of pendants(i)) {
    part('sphere', 0xffdb8a, x, y - 0.044, z, 0.086, 0.102, 0.086, true)
    part('disc', 0x786040, x, y + 0.055, z, 0.071, 0.061, 0.071)
  }
  const lampX = i % 2 === 0 ? -1.31 : 1.31
  part('disc', frame, lampX, 1.007, 0.03, 0.021, 1.206, 0.021)
  part('disc', 0xffbf6c, lampX, 1.57, 0.03, 0.197, 0.23, 0.197, true)
  part('disc', 0x714124, lampX, 1.687, 0.03, 0.195, 0.015, 0.195)
  part('disc', 0x342820, -0.98, 0.56, 2.64, 0.058, 0.34, 0.058)
  part('disc', brown, -0.98, 0.75, 2.64, 0.26, 0.05, 0.26)
  part('disc', light, -0.98, 0.84, 2.64, 0.05, 0.13, 0.05, true)
  part('disc', 0x1e2529, 1.12, 4.41, -1.7, 0.12, 1.98, 0.12)
  part('disc', 0x141d26, 1.12, 5.39, -1.7, 0.2, 0.11, 0.2)
  for (let n = 0; n < 2; n++) {
    wood(0xbf926a, 0, 0.24 - n * 0.13, 3.49 + n * 0.3, 4.79, 0.15, 0.33)
    for (const x of [-1.95, 0, 1.95])
      box(light, x, 0.25 - n * 0.13, 3.66 + n * 0.3, 0.125, 0.047, 0.035, true)
  }
  if (i === 0) sauna(b, 3.83, 0.66, true)
  if (i === 1 || i === 3) spa(b, 1.65, 3.12, i === 3)
  const site = sites[i]
  if (site.pool) pool(b, site.pool)
  if (i === 3) pergola(b)
  if (i === 4) {
    sauna(b, 4.7, 3.07)
    spa(b, -2.35, 4.32)
  }
  const group = b.finish()
  group.position.set(site.x, 0, site.z)
  group.rotation.y = site.yaw
  group.scale.setScalar(site.scale)
  const anchor = group.localToWorld(new Vector3(0, base + h + 0.33, 1.9))
  return { group, anchor }
}
