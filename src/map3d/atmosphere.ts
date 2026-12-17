import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Data3DTexture,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  Points,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
} from 'three'

// Один периодический объём шума для пламени, дыма и пара.
function noiseField() {
  const width = 48
  const data = new Uint8Array(width ** 3)
  let state = 1942
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    data[i] = state >>> 24
  }
  const field = new Data3DTexture(data, width, width, width)
  field.format = RedFormat
  field.minFilter = field.magFilter = LinearFilter
  field.wrapS = field.wrapT = field.wrapR = RepeatWrapping
  field.needsUpdate = true
  return field
}

export function atmosphere(time: { value: number }) {
  const field = noiseField()
  const bounds = new BoxGeometry()
  const density = { value: 32 }
  // Интегрируем плотность по лучу внутри объёма. Направление зависит от
  // камеры, а сами потоки привязаны к месту костра или купели.
  function volume(fire: boolean) {
    return new ShaderMaterial({
      defines: fire ? { FIRE: 1 } : {},
      uniforms: { time, field: { value: field } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 entry,ray;
        varying float phase;
        void main(){
          mat3 axes=mat3(modelViewMatrix);
          vec3 size2=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
          ray=-vec3(axes[0].z,axes[1].z,axes[2].z)/size2;
          entry=position+.5;
          phase=dot(modelMatrix[3].xz,vec2(.34,.77));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        precision highp sampler3D;
        uniform sampler3D field;
        uniform float time;
        varying vec3 entry,ray;
        varying float phase;
        float noise(vec3 p){return texture(field,p/48.).r-.5;}
        void main(){
          vec3 rd=normalize(ray);
          vec3 leave=(step(0.,rd)-entry)/(rd+vec3(.000001));
          float distanceToExit=max(0.,min(leave.x,min(leave.y,leave.z)));
          #ifdef FIRE
            const int steps=32;
          #else
            const int steps=18;
          #endif
          float stepSize=distanceToExit/float(steps);
          vec3 dp=rd*stepSize;
          vec3 p=entry+dp*.5;
          vec3 colour=vec3(0.);
          float transmittance=1.;
          float t=time+phase;
          for(int i=0;i<steps;i++,p+=dp){
            float h=p.y;
            vec2 radial=p.xz-.5;
            #ifdef FIRE
              vec3 flow=vec3(p.x*6.,h*4.4-t*3.1,p.z*6.);
              vec2 curl=vec2(noise(flow),noise(flow.zxy+12.1));
              radial-=h*(vec2(.09+.048*sin(t*2.7-h*4.),.024)+curl*.38);
              float fuel=1.-length(radial)*3.1-1.42*h;
              float detail=noise(flow*2.72+vec3(0.,t*2.,0.));
              float heat=fuel+(.45+h*.38)*noise(flow+5.4)+.48*detail;
              heat+=.048*sin(8.7*t)+.06*sin(5.1*t);
              float flame=smoothstep(-.085,.116,heat)*smoothstep(.0,.08,h);
              float smoke=smoothstep(.35,.8,h)*(1.-smoothstep(.73,1.,h))
                   *smoothstep(-.49,.33,noise(flow*.69))*(1.-smoothstep(.03,.25,length(radial)));
              float extinction=flame*14.+smoke*.75;
              vec3 emission=mix(vec3(2.5,.17,.004),vec3(6.,1.43,.047),smoothstep(.015,.38,heat));
              emission=mix(emission,vec3(8.,4.6,1.05),smoothstep(.36,.78,heat));
              vec3 tint=mix(vec3(.29,.215,.147),emission,smoothstep(.0,.12,flame));
            #else
              vec3 flow=p*vec3(5.,3.7,5.)-vec3(t*.23,t*.82,0.);
              radial-=h*vec2(.18+.074*sin(t*1.6-h*5.),.047*cos(t*.85));
              radial+=vec2(noise(flow),noise(flow+7.))*h*.22;
              float taper=1.-smoothstep(.085,.35-.11*h,length(radial));
              float mist=.54+noise(flow+13.)*.94+noise(flow*2.74)*.52;
              float extinction=taper*max(0.,mist)*1.76*smoothstep(.015,.135,h)*(1.-smoothstep(.25,.97,h));
              vec3 tint=mix(vec3(.57,.45,.32),vec3(.36,.405,.48),smoothstep(.05,.46,h));
            #endif
            float opacity=1.-exp(-extinction*stepSize);
            colour+=transmittance*opacity*tint;
            transmittance*=1.-opacity;
          }
          float alpha=1.-transmittance;
          gl_FragColor=vec4(colour/max(.001,alpha),alpha);
          #include <colorspace_fragment>
        }
      `,
    })
  }
  const flames = volume(true),
    vapour = volume(false)
  function steam(group: Group, x: number, z: number) {
    const plume = new Mesh(bounds, vapour)
    plume.scale.set(2.35, 2.4, 2.35)
    plume.position.set(x, 2.58, z)
    plume.raycast = () => {}
    group.add(plume)
  }
  const sparks = new BufferGeometry()
  const seeds: number[] = []
  for (let i = 0; i < 23; i++) seeds.push((i * 0.61803) % 1, (i * 0.39117) % 1, (i * 0.79751) % 1)
  sparks.setAttribute('position', new Float32BufferAttribute(seeds, 3))
  const embers = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { time, density },
    vertexShader: `
      uniform float time,density;
      varying float glow;
      void main(){
        float age=fract(position.x+time*(.34+position.y*.39));
        float rise=1.-(1.-age)*(1.-age);
        float a=position.z*6.28+age*2.7;
        vec3 p=vec3(.21*cos(a),.38+rise*(.74+1.23*position.y),.21*sin(a));
        p.x+=rise*(.29+.17*sin(a+time*3.));
        p.z+=rise*.24*sin(3.*a);
        glow=smoothstep(0.,.16,age)*(1.-smoothstep(.23,.89,age));
        gl_PointSize=max(1.7,density*(.029+.021*position.z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying float glow;
      void main(){
        float r=length((gl_PointCoord-.5)*vec2(1.39,1.));
        gl_FragColor=vec4(3.2,.95,.1,glow*(1.-smoothstep(.1,.5,r)));
      }`,
  })
  const hearth = new Group()
  hearth.position.z = 0.73
  const fire = new Mesh(bounds, flames)
  fire.position.y = 1.097
  fire.scale.set(1.64, 1.72, 1.64)
  const particles = new Points(sparks, embers)
  particles.frustumCulled = false
  hearth.add(fire, particles)
  return {
    steam,
    hearth,
    density,
    dispose() {
      for (const resource of [flames, vapour, bounds, embers, sparks, field]) resource.dispose()
    },
  }
}
