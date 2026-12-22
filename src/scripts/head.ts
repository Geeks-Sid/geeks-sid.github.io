import { unpack, type Atlas } from './volume'

type Vec3 = readonly [number, number, number]

const T1 = { url: '/volume/t1.avif', size: [197, 233, 189], cols: 15 } as const
const DIST = { url: '/volume/brain-distance.avif', size: [98, 116, 94], cols: 11 } as const
// One patient's scan and the outlines of the tumor, printed by scripts/assets/pack_tumor.py.
// `at` is the corner of the box in the template, in mm.
const CASE = { url: '/volume/case-t1c.avif', size: [146, 180, 136], cols: 13, at: [25, 28, 14] } as const
const CASE_DIST = { url: '/volume/case-distance.avif', size: [73, 90, 68], cols: 10 } as const
const OUTLINES = { url: '/volume/case-outlines.avif', size: [90, 97, 94], cols: 11, at: [81, 72, 51], colour: true } as const

/** Middle of a box, measured from the middle of the template. */
const middle = ({ size, at }: { size: Vec3; at: Vec3 }) => size.map((s, i) => at[i] + s / 2 - T1.size[i] / 2)

/** Unpacks a scan in a worker of its own. */
function load(atlas: Atlas) {
  if (typeof OffscreenCanvas === 'undefined') return unpack(atlas)
  return new Promise<Uint8Array>((resolve, reject) => {
    const worker = new Worker(new URL('./volume.ts', import.meta.url), { type: 'module' })
    const done = (f: () => void) => { worker.terminate(); f() }
    worker.onmessage = ({ data }) => done(() => typeof data === 'string' ? reject(new Error(data)) : resolve(data))
    worker.onerror = (e) => done(() => reject(new Error(e.message || 'The worker did not start')))
    worker.postMessage(atlas)
  })
}

// One triangle that covers the canvas. The fragment shader finds the ray for each pixel.
const vertexShader = `#version 300 es
void main() { gl_Position = vec4(vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3))[gl_VertexID], 0, 1); }`

// Front-to-back volume rendering of the T1 scan. A second volume holds the distance to the
// brain surface in mm; "peel" lowers the distance that is kept, which removes scalp, then skull.
const fragmentShader = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler3D;
out vec4 outColor;
uniform mat3 uBack;
uniform float uPixels, uTan;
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
  vec3 dir = normalize(uBack * vec3((gl_FragCoord.xy / uPixels * 2.0 - 1.0) * uTan, -1.0));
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

const CAMERA = 640 // mm from the middle of the head
const HALF_VIEW = Math.tan(11.1 * Math.PI / 180)

interface View { peel: number; slice?: number; patient?: number; marks?: number[]; yaw: number; pitch: number; steps?: number; lean?: number }

