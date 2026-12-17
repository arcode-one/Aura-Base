import {
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  MOUSE,
  OrthographicCamera,
  PointLight,
  Raycaster,
  Scene,
  TOUCH,
  Vector2,
  Vector3,
  WebGLRenderer,
  MeshBasicMaterial,
  Mesh,
  RingGeometry,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { cabin, kit, sites } from './models'
import { woodland } from './woodland'
import { surfaces, type Surfaces } from './surfaces'
import { lighting } from './lighting'

export interface MapPose {
  position: number[]
  target: number[]
  zoom: number
}
export function createScene(
  context: WebGL2RenderingContext,
  labels: HTMLElement[],
  saved: MapPose | null,
  onChange: (pose: MapPose) => void,
  textures: Surfaces,
  elapsed = 0,
  interactionLayer?: HTMLElement,
) {
  const canvas = context.canvas as HTMLCanvasElement
  const renderer = new WebGLRenderer({ canvas, context })
  const lightPass = lighting(renderer)
  // В WebKit под Windows смена размера буфера после первого кадра скрывает слой WebGL.
  // Оставляем буфер прежним, пропорции при изменении окна задаёт камера.
  const fixedBuffer = navigator.platform.startsWith('Win') && navigator.vendor.startsWith('Apple')
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new Scene()
  scene.background = new Color(0x10232e)
  scene.fog = new FogExp2(0x0b161f, 0.0048)
  const sky = new HemisphereLight(0xfff0d7, 0x829cbb, 0.96)
  const sun = new DirectionalLight(0xffd5a5, 2.14)
  sun.position.set(-12, 23, 12)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -22, right: 22, bottom: -22, top: 22, near: 0.1, far: 65 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.bias = -0.00045
  sun.shadow.normalBias = 0.025
  sun.shadow.radius = 2
  const rim = new DirectionalLight(0x9acfff, 1.35)
  rim.position.set(6, 7, -10)
  const parts = kit(textures)
  parts.time.value = elapsed
  const landscape = woodland(parts, textures)
  const lodges = sites.map((_, i) => cabin(parts.batch(), i))
  const buildings = lodges.map((c) => c.group)
  const ring = new Mesh(new RingGeometry(3.88, 3.98, 64), new MeshBasicMaterial({ color: 0xffc270 }))
  ring.rotation.x = -Math.PI / 2
  ring.visible = false
  const fire = new PointLight(0xff982e, 10, 4.8)
  fire.position.set(0, 0.96, 0.73)
  for (const building of buildings) {
    const glow = new PointLight(0xffae57, 6, 5)
    glow.position.set(0, 1.65, 2.45)
    building.add(glow)
  }
  scene.add(sky, sun, rim, fire, landscape.group, ...buildings, ring)
  for (const light of [sky, sun, rim, fire]) light.layers.enable(1)
  for (const building of buildings)
    building.traverse((object) => {
      if (object instanceof Mesh && object.material !== parts.water.material) object.layers.enable(1)
    })

  const camera = new OrthographicCamera(-18, 18, 12, -12, 0.1, 150)
  const home = new Vector3(0, 1.5, 0)
  camera.position.set(0, 34, 45)
  const controls = new OrbitControls(camera, interactionLayer ?? canvas)
  controls.mouseButtons.LEFT = MOUSE.PAN
  controls.mouseButtons.RIGHT = MOUSE.ROTATE
  controls.touches.ONE = TOUCH.PAN
  controls.touches.TWO = TOUCH.DOLLY_ROTATE
  controls.target.copy(home)
  controls.cursor.copy(home)
  controls.maxTargetRadius = 15
  controls.screenSpacePanning = true
  controls.minPolarAngle = 0.27
  controls.maxPolarAngle = 1.04
  controls.minZoom = 1
  controls.maxZoom = 2.5
  controls.rotateSpeed = 0.58
  controls.zoomSpeed = 1.35
  controls.zoomToCursor = true
  controls.update()
  controls.saveState()
  if (saved) {
    camera.position.fromArray(saved.position)
    controls.target.fromArray(saved.target)
    camera.zoom = saved.zoom
    controls.update()
  }
  let width = 0,
    height = 0,
    frame = 0
  let labelWidth = 0,
    labelHeight = 0
  const point = new Vector3()
  function updateView() {
    const renderWidth = canvas.width / renderer.getPixelRatio()
    landscape.lights.material.size = Math.min(42, renderWidth * 0.032) * camera.zoom
    parts.air.density.value = (canvas.width * camera.zoom) / (camera.right - camera.left)
    parts.water.reflect(renderer, scene, camera)
    for (const [i, lodge] of lodges.entries()) {
      point.copy(lodge.anchor).project(camera)
      const label = labels[i]
      const x = ((point.x + 1) * width) / 2,
        y = ((1 - point.y) * height) / 2
      const inset = labelWidth / 2 + 6
      label.style.left = Math.max(inset, Math.min(width - inset, x)) + 'px'
      label.style.top = Math.max(labelHeight + 8, y) + 'px'
      label.style.visibility =
        x < 0 || x > width || y < -labelHeight || y > height ? 'hidden' : 'visible'
      label.style.zIndex = String(100 - Math.round(point.z * 80))
    }
  }
  // Метки и зеркальные камеры зависят лишь от ракурса. На неподвижной
  // карте обновляем только окружение, максимум 30 кадров в секунду.
  let viewChanged = true,
    dirty = true,
    visible = false,
    playing = true,
    disposed = false
  let previous = 0,
    next = 0
  const interval = 1000 / 30
  function schedule() {
    if (!frame && !disposed && visible && !document.hidden && width && height && (dirty || playing))
      frame = requestAnimationFrame(render)
  }
  function render(timestamp: number) {
    frame = 0
    if (!visible || document.hidden || disposed || !width || !height) return
    if (!dirty && (!playing || timestamp + 1 < next)) {
      schedule()
      return
    }
    if (playing) {
      if (previous) parts.time.value += Math.min(0.1, (timestamp - previous) * 0.001)
      previous = timestamp
      if (timestamp + 1 >= next) next = Math.max(next + interval, timestamp + interval * 0.5)
    }
    const t = parts.time.value
    fire.intensity =
      8.7 + 1.28 * Math.sin(t * 5.1) + 0.93 * Math.sin(t * 8.7) + 0.52 * Math.cos(17.31 * t)
    fire.position.set(
      0.058 * Math.sin(t * 4.3),
      0.884 + 0.056 * Math.sin(5.1 * t),
      0.73 + 0.04 * Math.cos(t * 6.9),
    )
    if (viewChanged) updateView()
    lightPass.render(scene, camera)
    // В WebKit на Windows неподвижная карта может остаться чёрной после первого кадра.
    dirty = fixedBuffer && !playing && viewChanged
    viewChanged = false
    schedule()
  }
  function invalidate() {
    dirty = true
    schedule()
  }
  function resume() {
    if (frame) cancelAnimationFrame(frame)
    frame = previous = next = 0
    schedule()
  }
  function animate(enabled: boolean) {
    playing = enabled
    resume()
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    resume()
  })
  visibility.observe(canvas)
  document.addEventListener('visibilitychange', resume)
  function resize() {
    const initial = !width || !height
    width = canvas.clientWidth
    height = canvas.clientHeight
    labelWidth = labels[0].offsetWidth
    labelHeight = labels[0].offsetHeight
    if (!width || !height) return
    const aspect = width / height
    const h = Math.max(11.9, 17.4 / aspect)
    Object.assign(camera, { left: -h * aspect, right: h * aspect, top: h, bottom: -h })
    camera.updateProjectionMatrix()
    if (!fixedBuffer || initial) {
      // Ограничиваем память многовыборочного буфера на широких экранах.
      const density = Math.min(window.devicePixelRatio, 1.75, Math.sqrt(2600000 / (width * height)))
      renderer.setDrawingBufferSize(width, height, density)
    }
    viewChanged = true
    invalidate()
  }
  const cameraOffset = new Vector3()
  function changed() {
    // Сдвиг вдоль луча сохраняет точку под мышью и центр вращения на уровне домиков.
    if (controls.target.y !== home.y) {
      cameraOffset.subVectors(camera.position, controls.target)
      controls.target.addScaledVector(cameraOffset, (home.y - controls.target.y) / cameraOffset.y)
      controls.target.sub(home).clampLength(0, controls.maxTargetRadius).add(home)
      camera.position.copy(controls.target).add(cameraOffset)
      camera.updateMatrixWorld()
    }
    viewChanged = true
    onChange({
      position: camera.position.toArray(),
      target: controls.target.toArray(),
      zoom: camera.zoom,
    })
    invalidate()
  }
  controls.addEventListener('change', changed)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  const ray = new Raycaster()
  const pointer = new Vector2()
  function pick(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    )
    ray.setFromCamera(pointer, camera)
    const hit = ray.intersectObjects(buildings, true)[0]
    return hit ? buildings.indexOf(hit.object.parent as (typeof buildings)[number]) : null
  }
  function highlight(i: number | null) {
    ring.visible = i !== null
    if (i !== null) ring.position.set(sites[i].x, 0.08, sites[i].z)
    invalidate()
  }
  function zoom(step: number) {
    camera.zoom = Math.min(2.5, Math.max(1, camera.zoom + step))
    camera.updateProjectionMatrix()
    changed()
  }
  function key(e: KeyboardEvent) {
    switch (e.key) {
      case 'ArrowLeft':
        controls.rotateLeft(0.19)
        break
      case 'ArrowRight':
        controls.rotateLeft(-0.19)
        break
      case 'ArrowUp':
        controls.rotateUp(0.11)
        break
      case 'ArrowDown':
        controls.rotateUp(-0.11)
        break
      case '+':
      case '=':
        zoom(0.5)
        break
      case '-':
        zoom(-0.5)
        break
      case 'Home':
        controls.reset()
        break
      default:
        return
    }
    e.preventDefault()
    controls.update()
  }
  function dispose() {
    disposed = true
    cancelAnimationFrame(frame)
    visibility.disconnect()
    document.removeEventListener('visibilitychange', resume)
    observer.disconnect()
    controls.removeEventListener('change', changed)
    controls.dispose()
    ring.geometry.dispose()
    ring.material.dispose()
    sun.shadow.dispose()
    landscape.dispose()
    lightPass.dispose()
    parts.dispose()
    textures.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return {
    dispose,
    pick,
    highlight,
    zoom,
    key,
    animate,
    get elapsed() {
      return parts.time.value
    },
    reset: () => controls.reset(),
  }
}
export { surfaces }
