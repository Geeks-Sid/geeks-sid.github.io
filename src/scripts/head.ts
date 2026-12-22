import {
  BackSide, BoxGeometry, Data3DTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter,
  Mesh, PerspectiveCamera, RedFormat, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from 'three'

// Both volumes are 8-bit, stored as a grid of axial slices in one greyscale WebP.
const T1 = { url: '/volume/t1.webp', size: [197, 233, 189], cols: 15 } as const
const DIST = { url: '/volume/brain-distance.webp', size: [98, 116, 94], cols: 11 } as const

type Atlas = typeof T1 | typeof DIST

async function loadVolume({ url, size: [X, Y, Z], cols }: Atlas, mipmaps: boolean) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  const bmp = await createImageBitmap(await res.blob())
  const canvas = document.createElement('canvas')
  canvas.width = bmp.width
  canvas.height = bmp.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0)
  bmp.close()
  const data = new Uint8Array(X * Y * Z)
  for (let z = 0, i = 0; z < Z; z++) {
    const px = ctx.getImageData((z % cols) * X, Math.floor(z / cols) * Y, X, Y).data
    for (let p = 0; p < px.length; p += 4) data[i++] = px[p]
  }
  const tex = new Data3DTexture(data, X, Y, Z)
  tex.format = RedFormat
  tex.magFilter = LinearFilter
  tex.minFilter = mipmaps ? LinearMipmapLinearFilter : LinearFilter
  tex.generateMipmaps = mipmaps
  tex.unpackAlignment = 1 // slice widths are not multiples of 4
  tex.needsUpdate = true
  return tex
}

const vertexShader = /* glsl */ `
out vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

// Front-to-back volume rendering of the T1 scan. A second volume holds the distance to the
// brain surface in mm; "peel" lowers the distance that is kept, which removes scalp, then skull.
const fragmentShader = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec3 vPos;
out vec4 outColor;
uniform sampler3D uT1, uDist;
uniform vec3 uSize, uEye, uLight, uFill;
uniform float uPeel, uSlice, uSteps;

vec3 uvw(vec3 p) { return p / uSize + 0.5; }
float dist(vec3 p) { return textureLod(uDist, uvw(p), 0.0).r * 100.0 - 20.0; }
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// How far from the brain tissue is still kept at this point. The front sweeps from the crown down.
float keep(vec3 p) {
  float h = p.z / uSize.z + 0.5;
  float t = clamp(uPeel * 1.9 - (1.0 - h) * 0.9, 0.0, 1.0);
  return mix(104.0, 0.4, 1.0 - pow(1.0 - t, 2.2));
}

// Front face of the part that is kept once the coronal slice moves back through the head.
float slab(vec3 p) { return uSlice - p.y; }

float density(vec3 p, out float cut) {
  float v = textureLod(uT1, uvw(p), 0.0).r;
  float d = dist(p);
  float k = keep(p);
  float inside = smoothstep(2.0, -1.0, d);
  float th = mix(0.12, 0.46, inside * smoothstep(12.0, 2.0, k));
  float a = smoothstep(th - 0.06, th + 0.08, v);
  a *= smoothstep(k + 0.6, k - 0.6, d);
  // Fade the open neck and the edges of the scan into the page instead of ending on a flat cut.
  vec3 q = abs(p / uSize) * 2.0;
  a *= smoothstep(0.03, 0.26, p.z / uSize.z + 0.5) * smoothstep(1.0, 0.95, q.x);
  float s = slab(p);
  a *= smoothstep(-0.5, 0.5, s);
  float slice = smoothstep(2.0, 0.6, s);
  cut = max(slice, smoothstep(2.4, 0.5, k - d) * smoothstep(1.0, 4.0, k));
  // The slice shows fluid too, so the ventricles read as dark tissue and not as holes.
  float solid = smoothstep(k + 0.6, k - 0.6, d) * smoothstep(-0.5, 0.5, s) * smoothstep(2.0, 1.0, s) * smoothstep(0.03, 0.26, p.z / uSize.z + 0.5);
  return max(a, solid * step(-0.2, -d) * step(uSlice, 119.0));
}

vec3 grad(vec3 p) {
  float e = mix(2.2, 1.2, smoothstep(2.0, -1.0, dist(p)));
  float c;
  return vec3(
    density(p + vec3(e,0,0), c) - density(p - vec3(e,0,0), c),
    density(p + vec3(0,e,0), c) - density(p - vec3(0,e,0), c),
    density(p + vec3(0,0,e), c) - density(p - vec3(0,0,e), c));
}

float occupancy(vec3 p, float lod) {
  float k = keep(p);
  return smoothstep(0.10, 0.75, textureLod(uT1, uvw(p), lod).r) * smoothstep(k + 5.0, k - 3.0, dist(p)) * smoothstep(-2.0, 4.0, slab(p));
}

void main() {
  vec3 dir = normalize(vPos - uEye);
  vec3 inv = 1.0 / dir;
  vec3 a = (-0.5 * uSize - uEye) * inv, b = (0.5 * uSize - uEye) * inv;
  vec3 lo = min(a, b), hi = max(a, b);
  float t0 = max(max(lo.x, max(lo.y, lo.z)), 0.0), t1 = min(hi.x, min(hi.y, hi.z));
  float dt = length(uSize) / uSteps;
  float t = t0 + dt * hash(gl_FragCoord.xy);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 700; i++) {
    if (t > t1 || alpha > 0.985) break;
    vec3 p = uEye + dir * t;
    float cut;
    float s = density(p, cut);
    if (s > 0.01) {
      float v = textureLod(uT1, uvw(p), 0.0).r;
      vec3 g = grad(p);
      vec3 n = -g / max(length(g), 1e-4);
      n = normalize(n - dir * max(dot(n, dir) + 0.02, 0.0)); // grazing normals stop at the silhouette
      float key = max(dot(n, uLight), 0.0);
      float fill = max(dot(n, uFill), 0.0);
      float rim = pow(1.0 - max(dot(n, -dir), 0.0), 3.0);
      float ao = 1.0 - 0.55 * occupancy(p + n * 4.0, 1.5) - 0.45 * occupancy(p + n * 11.0, 3.0);
      float shade = 1.0 - 0.75 * smoothstep(0.05, 0.8, occupancy(p + uLight * 9.0, 2.0) * 0.6 + occupancy(p + uLight * 22.0, 3.0) * 0.5);
      vec3 plaster = vec3(0.93, 0.925, 0.92);
      vec3 lit = plaster * (0.20 + 0.22 * fill + 0.78 * key * shade) * (0.35 + 0.65 * clamp(ao, 0.0, 1.0)) + 0.10 * rim;
      // On a fresh cut, show the scan itself.
      float shown = mix((v - 0.2) * 1.25, v, smoothstep(1.0, -1.0, dist(p)));
      lit = mix(lit, vec3(0.08 + 0.9 * max(shown, 0.0)), cut * 0.9);
      float o = 1.0 - pow(1.0 - s, dt * 1.6);
      col += (1.0 - alpha) * o * lit;
      alpha += (1.0 - alpha) * o;
    }
    t += dt;
  }
  outColor = vec4(col, alpha);
}`

