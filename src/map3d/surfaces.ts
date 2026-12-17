import { CanvasTexture, SRGBColorSpace, Texture } from 'three'
import gravel from '../../assets/A-01.webp'
import reflection from '../../assets/A-02.webp'
import forest from '../../assets/forest.webp'

export function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function paint(width: number, height = width) {
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  return sheet.getContext('2d')!
}

export function asTexture(context: CanvasRenderingContext2D) {
  const result = new CanvasTexture(context.canvas)
  result.colorSpace = SRGBColorSpace
  result.anisotropy = 4
  return result
}

function grain(isMetal: boolean) {
  const random = generator(isMetal ? 44 : 86)
  const ctx = paint(512, 256)
  ctx.fillStyle = isMetal ? '#dddfe3' : '#d6b590'
  ctx.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 6800; i++) {
    ctx.fillStyle = i % 2 ? '#ffffef26' : '#100e0b17'
    const l = random() * 145
    ctx.fillRect(random() * 560 - 48, random() * 280 - 12, isMetal ? 0.65 : l, isMetal ? l : 0.6)
  }
  if (isMetal) {
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#00000022')
    g.addColorStop(0.42, '#ffffff0d')
    g.addColorStop(1, '#0407099e')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 18; i++) {
      const x = (i * 512) / 18
      ctx.fillStyle = '#0c161b78'
      ctx.fillRect(x, 0, 2.4, 256)
      ctx.fillStyle = '#fff9'
      ctx.fillRect(x + 2.4, 0, 1.4, 256)
    }
  } else {
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = '#38170a35'
      ctx.fillRect(0, (i * 256) / 24, 512, 1)
    }
  }
  return asTexture(ctx)
}

function rockTexture() {
  const ctx = paint(256),
    rand = generator(44)
  ctx.fillStyle = '#babcbf'
  ctx.fillRect(0, 0, 256, 256)
  for (let scale = 32; scale >= 1; scale /= 2) {
    const tile = paint(256 / scale)
    const noise = tile.createImageData(tile.canvas.width, tile.canvas.height)
    for (let i = 0; i < noise.data.length; i += 4) {
      const shade = Math.round(rand() * 255)
      noise.data.fill(shade, i, i + 3)
      noise.data[i + 3] = 255
    }
    tile.putImageData(noise, 0, 0)
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = 0.52
    ctx.drawImage(tile.canvas, 0, 0, 256, 256)
  }
  return asTexture(ctx)
}

// В сборке для file:// локальные источники текстур встроены в скрипт.
export async function surfaces() {
  const [moss, pebbles, pines] = await Promise.all(
    [forest, gravel, reflection].map(async (url) => {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    }),
  )
  const trees = new Texture(pines)
  trees.colorSpace = SRGBColorSpace
  trees.needsUpdate = true
  const granite = rockTexture(),
    metal = grain(true),
    wood = grain(false)
  return {
    trees,
    pebbles,
    granite,
    metal,
    wood,
    moss,
    dispose() {
      for (const t of [trees, granite, metal, wood]) t.dispose()
    },
  }
}
export type Surfaces = Awaited<ReturnType<typeof surfaces>>
