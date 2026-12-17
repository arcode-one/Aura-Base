import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Свет рассчитывается в координатах комнаты. Число источников в сцене
// не растёт вместе с количеством апартаментов и светильников в них.
function roomMaterial(finish: 'timber' | 'fabric' | 'solid' | 'sauna') {
  return new ShaderMaterial({
    defines: { [finish.toUpperCase()]: 1 },
    vertexShader: `
      varying vec3 p, n, albedo;
      void main() {
        vec4 local = instanceMatrix * vec4(position,1.);
        p = local.xyz;
        mat3 basis = mat3(instanceMatrix);
        n = normalize(basis * (normal / vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        albedo = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * local;
      }`,
    fragmentShader: `
      varying vec3 p, n, albedo;
      float hash(vec2 v) { return fract(52.982 * fract(dot(v,vec2(.06711,.005837)))); }
      float lamp(vec3 at, float size){
        vec3 r=at-p;
        float distance2=dot(r,r);
        float incidence=max(dot(normalize(n),normalize(r)),0.);
        return (.068 + .932*incidence)/(size+distance2);
      }
      void main(){
        vec3 colour = albedo;
        float noise=hash(gl_FragCoord.xy)-.5;
        #if defined(TIMBER) || defined(SAUNA)
          vec2 coords = abs(n.z)>.7 ? p.xy : vec2(p.z,abs(n.y)>.9?p.x:p.y);
          float plank=coords.y*7.;
          float grain=sin(plank*41.+1.8*sin(coords.x*3.+plank));
          float seam=smoothstep(.0,.08+fwidth(plank),fract(plank));
          colour *= (.76+.27*hash(vec2(floor(plank),0.))+.065*grain+.10*noise)*(.71+.29*seam);
        #else
          colour *= 1.+.11*noise;
        #endif
        #ifdef SAUNA
          float lux = .12 + .89*lamp(vec3(-.72,1.64,-.51),.12)
                     + .24*lamp(vec3(.48,.8,.25),.08)+.67*lamp(vec3(.4,2.1,-.38),.17);
          float ao=.46+.54*smoothstep(.18,.57,p.y);
          ao *= .53+.47*smoothstep(.0,.28,.99-abs(p.x));
        #else
          float loft=smoothstep(2.62,2.83,p.y);
          float lower=.71*lamp(vec3(.18,1.76,.94),.25)+.63*lamp(vec3(1.09,1.4,-.78),.12)
                     + 1.4*lamp(vec3(-.61,1.8,-1.89),.2);
          float upper=.85*lamp(vec3(0.,4.18,-.86),.25)+.72*lamp(vec3(-.47,3.54,-2.16),.15);
          float lux=.092+mix(lower,upper,loft)+1.37*lamp(vec3(-.12,3.55,1.16),.25);
          float ao=.59+.41*smoothstep(.4,.94,p.y);
          if (p.y<.459) {
            ao*=.25+.75*smoothstep(.0,.32,length(max(abs(p.xz-vec2(0.,-.30))-vec2(.9,.38),vec2(0.))));
            ao*=.27+.73*smoothstep(.24,.68,length((p.xz-vec2(0.,.77))*vec2(.77,1.)));
          }
          ao *= .54+.46*smoothstep(0.,.42,(5.96-p.y)*.45-abs(p.x));
        #endif
        #ifdef FABRIC
          colour*=.43+.05*sin(390.*p.z)*cos(520.*p.x);
        #endif
        vec3 rgb=colour*vec3(2.11,.88,.25)*lux*ao;
        rgb=rgb/(vec3(1.)+rgb*.19);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Стекло отражает кроны. Положение отражения меняется при обходе фасада.
function windows(trees?: Texture) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { trees: { value: trees ?? null } },
    vertexShader: `
      varying vec3 point, direction;
      void main(){
        point=position;
        vec3 view=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z);
        direction=reflect(-view,vec3(0.,0.,1.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D trees;
      varying vec3 point, direction;
      void main(){
        vec3 ray=normalize(direction);
        vec2 uv=point.xy*.058 + ray.xy*.48 + vec2(.11,.76);
        uv.x=.01+.208*abs(fract(uv.x*2.35)*2.-1.);
        vec3 reflection=texture2D(trees, vec2(uv.x,clamp(uv.y,.46,.99))).rgb;
        float fade=pow(1.-abs(ray.z),3.);
        vec3 glass=vec3(.002,.005,.006)+reflection*vec3(.21,.17,.13);
        gl_FragColor=vec4(glass,.18+.61*fade+.085*smoothstep(1.,5.,point.y));
        #include <colorspace_fragment>
      }`,
  })
}

export function roomKit(trees?: Texture) {
  const geometry = {
    timber: new BoxGeometry(),
    solid: new BoxGeometry(),
    sauna: new BoxGeometry(),
    fabric: new RoundedBoxGeometry(1, 1, 1, 2, 0.19),
    round: new CylinderGeometry(1, 1, 1, 24),
    globe: new SphereGeometry(1, 16, 10),
  }
  const timber = roomMaterial('timber'),
    solid = roomMaterial('solid'),
    sauna = roomMaterial('sauna')
  const fabric = roomMaterial('fabric'),
    glass = windows(trees)
  const materials = { timber, solid, sauna, fabric, round: solid, globe: solid }
  const instances: InstancedMesh[] = []
  const panels: BufferGeometry[] = []
  function build(group: Group, x = 0, z = 0) {
    const pieces = new Map<keyof typeof geometry, { node: Object3D; colour: number }[]>()
    function add(
      kind: keyof typeof geometry,
      colour: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ): Euler {
      const node = new Object3D()
      node.position.set(x, y, z)
      node.scale.set(w, h, d)
      if (!pieces.has(kind)) pieces.set(kind, [])
      pieces.get(kind)!.push({ node, colour })
      return node.rotation
    }
    function glazing(vertices: number[], index: number[]) {
      const geo = new BufferGeometry()
      geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
      geo.setIndex(index)
      const mesh = new Mesh(geo, glass)
      mesh.position.set(x, 0, z)
      group.add(mesh)
      panels.push(geo)
    }
    function finish() {
      const tint = new Color()
      for (const [kind, items] of pieces) {
        const mesh = new InstancedMesh(geometry[kind], materials[kind], items.length)
        mesh.position.set(x, 0, z)
        items.forEach(({ node, colour }, i) => {
          node.updateMatrix()
          mesh.setMatrixAt(i, node.matrix)
          mesh.setColorAt(i, tint.setHex(colour))
        })
        group.add(mesh)
        instances.push(mesh)
      }
    }
    return { add, glazing, finish }
  }
  function dispose() {
    for (const mesh of instances) mesh.dispose()
    for (const geo of [...panels, ...Object.values(geometry)]) geo.dispose()
    for (const mat of [timber, solid, fabric, sauna, glass]) mat.dispose()
  }
  return { build, dispose }
}

export type Room = ReturnType<ReturnType<typeof roomKit>['build']>

const oak = 0xbe8d5f,
  cedar = 0xe7bd87,
  iron = 0x342923,
  cream = 0xeee1ca

export function pendants(i: number) {
  return i % 2
    ? [
        [-0.12, 3.55, 1.16],
        [0.27, 3.31, 1.09],
        [-0.35, 3.09, 1.06],
      ]
    : [
        [0.18, 3.27, 1.16],
        [-0.18, 3.69, 0.99],
      ]
}

export function furnish({ add, glazing, finish }: Room, i: number) {
  const wood = add.bind(null, 'timber'),
    bar = add.bind(null, 'solid'),
    soft = add.bind(null, 'fabric')
  const accent = [0x69806b, 0xc17a44, 0x985139, 0x7d8b8b, 0x998360][i]
  const flip = i % 2 === 0 ? 1 : -1
  const slope = Math.atan2(2.51, 5.56)
  // Обшивка скатов, задняя стена и деревянные стропила.
  for (const side of [-1, 1]) {
    wood(0xd19b63, side * 1.14, 3.18, -0.53, 0.095, 6.04, 5.02).z = side * slope
    for (const z of [-2.7, -1.56, -0.41, 0.74, 1.74])
      wood(0x98633c, side * 1.08, 3.18, z, 0.12, 5.91, 0.094).z = side * slope
  }
  wood(cedar, 0, 0.395, -0.53, 4.78, 0.029, 4.8)
  for (let j = 0; j < 39; j++) {
    const y = 0.47 + j * 0.14
    wood(oak, 0, y, -2.897, Math.max(0.055, (5.91 - y) * 0.89), 0.14, 0.11)
  }
  glazing([-2.47, 0.4, 1.86, 2.47, 0.4, 1.86, 0, 5.9, 1.86], [0, 1, 2])
  // Антресоль с кроватью и ограждением из троса и стоек.
  wood(oak, 0, 2.72, -1.34, 2.63, 0.15, 2.99)
  wood(0x815439, 0, 2.71, 0.15, 2.62, 0.17, 0.1)
  soft(cream, 0, 2.93, -1.36, 1.73, 0.27, 2.05)
  soft(0xd4c0a3, 0, 3.07, -1.33, 1.75, 0.22, 1.97)
  soft(accent, 0, 3.2, -0.77, 1.77, 0.079, 0.53)
  for (const side of [-1, 1]) {
    soft(cream, side * 0.4, 3.26, -2.12, 0.73, 0.23, 0.47).x = -0.23
    soft(0xf6e6c6, side * 0.38, 3.26, -1.84, 0.64, 0.19, 0.38).x = -0.2
  }
  for (let j = 0; j <= 4; j++) bar(iron, flip * (-0.98 + j * 0.397), 3.12, 0.12, 0.028, 0.71, 0.03)
  for (const y of [2.98, 3.16, 3.33]) bar(iron, -0.18 * flip, y, 0.12, 1.62, 0.014, 0.017)
  wood(oak, -0.18 * flip, 3.5, 0.12, 1.67, 0.062, 0.07)
  // Лестница вдоль ската.
  for (let k = 0; k < 12; k++)
    wood(oak, flip * 1.015, 0.56 + 0.194 * k, 1.56 - k * 0.126, 0.55, 0.062, 0.163)
  for (const offset of [-0.24, 0.24]) {
    bar(iron, flip * (1.015 + offset), 1.53, 0.87, 0.049, 2.72, 0.083).x = -0.574
  }
  // Кухня и полки в глубине нижнего этажа.
  wood(0x965f3a, 0, 0.82, -2.52, 2.65, 0.82, 0.59)
  wood(cream, 0, 1.25, -2.51, 2.71, 0.06, 0.65)
  for (const y of [1.71, 2.11]) wood(oak, 0, y, -2.68, 2.42, 0.048, 0.29)
  for (let j = 0; j < 9; j++) {
    const h = 0.11 + ((j * 7) % 5) * 0.032
    add('round', j % 3 === 0 ? 0x38503e : cream, -1 + j * 0.21, 1.74 + h * 0.5, -2.65, 0.055, h, 0.055)
  }
  // Диван, шерстяной ковёр и журнальный столик.
  const seat = -flip * 0.25
  soft([0x9f907c, 0x94684d, 0x8c4b35, 0x74817c, 0xc2aa85][i], 0, 0.435, 0.39, 2.55, 0.026, 1.97)
  wood(0x79482d, seat, 0.54, -0.27, 1.77, 0.17, 0.72)
  soft(0xd7b799, seat, 0.9, -0.59, 1.88, 0.75, 0.19).x = -0.14
  for (const side of [-1, 1]) {
    soft(cream, seat + side * 0.4, 0.704, -0.22, 0.792, 0.226, 0.642)
    soft(0xe6cfaf, seat + side * 0.874, 0.831, -0.25, 0.167, 0.456, 0.761)
    soft(side === 1 ? accent : 0xbba58c, seat + side * 0.58, 1.044, -0.35, 0.385, 0.405, 0.16).set(
      -0.29,
      0.21 * side,
      0.16 * side,
    )
  }
  if (i === 0 || i === 2) wood(0xaf7344, seat, 0.796, 0.8, 0.95, 0.068, 0.61)
  else add('round', oak, seat, 0.796, 0.8, 0.414, 0.068, 0.414)
  for (let j = 0; j < 3; j++) {
    const a = j * 2.094
    bar(iron, seat + Math.cos(a) * 0.265, 0.61, 0.8 + Math.sin(a) * 0.265, 0.037, 0.34, 0.037)
  }
  add('round', cream, seat - 0.19, 0.897, 0.8, 0.072, 0.126, 0.072)
  bar(accent, seat + 0.1, 0.847, 0.832, 0.25, 0.043, 0.15).y = 0.31
  // Складки портьер следуют наклону стен.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const h = 1.93 - j * 0.061
      soft(
        j % 2 ? 0xa4805d : 0xddc7a6,
        side * (1.345 + j * 0.053),
        0.4 + h / 2,
        1.692 + (j % 2) * 0.037,
        0.069,
        h,
        0.097,
      ).z = side * 0.09
    }
  }
  for (const [x, y, z] of pendants(i)) {
    const top = 5.56 - Math.abs(x) * 2.21
    bar(iron, x, (y + top) * 0.5, z, 0.013, top - y, 0.013)
    add('round', 0x65412c, x, y + 0.085, z, 0.045, 0.112, 0.045)
  }
  finish()
}

export function steamRoom({ add, glazing, finish }: Room) {
  const board = add.bind(null, 'sauna')
  board(oak, 0, 0.195, 0, 2.05, 0.075, 2.23)
  board(cedar, 0, 2.36, 0, 2.05, 0.09, 2.23)
  board(oak, 0, 1.29, -1.062, 2.05, 2.19, 0.058)
  for (const side of [-1, 1]) board(oak, side * 0.985, 1.29, 0, 0.072, 2.19, 2.17)
  for (let i = 0; i < 2; i++) {
    const y = 0.6 + i * 0.44,
      z = 0.18 - i * 0.6
    for (let j = 0; j < 6; j++) {
      board(cedar, 0, y, z - j * 0.098, 1.92, 0.057, 0.091)
      board(oak, 0, y - 0.078 - j * 0.061, z, 1.89, 0.054, 0.035)
    }
  }
  for (let i = 0; i < 4; i++) board(cedar, 0, 1.37 + i * 0.103, -0.918, 1.94, 0.09, 0.04)
  for (let i = 0; i < 3; i++) board(cream, 0.48, 0.665 + i * 0.084, -0.086, 0.375, 0.082, 0.24)
  board(iron, -0.59, 0.53, 0.689, 0.45, 0.62, 0.47)
  for (let j = 0; j < 14; j++)
    add(
      'globe',
      0x574e47,
      -0.59 + Math.sin(5 * j) * 0.16,
      0.85 + 0.028 * (j % 3),
      0.69 + Math.cos(j) * 0.16,
      0.076,
      0.06,
      0.071,
    )
  glazing([-1, 0.19, 1.15, 1, 0.19, 1.15, 1, 2.4, 1.15, -1, 2.4, 1.15], [0, 1, 2, 2, 3, 0])
  finish()
}
