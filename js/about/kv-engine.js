/**
 * kv-engine.js — WebGL2 engine that draws and animates the key visual; used by about.js with the shapes of kv-data.js.
 */

import { nextFrame } from "../shared/util.js";

// ── Hero KV (WebGL2 artwork) ──
export const HERO_KV = (() => {
const { Engine, KW, KH, about, mul } = (() => {
// WCA26 KV Motion — dựng lại artwork Figma bằng WebGL2.
// Mỗi lớp = gradient xám (fill + inner shadow) → gradient map (bảng màu) + hạt. Mọi chuyển động là hàm tuần hoàn của t∈[0,1).
const KW = 4882.6, KH = 2884.3;
const TAU = Math.PI * 2;

const VS = `#version 300 es
uniform vec4 uQ; uniform mat3 uA; uniform vec4 uView; out vec2 vW;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); vec2 p=mix(uQ.xy,uQ.zw,c);
 vW=(uA*vec3(p,1.)).xy; vec2 n=(vW-uView.xy)/uView.zw*2.-1.; gl_Position=vec4(n.x,-n.y,0.,1.); }`;

const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vW; out vec4 o;
uniform int uMode;            // 0 xám (vẽ vào FBO) · 1 xám→màu · 2 màu đặc · 3 FBO→màu · 4 ảnh
uniform mat3 uInv; uniform vec2 uSize; uniform vec4 uTR; uniform vec4 uRect;
uniform sampler2D uMask,uClip,uLut,uFbo;
uniform mat3 uClipM; uniform bool uHasClip;
uniform int uNF; uniform int uFT[4]; uniform mat3 uFM[4]; uniform float uFO[4]; uniform float uFR[4];
uniform vec4 uSh; uniform vec4 uSolid;
uniform vec4 uWave; uniform vec2 uWaveE; uniform vec3 uBead; uniform vec4 uGW; uniform float uAng;
uniform float uPh,uOff,uScat,uRamp; uniform float uCell; uniform int uSeed;
uniform int uNR; uniform vec4 uRay[16]; uniform vec2 uRC; uniform vec3 uSweep;
uniform vec3 uLit; uniform vec2 uGP; uniform vec4 uGrade; uniform vec4 uView; uniform vec4 uFV; uniform float uOp, uGam; uniform int uFB[4];
/*STR_U*/
const float TAU=6.28318530718;
uint h(uint x){ x^=x>>16; x*=0x7feb352dU; x^=x>>15; x*=0x846ca68bU; x^=x>>16; return x; }
float rnd(ivec2 p,int s){ return float(h(uint(p.x)+h(uint(p.y)+h(uint(s)))))/4294967295.; }
float env(float a){ a=clamp(a,0.,1.); return uWaveE.y<.5?1.: uWaveE.y<1.5?a: uWaveE.y<2.5?sin(3.14159265*a): 1.-a; }
float tri(float x){ return 1.-abs(mod(x,2.)-1.); }
vec4 toColor(float t,float a){
  t=pow(clamp(t,0.,1.),uGam); float v=tri(t+uPh);
  ivec2 c=ivec2(floor(gl_FragCoord.xy/uCell));
  float n=(rnd(c,uSeed)+rnd(c,uSeed+977))-1.;
  v=clamp(v+uOff+n*uScat,0.,1.);
  vec3 col=texture(uLut,vec2((v*511.+.5)/512.,(uRamp+.5)/64.)).rgb;
  // lớp chỉnh đậm nhạt: x tương phản · y độ đậm màu · z sáng tối · w dìm vùng tối
  col=pow(max(col,0.),vec3(uGrade.w)); float ct=uGrade.x-1.;
  col=ct>0.?mix(col,col*col*(3.-2.*col),ct):.5+(col-.5)*uGrade.x;
  col=clamp(mix(vec3(dot(col,vec3(.3,.59,.11))),col,uGrade.y)+uGrade.z,0.,1.);
/*STR_C*/
  if(uLit.x<1.){ float Y=dot(col,vec3(.3,.59,.11)); // chưa sáng = gradient đen; màu sáng lên trước, màu tối theo sau
    float k=clamp(uLit.x*1.6-(1.-Y)*.6,0.,1.); k*=k*(3.-2.*k); col=mix(vec3(Y*Y*.3+.012)*uLit.y,col,k); }
  col*=uLit.z; // z: tối dần đều khi cuộn, giữ sắc độ nên không gắt
  return vec4(col*a,a);
}
void main(){
  if(uRect.z>uRect.x && (vW.x<uRect.x||vW.y<uRect.y||vW.x>uRect.z||vW.y>uRect.w)) discard;
  if(uMode==3){
    vec2 w=vW; if(uWave.x!=0.){ float a=(uRect.w-vW.y)/(uRect.w-uRect.y); w.y+=uWave.x*smoothstep(0.,1.,a)*(sin(TAU*uWave.y*(vW.x-uRect.x)/(uRect.z-uRect.x)-uWave.z)); }
    vec2 u=(w-uFV.xy)/uFV.zw; vec4 f=texture(uFbo,vec2(u.x,1.-u.y)); if(f.a<.004) discard;
    float t=f.r/f.a;
    o=toColor(t,f.a)*uOp; return;
  }
  vec2 p=(uInv*vec3(vW,1.)).xy;
  if(uWave.x!=0.){ if(uWaveE.x>.5){ float a=p.y/uSize.y; p.x-=uWave.x*env(a)*sin(TAU*uWave.y*a-uWave.z);} else { float a=p.x/uSize.x; p.y-=uWave.x*env(a)*sin(TAU*uWave.y*a-uWave.z);} }
  if(uBead.x!=0.){ float a=p.x/uSize.x; float s=1.+uBead.x*sin(TAU*uBead.y*a-uBead.z); p.y=(p.y-uSize.y*.5)/s+uSize.y*.5; }
  vec2 uv=(p-uTR.xy)/uTR.zw; if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) discard;
  vec4 m=texture(uMask,uv);
  if(uMode==4){ o=m*uOp; return; }
  float a=m.r;
  if(uHasClip){ vec2 c=(uClipM*vec3(vW,1.)).xy; a*= (c.x<0.||c.y<0.||c.x>1.||c.y>1.)?0.:texture(uClip,c).r; }
  float rsh=0.;
  vec2 rd=p-uRC; float ang=atan(rd.y,max(rd.x,-1e3)); float rl=length(rd);
  if(uNR>0){ float r=0.; for(int i=0;i<uNR;i++){ float e=1.2/max(rl,2.)*uRay[i].w; float k=smoothstep(-e,e,ang-uRay[i].x)*smoothstep(-e,e,uRay[i].y-ang); if(k>r){ r=k; rsh=.3*(1.-smoothstep(0.,22.,(ang-uRay[i].x)*rl)); } } a*=r; }
  a*=uOp; if(a<.002) discard;
  if(uMode==2){ o=vec4(uSolid.rgb*a,a); return; }
  vec2 q=p/uSize-uGP;
  if(uGW.x!=0.){ vec2 k=q; q.y+=uGW.x*(sin(TAU*(k.x*1.3+uGW.z)-uGW.y)*.6+sin(TAU*(k.x*2.7-uGW.z)+uGW.y)*.4);
                 q.x+=uGW.x*.8*(sin(TAU*(k.y*1.1+uGW.z*2.)+uGW.y)*.6+sin(TAU*(k.y*2.3)-uGW.y)*.4)*uGW.w; }
  float g=0.,ga=0.;
  for(int i=0;i<uNF;i++){
    vec2 s=(uFM[i]*vec3(q,1.)).xy; float t;
    if(uFT[i]==0) t=s.x; else if(uFT[i]==1) t=length(s-.5)*2.; else t=fract(atan(s.y-.5,s.x-.5)/TAU+uAng+1.);
    vec4 f=texture(uLut,vec2((clamp(t,0.,1.)*511.+.5)/512.,(uFR[i]+.5)/64.));
    float fa=f.g*uFO[i]; if(uFB[i]==1) g=mix(g,min(g,f.r),fa); else if(uFB[i]==2) g=mix(g,g*f.r,fa); else g=f.r*fa+g*(1.-fa); ga=fa+ga*(1.-fa);
  }
  g/=max(ga,.001);
  g=mix(g,uSh.x,m.g*uSh.y); g=mix(g,uSh.z,m.b*uSh.w); g*=1.-rsh;
  if(uSweep.x!=0.){ float d=ang-uSweep.y; g=clamp(g+uSweep.x*exp(-d*d/(uSweep.z*uSweep.z)),0.,1.); }
  a*=ga;
  if(uMode==0){ o=vec4(g*a,0.,0.,a); return; }
  o=toColor(g,a);
}`;

const mul = (a, b) => [ // ma trận 2×3 dạng [a,c,e,b,d,f] theo hàng
  a[0]*b[0]+a[1]*b[3], a[0]*b[1]+a[1]*b[4], a[0]*b[2]+a[1]*b[5]+a[2],
  a[3]*b[0]+a[4]*b[3], a[3]*b[1]+a[4]*b[4], a[3]*b[2]+a[4]*b[5]+a[5]];
const inv = m => { const d = m[0]*m[4]-m[1]*m[3], s = Math.abs(d) < 1e-6 ? 1e-6 : d;
  const a = m[4]/s, b = -m[1]/s, c = -m[3]/s, e = m[0]/s; return [a, b, -(a*m[2]+b*m[5]), c, e, -(c*m[2]+e*m[5])]; };
const m3 = m => new Float32Array([m[0], m[3], 0, m[1], m[4], 0, m[2], m[5], 1]);
const app = (m, x, y) => [m[0]*x+m[1]*y+m[2], m[3]*x+m[4]*y+m[5]];
const about = (px, py, r = 0, sx = 1, sy = sx, dx = 0, dy = 0, ax = 0) => {
  // xoay r quanh (px,py), co giãn sx,sy theo hệ trục nghiêng ax, rồi dời
  const c = Math.cos(r), s = Math.sin(r), ca = Math.cos(ax), sa = Math.sin(ax);
  const S = mul([ca, -sa, 0, sa, ca, 0], mul([sx, 0, 0, 0, sy, 0], [ca, sa, 0, -sa, ca, 0]));
  return mul([1, 0, px+dx, 0, 1, py+dy], mul([c, -s, 0, s, c, 0], mul(S, [1, 0, -px, 0, 1, -py])));
};

// Vẽ một hình rồi làm mờ Gauss và đặt lên c. Tự tính thay cho ctx.filter = 'blur()' vì Safari / iPhone không hỗ trợ (bóng trong bị cứng).
// Bóng càng mờ thì vẽ ở cỡ càng nhỏ rồi phóng lên, nên nhẹ máy mà vẫn mịn.
function softDraw(c, W, H, pad, sg, paint) {
  const q = sg > 1.8 ? 1.8/sg : 1, w = Math.max(1, Math.ceil((W+pad*2)*q)), h = Math.max(1, Math.ceil((H+pad*2)*q)), x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  paint(x, q); x.setTransform(1, 0, 0, 1, 0, 0);
  if (sg > .3) {
    const im = x.getImageData(0, 0, w, h), d = im.data, s = sg*q, R = Math.ceil(s*3), K = new Float32Array(R+1); let sum = 0; for (let i = 0; i <= R; i++) sum += (K[i] = Math.exp(-i*i/2/s/s)) * (i ? 2 : 1); for (let i = 0; i <= R; i++) K[i] /= sum;
    let col = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 250) { col = i-3; break; } const C = [d[col], d[col+1], d[col+2]];
    const a = new Float32Array(w*h), row = new Float32Array(Math.max(w, h) + R*2), sm = (get, set, n) => { row.fill(0); for (let i = 0; i < n; i++) row[i+R] = get(i); for (let i = 0; i < n; i++) { let v = row[i+R]*K[0]; for (let j = 1; j <= R; j++) v += (row[i+R-j] + row[i+R+j])*K[j]; set(i, v); } };
    for (let y = 0; y < h; y++) sm(i => d[(y*w+i)*4+3], (i, v) => a[y*w+i] = v, w);
    for (let u = 0; u < w; u++) sm(i => a[i*w+u], (i, v) => { const o = (i*w+u)*4; d[o] = C[0]; d[o+1] = C[1]; d[o+2] = C[2]; d[o+3] = v + .5; }, h);
    x.putImageData(im, 0, 0);
  }
  c.imageSmoothingEnabled = true; c.drawImage(x.canvas, 0, 0, w, h, -pad, -pad, w/q, h/q);
}
// Dây đàn của trang About: texture trắng, hoà kiểu Overlay lên các lớp nền (vật bay và đồi nằm trên dây).
const STR_U = 'uniform sampler2D uStr; uniform vec4 uStrR; uniform bool uStrOn;';
const STR_C = '  if(uStrOn) col=mix(col,min(col*2.,1.),texture(uStr,(vW-uStrR.xy)/uStrR.zw).a);';
class Engine {
  // compiles the shaders in the background (the page keeps running) → pass the result to the constructor as `program`
  static async prepare(canvas, { alpha = false, strings = false } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha, preserveDrawingBuffer: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const ext = gl.getExtension('KHR_parallel_shader_compile'), p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, strings ? FS.replace('/*STR_U*/', STR_U).replace('/*STR_C*/', STR_C) : FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
    gl.linkProgram(p); gl.flush();
    for (let i = 0; i < 300 && ext && !gl.isContextLost() && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR); i++) await nextFrame();
    return p;
  }
  // draws all shapes at the given sharpness, a few milliseconds per frame; the next resize() then finds them ready
  async warm(tsWant) {
    const ts = Math.min(1.3, Math.max(.2, tsWant)); let t0 = performance.now();
    for (const L of Object.values(this.leaves)) { this.bake(L, ts); if (performance.now() - t0 > 5) { await nextFrame(); t0 = performance.now(); } }
    this.bakeLogo(ts); this.ts = ts; await nextFrame();
  }
  constructor(canvas, data, logoImg, keep = true, { alpha = false, strings = false, program = null } = {}) { this.alpha = alpha; // keep: giữ lại khung hình để chụp / xuất; bản web tắt cho nhẹ
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha, preserveDrawingBuffer: keep, powerPreference: 'high-performance' });
    if (!gl) throw Error('Trình duyệt không hỗ trợ WebGL2');
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.cv = canvas; this.D = data; this.logoImg = logoImg;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    const p = this.pr = program || gl.createProgram(); if (!program) { gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, strings ? FS.replace('/*STR_U*/', STR_U).replace('/*STR_C*/', STR_C) : FS)); gl.linkProgram(p); }
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); this.u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); this.u[k] = gl.getUniformLocation(p, a.name); }
    gl.uniform1i(this.u.uMask, 0); gl.uniform1i(this.u.uClip, 1); gl.uniform1i(this.u.uLut, 2); gl.uniform1i(this.u.uFbo, 3); if (strings) gl.uniform1i(this.u.uStr, 4);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.build(); this.lut(); this.ts = 0;
  }
  // phẳng hoá cây layer thành danh sách lệnh vẽ
  build() {
    const D = this.D, leaves = this.leaves = {}, ops = this.ops = [];
    const bb = n => { const t = n.T, c = [[0,0],[n.w,0],[0,n.h],[n.w,n.h]].map(([x, y]) => app(t, x, y)); const X = c.map(q => q[0]), Y = c.map(q => q[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
    const walk = (n, ctx) => {
      n.T = n.t.flat(); n.bb = bb(n);
      if (n.c) {
        if (n.s) { const list = []; n.c.forEach(k => walk(k, { list, crop: n.bb })); ops.push({ k: 'comp', n, list }); }
        else n.c.forEach(k => walk(k, { ...ctx, rect: n.n.startsWith('Frame') && n.id !== '3266' && !ctx.list ? n.bb : ctx.rect }));
        return;
      }
      const L = { id: n.id, T: n.T, w: n.w, h: n.h, g: D.P[n.g ?? n.sg], gt: n.gt, f: n.f, sh: n.i, blur: n.b, s: n.s, bb: n.bb, crop: ctx.crop, rect: ctx.rect, clip: n.clip, bm: n.bm };
      const list = ctx.list || ops;
      if (n.f) { leaves[n.id] = L; list.push({ k: 'leaf', L }); }
      if (n.sg !== undefined && n.sf) { const S = { ...L, id: n.f ? n.id + 's' : n.id, g: D.P[n.sg], f: n.sf.map(f => ({ ...f, op: 1 })), sh: n.f ? null : n.i }; leaves[S.id] = S; list.push({ k: 'leaf', L: S }); }
    };
    walk(D.root, {});
    // thứ tự khi vật bay: mọi nền và đồi ở dưới, vật bay ở trên, chữ W trên cùng
    { const id = o => o.k === 'leaf' ? o.L.id : o.n.id, low = new Set(['4371','4356','4359','4363','4366']), k = ops.findIndex(o => id(o) === '3366') + 1, a = ops.slice(0, k), z = ops.slice(k);
      this.opsFly = [...a.filter(o => !low.has(id(o))), ...a.filter(o => low.has(id(o))), ...z.filter(o => id(o) !== '3371'), ...z.filter(o => id(o) === '3371')]; }
    for (const id of ['3714','3454','3459','3464']) if (leaves[id]) leaves[id].line = 33; // thân pháo hoa: nét 33 nằm trong, ruột rỗng (như Figma 15/12)
    // nan quạt của chữ W: đo góc từng nan rồi vẽ bằng công thức để xoè được
    for (const [ray, fan, cy] of [['3378', '3377', 518], ['3389', '3388', 509]]) {
      if (!leaves[ray]) continue; // bộ artwork không có chữ W
      const L = leaves[ray], c = new OffscreenCanvas(4, 4).getContext('2d'), P2 = new Path2D(L.g); const iv = []; let on = false, a0 = 0;
      for (let a = -90; a <= 90; a += .05) { const r = a * Math.PI / 180, hit = c.isPointInPath(P2, Math.max(.4, Math.cos(r) * 300), cy + Math.sin(r) * 300); if (hit && !on) { on = true; a0 = r; } if (!hit && on) { on = false; iv.push([a0, r]); } }
      if (on) iv.push([a0, Math.PI / 2]);
      L.rays = iv; L.rc = [0, cy]; L.g = leaves[fan].g; L.sh = null; leaves[fan].rc = [0, cy];
    }
  }
  lut() {
    const gl = this.gl, N = 512, H = 64, a = new Float32Array(N * H * 4); this.rows = {}; let r = 0;
    const put = (st, ch) => { for (let i = 0; i < N; i++) { const t = i / (N - 1); let k = 0; while (k < st.length && st[k][0] < t) k++; const A = st[Math.max(0, k-1)], B = st[Math.min(st.length-1, k)], f = B[0] === A[0] ? 0 : Math.min(1, Math.max(0, (t-A[0])/(B[0]-A[0]))); for (let c = 0; c < ch; c++) a[(r*N+i)*4+c] = A[1+c] + (B[1+c]-A[1+c])*f; } return r++; };
    this.D.R.forEach(s => put(s, 3));
    const key = {}; for (const L of Object.values(this.leaves)) for (const f of L.f) if (f.s) { const cyc = f.y === 'A', k = cyc + JSON.stringify(f.s), z = f.s; // góc: nội suy vòng qua mốc 0/1
      f.row = key[k] ??= put(cyc ? [[z.at(-1)[0]-1, ...z.at(-1).slice(1)], ...z, [z[0][0]+1, ...z[0].slice(1)]] : z, 2); }
    if (r > H) throw Error('LUT đầy: ' + r);
    this.lutA = a; this.tLut = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tLut);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, H, 0, gl.RGBA, gl.FLOAT, a); this.flt(gl.LINEAR);
  }
  setRamp(i, st) { this.D.R[i] = st; this.gl.deleteTexture(this.tLut); this.lut(); }
  flt(f) { const gl = this.gl; for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
  path(g) { const p = new Path2D(); let eo = false; for (const s of g.split('|')) { if (s[0] === 'E') eo = true; p.addPath(new Path2D(s[0] === 'E' ? s.slice(1) : s)); } return [p, eo ? 'evenodd' : 'nonzero']; }
  off(L, x, y) { // độ lệch bóng tính theo trục artwork → đổi về trục của hình
    const t = L.T; 
    const d = t[0]*t[4]-t[1]*t[3]; return [(t[4]*x-t[1]*y)/d, (-t[3]*x+t[0]*y)/d]; }
  bake(L, ts) {
    const gl = this.gl, bleed = L.bleed ? Math.max(L.bleed, 1.5/ts) : 0, e = Math.max(3, bleed + 1.5/ts); // độ nét thấp thì phần nới mép phải dày ít nhất 1,5 điểm ảnh mới đủ che khe
    let r = [-e, -e, L.w+e, L.h+e]; if (L.gt) r = [Math.min(r[0], L.gt[0]-e), Math.min(r[1], L.gt[1]-e), Math.max(r[2], L.gt[0]+L.w+e), Math.max(r[3], L.gt[1]+L.w+e)];
    const ex = L.blur || 0; r = [r[0]-ex, r[1]-ex, r[2]+ex, r[3]+ex];
    if (L.crop) { const I = inv(L.T), b = L.crop, M = 90, c = [[b[0]-M,b[1]-M],[b[2]+M,b[1]-M],[b[0]-M,b[3]+M],[b[2]+M,b[3]+M]].map(q => app(I, ...q)); const X = c.map(q => q[0]), Y = c.map(q => q[1]);
      r = [Math.max(r[0], Math.min(...X)), Math.max(r[1], Math.min(...Y)), Math.min(r[2], Math.max(...X)), Math.min(r[3], Math.max(...Y))]; }
    else if (L.h > 4000) { r[1] = Math.max(r[1], 0); }
    L.tr = r; if (r[2] <= r[0] || r[3] <= r[1]) { L.empty = true; return; }
    let k = ts; const mx = 4096; k = Math.min(k, mx/(r[2]-r[0]), mx/(r[3]-r[1]));
    const W = Math.max(2, Math.ceil((r[2]-r[0])*k)), H = Math.max(2, Math.ceil((r[3]-r[1])*k));
    const cv = new OffscreenCanvas(W, H), c = cv.getContext('2d'), [p, rule] = this.path(L.g);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
    const draw = (x, pad, dx, dy, q = 1) => { x.setTransform(k*q, 0, 0, k*q, ((-r[0]+dx)*k+pad)*q, ((-r[1]+dy)*k+pad)*q); if (L.gt) x.translate(...L.gt); if (L.line) { x.save(); x.clip(p, rule); x.strokeStyle = x.fillStyle; x.lineWidth = L.line*2; x.stroke(p); x.restore(); } else x.fill(p, rule); if (bleed) { x.strokeStyle = x.fillStyle; x.lineWidth = bleed*2; x.stroke(p); } x.setTransform(1, 0, 0, 1, 0, 0); };
    if (L.blur) softDraw(c, W, H, 0, L.blur/2*k, (x, q) => { x.fillStyle = '#f00'; draw(x, 0, 0, 0, q); });
    else { c.fillStyle = '#f00'; draw(c, 0, 0, 0); }
    (L.sh || []).slice(0, 2).forEach((s, i) => { const sg = s[0]/2*k, pad = Math.ceil(sg*3)+2;
      softDraw(c, W, H, pad, sg, (x, q) => { x.fillStyle = i ? '#00f' : '#0f0'; x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.globalCompositeOperation = 'destination-out'; draw(x, pad, ...this.off(L, s[1], s[2]), q); }); });
    L.tex ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); this.flt(gl.LINEAR);
  }
  resize(w, h, view, tsWant) { // view = [x,y,w,h] trong toạ độ artwork
    const gl = this.gl; this.view = view; const ts = Math.min(1.3, Math.max(.2, tsWant ?? w / view[2] * 1.05));
    if (this.cv.width !== w || this.cv.height !== h) {
      this.cv.width = w; this.cv.height = h;
    }
    if (Math.abs(ts - this.ts) / ts > .12) { this.ts = ts; for (const L of Object.values(this.leaves)) this.bake(L, ts); this.bakeLogo(ts); }
  }
  bakeLogo(ts) { const gl = this.gl, W = Math.round(1049*Math.max(ts, .8)), H = Math.round(W*(this.logoImg.naturalHeight || 164)/(this.logoImg.naturalWidth || 400)), c = new OffscreenCanvas(W, H); c.getContext('2d').drawImage(this.logoImg, 0, 0, W, H);
    this.tL ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tL); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); this.flt(gl.LINEAR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
  common(mo, rect) { const gl = this.gl, u = this.u;
    const w = mo.wave || [0,1,0,0,0]; gl.uniform4f(u.uWave, w[0], w[1], w[2], 0); gl.uniform2f(u.uWaveE, w[3]||0, w[4]||0);
    gl.uniform4f(u.uRect, ...(rect || [0,0,0,0])); gl.uniform1f(u.uOp, mo.op ?? 1); gl.uniform1f(u.uPh, mo.ph || 0); }
  colour(s, G) { const gl = this.gl, u = this.u; gl.uniform1f(u.uRamp, s[0]); gl.uniform1f(u.uOff, G.sgn*s[1]/100); gl.uniform1f(u.uScat, s[2]/100*G.grain); }
  leaf(L, mo, mode, G) {
    if (L.empty) return; const gl = this.gl, u = this.u, A = mo.A ? mul(mo.A, L.T) : L.T;
    gl.uniform1i(u.uMode, mode); this.common(mo, mo.rect || L.rect);
    gl.uniformMatrix3fv(u.uA, false, m3(A)); gl.uniformMatrix3fv(u.uInv, false, m3(inv(A)));
    const e = (mo.wave ? Math.abs(mo.wave[0]) : 0) + (mo.bead ? L.h*Math.abs(mo.bead[0])*.5 : 0) + 2, r = L.tr; gl.uniform4f(u.uQ, r[0]-e, r[1]-e, r[2]+e, r[3]+e);
    gl.uniform2f(u.uSize, L.w, L.h); gl.uniform4f(u.uTR, r[0], r[1], r[2]-r[0], r[3]-r[1]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.tex);
    const C = L.clip && this.leaves[L.clip]; gl.uniform1i(u.uHasClip, C ? 1 : 0);
    if (C) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, C.tex); const q = C.tr, I = inv(C.T), sx = 1/(q[2]-q[0]), sy = 1/(q[3]-q[1]); gl.uniformMatrix3fv(u.uClipM, false, m3(mul([sx,0,-q[0]*sx,0,sy,-q[1]*sy], I))); }
    const b = mo.bead || [0,1,0]; gl.uniform3f(u.uBead, b[0], b[1], b[2]); const g = mo.gw || [0,0,0,0]; gl.uniform4f(u.uGW, g[0], g[1], g[2], g[3] ?? 1); gl.uniform1f(u.uAng, mo.ang || 0); gl.uniform2f(u.uGP, ...(mo.gp || [0, 0]));
    const F = L.f; if (F[0].y === 'S') { gl.uniform4f(u.uSolid, ...F[0].c); gl.uniform1i(u.uNF, 0); }
    else { gl.uniform1i(u.uNF, F.length); const M = new Float32Array(36), T = new Int32Array(4), O = new Float32Array(4), R = new Float32Array(4), B = new Int32Array(4); F.forEach((f, i) => { M.set(m3(f.m), i*9); T[i] = 'LRA'.indexOf(f.y); O[i] = f.op; R[i] = f.row; B[i] = F.length === 4 && F[0].y === 'R' && i ? 2 : 0; }); gl.uniform1iv(u.uFB, B); gl.uniformMatrix3fv(u.uFM, false, M); gl.uniform1iv(u.uFT, T); gl.uniform1fv(u.uFO, O); gl.uniform1fv(u.uFR, R); }
    const s = L.sh || [], s0 = s[0], s1 = s[1]; gl.uniform4f(u.uSh, s0?s0[3]:0, s0?s0[4]:0, s1?s1[3]:0, s1?s1[4]:0);
    const ry = mo.rays || L.rays; gl.uniform1i(u.uNR, ry ? ry.length : 0); if (ry) { const a = new Float32Array(64); ry.forEach((q, i) => a.set([q[0], q[1], 0, 1/this.ts], i*4)); gl.uniform4fv(u.uRay, a); }
    const c = L.rc || [0,0]; gl.uniform2f(u.uRC, c[0], c[1]); const sw = mo.sweep || [0,0,1]; gl.uniform3f(u.uSweep, ...sw);
    if (L.s) this.colour(L.s, G);
    if (L.bm === 'EXCLUSION') gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE_MINUS_SRC_COLOR);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (L.bm === 'EXCLUSION') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  // Bản web: ghép artwork từ nhiều ô. tiles = [{view, box:[x,y,w,h] px tính từ góc trên trái, world:[x0,y0,x1,y1], lit}], tops = danh sách {view, ids, lit} vẽ đè lên sau cùng (chữ W: cánh trái rồi cánh phải)
  renderTiles(G, tiles, tops) {
    const gl = this.gl, v0 = this.view, H = this.cv.height; let first = true; this.M0 = new Map();
    const motion = id => { if (!this.M0.has(id)) this.M0.set(id, G.motion(id)); const m = this.M0.get(id); return m && { ...m }; };
    const run = (view, pick, extra) => { this.view = view; this.render({ ...G, motion, hide: id => id === 'logo' || G.hide(id), pick, keep: !first, ...extra }); first = false; };
    run(tops[0].view, () => false, {});
    gl.enable(gl.SCISSOR_TEST);
    for (const t of tiles) { const [x, y, w, h] = t.box; gl.scissor(x, H - y - h, w, h); const q = t.world;
      run(t.view, (id, b) => { if (tops.some(p => p.ids.has(id))) return false;
        const only = G.panelOf && G.panelOf(id); if (only !== undefined && only !== t.panel) return false; // lớp thuộc riêng một ô
        if (G.still(id) && (Math.floor((b[0]+b[2])/2/(KW/4)) !== t.panel % 4 || Math.floor((b[1]+b[3])/2/(KH/2)) !== t.panel >> 2)) return false; // nền ô nào chỉ vẽ trong ô đó, không để viền lấn sang ô bên
        const m = G.still(id) ? 4 : 220, s = G.inst(id); if (s) return s.some(v => b[0]+v[0]-m < q[2] && b[2]+v[0]+m > q[0] && b[1]+v[1]-m < q[3] && b[3]+v[1]+m > q[1]); return b[0]-m < q[2] && b[2]+m > q[0] && b[1]-m < q[3] && b[3]+m > q[1]; }, { bounds: [q[0]-6, q[1]-6, q[2]+6, q[3]+6], litOf: t.lit, strings: t.strings }); }
    gl.disable(gl.SCISSOR_TEST);
    for (const p of tops) run(p.view, id => p.ids.has(id), { lit: p.lit });
    this.view = v0;
  }
  // Nhóm nhiều mảnh (đồi, trứng, chữ W): vẽ gradient xám vào texture riêng một lần rồi dùng lại, chỉ vẽ lại khi mảnh bên trong đổi hình hoặc đổi độ nét.
  // Đổi framebuffer giữa khung hình rất tốn với GPU điện thoại nên phải tránh làm mỗi khung.
  comp(o, ex, px, G) {
    const gl = this.gl, u = this.u, b = o.n.bb, r = [b[0]-ex-60, b[1]-60, b[2]+ex+60, b[3]+60], w = r[2]-r[0], h = r[3]-r[1], s = Math.min(px*1.2, 4096/w, 4096/h);
    const ms = o.list.map(({ L }) => { const { ph, ...m } = G.motion(L.id, L) || {}; for (const n of ['wave', 'bead', 'gw', 'sweep']) if (m[n] && !m[n][0]) delete m[n]; return m; }), key = this.ts + '|' + s.toFixed(4) + '|' + JSON.stringify(ms), c = o.cache ??= {};
    if (c.key === key) return c; c.key = key;
    const W = Math.max(2, Math.round(w*s)), H = Math.max(2, Math.round(h*s)), sc = gl.isEnabled(gl.SCISSOR_TEST), v = this.view; if (sc) gl.disable(gl.SCISSOR_TEST);
    gl.activeTexture(gl.TEXTURE3);
    if (c.W !== W || c.H !== H) { c.tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null); this.flt(gl.LINEAR); c.W = W; c.H = H; }
    gl.bindTexture(gl.TEXTURE_2D, null); c.view = [r[0], r[1], w, h];
    this.fbo ??= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.tex, 0);
    gl.viewport(0, 0, W, H); gl.uniform4f(u.uView, ...c.view); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    o.list.forEach(({ L }, i) => this.leaf(L, { ...ms[i], rect: r }, 0, G));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.uniform4f(u.uView, ...v); if (sc) gl.enable(gl.SCISSOR_TEST);
    return c;
  }
  // G: {grain, cell, seed, sgn, hide:Set, motion:id=>mo}
  render(G) {
    const gl = this.gl, u = this.u, W = this.cv.width, H = this.cv.height, v = this.view;
    gl.useProgram(this.pr); gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(u.uView, ...v); gl.uniform1f(u.uGam, G.gam ?? 1/2.2); gl.uniform1f(u.uCell, G.cell); gl.uniform1i(u.uSeed, G.seed); gl.uniform4f(u.uGrade, ...(G.grade || [1, 1, 0, 1])); gl.uniform3f(u.uLit, ...(G.lit || [1, 1, 1]));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tLut);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!G.keep) { gl.clearColor(...(G.bg || [0,0,0]), this.alpha ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    const kv = G.bounds || [0, 0, KW, KH], X = (a, b) => a ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : b;
    for (const o of G.fly ? this.opsFly : this.ops) {
      if (G.pick && !G.pick(o.k === 'leaf' ? o.L.id : o.n.id, o.k === 'leaf' ? o.L.bb : o.n.bb)) continue;
      if (G.strings) { const q = G.strings(o.k === 'leaf' ? o.L.id : o.n.id); gl.uniform1i(u.uStrOn, q ? 1 : 0); if (q) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.uniform4f(u.uStrR, ...q.rect); } }
      const li = G.litOf && G.litOf(o.k === 'leaf' ? o.L.id : o.n.id); if (G.litOf) gl.uniform3f(u.uLit, ...(li || [1, 1, 1])); // độ sáng riêng từng lớp
      if (o.k === 'leaf') { if (G.hide(o.L.id)) continue; const mo = { ...(G.motion(o.L.id, o.L) || {}) }; if (li && o.L.bm === 'EXCLUSION') mo.op = (mo.op ?? 1)*li[0]*li[2]; mo.rect = X(mo.rect || o.L.rect, kv); const mode = o.L.bm === 'EXCLUSION' ? 2 : 1, I = G.inst && G.inst(o.L.id);
        if (I) { const b = o.L.bb, A = mo.A || [1,0,0, 0,1,0]; for (const v of I) if (b[0]+v[0]-220 < kv[2] && b[2]+v[0]+220 > kv[0] && b[1]+v[1]-220 < kv[3] && b[3]+v[1]+220 > kv[1]) this.leaf(o.L, { ...mo, A: [A[0], A[1], A[2]+v[0], A[3], A[4], A[5]+v[1]] }, mode, G); }
        else this.leaf(o.L, mo, mode, G); continue; }
      if (G.hide(o.n.id)) continue;
      const cm = G.motion(o.n.id, o.n) || {}, b = o.n.bb, ex = cm.ex || 0, g = G.bounds && cm.ey !== undefined ? 7 : 0, rc = X([b[0]-ex-g, b[1]-(cm.ey||0), b[2]+ex+g, b[3]+g], kv); // g: đồi phủ quá mép ô vài đơn vị để không hở đường 1px ở chân
      const q = this.comp(o, ex, W/v[2], G);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.uniform4f(u.uFV, ...q.view);
      gl.uniform1i(u.uMode, 3); this.common(cm, rc); this.colour(o.n.s, G); gl.uniformMatrix3fv(u.uA, false, m3([1,0,0,0,1,0])); gl.uniform4f(u.uQ, ...rc); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (!G.hide('logo')) { const mo = G.motion('logo') || {}, s = mo.s ?? 1, w = 1049*s, h = w*(this.logoImg.naturalHeight || 164)/(this.logoImg.naturalWidth || 400), A = [1,0,KW/2-w/2,0,1,1228+(430-h)/2];
      gl.uniform1i(u.uMode, 4); this.common({}, null); gl.uniformMatrix3fv(u.uA, false, m3(A)); gl.uniformMatrix3fv(u.uInv, false, m3(inv(A))); gl.uniform4f(u.uQ, 0, 0, w, h); gl.uniform4f(u.uTR, 0, 0, w, h); gl.uniform3f(u.uBead, 0,1,0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tL); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
}

return { Engine, KW, KH, about, mul }; })();
const { makeMotion, GROUPS, G_OF } = (() => {
// Chuyển động: mỗi lớp nhận một hàm tuần hoàn của t (0→1) nên frame cuối khớp frame đầu.
const TAU = Math.PI * 2, S = (t, k = 1, f = 0) => Math.sin(TAU * (k * t + f)), C = (t, k = 1, f = 0) => Math.cos(TAU * (k * t + f));
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const fr = x => x - Math.floor(x);
const bell = (t, c, w) => { let d = Math.abs(fr(t - c + .5) - .5) / w; return d >= 1 ? 0 : Math.pow(.5 + .5 * Math.cos(Math.PI * d), 1.3); };

const GROUPS = { // tên nhóm → id lớp
  bg: ['Nền', ['3267','3268','3269','3270','3284','3316','3317','3318','3319','3322','3325','3329','3345','3349','3362','3366']],
  str: ['Dây mảnh', ['3566','3271']],
  hill: ['Đồi & trứng', ['3744','3809','3333','3777']],
  sun: ['Mặt trời', ['3285']],
  w: ['Chữ W', ['3371']],
  cone: ['Kim cương & nón', ['3419','3422','3426','3429','3438','3441','3445','3448','3451','3476','3479','4356','4359','4363','4366']],
  chain: ['Chuỗi vuông – tròn – cờ', ['3433','3434','3435','3436','3483','3484','3485','3486','3546','3547','3548']],
  ball: ['Hình tròn lớn', ['3394','3395','3401','3402','3407','3408']],
  star: ['Sao', ['3370','4473','3469','3470','3471','3472','4375','3473','3487','4476']],
  fire: ['Pháo hoa', ['3714','3454','3459','3464']],
  stem: ['Dây uốn', ['3353','3356','3413','3415']],
  pill: ['Viên thuốc', ['4371','3393','3488','3491','3492','3493','4373','4378']],
  logo: ['Logo & slogan', ['logo']],
};
const G_OF = {}; for (const [g, [, ids]] of Object.entries(GROUPS)) ids.forEach(i => G_OF[i] = g);

const CONES = [[['3419','3422'], 0], [['3426','3429'], .16], [['3438','3441'], .4], [['3476','3479'], .65], [['4356','4359'], .3], [['4363','4366'], .46]];
const TREE = ['3451','3448','3445'];
const CHAINS = [['3433','3434','3435','3436'], ['3483','3484','3485','3486'], ['3546','3547','3548']];
// Vật rời bay chéo lên mãi: mỗi cụm đi như một khối. [danh sách lớp, số vòng mỗi loop]
const FLY = [[['3419','3422','3426','3429','3433','3434','3435','3436'], 1], [['3438','3441'], 1], [['3476','3479','3483','3484','3485','3486'], 1], [['4356','4359','4363','4366'], 1], [TREE, 1],
  [['3546','3547','3548'], 1], [['3394','3395'], 1], [['3401','3402'], 1], [['3407','3408'], 1],
  ...['3370','3472','4375','3487','4476','4371','3393','3488','3491','3492','3493','4373','4378'].map(i => [[i], 2])];
// Pháo hoa không bay và giữ đúng vị trí artwork để thân luôn bị mép ô / đồi cắt: đừng dời hay thêm đầu sao thứ hai.
const FIRE = { '3464': [-1, '4473', 0], '3714': [-1, '3469', .5], '3459': [1, '3473', .25], '3454': [1, '3470', .75] };
const seed = id => fr(parseInt(id) * .6180339);

function makeMotion(eng, P) {
  const L = eng.leaves, mid = id => { const l = L[id], T = l.T, x = l.w/2, y = l.h/2; return [T[0]*x+T[1]*y+T[2], T[3]*x+T[4]*y+T[5]]; };
  const A0 = -.31416; // trục nghiêng 18° của artwork
  const tip = {}; for (const k in FIRE) tip[FIRE[k][1]] = FIRE[k][2];
  // màu chảy: 'swing' lắc quanh màu gốc, 'cycle' chạy hết dải rồi quay lại (cả hai đều khép vòng)
  const flow = (t, amt, f = 0, dir = 1, n = 1) => P.flow === 'cycle' ? dir * 2 * Math.max(1, Math.round(n)) * t || 1e-6 : amt * (S(t, 1, f) - Math.sin(TAU * f)) || 0;
  const lo = id => L[id].s[0] === 2 && P.flow !== 'cycle' ? .35 : 1; // bảng kem–cam: vật cùng màu với nền, chảy ít để không chìm
  const FG = {}; for (const [all, n] of FLY) { const ids = all.filter(i => L[i]); if (!ids.length) continue; const b = ids.map(i => L[i].bb), x0 = Math.min(...b.map(q => q[0])), y0 = Math.min(...b.map(q => q[1])), x1 = Math.max(...b.map(q => q[2])), y1 = Math.max(...b.map(q => q[3]));
    const g = { n, x: (x0+x1)/2, y: (y0+y1)/2, mx: (x1-x0)/2 + 190, my: (y1-y0)/2 + 190 }; ids.forEach(i => FG[i] = g); }
  // bay theo trục nghiêng 18°, coi artwork như hoa văn lặp vô tận: vật vừa ra mép trên thì bản kế tiếp vào từ mép dưới nên mật độ luôn như gốc.
  // trả về danh sách độ dời của các bản đang nằm trong khung
  const offsets = (t, id, ox = 0, oy = 0) => { const g = P.fly && FG[id]; /* ox, oy: bản thứ hai của cùng một vật */ if (!g) return null; const d = fr(Math.round(P.fly)*g.n*t) * KH, K = .3249, out = [];
    for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) { const dx = K*d - j*K*KH + i*KW + ox, dy = -d + j*KH + oy, x = g.x+dx, y = g.y+dy; if (x > -g.mx && x < KW+g.mx && y > -g.my && y < KH+g.my) out.push([dx, dy]); }
    return out; };
  local.offsets = offsets; local.groups = FG; return local;
  function local(t) { return (id) => {
    const g = G_OF[id], s = seed(id || 1);
    switch (g) {
      case 'bg': return { gw: [.05 * P.bgWave, TAU * t, s, 1], ph: P.bgFlow ? flow(t, .16 * P.bgFlow * lo(id), s) : 0 };
      case 'str': { const k = P.str; const d = 300*k*S(t,2,s); return { A: [1,0, -.309*d, 0,1, .951*d] }; } // dòng kẻ luôn thẳng, chỉ chạy qua lại dọc theo chính nó
      case 'sun': { const k = P.sun; return { A: [1,0,0, 0,1, 95*k*(1-C(t))], ph: 0 }; }
      case 'hill': return { wave: [16*P.hill, 1, TAU*t + s*6, 0, 0], ey: 40*P.hill, ph: P.hillFlow ? flow(t, .14*P.hillFlow, s) : 0 };
      case 'w': return { ph: P.wFlow ? flow(t, .12*P.wFlow, 0) : 0 };
      case 'fire': { const [d, , f] = FIRE[id]; return { bead: [.17*P.fire, 1.6, -d*TAU*(2*t+f)], ph: P.fireFlow ? (-2*Math.round(P.fireFlow)*t || 1e-6) : 0 }; }
      case 'star': { const c = mid(id), k = P.star, f = id in tip ? tip[id] + .12 : s, b = (bell(t, fr(f), .16) + bell(t, fr(f+.5), .16)) * (id in tip ? 1 : .55);
        return { A: about(c[0], c[1], TAU*Math.round(P.starTurn)*t*(s > .5 ? 1 : -1), 1 + .38*k*b) }; }
      case 'ball': { const pr = { '3395': '3394', '3402': '3401', '3408': '3407' }[id] || id, f = seed(pr), k = 46*P.ball*(pr === '3401' ? .55 : 1), dx = k*(S(t,1,f)-Math.sin(TAU*f)), dy = k*(C(t,1,f)-Math.cos(TAU*f));
        return { A: [1,0,dx, 0,1,dy], ph: P.ballFlow ? flow(t, .26*P.ballFlow, f) : 0 }; }
      case 'pill': { const c = mid(id), k = P.pill, u = S(t,1,s)-Math.sin(TAU*s); // trượt dọc trục nghiêng + lắc nhẹ
        return { A: about(c[0], c[1], .16*k*S(t,1,s+.25), 1, 1, Math.sin(A0)*60*k*u, Math.cos(A0)*60*k*u), ph: P.pillFlow ? flow(t, .3*P.pillFlow * lo(id), s) : 0 }; }
      case 'stem': return stem(id, t, P);
      case 'cone': {
        const ti = TREE.indexOf(id); if (ti >= 0) { const c = mid(id), b = mid('3445'), a = S(t, 2, -ti*.0) ; return { A: about(b[0], b[1]+80, .07*P.cone*S(t,1,(2-ti)*-.08), 1, 1, 0, -14*P.cone*(2-ti)*(.5-.5*C(t,2,0))), ang: P.coneSpin ? spin(t, ti*.1) : 0 }; }
        const q = CONES.find(x => x[0].includes(id)), f = q[1], c0 = mid(q[0][0]), c1 = mid(q[0][1]), x = (c0[0]+c1[0])/2, y = (c0[1]+c1[1])/2, dn = id === q[0][0];
        return { A: about(x, y, .08*P.cone*S(t,1,f), 1, 1, 0, 20*P.cone*(S(t,1,f+.2)-Math.sin(TAU*(f+.2)))), ang: P.coneSpin ? spin(t, f) * (dn ? -1 : 1) : 0 }; }
      case 'chain': {
        const ch = CHAINS.find(c => c.includes(id)), i = ch.indexOf(id), n = ch.length, ci = CHAINS.indexOf(ch), top = mid(ch[0]), m = mid(id), k = P.chain, f = ci*.3;
        const sw = .075*k*S(t,1,f), lag = .11*k*S(t,1,f-.1*i-.08);
        const u = ease((fr(t - .12*ci) - .1 - i*.11) / .26), flip = P.chainFlip ? Math.cos(TAU*u) : 1;
        const A = mul(about(top[0]+50, top[1]-160, sw), about(m[0], m[1], lag, Math.abs(flip) < .02 ? .02 : flip, 1, 0, 0, -A0));
        const mo = { A, ph: P.chainFlow ? flow(t, .22*P.chainFlow, f-.1*i) : 0 };
        if (id === '3486' || id === '3548') mo.wave = [11*k, .9, TAU*2*t, 1, 1];
        return mo; }
      case 'logo': return { s: P.logoSize };
    }
    return inner(id, t, P, L);
  }; }
  function spin(t, f) { return .085 * P.coneSpin * (S(t, 1, f) - (P.zero ? Math.sin(TAU * f) : 0)); } // zero: khung đầu trùng bản thiết kế
}
function stem(id, t, P) {
  const k = P.stem, ph = P.stemFlow ? .28*P.stemFlow*(S(t, 1, seed(id)) - (P.zero ? Math.sin(TAU*seed(id)) : 0)) : 0;
  if (id === '3353') return { wave: [58*k, 1.1, TAU*t, 1, 2], rectX: 120, ph };
  if (id === '3356') return { wave: [46*k, 1.2, TAU*t+2, 1, 2], ph };
  return { ex: 60, ph };
}
function inner(id, t, P, L) { // lớp con nằm trong khung (chữ W, đồi, dây xoắn)
  if (id === '3414') return { wave: [24*P.stem, 1.3, -TAU*2*t, 0, 1] };
  if (id === '3416') return { wave: [26*P.stem, 1.4, TAU*2*t, 0, 3] };
  if (id === '3378' || id === '3389') { // nan quạt xoè lần lượt
    const l = L[id], n = l.rays.length, k = P.wFan;
    return { rays: l.rays.map(([a, b], i) => { const d = .055*k*S(t, 1, -i/n*.9), w = (b-a)*.28*k*S(t, 2, -i/n*1.5); return [a+d-w/2, b+d+w/2]; }), sweep: sweep(t, P) };
  }
  if (id === '3377' || id === '3388') return { sweep: sweep(t, P) };
  if (id === '3387') { const k = P.wDoor, l = L[id].T, o = .5-.5*C(t, 1); return { A: [1-.62*k*o, 0, l[2]*.62*k*o, 0, 1, 0] }; } // cánh cửa khép mở
  const egg = { '3339': .1, '3342': .16, '3764': .55, '3767': .6, '3748': .3, '3756': .36, '3781': .75, '3789': .8, '3813': .4, '3821': .45, '3829': .2, '3832': .26 }[id];
  if (egg !== undefined) { const l = L[id], b = l.bb, u = bell(t, egg, .1) + bell(t, fr(egg+.5), .1) * .7, k = P.egg; return { A: about((b[0]+b[2])/2, b[3], .1*k*S(t,1,egg), 1-.1*k*u, 1+.28*k*u) }; }
  return null;
}
function sweep(t, P) { return [.42*P.wSweep*Math.min(1, 6*(.5-.5*C(t, 2))), -2.1 + 4.2*fr(2*t), .28]; }

return { makeMotion, GROUPS, G_OF }; })();
return { Engine, KW, KH, about, mul, makeMotion, GROUPS, G_OF };
})();

// thứ tự trong một ô: nền (0) → mảng hình → đồi, mặt trời, dây → từng vật (1)
const PAIR = { 3395: 3394, 3402: 3401, 3408: 3407, 3422: 3419, 3429: 3426, 3441: 3438, 3479: 3476, 4359: 4356, 4366: 4363 }, BASE = ['3267','3268','3269','3270','3284','3316','3317','3318'];
export const LIT_RANK = { h5: .36, m3744: .36 }; for (const [g, [, list]] of Object.entries(HERO_KV.GROUPS)) for (const id of list) { const q = (parseInt(PAIR[id] || id) * .6180339) % 1;
  LIT_RANK[id] = BASE.includes(id) ? 0 : g === 'bg' ? .16 + .16*q : g === 'hill' ? .36 : g === 'sun' ? .42 : g === 'str' ? .46 : g === 'stem' ? .5 : .52 + .48*q; }
