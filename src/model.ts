import * as T from 'three'
export type V = [number, number, number]
export type Surface = T.Material | number
export const tau = 2 * Math.PI
export const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export const box = new T.BoxGeometry()
const ball = new T.SphereGeometry(1, 10, 7)
const lamp = new T.SphereGeometry(1, 6, 4)
const tube = new T.CylinderGeometry(1, 1, 1, 12, 1)
const lightMat = new T.MeshBasicMaterial({ color: 0xffffff })
const roughMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.025 })
const glassMat = new T.ShaderMaterial({
  vertexShader: `varying vec3 N; varying vec3 P;
    void main(){
      mat4 m=modelMatrix*instanceMatrix;
      vec4 p=m*vec4(position,1.);
      P=p.xyz;
      N=normalize(mat3(m)*normal);
      gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: `varying vec3 N; varying vec3 P;
    void main(){
      vec3 r=reflect(normalize(P-cameraPosition),normalize(N));
      float b=exp(-abs(r.y+.07)*7.);
      vec3 surface=mix(vec3(.34,.237,.149),vec3(.115,.126,.164),smoothstep(-.27,.1,r.y));
      surface+=b*vec3(.66,.58,.42);
      surface+=smoothstep(.15,.3,r.y)*vec3(.23,.205,.225);
      surface+=exp(-abs(r.y-.65)*10.)*vec3(.46,.442,.41);
      surface+=pow(max(.0,sin(P.x*2.51+r.x*2.)),14.)*vec3(.36,.226,.127);
      surface+=vec3(.14,.142,.16)*pow(1.-abs(dot(normalize(N),normalize(P-cameraPosition))),1.6);
      gl_FragColor=vec4(surface,1.);}`,
})
const y = vec(0, 1, 0),
  unit = new T.Quaternion()
const transforms = new T.Object3D()
type Instances = { g: T.BufferGeometry; m: T.Material; matrices: T.Matrix4[]; colors: T.Color[] }
export const paint = (color: number, extra: T.MeshStandardMaterialParameters = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.79, ...extra })
export const plain = (color: number) => new T.MeshBasicMaterial({ color })
export function make(parent: T.Object3D, g: T.BufferGeometry, mat: Surface, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(g, typeof mat === 'number' ? paint(mat) : mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
export function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const obj = new T.Group()
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export function ringMaterial(color: number) {
  return new T.MeshPhongMaterial({ color, specular: 0xe4ceb0, shininess: 26 })
}
export const metal = glassMat
const glowTexture = () => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, alpha] of [
    [0, 1],
    [0.09, 0.88],
    [0.18, 0.56],
    [0.38, 0.18],
    [0.68, 0.055],
    [1, 0],
  ]) {
    g.addColorStop(at, 'rgba(255,255,255,' + alpha + ')')
  }
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
let shadowTex: T.CanvasTexture | undefined
export function shade(
  root: T.Object3D,
  x: number,
  z: number,
  width: number,
  depth: number,
  alpha = 0.67,
  height = 0.012,
) {
  if (!shadowTex) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!,
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, o] of [
      [0, 1],
      [0.32, 0.96],
      [0.58, 0.68],
      [0.82, 0.24],
      [1, 0],
    ])
      g.addColorStop(at, 'rgba(0,0,0,' + o + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    shadowTex = new T.CanvasTexture(canvas)
  }
  const m = new T.Mesh(
    new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({ map: shadowTex, depthWrite: false, transparent: true, opacity: alpha }),
  )
  m.position.set(x, height, z)
  m.rotation.x = -Math.PI / 2
  m.renderOrder = 1
  root.add(m)
  return m
}

// Batch shared mechanical parts and ornaments at their relative transforms.
export class Kit {
  root: T.Object3D
  private entries = new Map<string, Instances>()
  private glows: number[] = []
  private values: number[] = []
  private sizes: number[] = []
  constructor(root: T.Object3D) {
    this.root = root
  }
  form(
    g: T.BufferGeometry,
    m: Surface,
    p: V,
    s: V = [1, 1, 1],
    rotation: V | T.Quaternion = [0, 0, 0],
    tint = 0xffffff,
    lit = false,
  ) {
    const mat = typeof m === 'number' ? (lit ? lightMat : roughMat) : m
    const k = g.id + '/' + mat.id
    let batch = this.entries.get(k)
    if (!batch) {
      batch = { g, m: mat, matrices: [], colors: [] }
      this.entries.set(k, batch)
    }
    transforms.position.set(...p)
    transforms.scale.set(...s)
    if (rotation instanceof T.Quaternion) transforms.quaternion.copy(rotation)
    else transforms.rotation.set(...rotation)
    transforms.updateMatrix()
    batch.matrices.push(transforms.matrix.clone())
    batch.colors.push(new T.Color(typeof m === 'number' ? m : tint))
  }
  block(m: Surface, x: number, y: number, z: number, w: number, h: number, d: number, rot: V = [0, 0, 0]) {
    this.form(box, m, [x, y, z], [w, h, d], rot)
  }
  lit(color: number, x: number, y: number, z: number, w: number, h: number, d: number, rot: V = [0, 0, 0]) {
    this.form(box, color, [x, y, z], [w, h, d], rot, 0xffffff, true)
  }
  orb(m: Surface, x: number, y: number, z: number, w: number, h = w, d = w) {
    this.form(ball, m, [x, y, z], [w, h, d])
  }
  line(m: Surface, a: V, b: V, r: number, geo = tube) {
    const from = vec(...a),
      to = vec(...b)
    const delta = to.clone().sub(from)
    const mid = from.add(to).multiplyScalar(0.5)
    this.form(
      geo,
      m,
      [mid.x, mid.y, mid.z],
      [r, delta.length(), r],
      unit.clone().setFromUnitVectors(y, delta.normalize()),
    )
  }
  glow(x: number, y: number, z: number, color = 0xffa142, size = 0.42, strength = 0.85) {
    this.glows.push(x, y, z)
    this.sizes.push(size)
    const rgb = new T.Color(color).convertLinearToSRGB().multiplyScalar(strength)
    this.values.push(rgb.r, rgb.g, rgb.b)
  }
  bulb(x: number, y: number, z: number, r = 0.025, color = 0xffefbd, size = 0.36, intensity = 0.76) {
    this.form(lamp, color, [x, y, z], [r, r, r], [0, 0, 0], 0xffffff, true)
    this.glow(x, y, z, 0xff9927, size, intensity)
  }
  end(cellSize = 0) {
    // Large stationary arrays (railings, lights, planting) need local bounds.
    // Rigged models keep a single ordered instance list per material.
    const emit = ({ g, m, matrices, colors }: Instances) => {
      const mesh = new T.InstancedMesh(g, m, matrices.length)
      for (let i = 0; i < matrices.length; i++) {
        mesh.setMatrixAt(i, matrices[i])
        mesh.setColorAt(i, colors[i])
      }
      mesh.computeBoundingSphere()
      this.root.add(mesh)
    }
    for (const entry of this.entries.values()) {
      const { g, m, matrices, colors } = entry
      const vertices = g.index?.count ?? g.attributes.position.count
      if (!cellSize || vertices * matrices.length < 78000 || matrices.length < 128) {
        emit(entry)
        continue
      }
      const cells = new Map<string, Instances>()
      for (let i = 0; i < matrices.length; i++) {
        const v = matrices[i].elements
        const key = Math.floor(v[12] / cellSize) + ',' + Math.floor(v[14] / cellSize)
        let cell = cells.get(key)
        if (!cell) {
          cell = {g, m, matrices: [], colors: []}
          cells.set(key, cell)
        }
        cell.matrices.push(matrices[i])
        cell.colors.push(colors[i])
      }
      cells.forEach(emit)
    }
    if (this.sizes.length) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(this.glows, 3))
      g.setAttribute('rgb', new T.Float32BufferAttribute(this.values, 3))
      g.setAttribute('size', new T.Float32BufferAttribute(this.sizes, 1))
      const mat = new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        uniforms: { viewport: { value: 900 } },
        vertexShader: `attribute vec3 rgb;attribute float size;uniform float viewport;varying vec3 col;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.);col=rgb;
        mv.z+=min(.12,size*.28);
        gl_Position=projectionMatrix*mv;gl_PointSize=clamp(size*viewport/max(.4,-mv.z),1.,170.);}`,
        fragmentShader: `varying vec3 col;
        void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(col,a*a*a);}`,
      })
      const p = new T.Points(g, mat)
      const size = new T.Vector2()
      p.onBeforeRender = (renderer) => {
        mat.uniforms.viewport.value = renderer.getDrawingBufferSize(size).y
      }
      p.renderOrder = 3
      this.root.add(p)
    }
    this.entries.clear()
  }
}
export function label(text: string, bg: string, ink: string, size = 72, font = 'sans-serif') {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = ink
  ctx.font = '600 ' + size + 'px ' + font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 512, 132, 982)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return new T.MeshBasicMaterial({ map: texture })
}
export function spriteCanvas() {
  return glowTexture()
}
