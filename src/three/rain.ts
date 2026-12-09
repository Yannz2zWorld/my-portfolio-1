import * as THREE from 'three'
import { windS, windDir } from './wind'
import { FAR_LAYER } from './reflect'

/*
  Weather. `weather.rain` runs 0..1 and every rain effect reads it:
  streaks falling with the wind, splashes on the street, the sill and on her,
  ripples in the puddles, a wetter road. It never rains inside the room.
*/

export const weather = {
  rain: 0, // current, smoothed
  target: 0, // where it is heading
  next: 14, // seconds of clock when the weather next changes
}

const WALL_Z = 0.32

/** clear for a while, then rain for a while; the first shower comes early so it is seen */
export function stepWeather(t: number, dt: number) {
  if (t > weather.next) {
    weather.target = weather.target > 0.5 ? 0 : 1
    weather.next = t + (weather.target ? 40 + Math.random() * 35 : 35 + Math.random() * 45)
  }
  const k = 1 - Math.exp(-dt / 5)
  weather.rain += (weather.target - weather.rain) * k
  // wet ground: soaks fast in rain, dries slowly after it (puddles linger, then shrink away)
  const w = wetU.value
  wetU.value = weather.rain > w ? w + (weather.rain - w) * (1 - Math.exp(-dt / 2.5)) : Math.max(weather.rain, w - dt / 55)
}

/** how wet the ground and sill are: follows the rain up, lags behind it on the way down */
export const wetU = { value: 0 }

/** shared rain amount for every shader that reacts to the weather */
export const rainU = { value: 0 }

