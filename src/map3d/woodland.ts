import {
  AdditiveBlending,
  CanvasTexture,
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  PointsMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { pines, type Pine } from './pines'
import { generator, paint, type Surfaces } from './surfaces'
import { kit, overlapsPool, sites, treeHeight } from './models'

type Point = [number, number]
const paths: Point[][] = [
  [
    [-0.8, 20],
    [0.2, 12],
    [-0.8, 6],
    [-2.8, 1.3],
    [-1.6, -1.7],
    [1.6, -1.7],
    [2.8, 1.3],
    [0.7, 3.8],
    [-1.34, 4.2],
  ],
  [
    [-2.7, 0.2],
    [-5.8, -0.5],
    [-8.9, -2.8],
  ],
  [
    [2.7, 0.2],
    [5.8, -0.5],
    [9.1, -3.1],
  ],
  [
    [0, -2.1],
    [-0.65, -4.5],
  ],
  [
    [-0.4, 8.2],
    [-2.5, 8.4],
    [-4.7, 7.6],
    [-6.3, 9.1],
  ],
  [
    [0.08, 9.7],
    [2.5, 8.5],
    [4.4, 7.2],
    [5.65, 8.62],
  ],
]

// Границы считаем в осях каждого домика с учётом его поворота.
function insideDeck(x: number, z: number) {
  return sites.some((site, i) => {
    const dx = (x - site.x) / site.scale,
      dz = (z - site.z) / site.scale
    const c = Math.cos(site.yaw),
      s = Math.sin(site.yaw)
    const u = dx * c - dz * s,
      v = dz * c + dx * s
    if (Math.abs(u) < 3.05 && v > -3.6 && v < 4.2) return true
    if (i === 3 && u < 0 && u > -4.68 && v > -1.36 && v < 2.72) return true
    if (i === 4 && Math.abs(u + 2.35) < 1.17 && v > 3.14 && v < 6.1) return true
    return i === 4 && Math.abs(u - 4.7) < 1.25 && Math.abs(v - 3.07) < 1.38
  })
}

// Бесшовное отражение небольших участков мха и гравия с фотографий Aura.
function paving(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const tile = paint(w * 2, h * 2)
  tile.translate(w, h)
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      tile.save()
      tile.scale(sx, sy)
      tile.drawImage(img, x, y, w, h, 0, 0, w, h)
      tile.restore()
    }
  const brush = ctx.createPattern(tile.canvas, 'repeat')!
  brush.setTransform(new DOMMatrix().scale(0.019))
  return brush
}