/** Draws the head on a canvas. `redraw` is called when the browser gives back graphics memory it had taken away. */
export async function createHead(canvas: HTMLCanvasElement, redraw: () => void) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' })!
  if (!gl) throw new Error('No WebGL 2')
  let program: WebGLProgram, ready = false
  const at: Record<string, WebGLUniformLocation | null> = {}
  const shown: [Atlas, number, boolean][] = []

  async function build() {
    program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    // Let the browser compile on the side where it can.
    const side = gl.getExtension('KHR_parallel_shader_compile')
    while (side && !gl.isContextLost() && !gl.getProgramParameter(program, side.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 8))
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) || 'The shader did not compile')
    gl.useProgram(program)
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i)!
      at[name] = gl.getUniformLocation(program, name)
    }
    for (const [i, name] of ['uT1', 'uDist', 'uCaseT1', 'uCaseDist', 'uOutlines'].entries()) gl.uniform1i(at[name], i)
    for (const i of [2, 3, 4]) upload(new Uint8Array(1), { url: '', size: [1, 1, 1], cols: 1 }, i, false) // until the patient is there
    gl.uniform3fv(at.uSize, T1.size)
    gl.uniform3fv(at.uCaseSize, CASE.size)
    gl.uniform3fv(at.uCaseAt, middle(CASE))
    gl.uniform3fv(at.uOutlinesSize, OUTLINES.size)
    gl.uniform3fv(at.uOutlinesAt, middle(OUTLINES))
  }

  function upload(data: Uint8Array, { size: [X, Y, Z], colour }: Atlas, unit: number, mipmaps: boolean) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1) // slice widths are not multiples of 4
    gl.texImage3D(gl.TEXTURE_3D, 0, colour ? gl.RGBA8 : gl.R8, X, Y, Z, 0, colour ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE, data)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, side, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    if (mipmaps) gl.generateMipmap(gl.TEXTURE_3D)
  }

  /** Loads scans and uploads them together. The last value says whether a scan needs smaller copies, for the soft shadows. */
  async function add(scans: [Atlas, number, boolean][]) {
    const data = await Promise.all(scans.map(([atlas]) => load(atlas)))
    scans.forEach(([atlas, unit, mipmaps], i) => upload(data[i], atlas, unit, mipmaps))
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false })
  canvas.addEventListener('webglcontextrestored', async () => {
    try {
      await Promise.all([build(), add(shown)])
      ready = true
      redraw()
    } catch (e) {
      console.warn('The head could not be drawn again:', e)
    }
  })

  const first: typeof shown = [[T1, 0, true], [DIST, 1, false]]
  await Promise.all([build(), add(first)])
  shown.push(...first)
  ready = true

  // The head turns around z, then leans towards the camera. Rows of the rotation matrix.
  let turn = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], place = [0, 0, 0], scale = 1
  /** Turns a direction on screen into one in the scan, whose axes are x = right, y = front, z = up. */
  const back = (v: number[]) => [0, 1, 2].map((j) => turn[0][j] * v[0] + turn[1][j] * v[1] + turn[2][j] * v[2])
  const unit = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l) }

  return {
    /** Loads the patient's scan, which `patient` and `marks` then show. */
    async addPatient() {
      const scans: typeof shown = [[CASE, 2, true], [CASE_DIST, 3, false], [OUTLINES, 4, false]]
      await add(scans)
      shown.push(...scans)
    },
    /** Where the labels point, as fractions of the canvas from its top left. Call after draw. */
    pins(slice: number) {
      const mm = cutAt(slice)
      return PINS.map((path) => {
        const i = path.findIndex(([y]) => y <= mm)
        const b = path[i < 0 ? path.length - 1 : i], a = path[Math.max((i < 0 ? path.length : i) - 1, 0)]
        const t = a === b ? 0 : (a[0] - mm) / (a[0] - b[0])
        const p = [a[1] + (b[1] - a[1]) * t, mm, a[2] + (b[2] - a[2]) * t]
        const [x, y, z] = turn.map((row, i) => row[0] * p[0] + row[1] * p[1] + row[2] * p[2] + place[i])
        const depth = (CAMERA - z) * HALF_VIEW / scale
        return [0.5 + x / depth / 2, 0.5 - y / depth / 2]
      })
    },
    draw({ peel, yaw, pitch, slice = 0, patient = 0, marks = [0, 0, 0], lean = 0, steps = 420 }: View, pixels: number) {
      if (!ready) return
      if (canvas.width !== pixels) canvas.width = canvas.height = pixels
      const [s, c, S, C] = [Math.sin(yaw + Math.PI), Math.cos(yaw + Math.PI), Math.sin(pitch - Math.PI / 2), Math.cos(pitch - Math.PI / 2)]
      turn = [[c, -s, 0], [C * s, C * c, -S], [S * s, S * c, C]]
      place = [64 * lean, -32 * lean, 0] // to the right, which leaves room for the labels
      scale = 1 + lean
      gl.viewport(0, 0, pixels, pixels)
      gl.uniformMatrix3fv(at.uBack, false, turn.flat())
      gl.uniform1f(at.uPixels, pixels)
      gl.uniform1f(at.uTan, HALF_VIEW / scale)
      gl.uniform3fv(at.uEye, back([-place[0], -place[1], CAMERA - place[2]]))
      gl.uniform3fv(at.uLight, unit(back([-0.62, 0.62, 0.55])))
      gl.uniform3fv(at.uFill, unit(back([0.8, 0.1, 0.5])))
      gl.uniform1f(at.uPeel, peel)
      gl.uniform1f(at.uSlice, cutAt(slice))
      gl.uniform1f(at.uCase, ease(0.45, 1, patient)) // the cut opens first, then the patient takes the template's place
      gl.uniform3fv(at.uMarks, marks)
      gl.uniform1f(at.uSteps, steps)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