export function buildRain(scene: THREE.Scene, time: { value: number }, mobile: boolean) {
  const uRain = rainU

  /* falling drops: each is a thin camera-facing ribbon stretched along its fall (motion blur),
     soft at the edges, bright at the head, lit warm when it passes a street lamp or the lit window.
     A drop ends where it would land: on the sill, on her, or on the ground. */
  const N = mobile ? 4200 : 9000
  const quad = new THREE.PlaneGeometry(1, 1, 1, 1)
  quad.translate(0, 0.5, 0)
  const ig = new THREE.InstancedBufferGeometry()
  ig.index = quad.index
  ig.setAttribute('position', quad.getAttribute('position'))
  ig.setAttribute('uv', quad.getAttribute('uv'))
  const inst = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) {
    // denser close to the house so the window view is full; never inside the wall line
    const near = Math.random() < 0.45
    const x = near ? (Math.random() * 2 - 1) * 4 : (Math.random() * 2 - 1) * 16
    const z = near ? WALL_Z - 0.08 - Math.random() * 6 : WALL_Z - 0.08 - Math.random() * 32
    inst.set([x, z, Math.random(), Math.random()], i * 4)
  }
  ig.setAttribute('aDrop', new THREE.InstancedBufferAttribute(inst, 4))
  ig.instanceCount = N
  const lamps = [new THREE.Vector3(-4.6, 3.7, -8), new THREE.Vector3(1.2, 3.7, -19), new THREE.Vector3(-4.2, 3.7, -31), new THREE.Vector3(3.6, 3.7, -44)]
  const streaks = new THREE.Mesh(
    ig,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: { uTime: time, uRain, uLamps: { value: lamps }, uWindS: windS, uWindDir: windDir },
      vertexShader: /* glsl */ `
        attribute vec4 aDrop; uniform float uTime; uniform float uRain; uniform vec3 uLamps[4]; uniform float uWindS; uniform vec3 uWindDir;
        varying vec2 vUv; varying float vA; varying vec3 vCol;
        void main(){
          vUv = uv;
          float H = 13.0;
          float speed = 8.5 + aDrop.z * 3.5;
          float fall = mod(uTime * speed + aDrop.w * 211.0, H);
          float slant = 0.08 + 0.17 * uWindS;
          vec3 vel = normalize(vec3(uWindDir.x * slant, -1.0, uWindDir.z * slant)); // slanted by the wind, whichever way it blows
          // where this drop would land
          vec3 base = vec3(aDrop.x, 0.0, aDrop.y);
          float floorY = 0.0;
          if (abs(base.x) < 0.92 && base.z > -0.2) floorY = 0.93;           // the outer sill
          if (length(base.xz - vec2(0.0, -0.02)) < 0.2) floorY = 1.52;      // her head
          // head of the streak, moving down along vel from the top of the column
          float y = floorY + H - fall;
          vec3 head = vec3(base.x, y, base.z);
          head.x -= (y - floorY) * slant * uWindDir.x;  head.z -= (y - floorY) * slant * uWindDir.z;     // slant arrives at its landing point
          float len = 0.42 + aDrop.z * 0.35;
          // tail must not cross below the landing height
          float above = max(y - floorY, 0.0);
          len = min(len, above);
          vec3 axis = -vel;                                                  // from head up the tail
          vec3 toCam = normalize(cameraPosition - head);
          vec3 side = normalize(cross(axis, toCam));
          float w = 0.0045 + aDrop.w * 0.004;
          vec3 p = head + axis * len * uv.y + side * w * (uv.x - 0.5) * 2.0;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          // thin far away, a touch wider close up so it never aliases into a hard line
          float dist = -mv.z;
          vA = step(aDrop.z * 0.98, uRain) * (1.0 - smoothstep(6.0, 55.0, dist)) * smoothstep(0.25, 1.2, dist) * step(0.001, len);
          // light: cool sky, warm where a lamp or the window is near
          vec3 c = vec3(0.42, 0.48, 0.6);
          for (int i = 0; i < 4; i++) {
            float d = distance(head, uLamps[i]);
            c += vec3(1.0, 0.7, 0.42) * 2.2 / (1.0 + d * d * 0.35);
          }
          float win = (1.0 - smoothstep(0.0, 2.5, length(vec2(head.x * 0.7, head.z)))) * smoothstep(0.6, 1.4, head.y) * (1.0 - smoothstep(2.4, 3.0, head.y));
          c += vec3(1.0, 0.86, 0.7) * win * 0.9;
          vCol = c;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vA; varying vec3 vCol;
        void main(){
          float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float edge = pow(clamp(across, 0.0, 1.0), 1.6);
          // brightest at the head (bottom of the ribbon), fading up the tail
          float along = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 0.7) * smoothstep(0.0, 0.08, vUv.y + 0.02);
          float a = edge * along * vA * 0.3;
          gl_FragColor = vec4(vCol * a, a);
        }`,
    }),
  )
  streaks.frustumCulled = false
  streaks.renderOrder = 6
  streaks.layers.set(FAR_LAYER)
  scene.add(streaks)

  /* splashes: each point is a little drop that jumps from a surface and falls back,
     re-placed at a new random spot every cycle */
  type Patch = { n: number; c: THREE.Vector3; size: THREE.Vector3; up: number }
  const patches: Patch[] = [
    { n: mobile ? 900 : 1800, c: new THREE.Vector3(-1.5, 0.01, -14), size: new THREE.Vector3(13, 0, 14), up: 1 }, // street and grass
    { n: mobile ? 160 : 260, c: new THREE.Vector3(0, 0.915, 0.36), size: new THREE.Vector3(0.85, 0, 0.12), up: 0.7 }, // outer sill
  ]
  const total = patches.reduce((a, p) => a + p.n, 0)
  const sp = new Float32Array(total * 3)
  const ss = new Float32Array(total * 3) // size xyz of its patch
  const sd = new Float32Array(total * 2) // seed, upness
  let k = 0
  for (const p of patches)
    for (let i = 0; i < p.n; i++, k++) {
      sp.set(p.c.toArray(), k * 3)
      ss.set(p.size.toArray(), k * 3)
      sd.set([Math.random(), p.up], k * 2)
    }
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
  sg.setAttribute('aSize', new THREE.BufferAttribute(ss, 3))
  sg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 2))
  const splashes = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: time, uRain, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: /* glsl */ `
        attribute vec3 aSize; attribute vec2 aSeed; uniform float uTime; uniform float uRain; uniform float uPx;
        varying float vA;
        float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
        void main(){
          float rate = 2.6 + aSeed.x * 1.4;
          float cyc = uTime * rate + aSeed.x * 31.0;
          float id = floor(cyc);
          float u = fract(cyc);
          // new spot each cycle inside the patch
          vec3 j = vec3(h(id + aSeed.x * 13.1) * 2.0 - 1.0, 0.0, h(id * 1.7 + aSeed.x * 7.3) * 2.0 - 1.0);
          vec3 p = position + j * aSize;
          // a drop hops out sideways and falls back
          float ang = h(id * 3.1 + aSeed.x) * 6.2831;
          float r = u * (0.03 + 0.03 * aSeed.y);
          p += vec3(cos(ang) * r, sin(u * 3.14159) * (0.035 + 0.04 * aSeed.y), sin(ang) * r);
          vA = (1.0 - u) * step(h(id * 5.3 + aSeed.x * 3.0), uRain * 0.9);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(uPx * 22.0 / -mv.z, 1.0, 6.0);
          vA *= (1.0 - smoothstep(3.0, 40.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = (1.0 - smoothstep(0.1, 0.5, d)) * vA;
          gl_FragColor = vec4(vec3(0.82, 0.88, 0.98), a * 0.85);
        }`,
    }),
  )
  splashes.frustumCulled = false
  splashes.renderOrder = 6
  splashes.layers.set(FAR_LAYER)
  scene.add(splashes)

  return { uRain }
}

