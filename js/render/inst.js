// One instanced quad or model: put() rows of floats, flush() once per frame.
import * as T from '../../vendor/three.module.js';
export const ADD = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor };
export const OVER = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
export const MUL = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneMinusSrcAlphaFactor };
export const quad = () => { const q = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); return g; };
export class Inst {
  constructor(geo, mat, cap, rows, order = 0) { this.g = geo; this.cap = cap; this.w = rows * 4; this.a = new Float32Array(cap * this.w); this.n = 0; this.buf = new T.InstancedInterleavedBuffer(this.a, this.w, 1); this.buf.setUsage(T.DynamicDrawUsage); for (let i = 0; i < rows; i++) geo.setAttribute('i' + 'ABCDEF'[i], new T.InterleavedBufferAttribute(this.buf, 4, i * 4)); this.mesh = new T.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; }
  put(...v) { if (this.n < this.cap) this.a.set(v, this.n++ * this.w); }
  flush() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * this.w); this.buf.needsUpdate = true; } }
  dispose() { this.g.dispose(); this.mesh.material.dispose(); }
}
export const raw = (sh, vert, frag, o = {}, extra = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: { ...sh, ...extra }, ...o });
