// Navy-seksjonen: blekk som følger pekeren.
// Samme metode som PavelDoGreat/WebGL-Fluid-Simulation (MIT): adveksjon, virvling,
// trykkløsning med Jacobi og gradienttrekk. Skrevet om for WebGL2 og VDA-fargene.
import { stil, synlig } from './felles.js';

const VS = `#version 300 es
precision highp float;
out vec2 vUv; out vec2 vL; out vec2 vR; out vec2 vT; out vec2 vB;
uniform vec2 texel;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p; vL = vUv - vec2(texel.x,0.); vR = vUv + vec2(texel.x,0.);
  vT = vUv + vec2(0.,texel.y); vB = vUv - vec2(0.,texel.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;
const H = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv; in vec2 vL; in vec2 vR; in vec2 vT; in vec2 vB; out vec4 o;
`;
const FS = {
  splat: H + `uniform sampler2D uT; uniform float aspect; uniform vec3 color; uniform vec2 point; uniform float radius;
void main(){ vec2 p = vUv - point; p.x *= aspect; o = vec4(texture(uT,vUv).xyz + exp(-dot(p,p)/radius)*color, 1.); }`,
  adv: H + `uniform sampler2D uV; uniform sampler2D uS; uniform vec2 texel; uniform float dt; uniform float diss;
void main(){ vec2 c = vUv - dt*texture(uV,vUv).xy*texel; o = texture(uS,c)/(1.+diss*dt); }`,
  div: H + `uniform sampler2D uV;
void main(){ float L=texture(uV,vL).x, R=texture(uV,vR).x, T=texture(uV,vT).y, B=texture(uV,vB).y; vec2 C=texture(uV,vUv).xy;
  if(vL.x<0.)L=-C.x; if(vR.x>1.)R=-C.x; if(vT.y>1.)T=-C.y; if(vB.y<0.)B=-C.y; o=vec4(.5*(R-L+T-B),0.,0.,1.); }`,
  curl: H + `uniform sampler2D uV;
void main(){ o=vec4(.5*(texture(uV,vR).y-texture(uV,vL).y-texture(uV,vT).x+texture(uV,vB).x),0.,0.,1.); }`,
  vort: H + `uniform sampler2D uV; uniform sampler2D uC; uniform float curl; uniform float dt;
void main(){ float L=texture(uC,vL).x,R=texture(uC,vR).x,T=texture(uC,vT).x,B=texture(uC,vB).x,C=texture(uC,vUv).x;
  vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L)); f/=length(f)+1e-4; f*=curl*C; f.y*=-1.;
  o=vec4(clamp(texture(uV,vUv).xy+f*dt,-1000.,1000.),0.,1.); }`,
  pres: H + `uniform sampler2D uP; uniform sampler2D uD;
void main(){ o=vec4((texture(uP,vL).x+texture(uP,vR).x+texture(uP,vT).x+texture(uP,vB).x-texture(uD,vUv).x)*.25,0.,0.,1.); }`,
  grad: H + `uniform sampler2D uP; uniform sampler2D uV;
void main(){ o=vec4(texture(uV,vUv).xy-vec2(texture(uP,vR).x-texture(uP,vL).x,texture(uP,vT).x-texture(uP,vB).x),0.,1.); }`,
  clear: H + `uniform sampler2D uT; uniform float value; void main(){ o=value*texture(uT,vUv); }`,
  vis: H + `uniform sampler2D uT;
void main(){ vec3 c=texture(uT,vUv).rgb; c=c/(1.+c*1.6)*.6;
  // ton ut mot kantene så blekket aldri klippes hardt
  vec2 k=smoothstep(vec2(0.),vec2(.08,.14),vUv)*smoothstep(vec2(0.),vec2(.08,.14),1.-vUv);
  c*=k.x*k.y; float a=clamp(max(c.r,max(c.g,c.b)),0.,1.); o=vec4(c,a); }`,
};

