import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
} from 'three'
import { asTexture, generator, paint } from './surfaces'
import { wind } from './wind'

// Одна ветка с боковыми побегами и хвоей. Её текстуру используют все деревья.
function spray() {
  const c = paint(320, 448),
    rand = generator(16)
  c.lineCap = 'round'
  function line(x: number, y: number, u: number, v: number, w: number, color: string) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  line(160, 446, 160, 20, 5, '#494432')
  function twig(x: number, y: number, a: number, length: number) {
    const dx = Math.sin(a),
      dy = -Math.cos(a)
    line(x, y, x + dx * length, y + dy * length, 2.4, '#293e31')
    const shade = rand()
    for (let j = 0; j < length * 1.6; j++) {
      const t = rand(),
        u = x + dx * length * t,
        v = y + dy * length * t
      const angle = a + (rand() - 0.5) * 2.65
      const size = (5 + rand() * 19) * (1.12 - t * 0.52)
      const lum = 12 + rand() * 26 + t * 18 + shade * 11
      line(
        u,
        v,
        u + Math.sin(angle) * size,
        v - Math.cos(angle) * size,
        1.3 + rand() * 2.2,
        'hsl(' + (149 + rand() * 33) + ',26%,' + lum + '%)',
      )
    }
  }
  for (let i = 0; i < 34; i++) {
    const y = 440 - i * 11.1
    const dir = i % 2 ? 1 : -1
    const a = dir * (0.6 + rand() * 0.57)
    const length = (71 + rand() * 57) * (0.4 + (0.6 * y) / 440)
    for (let j = 0; j < 5; j++) {
      const t = j / 6
      twig(
        160 + Math.sin(a) * length * t,
        y - Math.cos(a) * length * t,
        a + (j % 2 ? -1 : 1) * 0.63,
        length * (0.43 - t * 0.17),
      )
    }
    twig(160, y, a, length)
  }
  twig(160, 107, 0, 85)
  return asTexture(c)
}

// Складываем ветви по центральной жилке и распределяем спиралью с разным наклоном.
function crown(layers: number) {
  const rand = generator(777)
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  for (let i = 0; i < layers; i++) {
    const t = i / layers
    const a = 2.4 * i + rand() * 0.56
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const len = (0.69 + rand() * 0.52) * Math.pow(1 - t, 0.57)
    const start = 0.13 + 0.79 * t
    const tilt = (t - 0.42) * 0.2 + rand() * 0.085 - 0.018
    const brightness = (0.51 + t * 0.55) * (0.47 + rand() * 0.73)
    const first = vertices.length / 3
    for (let k = 0; k < 3; k++) {
      const along = k / 2
      for (let j = -1; j <= 1; j++) {
        const side = j * len * (k === 0 ? 0.21 : k === 1 ? 0.42 : 0.25)
        vertices.push(
          dx * along * len + dz * side,
          start + tilt * along + (k === 1 ? -0.024 : 0) - Math.abs(side) * 0.14,
          dz * along * len - dx * side,
        )
        uv.push((j + 1) / 2, along)
        const light = brightness * (0.12 + 1.22 * along * along)
        colors.push(light, light, light)
        const n = first + 3 * k + j + 1
        if (k < 2 && j < 1) indices.push(n, n + 3, n + 1, n + 1, n + 3, n + 4)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export interface Pine {
  x: number
  z: number
  radius: number
  height: number
}
// Изогнутые листья, черешки и побеги с разной высотой и густотой.
function tuft() {
  const rand = generator(710)
  const points: number[] = [],
    colours: number[] = [],
    index: number[] = []
  for (let i = 0; i < 21; i++) {
    const a = rand() * 6.28,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const spread = 0.19 + rand() * 0.91,
      h = 0.56 + rand() * 0.72,
      shade = 0.3 + 0.68 * rand()
    const w = 0.026 + 0.092 * rand()
    const n = points.length / 3
    for (let k = 0; k <= 3; k++) {
      const t = k / 3,
        reach = spread * (0.1 + t * t * 0.85),
        width = w * (1 - t * t)
      const y = h * t * (1.71 - 1.11 * spread * t)
      points.push(
        dx * reach - dz * width,
        y,
        dz * reach + dx * width,
        dx * reach + dz * width,
        y + 0.024,
        dz * reach - dx * width,
      )
      const lum = shade * (0.18 + t * 1.12)
      colours.push(lum * 0.76, lum, lum * 0.7, lum, lum * 0.96, lum * 0.75)
      const j = n + 2 * k
      if (k < 3) index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export function pines(trees: Pine[], grasses: Pine[], lamps: number[], time: { value: number }) {
  const needles = spray()
  const material = new MeshLambertMaterial({
    map: needles,
    alphaTest: 0.39,
    side: DoubleSide,
    vertexColors: true,
  })
  const group = new Group()
  const meadow = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true })
  wind(material, time, 'crown')
  wind(meadow, time, 'grass')
  const tmp = new Object3D(),
    rand = generator(693),
    color = new Color()
  function plant(plants: Pine[], layers: number) {
    const mesh = new InstancedMesh(
      layers ? crown(layers) : tuft(),
      layers ? material : meadow,
      plants.length,
    )
    plants.forEach(({ x, z, radius, height }, i) => {
      tmp.position.set(x, 0, z)
      tmp.scale.set(radius, height, radius)
      tmp.rotation.y = rand() * Math.PI * 2
      tmp.updateMatrix()
      mesh.setMatrixAt(i, tmp.matrix)
      const shade = 0.2 + rand() * 0.53
      if (layers) color.setRGB(shade * (0.71 + rand() * 0.6), shade, shade * (0.68 + rand() * 0.23))
      else color.setRGB(shade * (0.11 + rand() * 0.19), shade * 0.3, shade * 0.073)
      let light = 0
      for (let j = 0; j < lamps.length; j += 3) {
        const d = (lamps[j] - x) ** 2 + (lamps[j + 2] - z) ** 2
        if (d < 6) light += 1 / (0.61 + d * d)
      }
      color.r += light * 0.245
      color.g += light * 0.087
      color.b += light * 0.01
      mesh.setColorAt(i, color)
    })
    mesh.receiveShadow = true
    mesh.castShadow = layers > 0
    group.add(mesh)
    return mesh
  }
  const tall = plant(
    trees.filter((t) => t.height >= 2),
    82,
  )
  const shrubs = plant(
    trees.filter((t) => t.height < 2),
    24,
  )
  const leaves = plant(grasses, 0)
  return {
    group,
    dispose() {
      for (const mesh of [tall, shrubs, leaves]) {
        mesh.dispose()
        mesh.geometry.dispose()
      }
      material.dispose()
      meadow.dispose()
      needles.dispose()
    },
  }
}
