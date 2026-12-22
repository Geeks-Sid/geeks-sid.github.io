import {
  BackSide, BoxGeometry, Data3DTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter,
  Mesh, PerspectiveCamera, RedFormat, RGBAFormat, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from 'three'

// Volumes are 8-bit, stored as a grid of axial slices in one WebP.
const T1 = { url: '/volume/t1.webp', size: [197, 233, 189], cols: 15 } as const
const DIST = { url: '/volume/brain-distance.webp', size: [98, 116, 94], cols: 11 } as const

// One patient's scan and the outlines of the tumor, printed by scripts/assets/pack_tumor.py.
// `at` is the corner of the box in the template, in mm.
const CASE = { url: '/volume/case-t1c.webp', size: [146, 180, 136], cols: 13, at: [25, 28, 14] } as const
const CASE_DIST = { url: '/volume/case-distance.webp', size: [73, 90, 68], cols: 10 } as const
const OUTLINES = { url: '/volume/case-outlines.webp', size: [90, 97, 94], cols: 11, at: [81, 72, 51] } as const

interface Atlas { url: string; size: readonly [number, number, number]; cols: number }

/** Middle of a box, measured from the middle of the template. */
const middle = ({ size, at }: typeof CASE | typeof OUTLINES) => new Vector3(...at).addScaledVector(new Vector3(...size), 0.5).addScaledVector(new Vector3(...T1.size), -0.5)

async function loadVolume({ url, size: [X, Y, Z], cols }: Atlas, mipmaps: boolean, colour = false) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  const bmp = await createImageBitmap(await res.blob())
  const canvas = document.createElement('canvas')
  canvas.width = bmp.width
  canvas.height = bmp.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0)
  bmp.close()
  const data = new Uint8Array(X * Y * Z * (colour ? 4 : 1))
  for (let z = 0, i = 0; z < Z; z++) {
    const px = ctx.getImageData((z % cols) * X, Math.floor(z / cols) * Y, X, Y).data
    for (let p = 0; p < px.length; p += colour ? 1 : 4) data[i++] = px[p]
  }
  const tex = new Data3DTexture(data, X, Y, Z)
  tex.format = colour ? RGBAFormat : RedFormat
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
uniform sampler3D uT1, uDist, uCaseT1, uCaseDist, uOutlines;
uniform vec3 uSize, uEye, uLight, uFill, uCaseSize, uCaseAt, uOutlinesSize, uOutlinesAt, uMarks;
uniform float uPeel, uSlice, uSteps, uCase;

// uCase turns the template into the patient. Each scan is only read while it can be seen.
float mixed(sampler3D a, sampler3D b, vec3 p, float lod) {
  float v = 0.0;
  if (uCase < 1.0) v += (1.0 - uCase) * textureLod(a, p / uSize + 0.5, lod).r;
  if (uCase > 0.0) v += uCase * textureLod(b, (p - uCaseAt) / uCaseSize + 0.5, lod).r;
  return v;
}
float scan(vec3 p, float lod) { return mixed(uT1, uCaseT1, p, lod); }
float dist(vec3 p) { return mixed(uDist, uCaseDist, p, 0.0) * 100.0 - 20.0; }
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
  float v = scan(p, 0.0);
  float d = dist(p);
  float k = keep(p);
  float inside = smoothstep(2.0, -1.0, d);
  float th = mix(0.12, mix(0.46, 0.26, uCase), inside * smoothstep(12.0, 2.0, k));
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
  return smoothstep(0.10, 0.75, scan(p, lod)) * smoothstep(k + 5.0, k - 3.0, dist(p)) * smoothstep(-2.0, 4.0, slab(p));
}