export default function blekk(sek) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;
  gl.getExtension('OES_texture_float_linear');

  stil('fx-blekk-css', '#tro{position:relative;isolation:isolate}.fx-blekk{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1;opacity:0;transition:opacity 1.2s ease}.fx-blekk.er-klar{opacity:1}');
  canvas.className = 'fx-blekk';
  canvas.setAttribute('aria-hidden', 'true');
  sek.insertBefore(canvas, sek.firstChild);

  const vs = lag(gl.VERTEX_SHADER, VS);
  function lag(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function prog(fs) {
    const p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, lag(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const navn = gl.getActiveUniform(p, i).name; u[navn] = gl.getUniformLocation(p, navn); }
    return { p, u };
  }
  const P = {}; for (const k in FS) P[k] = prog(FS[k]);
  if (!gl.getProgramParameter(P.vis.p, gl.LINK_STATUS)) { canvas.remove(); return; }

  function fbo(w, h, intern, format, filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, intern, w, h, 0, format, gl.HALF_FLOAT, null);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h, tx: [1 / w, 1 / h] };
  }
  const dobbel = (...a) => { let r = fbo(...a), w = fbo(...a); return { get r() { return r; }, get w() { return w; }, bytt() { const x = r; r = w; w = x; } }; };

  const r0 = sek.getBoundingClientRect(), asp = Math.max(1, r0.width / r0.height);
  const SH = 112, SW = Math.round(SH * asp), DH = 448, DW = Math.round(DH * asp);
  const fart = dobbel(SW, SH, gl.RG16F, gl.RG, gl.LINEAR);
  const farge = dobbel(DW, DH, gl.RGBA16F, gl.RGBA, gl.LINEAR);
  const trykk = dobbel(SW, SH, gl.R16F, gl.RED, gl.NEAREST);
  const diverg = fbo(SW, SH, gl.R16F, gl.RED, gl.NEAREST);
  const virvel = fbo(SW, SH, gl.R16F, gl.RED, gl.NEAREST);

  let enhet = 0;
  function bruk(pr, maal, sett) {
    gl.useProgram(pr.p); enhet = 0; sett(pr.u);
    if (maal) { gl.bindFramebuffer(gl.FRAMEBUFFER, maal.f); gl.viewport(0, 0, maal.w, maal.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const tex = (loc, t) => { gl.activeTexture(gl.TEXTURE0 + enhet); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(loc, enhet++); };

  function splat(x, y, dx, dy, c) {
    bruk(P.splat, fart.w, (u) => { tex(u.uT, fart.r); gl.uniform1f(u.aspect, asp); gl.uniform2f(u.point, x, y); gl.uniform3f(u.color, dx, dy, 0); gl.uniform1f(u.radius, 0.0022); });
    fart.bytt();
    bruk(P.splat, farge.w, (u) => { tex(u.uT, farge.r); gl.uniform1f(u.aspect, asp); gl.uniform2f(u.point, x, y); gl.uniform3f(u.color, c[0], c[1], c[2]); gl.uniform1f(u.radius, 0.0013); });
    farge.bytt();
  }

  function steg(dt) {
    bruk(P.curl, virvel, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uV, fart.r); });
    bruk(P.vort, fart.w, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uV, fart.r); tex(u.uC, virvel); gl.uniform1f(u.curl, 14); gl.uniform1f(u.dt, dt); }); fart.bytt();
    bruk(P.div, diverg, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uV, fart.r); });
    bruk(P.clear, trykk.w, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uT, trykk.r); gl.uniform1f(u.value, 0.8); }); trykk.bytt();
    for (let i = 0; i < 16; i++) { bruk(P.pres, trykk.w, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uP, trykk.r); tex(u.uD, diverg); }); trykk.bytt(); }
    bruk(P.grad, fart.w, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uP, trykk.r); tex(u.uV, fart.r); }); fart.bytt();
    bruk(P.adv, fart.w, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uV, fart.r); tex(u.uS, fart.r); gl.uniform1f(u.dt, dt); gl.uniform1f(u.diss, 0.35); }); fart.bytt();
    bruk(P.adv, farge.w, (u) => { gl.uniform2fv(u.texel, fart.r.tx); tex(u.uV, fart.r); tex(u.uS, farge.r); gl.uniform1f(u.dt, dt); gl.uniform1f(u.diss, 1.3); }); farge.bytt();
  }

  // Kjølig blått på navy. Gull blir grått som lys, så det brukes ikke her.
  const BLAA = [[0.10, 0.25, 0.52], [0.16, 0.36, 0.62], [0.24, 0.42, 0.60]];
  let nr = 0, forrige = null, ventende = [];
  sek.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    if (forrige) {
      const dx = (x - forrige.x) * asp, dy = y - forrige.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.0015) {
        const c = BLAA[(nr >> 5) % BLAA.length]; nr++;
        const s = Math.min(1, Math.hypot(dx, dy) * 60) * 1.2;
        ventende.push([x, y, dx * 5200, dy * 5200, [c[0] * s, c[1] * s, c[2] * s]]);
      }
    }
    forrige = { x, y };
  }, { passive: true });
  sek.addEventListener('pointerleave', () => { forrige = null; });

  function maal() {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  // Én rolig strøm ved start, så flaten ikke er tom før pekeren kommer.
  for (let i = 0; i < 3; i++) ventende.push([0.70 + i * 0.07, 0.30 + Math.sin(i * 1.3) * 0.16, 260, 140 - i * 60, BLAA[i % 3].map((v) => v * 0.2)]);

  let raf = 0, sistT = 0;
  function tikk(t) {
    raf = requestAnimationFrame(tikk);
    const dt = Math.min((t - sistT) / 1000 || 0.016, 0.0166); sistT = t;
    maal();
    gl.disable(gl.BLEND);
    for (const v of ventende.splice(0, 8)) splat(...v);
    steg(dt);
    bruk(P.vis, null, (u) => { gl.uniform2fv(u.texel, farge.r.tx); tex(u.uT, farge.r); });
  }
  synlig(sek, (paa) => {
    cancelAnimationFrame(raf); raf = 0;
    if (paa) { sistT = performance.now(); raf = requestAnimationFrame(tikk); }
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); canvas.remove(); });
  requestAnimationFrame(() => canvas.classList.add('er-klar'));
}