export function woodland(parts: ReturnType<typeof kit>, surfaces: Surfaces) {
  const b = parts.batch(),
    { part, box, wood } = b
  const random = generator(812)
  const resolution = 3072,
    ground = paint(resolution),
    extent = 72
  ground.translate(resolution / 2, resolution / 2)
  ground.scale(resolution / extent, resolution / extent)
  const grass = paving(ground, surfaces.moss, 1080, 668, 112, 96)
  const gravel = paving(ground, surfaces.pebbles, 690, 974, 137, 94)
  ground.fillStyle = grass
  ground.fillRect(-38, -38, 76, 76)
  ground.globalAlpha = 0.23
  ground.fillStyle = '#132927'
  ground.fillRect(-46, -46, 92, 92)
  ground.globalAlpha = 1
  function halo(x: number, z: number, r: number, color: string) {
    const g = ground.createRadialGradient(x, z, 0, x, z, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    ground.fillStyle = g
    ground.fillRect(x - r, z - r, r * 2, r * 2)
  }
  halo(0, 0, 24, '#46532813')
  for (let j = 0; j < 620; j++)
    halo(random() * 48 - 24, random() * 48 - 24, 0.4 + random() * 3, j % 2 ? '#bea24e28' : '#021a24aa')
  const lamps: number[] = [],
    walks: Vector3[] = []
  function light(x: number, y: number, z: number, strength = 1) {
    lamps.push(x, y, z)
    halo(x, z, 1.64 * strength, '#ffae459b')
    halo(x, z, 0.63 * strength, '#ffd57da9')
  }
  for (const nodes of paths) {
    const curve = new CatmullRomCurve3(nodes.map(([x, z]) => new Vector3(x, 0, z)))
    const points = curve.getSpacedPoints(Math.ceil(curve.getLength() * 4))
    walks.push(...points)
    ground.beginPath()
    for (const p of points) ground.lineTo(p.x, p.z)
    ground.lineCap = 'round'
    ground.lineJoin = 'round'
    for (const [width, color] of [
      [1.24, '#17211cb0'],
      [1.1, '#604931'],
      [1.04, gravel],
    ] as const) {
      ground.strokeStyle = color
      ground.lineWidth = width
      ground.stroke()
    }
    for (let j = 3; j < points.length - 2; j += 12) {
      const n = points[j + 1]
        .clone()
        .sub(points[j])
        .normalize()
        .multiplyScalar(j % 24 === 3 ? 0.78 : -0.78)
      const x = points[j].x + n.z,
        z = points[j].z - n.x
      if (Math.hypot(x, z - 0.73) < 2.62) continue
      box(0x30291f, x, 0.22, z, 0.078, 0.44, 0.078)
      box(0xffdb83, x, 0.5, z, 0.085, 0.14, 0.085, true)
      box(0x30291f, x, 0.59, z, 0.11, 0.04, 0.11)
      light(x, 0.52, z)
    }
  }
  for (const { x, z, yaw, scale, pool } of sites) {
    halo(x, z, 5.4, '#071219')
    const fx = x + Math.sin(yaw) * 3 * scale,
      fz = z + Math.cos(yaw) * 3 * scale
    halo(fx, fz, 4.9, '#ff983bd4')
    for (const sign of [-1, 1]) {
      light(
        fx + sign * 2.7 * scale * Math.cos(yaw),
        1.12 * scale,
        fz - sign * 2.7 * scale * Math.sin(yaw),
        1.3,
      )
      const stepX = x + (Math.cos(yaw) * sign * 1.95 + Math.sin(yaw) * 3.98) * scale
      const stepZ = z + (Math.cos(yaw) * 3.98 - Math.sin(yaw) * sign * 1.95) * scale
      light(stepX, 0.18 * scale, stepZ, 0.64)
      if (pool) {
        const u = pool.x + sign * (pool.width / 2 + 0.18)
        const v = pool.z + 1.17
        const px = x + (Math.cos(yaw) * u + Math.sin(yaw) * v) * scale
        const pz = z + (Math.cos(yaw) * v - Math.sin(yaw) * u) * scale
        light(px, 0.66 * scale, pz, 0.82)
      }
    }
  }
  // Площадка с костром в центре
  ground.fillStyle = gravel
  ground.beginPath()
  ground.arc(0, 0.73, 2.38, 0, Math.PI * 2)
  ground.fill()
  halo(0, 0.73, 3.8, '#372115f4')
  part('disc', 0x201c17, 0, 0.11, 0.73, 0.72, 0.22, 0.72)
  const fire = generator(420)
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    part(
      'rock',
      i % 3 ? 0x816958 : 0x5c4d42,
      Math.sin(a) * 0.7,
      0.18,
      Math.cos(a) * 0.7 + 0.73,
      0.15,
      0.13 + fire() * 0.1,
      0.17,
    ).y = a
    const radius = 0.17 + fire() * 0.33
    part(
      'rock',
      i % 3 ? 0xb83108 : 0xff7a19,
      Math.sin(a) * radius,
      0.228,
      0.73 + Math.cos(a) * radius,
      0.094,
      0.045,
      0.086,
      true,
    )
    if (i % 2 === 0)
      part(
        'disc',
        0x4c2b16,
        Math.sin(a) * 0.27,
        0.39,
        0.73 + Math.cos(a) * 0.27,
        0.075,
        0.72,
        0.075,
      ).set(-0.88, a, 0, 'YXZ')
  }
  for (const a of [-2.32, -1.34, -0.46, 0.65, 1.52, 2.48]) {
    const sx = Math.sin(a),
      sz = Math.cos(a)
    const slat = (u: number, y: number, v: number, w: number, h: number, d: number, tilt = 0) => {
      wood(0xbc7743, sx * v + sz * u, y, 0.73 + sz * v - sx * u, w, h, d).set(tilt, a, 0, 'YXZ')
    }
    halo(sx * 1.78, 0.73 + sz * 1.78, 0.85, '#100903fd')
    for (let i = -2; i <= 2; i++) {
      slat(i * 0.126, 0.36, 1.75, 0.11, 0.06, 0.6, 0.1)
      slat(i * 0.126, 0.65, 2.07, 0.11, 0.78 - 0.02 * i * i, 0.06, 0.28)
    }
    for (const side of [-0.34, 0.34]) {
      slat(side, 0.56, 1.78, 0.11, 0.05, 0.59)
      slat(side, 0.27, 1.56, 0.06, 0.54, 0.07)
      slat(side, 0.18, 2, 0.06, 0.36, 0.07)
    }
  }
  halo(0, 0.73, 1.54, '#ec792473')
  for (let j = 0; j < 64000; j++) {
    ground.fillStyle = j % 2 ? '#edc17322' : '#061c2444'
    ground.fillRect(random() * 46 - 23, random() * 46 - 23, random() * 0.13, 0.054)
  }
  // Держим кроны в стороне от фасадов и проходов.
  const nearPath = (x: number, z: number) => walks.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 1.6)
  const trees: Pine[] = []
  function plant(x: number, z: number, radius: number, height: number) {
    // Учитываем крайние ветви кроны и отклонение на ветру.
    if (overlapsPool(x, z, 1.25 * radius + 0.05 * height + 0.05)) return false
    trees.push({ x, z, radius, height })
    return true
  }
  for (const [x, z, fullHeight, radius] of [
    [-4.84, -7.42, 7.3, 1.31],
    [-5.16, -5.06, 2.38, 0.83],
    [-4.13, -6.21, 3.54, 0.87],
    [5.06, -6.65, 7.62, 1.43],
    [4.25, -5.53, 2.95, 0.79],
    [6.31, -5.59, 3.82, 0.94],
    [4.91, -8.92, 5.25, 1.05],
    [-4.87, -9.6, 4.76, 0.94],
    [-12.83, 1.26, 5.81, 1.25],
    [12.25, 3.64, 4.9, 1.16],
  ]) {
    const height = treeHeight(x, z, fullHeight)
    if (!plant(x, z, radius, height)) continue
    halo(x, z, radius * 1.83, '#000901ee')
    part('trunk', 0x513823, x, height * 0.47, z, 0.023 * height, height * 0.94, 0.023 * height)
  }
  for (let j = 0; j < 3700; j++) {
    const x = random() * 66 - 33,
      z = random() * 66 - 33
    const distance = Math.hypot(x, z)
    if (distance > 34 || distance < 3.36 || nearPath(x, z)) continue
    const nearest = Math.min(...sites.map((site) => Math.hypot(site.x - x, (site.z + 1 - z) * 0.84)))
    if (nearest < 4.65 || (z > 8 && z < 13.95 && Math.abs(x) < 11.6 && Math.abs(x) > 2.6)) continue
    const border = distance > 13.7 || nearest > 5.45
    if (border && j < 1580 && distance < 30) {
      // Низкий подлесок со стороны въезда оставляет бассейны в поле зрения.
      const limit = z > 4 && Math.abs(x) < 12 ? Math.max(1.1, (z - 12.65) * 0.71) : 10
      const height = treeHeight(
        x,
        z,
        Math.min(
          limit * (0.78 + random() * 0.34),
          (4.5 + random() * 5.5) * (distance < 14.4 ? 0.5 : distance < 17.5 ? 0.83 : 1),
        ),
      )
      if (trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 2.1)) continue
      const radius = height * (0.141 + random() * 0.125)
      if (!plant(x, z, radius, height)) continue
      halo(x, z, radius * 2, '#000806ee')
      part('trunk', 0x4b372a, x, height * 0.46, z, 0.022 * height, height * 0.92, 0.022 * height)
    } else if (distance < 18.2) {
      const r = 0.06 + random() * 0.4
      if (j % 4 === 0) {
        if (!plant(x, z, r * 1.6, r * 4.25)) continue
      } else {
        const angle = random() * 6
        if (overlapsPool(x, z, r * 1.26)) continue
        part(
          'rock',
          j % 3 === 0 ? 0x545450 : j % 2 ? 0x495030 : 0x36432b,
          x,
          0.01,
          z,
          r * 1.26,
          r * 0.79,
          r,
        ).y = angle
      }
      halo(x, z, r * 1.9, '#06100fde')
    }
  }
  // Группы кустов, валунов и молодых елей по краям террас.
  const garden = generator(52)
  for (const [cx, cz] of [
    [-11.8, -3.3],
    [-5.3, -4.7],
    [4.4, -5.7],
    [7.1, -3.6],
    [13, -1.7],
    [-10, 9],
    [-8.37, 13.4],
    [-3.4, 12.4],
    [2.5, 12.6],
    [7.6, 14.2],
    [11.3, 12.7],
    [11.92, 8.2],
  ]) {
    for (let i = 0; i < 32; i++) {
      const a = garden() * 6.28,
        r = garden() * 1.7
      const x = cx + Math.cos(a) * r,
        z = cz + Math.sin(a) * r * 0.68
      if (nearPath(x, z) || insideDeck(x, z)) continue
      const size = (1 - r * 0.33) * (0.13 + garden() * 0.43)
      if (i % 4) {
        if (!plant(x, z, size, size * (0.78 + garden() * 1.1))) continue
      } else {
        if (overlapsPool(x, z, size * 1.35)) continue
        part('rock', i % 3 ? 0x535554 : 0x6a6659, x, 0.04, z, size * 1.35, size * 0.7, size).y = a
      }
      halo(x, z, size * 2.7, '#06100df0')
    }
  }
  const grasses: Pine[] = []
  // Группы травы и соцветия на границе тропинок.
  for (const p of walks) {
    for (let n = 0; n < 11; n++) {
      const a = random() * Math.PI * 2,
        r = 0.8 + random() * 2.2
      const x = p.x + Math.sin(a) * r,
        z = p.z + Math.cos(a) * r
      if (Math.hypot(x, z - 0.7) < 2.64 || insideDeck(x, z)) continue
      const gap = walks.reduce((best, p) => Math.min(best, (x - p.x) ** 2 + (z - p.z) ** 2), 100)
      if (gap < 0.29) continue
      const size = Math.min(0.085 + random() ** 1.65 * 0.307, gap * 0.34)
      if (overlapsPool(x, z, size * 2 + 0.05)) continue
      halo(x, z, size * 1.9, '#06100de0')
      grasses.push({ x, z, radius: size * 1.3, height: size })
      if (n === 4 && size > 0.21) {
        const hue = random() > 0.42 ? 0xeed8ac : 0x9d7694
        for (let j = 0; j < 9; j++) {
          const a = j * 2.4,
            r = random() * size * 0.9
          const u = x + Math.sin(a) * r,
            v = z + Math.cos(a) * r,
            h = size * (1.51 - r + random() * 0.48)
          box(0x50521c, u, h * 0.5, v, 0.014, h, 0.014)
          part('rock', hue, u, h, v, 0.044, 0.035, 0.038)
        }
      }
    }
  }
  const conifers = pines(trees, grasses, lamps, parts.time)
  const texture = new CanvasTexture(ground.canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  const floor = new Mesh(new PlaneGeometry(extent, extent), new MeshLambertMaterial({ map: texture }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const glow = paint(64)
  const gradient = glow.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [t, col] of [
    [0, '#ffebbe'],
    [0.18, '#ff9944a8'],
    [0.48, '#ff772244'],
    [1, '#ff620000'],
  ] as const)
    gradient.addColorStop(t, col)
  glow.fillStyle = gradient
  glow.fillRect(0, 0, 64, 64)
  const lightMap = new CanvasTexture(glow.canvas)
  lightMap.colorSpace = SRGBColorSpace
  const lights = new Points(
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute(lamps, 3)),
    new PointsMaterial({
      map: lightMap,
      transparent: true,
      size: 28,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  const group = new Group()
  group.add(floor, b.finish(), lights, conifers.group, parts.air.hearth)
  return {
    group,
    lights,
    dispose() {
      for (const mesh of [floor, lights]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      conifers.dispose()
      texture.dispose()
      lightMap.dispose()
    },
  }
}