// Outlines are drawn around their middle, then filled in. uMarks says how far along each one is.
const vec2 MIDDLES[3] = vec2[3](vec2(29.5, -0.8), vec2(39.0, -2.0), vec2(39.0, -1.0));
const vec3 PARTS[3] = vec3[3](vec3(0.93, 0.60, 0.10), vec3(0.84, 0.16, 0.42), vec3(0.33, 0.20, 0.72));
vec3 annotate(vec3 grey, vec3 p) {
  vec3 q = (vec3(p.x, uSlice - 0.8, p.z) - uOutlinesAt) / uOutlinesSize + 0.5;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return grey;
  vec3 d = textureLod(uOutlines, q, 0.0).rgb * 16.0 - 8.0; // mm to each outline, negative inside
  vec3 in_ = smoothstep(0.5, -0.5, d);
  vec3 part = vec3(in_.x * (1.0 - in_.y), in_.y * (1.0 - in_.z), in_.z);
  vec3 c = grey;
  for (int i = 0; i < 3; i++) c = mix(c, PARTS[i], 0.46 * part[i] * smoothstep(0.55, 1.0, uMarks[i]));
  for (int i = 0; i < 3; i++) {
    vec2 r = p.xz - MIDDLES[i];
    float turn = fract(atan(r.x, r.y) / 6.2831853 + 1.0);
    c = mix(c, PARTS[i], smoothstep(1.0, 0.45, abs(d[i])) * smoothstep(0.0, 0.04, uMarks[i] * 1.6 - turn));
  }
  return c;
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
    // Skip empty space in whole steps. With the skull off, the distance to the brain says how much there is.
    if (uPeel >= 1.0) {
      float clear = max(p.y - uSlice, dist(p) - keep(p)) - 1.5;
      if (clear > dt) { t += dt * floor(clear / dt); continue; }
    }
    float cut;
    float s = density(p, cut);
    if (s > 0.01) {
      float v = scan(p, 0.0);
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
      if (uMarks.x > 0.0 && slab(p) < 2.2) lit = mix(lit, annotate(lit, p), cut);
      float o = 1.0 - pow(1.0 - s, dt * 1.6);
      col += (1.0 - alpha) * o * lit;
      alpha += (1.0 - alpha) * o;
    }
    t += dt;
  }
  outColor = vec4(col, alpha);
}`

/** Where each label points as the cut moves back: [mm in front of the centre, mm right, mm up]. */
const PINS = [
  [[30, 34, 8], [22, 30, 18], [16, 31, 21]], // swelling
  [[22, 49, -10.5], [16, 49, -14]], // bright rim
  [[16, 39, -1]], // dark centre
]
const cutAt = (slice: number) => slice > 0 ? 88 - 88 * slice : 120 // mm in front of the scan centre
const ease = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }

interface View { peel: number; slice?: number; patient?: number; marks?: number[]; yaw: number; pitch: number; steps?: number; lean?: number }

export async function createHead(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' })
  const [t1, dist] = await Promise.all([loadVolume(T1, true), loadVolume(DIST, false)])
  const size = new Vector3(...T1.size)
  const material = new ShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, side: BackSide, transparent: true, premultipliedAlpha: true, depthTest: false,
    uniforms: {
      uT1: { value: t1 }, uDist: { value: dist }, uSize: { value: size }, uEye: { value: new Vector3() },
      uLight: { value: new Vector3() }, uFill: { value: new Vector3() }, uPeel: { value: 0 }, uSlice: { value: 120 }, uSteps: { value: 420 },
      uCaseT1: { value: null }, uCaseDist: { value: null }, uOutlines: { value: null }, uCase: { value: 0 },
      uCaseSize: { value: new Vector3(...CASE.size) }, uCaseAt: { value: middle(CASE) },
      uOutlinesSize: { value: new Vector3(...OUTLINES.size) }, uOutlinesAt: { value: middle(OUTLINES) },
      uMarks: { value: new Vector3() },
    },
  })
  const mesh = new Mesh(new BoxGeometry(size.x, size.y, size.z), material)
  const scene = new Scene().add(mesh)
  const camera = new PerspectiveCamera(22.2, 1, 10, 2000)
  camera.position.set(0, 0, 640)
  const u = material.uniforms
  let side0 = 0

  return {
    /** Loads the patient's scan, which `patient` and `marks` then show. */
    async addPatient() {
      const [scan, distance, outlines] = await Promise.all([loadVolume(CASE, true), loadVolume(CASE_DIST, false), loadVolume(OUTLINES, false, true)])
      u.uCaseT1.value = scan; u.uCaseDist.value = distance; u.uOutlines.value = outlines
    },
    /** Where the labels point, as fractions of the canvas from its top left. Call after draw. */
    pins(slice: number) {
      const mm = cutAt(slice)
      return PINS.map((path) => {
        const i = path.findIndex(([y]) => y <= mm)
        const b = path[i < 0 ? path.length - 1 : i], a = path[Math.max((i < 0 ? path.length : i) - 1, 0)]
        const t = a === b ? 0 : (a[0] - mm) / (a[0] - b[0])
        const p = mesh.localToWorld(new Vector3(a[1] + (b[1] - a[1]) * t, mm, a[2] + (b[2] - a[2]) * t)).project(camera)
        return [0.5 + p.x / 2, 0.5 - p.y / 2]
      })
    },
    resize(side: number, ratio: number) {
      if (side === side0 && ratio === renderer.getPixelRatio()) return
      side0 = side
      renderer.setPixelRatio(ratio)
      renderer.setSize(side, side, false)
    },
    draw({ peel, yaw, pitch, slice = 0, patient = 0, marks = [0, 0, 0], lean = 0, steps = 420 }: View) {
      camera.zoom = 1 + lean
      camera.updateProjectionMatrix()
      mesh.position.set(64 * lean, -32 * lean, 0) // to the right, which leaves room for the labels
      // Scan axes are x = right, y = front, z = up. Stand the head up facing the camera, then turn it.
      mesh.rotation.set(-Math.PI / 2 + pitch, 0, yaw + Math.PI, 'XYZ')
      mesh.updateMatrixWorld()
      mesh.worldToLocal(u.uEye.value.copy(camera.position))
      const back = mesh.quaternion.clone().invert()
      u.uLight.value.set(-0.62, 0.62, 0.55).applyQuaternion(back).normalize()
      u.uFill.value.set(0.8, 0.1, 0.5).applyQuaternion(back).normalize()
      u.uPeel.value = peel
      u.uSlice.value = cutAt(slice)
      u.uCase.value = ease(0.45, 1, patient) // the cut opens first, then the patient takes the template's place
      u.uMarks.value.fromArray(marks)
      u.uSteps.value = steps
      renderer.render(scene, camera)
    },
    dispose() {
      t1.dispose(); dist.dispose(); material.dispose(); mesh.geometry.dispose(); renderer.dispose()
    },
  }
}
