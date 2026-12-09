import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { rainU, wetU } from './rain'
import { snowU } from './atmos'

/*
  Real reflections on the street: a mirror camera renders the scene from under the road,
  and this layer lays that image over the asphalt only where it is wet: strongly in the
  puddles, faintly on damp tarmac, broken up by rain ripples, stronger at grazing angles.
  Phones get a quarter-size mirror updated every other frame; desktops a sharp one.
*/

export const FAR_LAYER = 1 // weather and mist: seen by the main camera, never mirrored
export const FOREST_LAYER = 2 // far forest: mirrored on desktop only

export function buildStreetReflection(scene: THREE.Scene, time: { value: number }, mobile: boolean) {
  const w = Math.round(window.innerWidth * Math.min(window.devicePixelRatio, 2) * (mobile ? 0.5 : 1.0))
  const h = Math.round(window.innerHeight * Math.min(window.devicePixelRatio, 2) * (mobile ? 0.5 : 1.0))
  const rough = new THREE.TextureLoader().load('./asphalt_rough.jpg')
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping

  const shader = {
    name: 'WetReflection',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      tRough: { value: rough },
      uRep: { value: new THREE.Vector2(2, 22) },
      uTime: time,
      uRain: rainU,
      uWet: wetU,
      uSnowR: snowU,
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vProj; varying vec2 vUv; varying vec3 vW;
      #include <common>
      #include <fog_pars_vertex>
      void main(){
        vUv = uv;
        vProj = textureMatrix * vec4(position, 1.0);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; uniform sampler2D tRough; uniform vec2 uRep; uniform float uTime; uniform float uRain; uniform float uWet; uniform float uSnowR;
      varying vec4 vProj; varying vec2 vUv; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      float rh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        // where water sits: the road's own puddle map, a pool under the window, damp yards
        vec2 tuv = vec2(vW.x * 0.4, vW.z * 0.244);
        float r = texture2D(tRough, tuv).g;
        float roadX = -1.6 - (vW.z + 36.0) * 0.1;
        float onRoad = (1.0 - smoothstep(2.3, 2.6, abs(vW.x - roadX))) * (1.0 - smoothstep(-2.4, -2.0, vW.z));
        // puddles grow with the wet and shrink as the ground dries (shallow edges go first)
        float thr = mix(-0.08, 0.5, uWet);
        float puddle = (1.0 - smoothstep(thr - 0.3, thr, r)) * onRoad * smoothstep(0.0, 0.08, uWet);
        // the puddle in front of the window, with a ragged edge
        vec2 pq = (vW.xz - vec2(0.25, -1.05)) * vec2(0.85, 1.25);
        float edge = 0.25 * texture2D(tRough, vW.xz * 0.6).g;
        float pr = mix(0.0, 1.0, uWet);
        float pool = (1.0 - smoothstep(pr * 0.85, pr * 1.15 + 0.001, length(pq) + edge * pr)) * smoothstep(0.0, 0.08, uWet);
        // smaller pools in the yard
        float yt = mix(-0.1, 0.3, uWet);
        float yard = (1.0 - smoothstep(yt - 0.22, yt, texture2D(tRough, vW.xz * 0.11 + 0.37).g)) * step(vW.z, 0.2) * smoothstep(0.0, 0.08, uWet);
        puddle = max(puddle, max(pool, yard * 0.85));
        // dry tarmac keeps only a faint sheen at grazing angles; wet ground mirrors much more
        float damp = onRoad * (0.04 + uWet * 0.3 + uRain * 0.15) + (1.0 - onRoad) * (0.01 + uWet * 0.1);
        float wet = clamp(puddle + damp, 0.0, 1.0);
        // rain rings bend the mirrored image
        vec2 g = vW.xz * 2.2; vec2 dist = vec2(0.0);
        for (int i = -1; i <= 1; i++) for (int k = -1; k <= 1; k++) {
          vec2 cell = floor(g) + vec2(float(i), float(k));
          float s = rh(cell);
          vec2 c = cell + vec2(rh(cell + 3.1), rh(cell + 7.7));
          float ph = fract(uTime * (0.9 + s * 0.6) + s * 9.0);
          vec2 d = g - c; float rr = length(d);
          dist += normalize(d + 1e-4) * sin((rr - ph * 0.9) * 40.0) * (1.0 - smoothstep(0.0, 0.12, abs(rr - ph * 0.9))) * (1.0 - ph);
        }
        // a slight wobble even without rain: the road is never a perfect mirror
        dist += vec2(sin(vW.x * 7.0 + vW.z * 3.0), cos(vW.z * 6.0 - vW.x * 2.0)) * 0.12;
        vec4 pc = vProj;
        pc.xy += dist * (0.012 + 0.02 * uRain) * pc.w;
        vec3 refl = texture2DProj(tDiffuse, pc).rgb;
        // grazing angles reflect more
        vec3 V = normalize(cameraPosition - vW);
        float fres = 0.12 + 0.88 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
        float a = wet * fres * mix(0.35, 0.85, puddle) * (1.0 - 0.9 * uSnowR);
        gl_FragColor = vec4(refl, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }

  const geo = new THREE.PlaneGeometry(400, 300)
  const mirror = new Reflector(geo, {
    textureWidth: Math.min(2560, Math.max(512, w)),
    textureHeight: Math.min(1600, Math.max(512, h)),
    clipBias: 0.01,
    shader,
    multisample: mobile ? 0 : 4,
  })
  const mat = mirror.material as THREE.ShaderMaterial
  mat.transparent = true
  mat.depthWrite = false
  mat.fog = true
  Object.assign(mat.uniforms, THREE.UniformsUtils.clone(THREE.UniformsLib.fog))
  mat.uniforms.tRough.value = rough
  mat.uniforms.uTime = time
  mat.uniforms.uRain = rainU
  mat.uniforms.uWet = wetU
  mat.uniforms.uSnowR = snowU
  // the mirror camera skips the far forest and the weather particles
  const getCam = mirror.getReflectionCamera.bind(mirror)
  mirror.getReflectionCamera = (cam: THREE.Camera) => {
    const rc = getCam(cam)
    rc.layers.set(0)
    if (!mobile) rc.layers.enable(FOREST_LAYER)
    return rc
  }
  mirror.rotation.x = -Math.PI / 2
  mirror.position.set(0, 0.014, -149.7) // spans from the house wall out to the end of the street
  mirror.renderOrder = 2

  // phones: refresh the mirror every other frame
  // quality knobs for the frame-rate governor: size of the mirror image and how often it refreshes
  const q = { scale: mobile ? 0.5 : 1.0, every: mobile ? 2 : 1, n: 0 }
  const render = mirror.onBeforeRender
  mirror.onBeforeRender = function (...args: Parameters<typeof render>) {
    if (q.n++ % q.every === 0) render.apply(this, args)
  }
  const setQuality = (scale: number, every: number) => {
    q.scale = scale; q.every = every
    const dpr = Math.min(window.devicePixelRatio, 2)
    mirror.getRenderTarget().setSize(
      Math.min(2560, Math.max(256, Math.round(window.innerWidth * dpr * scale))),
      Math.min(1600, Math.max(256, Math.round(window.innerHeight * dpr * scale))),
    )
  }
  scene.add(mirror)
  return { mirror, setQuality, q }
}
