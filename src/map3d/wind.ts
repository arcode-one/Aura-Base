import type { MeshLambertMaterial } from 'three'

// Один фронт ветра проходит через всю поляну. Вершина и ствол одной
// ели получают одинаковый изгиб, концы веток реагируют на порывы быстрее.
export function wind(
  material: MeshLambertMaterial,
  time: { value: number },
  kind: 'trunk' | 'crown' | 'grass',
) {
  material.customProgramCacheKey = () => 'wind-' + kind
  material.onBeforeCompile = (shader) => {
    shader.uniforms.seconds = time
    shader.vertexShader =
      'uniform float seconds;\n#define ' +
      kind.toUpperCase() +
      '\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec2 root=instanceMatrix[3].xz;
        mat3 basis=mat3(instanceMatrix);
        float height=length(basis[1]);
        float t=seconds;
        float phase=dot(root,vec2(.31,.14))-1.4*t;
        float gust=sin(.49*phase+.3*sin(t*.71))*.5+.5;
        float movement=sin(phase)+.36*sin(phase*1.82+root.y*.54)+.21*cos(3.21*t+root.x);
        float sway=movement*(.34+.66*gust);
        vec2 bend;
        #ifdef GRASS
          float tip=max(0.,position.y);
          bend=vec2(.30,.11)*height*tip*tip*(sway+.47*sin(4.5*t+dot(root,vec2(4.,1.7))));
        #else
          #ifdef TRUNK
            float tip=position.y+.5;
          #else
            float tip=max(0.,position.y);
          #endif
          bend=height*tip*tip*vec2(.029*sway,.012*sin(phase-.65));
          #ifdef CROWN
            float reach=length(position.xz);
            float flutter=sin(t*3.48+phase*.31+dot(position,vec3(2.,11.,4.)));
            bend+=vec2(.015,.006)*height*reach*(sway+flutter*.68);
            transformed.y+=reach*(flutter*.007+.005*sway);
          #endif
        #endif
        transformed.x+=dot(basis[0].xz,bend)/dot(basis[0],basis[0]);
        transformed.z+=dot(basis[2].xz,bend)/dot(basis[2],basis[2]);
      `,
      )
  }
}
