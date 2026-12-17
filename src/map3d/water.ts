import {
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshPhongMaterial,
  OrthographicCamera,
  Plane,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'

// Борта чана заслоняют окна, если смотреть из-под настила. Для двух
// уровней воды строим отдельные отражения только при движении камеры.
export function waterKit(time: { value: number }) {
  const reflection = new WebGLRenderTarget(1, 1, { colorSpace: SRGBColorSpace })
  const tubReflection = reflection.clone()
  const mirror = new OrthographicCamera()
  const view = new Matrix4(),
    tubView = new Matrix4()
  const level = 0.36,
    tubLevel = 1.44
  const clip = new Plane(new Vector3(0, 1, 0), -0.43)
  const circle = new CircleGeometry(0.88, 80),
    pool = new PlaneGeometry(1, 2)
  const lip = new TorusGeometry(0.914, 0.044, 10, 80)
  const lining = new CylinderGeometry(0.876, 0.876, 0.155, 80, 1, true)
  const copper = new MeshPhongMaterial({
    color: 0x795133,
    specular: 0xa87a57,
    shininess: 37,
    side: DoubleSide,
  })
  const material = new ShaderMaterial({
    uniforms: {
      time,
      image: { value: reflection.texture },
      tubImage: { value: tubReflection.texture },
      mirrorView: { value: view },
      tubView: { value: tubView },
      tubLevel: { value: tubLevel },
      level: { value: level },
    },
    vertexShader: `
      varying vec3 world;
      varying vec2 surface;
      varying vec3 eye;
      varying vec2 scale;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        surface=uv;
        mat3 basis=mat3(modelViewMatrix);
        scale=vec2(length(basis[0]),length(basis[1]));
        eye=vec3(basis[0].z/scale.x,basis[1].z/scale.y,basis[2].z/length(basis[2]));
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D image,tubImage;
      uniform mat4 mirrorView,tubView;
      uniform float level,tubLevel,time;
      varying vec3 world;
      varying vec2 surface;
      varying vec3 eye;
      varying vec2 scale;
      vec2 hash(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.xx+h.yz)*h.zy);
      }
      // Производные четырёх волн с разными направлениями и длиной.
      vec2 slopes(vec2 p,float t){
        float u=dot(p,vec2(3.1,8.4))-t*1.65;
        float v=dot(p,vec2(-11.1,5.6))+t*1.82;
        float w=dot(p,vec2(4.,21.))+t*2.7+.61*sin(v);
        float q=dot(p,vec2(19.,-12.))-t*3.1+.92*sin(u);
        return vec2(.011,.026)*cos(u)+vec2(-.024,.012)*cos(v)
             +vec2(.004,.023)*cos(w)+vec2(.017,-.011)*cos(q);
      }
      float bubbles(vec2 p,float phase){
        vec2 cell=floor(p),seed=hash(cell);
        float life=fract(phase*(.38+.48*seed.x)+seed.y);
        float r=length(fract(p)-.26-.48*seed);
        float rim=abs(r-(.06+.115*life));
        float aa=min(.22,.38*fwidth(r));
        return (1.-smoothstep(.012,.057+aa,rim))*smoothstep(.52,.98,seed.x)*sin(3.14159*life);
      }
      void main(){
        bool tub=world.y>.9;
        float t=time;
        vec2 span=tub?vec2(1.76):vec2(scale.x/scale.y,2.);
        vec2 local=(surface-.5)*span;
        vec2 border=span*.5-abs(local);
        float edge=tub?.88-length(local):min(border.x,border.y);
        vec2 wave=.56*slopes(world.xz*(tub?1.7:1.16),t)
                 +.39*slopes(world.zx*vec2(4.7,2.1),-.94*t);
        if(tub){
          vec2 delta=local-vec2(-.32,.19);
          wave+=.013*delta/(.01+length(delta))*sin(length(delta)*33.-t*4.4);
        }
        float incidence=clamp(dot(eye,normalize(vec3(wave,1.))),0.,1.);
        float fresnel=.022+.978*pow(1.-incidence,5.);
        vec3 reflected=vec3(world.x,2.*(tub?tubLevel:level)-world.y,world.z);
        reflected.xy+=wave*vec2(1.46,3.8);
        vec2 st=((tub?tubView:mirrorView)*vec4(reflected,1.)).xy*.5+.5;
        vec3 sky=tub?texture2D(tubImage,st).rgb:texture2D(image,st).rgb;
        vec3 refracted=refract(-eye,normalize(vec3(wave,1.)),.75);
        vec2 delta=refracted.xy/max(.25,-refracted.z);
        vec3 water;
        if(tub){
          float phase=t+world.x*.013;
          vec2 source=local+wave*.48;
          float foam=bubbles(7.*source,phase)+.65*bubbles(10.*source.yx+3.7,phase);
          float depth=length(local+.36*delta);
          water=mix(vec3(.009,.074,.071),vec3(.003,.019,.022),smoothstep(.4,.96,depth));
          water+=vec3(.043,.144,.139)*exp(-4.3*length(source-vec2(-.32,.19)));
          water+=vec3(.28,.37,.31)*foam;
          water+=vec3(.39,.159,.043)*exp(-12.*edge)*(.55+.41*cos(local.y*8.+t*.88));
        }else{
          vec2 wall=(.5*span-sign(delta)*local)/max(abs(delta),vec2(.0001));
          float depth=min(.94,min(wall.x,wall.y));
          vec2 floorUV=local+depth*delta;
          vec2 tile=fract((floorUV+depth*vec2(.3,1.))*7.);
          float grout=smoothstep(.04,.12,min(tile.x,tile.y));
          vec2 rays=slopes(floorUV*.86,t*.84)*16.;
          float caustic=pow(1.-abs(sin(8.*floorUV.x+11.*floorUV.y+3.*rays.y)*cos(8.*floorUV.y+2.*rays.x)),5.);
          float light=0.;
          for(int i=1;i<=3;i++){
            vec2 d=(local+wave*.37)-vec2((float(i)-2.)*span.x*.298,.828);
            light+=.032/(.05+dot(d,d))+1.68*exp(-dot(d,d)*335.);
          }
          water=mix(vec3(.007,.039,.043),vec3(.004,.117,.123),smoothstep(.08,.99,depth));
          water*=.83+.18*grout+.33*caustic;
          water+=vec3(.034,.32,.294)*light;
        }
        vec3 colour=water*(1.-fresnel)+sky*((tub?.46:.69)+fresnel*2.);
        colour*=.36+.64*smoothstep(0.,.084,edge);
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`,
  })
  function add(group: Group, x: number, z: number, width?: number) {
    const surface = new Mesh(width ? pool : circle, material)
    if (width) surface.scale.x = width
    surface.rotation.x = -Math.PI / 2
    surface.position.set(x, width ? level : 1.37, z)
    if (!width) {
      const rim = new Mesh(lip, copper)
      rim.rotation.x = Math.PI / 2
      rim.position.set(x, 1.443, z)
      const liner = new Mesh(lining, copper)
      liner.position.set(x, 1.372, z)
      group.add(rim, liner)
    }
    group.add(surface)
  }
  const dir = new Vector3()
  function reflect(renderer: WebGLRenderer, scene: Scene, camera: OrthographicCamera) {
    const canvas = renderer.domElement
    const scale = Math.min(0.68, 1024 / canvas.width)
    reflection.setSize(Math.ceil(canvas.width * scale), Math.ceil(canvas.height * scale))
    mirror.copy(camera)
    mirror.layers.set(1)
    camera.getWorldDirection(dir)
    dir.y *= -1
    const update = renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate = false
    renderer.clippingPlanes = [clip]
    for (const [height, target, matrix] of [
      [level, reflection, view],
      [tubLevel, tubReflection, tubView],
    ] as const) {
      if (target === tubReflection) target.setSize(reflection.width, reflection.height)
      clip.constant = -(height + (height === level ? 0.07 : 0.15))
      mirror.position.y = 2 * height - camera.position.y
      mirror.lookAt(dir.clone().add(mirror.position))
      mirror.updateMatrixWorld()
      matrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
      renderer.setRenderTarget(target)
      renderer.render(scene, mirror)
    }
    renderer.clippingPlanes = []
    renderer.shadowMap.needsUpdate = update
  }
  return {
    material,
    add,
    reflect,
    dispose() {
      pool.dispose()
      circle.dispose()
      lip.dispose()
      lining.dispose()
      copper.dispose()
      material.dispose()
      reflection.dispose()
      tubReflection.dispose()
    },
  }
}
