import * as THREE from 'three'
import { windS } from './wind'
import { FAR_LAYER } from './reflect'
import { snowU } from './atmos'

/*
  Snow: soft flakes drifting down and sideways with the wind, tumbling a little, settling on the
  ground and the outer sill (never falling into the room), and a white cover that builds up on
  every surface that faces the sky, outside the house.
*/

const WALL_Z = 0.32

export function buildSnow(scene: THREE.Scene, time: { value: number }, mobile: boolean) {
  const N = mobile ? 2600 : 7000
  const pos = new Float32Array(N * 3)
  const seed = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) {
    const near = Math.random() < 0.5
    const x = near ? (Math.random() * 2 - 1) * 4 : (Math.random() * 2 - 1) * 18
    const z = near ? WALL_Z - 0.1 - Math.random() * 6 : WALL_Z - 0.1 - Math.random() * 34
    pos.set([x, 0, z], i * 3)
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
  const flakes = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: time, uSnow: snowU, uWindS: windS, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime; uniform float uSnow; uniform float uWindS; uniform float uPx;
        varying float vA; varying float vSoft;
        void main(){
          float H = 11.0;
          float speed = 0.55 + aSeed.x * 0.5;
          float fall = mod(uTime * speed + aSeed.y * 97.0, H);
          vec3 base = position;
          float floorY = 0.0;
          if (abs(base.x) < 0.92 && base.z > -0.2) floorY = 0.93;            // the outer sill
          float y = floorY + H - fall;
          float up = y - floorY;
          // drift with the wind as it falls, and a lazy tumble from side to side
          vec3 p = vec3(base.x + up * (0.12 + 0.22 * uWindS), y, base.z - up * 0.03);
          float ph = uTime * (0.7 + aSeed.z) + aSeed.w * 30.0;
          p.x += sin(ph) * 0.18 + sin(ph * 2.3) * 0.05;
          p.z += cos(ph * 0.8) * 0.14;
          // never drift through the wall into the room
          p.z = min(p.z, ${(WALL_Z - 0.06).toFixed(2)});
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float dist = -mv.z;
          float size = 0.022 + aSeed.z * 0.02;
          gl_PointSize = clamp(size * 520.0 * uPx / max(dist, 0.1), 1.0, 64.0);
          vSoft = smoothstep(0.0, 2.0, dist);
          vA = step(aSeed.x * 0.98, uSnow) * (1.0 - smoothstep(10.0, 45.0, dist)) * smoothstep(0.15, 0.6, dist) * smoothstep(0.0, 0.25, up);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSoft;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          // near flakes are big and out of focus, far ones crisp
          float a = 1.0 - smoothstep(mix(0.05, 0.3, 1.0 - vSoft), 0.5, d);
          gl_FragColor = vec4(vec3(0.94, 0.96, 1.0), a * vA * 0.85);
        }`,
    }),
  )
  flakes.frustumCulled = false
  flakes.renderOrder = 6
  flakes.layers.set(FAR_LAYER)
  scene.add(flakes)
}

/** white cover on upward faces outside, patchy where wind has blown it thin. Chained onto any
    material's own hooks, so it works on the road, roofs, trees and the sill alike. */
export function snowify(scene: THREE.Scene) {
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.Material[]
    for (const m of mats) {
      const sm = m as THREE.MeshStandardMaterial & { __snow?: boolean }
      if (!sm.isMeshStandardMaterial || sm.__snow) continue
      sm.__snow = true
      const prev = sm.onBeforeCompile.bind(sm)
      const prevKey = sm.customProgramCacheKey.bind(sm)
      sm.onBeforeCompile = (sh, r) => {
        prev(sh, r)
        sh.uniforms.uSnow = snowU
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uSnow;')
          .replace(
            '#include <normal_fragment_maps>',
            /* glsl */ `#include <normal_fragment_maps>
            if (uSnow > 0.001) {
              vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
              vec3 wP = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition;
              // inside the house there is no snow
              float inside = step(0.3, wP.z) * step(wP.z, 6.5) * step(abs(wP.x), 4.6) * step(wP.y, 2.55);
              float n = fract(sin(dot(floor(wP.xz * 7.0), vec2(127.1, 311.7))) * 43758.5453);
              float n2 = fract(sin(dot(floor(wP.xz * 1.7), vec2(17.3, 91.1))) * 3758.5453);
              float cover = smoothstep(0.25, 0.7, wN.y + (n - 0.5) * 0.25 + (n2 - 0.5) * 0.2) * uSnow * (1.0 - inside);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.97), cover);
            }`,
          )
          .replace(
            '#include <lights_physical_fragment>',
            /* glsl */ `#include <lights_physical_fragment>
            if (uSnow > 0.001) {
              vec3 wN2 = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
              float c2 = smoothstep(0.35, 0.7, wN2.y) * uSnow;
              material.roughness = mix(material.roughness, 0.8, c2);
            }`,
          )
      }
      sm.customProgramCacheKey = () => prevKey() + '|snow'
      sm.needsUpdate = true
    }
  })
}
