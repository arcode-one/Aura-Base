import {
  DepthTexture,
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'

// У ортографической камеры глубина линейна. Радиусы теней и свечения
// задаются в метрах и сохраняют масштаб при приближении.
export function lighting(renderer: WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const hdr =
    renderer.extensions.has('EXT_color_buffer_float') &&
    gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] >= 4
  const target = new WebGLRenderTarget(1, 1, {
    ...(hdr ? { type: HalfFloatType } : { colorSpace: SRGBColorSpace }),
    depthTexture: new DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  })
  const bright = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const blurred = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const uniforms = {
    image: { value: target.texture },
    depthMap: { value: target.depthTexture },
    bloom: { value: blurred.texture },
    stepUV: { value: new Vector2() },
    highlightsMap: { value: bright.texture },
    pixel: { value: 0 },
    range: { value: 0 },
  }
  const vertexShader = `
    varying vec2 coord;
    void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}
  `
  const extract = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D image;
    uniform vec2 stepUV;
    vec3 highlights(vec2 p){
      vec3 colour=texture2D(image,p).rgb;
      return min(vec3(2.),colour)*smoothstep(.41,1.05,max(colour.r,max(colour.g,colour.b)));
    }
    void main(){
      vec3 sum=vec3(0.);
      for(int y=-1;y<=1;y++){
        for(int x=-1;x<=1;x++){
          sum+=highlights(coord+stepUV*vec2(float(x),float(y))*1.28);
        }
      }
      gl_FragColor=vec4(sum/9.,1.);
    }
  `,
  })
  const blur = `
    vec3 smoothLight(sampler2D source,vec2 offset){
      vec3 value=.227*texture2D(source,coord).rgb;
      value+=.3162*(texture2D(source,coord+offset*1.3846).rgb+texture2D(source,coord-offset*1.3846).rgb);
      value+=.0703*(texture2D(source,coord+offset*3.2308).rgb+texture2D(source,coord-offset*3.2308).rgb);
      return value;
    }
  `
  const horizontal = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D highlightsMap;
    uniform vec2 stepUV;
    uniform float pixel;
    ${blur}
    void main(){
      gl_FragColor=vec4(smoothLight(highlightsMap,vec2(max(4.,.139/pixel)*stepUV.x,0.)),1.);
    }
  `,
  })
  const combine = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D image, depthMap, bloom;
    uniform vec2 stepUV;
    uniform float pixel, range;
    ${blur}

    float slope(vec2 offset,float centre,float radius){
      float rise=(centre-texture2D(depthMap,coord+offset).r)*range;
      return rise*inversesqrt(radius*radius+rise*rise)*(1.-smoothstep(.16,1.18,abs(rise)));
    }
    void main(){
      vec3 c=texture2D(image,coord).rgb;
      float centre=texture2D(depthMap,coord).r;
      float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      vec2 dir=vec2(cos(angle),sin(angle));
      float occlusion=0.;
      vec3 halo=smoothLight(bloom,vec2(0.,max(4.,.139/pixel)*stepUV.y));
      for(int i=0;i<12;i++){
        float t=(float(i)+.5)/12.;
        float r=max(1.35*pixel,.037+.43*t*t);
        vec2 shift=dir*stepUV*(r/pixel);
        float bend=slope(shift,centre,r)+slope(-shift,centre,r);
        occlusion+=max(0.,bend-.045);
        dir=mat2(-.737,.676,-.676,-.737)*dir;
      }
      c*=exp(-occlusion*.146);
      c+=halo*vec3(.226,.14,.075);
      // Плавное сжатие бликов с сохранением цвета ламп.
      c=max(vec3(0.),c-.002);
      c=(c*(2.12*c+.48))/(c*(2.02*c+.67)+.46);
      c*=1.-.39*dot(coord-.5,coord-.5);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }
  `,
  })
  const screen = new Scene()
  const plane = new Mesh(new PlaneGeometry(2, 2), extract)
  plane.frustumCulled = false
  screen.add(plane)
  const lens = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const size = new Vector2()
  return {
    render(scene: Scene, camera: OrthographicCamera) {
      const { x, y } = renderer.getDrawingBufferSize(size)
      target.setSize(x, y)
      blurred.setSize(Math.ceil(x / 4), Math.ceil(y / 4))
      bright.setSize(blurred.width, blurred.height)
      uniforms.stepUV.value.set(1 / x, 1 / y)
      uniforms.pixel.value = (camera.right - camera.left) / (x * camera.zoom)
      uniforms.range.value = camera.far - camera.near
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      plane.material = extract
      renderer.setRenderTarget(bright)
      renderer.render(screen, lens)
      plane.material = horizontal
      renderer.setRenderTarget(blurred)
      renderer.render(screen, lens)
      plane.material = combine
      renderer.setRenderTarget(null)
      renderer.render(screen, lens)
    },
    dispose() {
      plane.geometry.dispose()
      extract.dispose()
      horizontal.dispose()
      combine.dispose()
      target.dispose()
      blurred.dispose()
      bright.dispose()
    },
  }
}