/** puddle ripples and extra wetness on a ground material */
export function rippleGround(mat: THREE.MeshStandardMaterial, time: { value: number }, uRain: { value: number }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time
    sh.uniforms.uRain = uRain
    sh.uniforms.uWet = wetU
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uTime; uniform float uRain; uniform float uWet;\nfloat rh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45 + 0.04, uWet);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // expanding rings: one drop per cell, restarting at a random time
          vec2 g = vWp.xz * 2.2;
          vec2 grad = vec2(0.0);
          for (int i = -1; i <= 1; i++) for (int k = -1; k <= 1; k++) {
            vec2 cell = floor(g) + vec2(float(i), float(k));
            float s = rh(cell);
            vec2 c = cell + vec2(rh(cell + 3.1), rh(cell + 7.7));
            float ph = fract(uTime * (0.9 + s * 0.6) + s * 9.0);
            vec2 d = g - c;
            float r = length(d);
            float ring = sin((r - ph * 0.9) * 40.0) * (1.0 - smoothstep(0.0, 0.12, abs(r - ph * 0.9))) * (1.0 - ph);
            grad += normalize(d + 1e-4) * ring;
          }
          vec3 nWorld = vec3(grad.x, 0.0, grad.y) * 0.5 * uRain;
          normal = normalize(normal + (viewMatrix * vec4(nWorld, 0.0)).xyz);
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'ripple-ground'
}

/** the sill gets wet in the rain: darker, glossy, beaded with drops; fully on the outer half,
    only splashed near the edge on the inside */
export function wetSill(mat: THREE.MeshStandardMaterial, time: { value: number }, wallZ: number) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time
    sh.uniforms.uRain = wetU
    sh.uniforms.uWallZ = { value: wallZ }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp; uniform float uTime; uniform float uRain; uniform float uWallZ;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        // beads: one round drop per cell, size and presence vary per cell
        vec3 beads(vec2 p, out float cover){
          vec2 g = p * 38.0; vec2 c = floor(g); vec2 f = fract(g) - 0.5;
          float s = wh(c); vec2 o = vec2(wh(c + 1.3), wh(c + 4.7)) - 0.5;
          float r = 0.12 + 0.22 * s;
          vec2 d = f - o * 0.4;
          float m = (1.0 - smoothstep(r * 0.6, r, length(d))) * step(0.35, s);
          cover = m;
          return vec3(d / r * m, m);
        }`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float wet = 0.0;
        {
          float outside = 1.0 - smoothstep(uWallZ + 0.02, uWallZ + 0.14, vWp.z);   // outer half of the sill
          float spray = (1.0 - smoothstep(uWallZ + 0.05, uWallZ + 0.34, vWp.z)) * step(0.55, wh(floor(vWp.xz * 26.0)));
          wet = clamp(max(outside, spray * 0.7), 0.0, 1.0) * uRain * step(0.9, vWp.y);
          diffuseColor.rgb *= 1.0 - wet * 0.22;
        }`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.08, wet);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float cov;
          vec3 b = beads(vWp.xz, cov);
          vec3 nb = normalize(vec3(b.x * 1.4, 1.0, b.y * 1.4));
          normal = normalize(mix(normal, (viewMatrix * vec4(nb, 0.0)).xyz, cov * wet));
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'wet-sill'
}

/** window glass: beads and trickles that run down, only when it rains */
export function rainGlass(time: { value: number }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: time, uRain: rainU },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uRain; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec2 uv = vUv * vec2(1.0, 1.6);
        // static beads
        vec2 g = uv * 22.0; vec2 c = floor(g); vec2 f = fract(g) - 0.5;
        float s = h(c);
        float r = 0.08 + 0.2 * s;
        float bead = (1.0 - smoothstep(r * 0.5, r, length(f - (vec2(h(c + 2.1), h(c + 5.3)) - 0.5) * 0.5))) * step(0.45, s);
        // trickles: a few columns where a drop slides down leaving a thin trail
        float col = floor(uv.x * 9.0);
        float k = h(vec2(col, 7.0));
        float x = fract(uv.x * 9.0) - 0.5 + sin(uv.y * 9.0 + k * 6.0) * 0.06;
        float speed = 0.06 + k * 0.08;
        float head = fract(-uTime * speed + k * 3.0) * 1.6;
        float dy = uv.y - head;
        float trail = (1.0 - smoothstep(0.0, 0.035, abs(x))) * smoothstep(0.0, 0.5, dy) * (1.0 - smoothstep(0.5, 0.9, dy)) * step(0.4, k);
        float drop = (1.0 - smoothstep(0.0, 0.09, length(vec2(x, dy * 0.6)))) * step(0.4, k);
        float fres = pow(clamp(1.0 - abs(dot(normalize(vN), vV)), 0.0, 1.0), 2.0);
        float wetA = (bead * 0.55 + trail * 0.35 + drop * 0.7) * uRain;
        vec3 col3 = vec3(0.78, 0.86, 0.95) * (0.6 + 0.6 * bead + drop);
        float a = 0.1 + fres * 0.12 + wetA;
        gl_FragColor = vec4(mix(vec3(0.7, 0.8, 0.88), col3, clamp(wetA * 2.0, 0.0, 1.0)), a);
        #include <colorspace_fragment>
      }`,
  })
}
