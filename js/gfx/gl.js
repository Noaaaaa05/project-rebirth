// WebGL2 の最小描画層。すべて乗算済みアルファで扱い、add=1 で加算合成になる。
const VS = `#version 300 es
layout(location=0) in vec2 p; layout(location=1) in vec2 uv; layout(location=2) in vec4 c; layout(location=3) in float add;
uniform vec2 view; out vec2 v; out vec4 k; out float a;
void main(){ v=uv; k=c; a=add; gl_Position=vec4(p/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
const FS = `#version 300 es
precision mediump float; in vec2 v; in vec4 k; in float a; uniform sampler2D tex; out vec4 o;
void main(){ vec4 t=texture(tex,v); t.rgb*=k.rgb; t*=k.a; t.a*=1.-a; o=t; }`;
// 立ち絵用: 揺れマップ(R)で布と髪をなびかせ、発光マップ(G)を脈打たせる
const PFS = `#version 300 es
precision highp float; in vec2 v; in vec4 k; in float a;
uniform sampler2D tex, map; uniform float t,sway,breath,flash,dis,em,dark; uniform vec3 emc,fc,tint; uniform vec4 box; uniform int mode; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float al(vec2 q){ return (q.x<0.||q.y<0.||q.x>1.||q.y>1.)?0.:texture(tex,q).a; }
void main(){
  vec2 p=v;
  if(mode==1){ // 輪郭から立ちのぼるオーラ
    float w=n(p*vec2(9.,6.)+vec2(0.,t*1.7))-.5; vec2 q=p+vec2(w*.05,(n(p*vec2(6.,5.)+vec2(3.,t*2.2)))*.07);
    float s=0.; for(int i=0;i<6;i++){ float r=float(i)*1.047; s+=al(q+vec2(cos(r),sin(r))*.018); } s/=6.;
    s*=.35+.9*n(p*vec2(14.,9.)+vec2(1.,t*3.)); s*=1.-al(p)*.75; o=vec4(emc*s*k.a,0.); return; }
  float s=texture(map,p).r;
  // 月夜の肖像は顔と背景を固定し、髪・肩・外套だけを動かす。
  if(mode==2){
    float edge=abs(p.x-.5);
    float hair=1.-smoothstep(.55,1.,length((p-vec2(.45,.105))/vec2(.21,.063)));
    float coat=smoothstep(.2,.42,p.y)*smoothstep(.18,.37,edge);
    s=max(hair,coat);
    p.y+=breath*sin(t*1.55)*smoothstep(.17,.27,p.y)*(1.-smoothstep(.38,.65,p.y))*(1.-smoothstep(.19,.42,edge));
  }
  if(mode==3){
    float hair=(1.-smoothstep(.05,.19,p.y))*(1.-smoothstep(.09,.22,abs(p.x-.5)));
    float coat=smoothstep(.38,.67,p.y)*(1.-smoothstep(.78,.97,p.y))*(1.-smoothstep(.18,.56,p.x));
    s=max(.36*hair,coat);
  }
  if(mode==4) s=(1.-smoothstep(.68,.95,p.y))*(.45+abs(p.x-.5));
  float w=sin(t*1.25+p.y*7.+p.x*3.)*.62+sin(t*2.3+p.y*12.-p.x*4.)*.38;
  p.x+=s*w*sway; p.y+=s*cos(t*1.1+p.x*9.)*sway*.3; if(mode!=2) p.y+=breath*sin(t*1.55)*(1.-smoothstep(.18,.75,p.y));
  vec2 q=(p-box.xy)/box.zw; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.){ o=vec4(0.); return; }
  vec4 c=texture(tex,q); float e=texture(map,p).g;
  if(mode>=3) e=clamp(max(c.b-c.r,c.r-c.g)*1.5,0.,1.)*smoothstep(.32,.9,max(c.b,c.r));
  c.rgb*=tint*(1.-dark*(1.-e*.8)); c.rgb+=emc*e*em*c.a;
  if(dis>0.){ float m=n(v*22.)*.6+n(v*60.)*.4; float x=smoothstep(dis-.10,dis+.01,m*.9+.06+(1.-v.y)*.10); float ed=x*(1.-smoothstep(dis,dis+.09,m*.9+.06+(1.-v.y)*.10)); c*=x; c.rgb+=emc*ed*2.2*c.a; }
  c.rgb=mix(c.rgb,fc*c.a,flash); c*=k.a; o=c; }`;

const STRIDE = 9; const MAXQ = 3000;

export class GL {
  constructor(canvas) {
    this.canvas = canvas; this.tex = new Map(); this.w = 0; this.h = 0; this.dpr = 1; this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.#init(); this.lost = false; for (const t of this.tex.values()) t.img && this.#upload(t); });
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', depth: false, stencil: false });
    if (!gl) throw new Error('WebGL2 が使えません');
    this.gl = gl; this.#init();
  }
  #init() {
    const gl = this.gl;
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [ty, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    this.ps = prog(VS, FS); this.pp = prog(VS, PFS);
    this.data = new Float32Array(MAXQ * 4 * STRIDE); this.n = 0; this.cur = null;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    let o = 0; [2, 2, 4, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o); o += n * 4; });
    const idx = new Uint16Array(MAXQ * 6); for (let i = 0, v = 0; i < idx.length; i += 6, v += 4) idx.set([v, v + 1, v + 2, v, v + 2, v + 3], i);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    this.white = { t: white, w: 1, h: 1, ok: true };
  }
  #upload(T) {
    const gl = this.gl; T.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, T.img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    T.w = T.img.naturalWidth; T.h = T.img.naturalHeight; T.ok = true;
  }
  /** 画像を読み込む。同じ名前は使い回す。 */
  load(name) {
    let T = this.tex.get(name);
    if (!T) {
      T = { ok: false, w: 1, h: 1 }; this.tex.set(name, T);
      T.p = (async () => {
        const img = new Image(); img.src = `assets/${name}.webp`; await img.decode();
        if (this.tex.get(name) !== T) return T;
        T.img = img; if (!this.lost) this.#upload(T); return T;
      })();
      T.p.catch(() => { if (this.tex.get(name) === T) this.tex.delete(name); });
    }
    return T;
  }
  free(prefix) { for (const [k, T] of this.tex) if (k.startsWith(prefix)) { if (T.t) this.gl.deleteTexture(T.t); this.tex.delete(k); } }
  resize(w, h, dpr) {
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
  }
  begin(r = 0, g = 0, b = 0) {
    const gl = this.gl; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); this.n = 0; this.cur = null;
  }
  flush() {
    if (!this.n) return; const gl = this.gl;
    gl.useProgram(this.ps.p); gl.uniform2f(this.ps.u.view, this.w, this.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.cur.t); gl.uniform1i(this.ps.u.tex, 0);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 4 * STRIDE); gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_SHORT, 0); this.n = 0;
  }
  #push(x, y, w, h, o, u0, v0, u1, v1) {
    const c = o.rot ? Math.cos(o.rot) : 1, s = o.rot ? Math.sin(o.rot) : 0; const ax = o.ax ?? 0.5, ay = o.ay ?? 0.5; const q = o.sqz ?? 1; const D = this.data; let i = this.n * 4 * STRIDE;
    const col = o.c ?? WHITE; const al = o.a ?? 1; const add = o.add ? 1 : 0;
    for (let k = 0; k < 4; k++) {
      const X = ((k === 1 || k === 2 ? 1 : 0) - ax) * w, Y = ((k > 1 ? 1 : 0) - ay) * h;
      D[i++] = x + X * c - Y * s; D[i++] = y + (X * s + Y * c) * q; D[i++] = k === 1 || k === 2 ? u1 : u0; D[i++] = k > 1 ? v1 : v0;
      D[i++] = col[0]; D[i++] = col[1]; D[i++] = col[2]; D[i++] = al; D[i++] = add;
    }
    this.n++;
  }
  /** 四角形を1枚。x,y は基準点(既定は中心)。o: {rot,a,add,c:[r,g,b],ax,ay,sqz} */
  quad(T, x, y, w, h, o = {}) {
    if (!T.ok || (o.a ?? 1) <= 0.002) return;
    if (this.cur !== T || this.n >= MAXQ) { this.flush(); this.cur = T; }
    const u = o.uv; u ? this.#push(x, y, w, h, o, u[0], u[1], u[2], u[3]) : this.#push(x, y, w, h, o, 0, 0, 1, 1);
  }
  /** 効果素材(4x2 の一覧)から1枚。 */
  fx(cell, x, y, w, h, o = {}) {
    const T = this.load('fx/atlas'); if (!T.ok) return; const e = 0.002; const cx = (cell % 4) / 4, cy = Math.floor(cell / 4) / 2;
    o.uv = [cx + e, cy + e, cx + 0.25 - e, cy + 0.5 - e]; this.quad(T, x, y, w, h, o);
  }
  rect(x, y, w, h, c, a = 1, add = 0) { this.quad(this.white, x, y, w, h, { ax: 0, ay: 0, c, a, add }); }
  /** なびく立ち絵。x,y は左上、w,h は全体の大きさ。 */
  puppet(name, x, y, w, h, o = {}) {
    const T = this.load(o.tex ?? name), M = o.mode >= 2 ? this.white : this.load(name + '.map'); if (!T.ok || !M.ok || (o.a ?? 1) <= 0.002) return;
    this.flush(); const gl = this.gl, { p, u } = this.pp; gl.useProgram(p);
    const m = o.mode === 1 ? 0.12 : 0.0;
    gl.uniform2f(u.view, this.w, this.h); gl.uniform1f(u.t, o.t ?? 0); gl.uniform1f(u.sway, o.sway ?? 0.012); gl.uniform1f(u.breath, o.breath ?? 0.0022); gl.uniform1f(u.flash, o.flash ?? 0); gl.uniform1f(u.dis, o.dis ?? 0);
    gl.uniform1f(u.em, o.em ?? 0.3); gl.uniform1f(u.dark, o.dark ?? 0); gl.uniform3fv(u.emc, o.emc ?? BLUE); gl.uniform3fv(u.fc, o.fc ?? WHITE); gl.uniform3fv(u.tint, o.tint ?? WHITE); gl.uniform4fv(u.box, o.box ?? FULL); gl.uniform1i(u.mode, o.mode ?? 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, M.t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u.tex, 0); gl.uniform1i(u.map, 1);
    this.#push(x + w / 2, y + h / 2, w * (1 + 2 * m), h * (1 + 2 * m), { a: o.a, rot: o.rot }, -m, -m, 1 + m, 1 + m);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, 4 * STRIDE); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); this.n = 0; this.cur = null;
  }
}
const WHITE = [1, 1, 1], BLUE = [0.35, 0.72, 1], FULL = [0, 0, 1, 1];
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const CELL = { glow: 0, star: 1, smoke: 2, slash: 3, ring: 4, streak: 5, flame: 6, shard: 7 };