export async function createHead(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' })
  const [t1, dist] = await Promise.all([loadVolume(T1, true), loadVolume(DIST, false)])
  const size = new Vector3(...T1.size)
  const material = new ShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, side: BackSide, transparent: true, premultipliedAlpha: true, depthTest: false,
    uniforms: {
      uT1: { value: t1 }, uDist: { value: dist }, uSize: { value: size }, uEye: { value: new Vector3() },
      uLight: { value: new Vector3() }, uFill: { value: new Vector3() }, uPeel: { value: 0 }, uSlice: { value: 120 }, uSteps: { value: 420 },
    },
  })
  const mesh = new Mesh(new BoxGeometry(size.x, size.y, size.z), material)
  const scene = new Scene().add(mesh)
  const camera = new PerspectiveCamera(22.2, 1, 10, 2000)
  camera.position.set(0, 0, 640)
  const u = material.uniforms
  let side0 = 0

  return {
    resize(side: number, ratio: number) {
      if (side === side0 && ratio === renderer.getPixelRatio()) return
      side0 = side
      renderer.setPixelRatio(ratio)
      renderer.setSize(side, side, false)
    },
    draw({ peel, yaw, pitch, slice = 0, steps = 420 }: { peel: number; slice?: number; yaw: number; pitch: number; steps?: number }) {
      // Scan axes are x = right, y = front, z = up. Stand the head up facing the camera, then turn it.
      mesh.rotation.set(-Math.PI / 2 + pitch, 0, yaw + Math.PI, 'XYZ')
      mesh.updateMatrixWorld()
      mesh.worldToLocal(u.uEye.value.copy(camera.position))
      mesh.worldToLocal(u.uLight.value.set(-0.62, 0.62, 0.55).multiplyScalar(1)).normalize()
      mesh.worldToLocal(u.uFill.value.set(0.8, 0.1, 0.5)).normalize()
      u.uPeel.value = peel
      u.uSlice.value = slice > 0 ? 88 - 88 * slice : 120 // mm in front of the scan centre
      u.uSteps.value = steps
      renderer.render(scene, camera)
    },
    dispose() {
      t1.dispose(); dist.dispose(); material.dispose(); mesh.geometry.dispose(); renderer.dispose()
    },
  }
}
