// A card drawn with light on it. Real foil is a fine grating: which colour it sends to the eye depends on the
// angle between the card, the lamp and the viewer. So every pattern here is a field of groove directions, and
// turning the card changes the colours. Each set was printed with its own foils, and these follow photographs of
// the real cards (see FOILS). Two were never found in a photo: the URs of set 2 and the secret cards of sets 1 to 3.
import { state } from './store.js'
import { leaner } from './lean.js'
const VERT = `attribute vec2 p; uniform vec2 uView; uniform vec3 uRot; uniform vec3 uPose; uniform float uLift; varying vec2 vUv; varying vec3 vPos;
varying mat3 vR;
void main(){
  float cx=cos(uRot.x),sx=sin(uRot.x),cy=cos(uRot.y),sy=sin(uRot.y),cz=cos(uRot.z),sz=sin(uRot.z);
  mat3 X=mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx), Y=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy), Z=mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.);
  vR=Y*X*Z; vUv=p*.5+.5;
  vec3 w=vR*vec3(p*vec2(.7157,1.),uLift)*uPose.z+vec3(uPose.xy,0.);
  vPos=w; float d=4.6; gl_Position=vec4(w.xy*uView*d,-w.z*.1*d,d-w.z);
}`
// The card's edge: a thin band around it, layered like real card stock, pale outside with a dark core.
const DEEP = .00625, EDGE_V = `attribute vec4 e; attribute float s; uniform vec2 uView; uniform vec3 uRot,uPose; varying vec3 vN; varying float vS;
void main(){
  float cx=cos(uRot.x),sx=sin(uRot.x),cy=cos(uRot.y),sy=sin(uRot.y),cz=cos(uRot.z),sz=sin(uRot.z);
  mat3 R=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy)*mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx)*mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.);
  vec3 w=R*vec3(e.xy,s*${DEEP.toFixed(4)})*uPose.z+vec3(uPose.xy,0.); vN=R*vec3(e.zw,0.); vS=s; float d=4.6; gl_Position=vec4(w.xy*uView*d,-w.z*.1*d,d-w.z);
}`, EDGE_F = `precision highp float; varying vec3 vN; varying float vS; uniform float uReady;
void main(){vec3 c=mix(vec3(.30,.30,.34),vec3(.90,.885,.85),smoothstep(.16,.42,abs(vS)));float l=.52+.55*max(dot(normalize(vN),normalize(vec3(-.45,.75,.6))),0.);gl_FragColor=vec4(c*l,1.)*uReady;}`
const OUTLINE = (() => { const v = [], q = [], r = .0675, x = .7157 - r, y = 1 - r; for (const [cx, cy, a0] of [[x, y, 0], [-x, y, 1], [-x, -y, 2], [x, -y, 3]]) for (let k = 0; k <= 6; k++) { const a = (a0 + k / 6) * Math.PI / 2; q.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)]) } for (const p of [...q, q[0]]) v.push(...p, 1, ...p, -1); return new Float32Array(v) })()
const FRAG = `precision highp float;
uniform sampler2D uArt,uBack; uniform float uTime,uFlash,uReady,uGlare; uniform vec3 uGlow; varying vec2 vUv; varying vec3 vPos; varying mat3 vR;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+3.1));}
vec3 spec(float t){return clamp(.5+.62*cos(6.28318*(t+vec3(0.,.33,.67))),0.,1.);}
float lum(vec2 u){vec3 c=texture2D(uArt,u).rgb;return dot(c,vec3(.3,.59,.11));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float gauss(float x,float k){return exp(-x*x*k);}
// Sand: every grain has its own tilt and lights up only near its own angle.
vec3 sand(vec2 g,vec2 h,float size,float amount){vec3 o=vec3(0.);for(int k=0;k<2;k++){vec2 c=g*size*(k==0?1.:1.73)+float(k)*7.3,ip=floor(c),r=h2(ip+float(k)*19.);float an=r.x*6.28318,f=dot(vec2(cos(an),sin(an)),h)+(r.y-.5)*.7;
  o+=(spec(r.y+dot(h,vec2(2.,1.3)))*.55+.62)*gauss(f,190.)*smoothstep(.5,.12,length(fract(c)-.5-(r-.5)*.3))*step(1.-amount,h1(ip+5.7));}return o;}
void main(){
  // Rounded corners.
  vec2 px=(vUv-.5)*vec2(7.,9.78); vec2 q=abs(px)-vec2(3.5,4.89)+.33; float e=length(max(q,0.))+min(max(q.x,q.y),0.)-.33;
  float a=1.-smoothstep(-.02,.012,e); if(a<=0.)discard;
  vec3 V=normalize(vec3(0.,0.,4.6)-vPos), L=normalize(vec3(-.55,1.25,2.6)-vPos);
  vec3 n0=vR*vec3(0.,0.,1.); bool front=n0.z>0.||dot(n0,V)>0.;
  if(!front){
    vec3 c=texture2D(uBack,vec2(1.-vUv.x,vUv.y)).rgb; vec3 N=-n0; vec3 H=normalize(L+V);
    c+=pow(max(dot(N,H),0.),60.)*.35; float rim=smoothstep(-.42,0.,e); c+=uGlow*(rim*.9+.12); gl_FragColor=vec4(c*a,a);return;
  }
  // The half vector in the card's own space: it slides as the card turns, and the patterns read it.
  vec3 H=normalize(normalize(L+V)*vR); vec2 h=H.xy;
  // The foil layer lies a little under the clear coat, so it shifts against the print.
  vec2 fu=vUv+h*.018; vec2 g=(fu-.5)*vec2(7.,9.78);
  vec3 art=texture2D(uArt,vUv).rgb; float l=dot(art,vec3(.3,.59,.11));
  float relief=RELIEF; vec2 d=vec2(1./520.,1./726.);
  vec2 grad=vec2(lum(vUv+vec2(d.x,0.))-lum(vUv-vec2(d.x,0.)),lum(vUv+vec2(0.,d.y))-lum(vUv-vec2(0.,d.y)));
  vec3 nt=normalize(vec3(-grad*2.2*relief,1.));
  vec3 foil=vec3(0.); float quiet=.38;
#if KIND==1
  {
  // Set 1 R: fine white sand, brightest in the picture.
  foil=sand(g,h,13.,.8)*1.15+spec(g.x*.05+h.x+h.y*.6)*.05;
  }
#elif KIND==2
  {
  // Set 2 R: long bright streaks running down to the right, as if brushed.
  vec2 a=normalize(vec2(.52,-.85)),q=vec2(dot(g,vec2(-a.y,a.x)),dot(g,a)); q.x+=q.y*.045*q.x*.2;
  float n=vn(vec2(q.x*4.6,q.y*.34))*.62+vn(vec2(q.x*15.,q.y*.8+9.))*.38, line=pow(n,3.4)*3.6;
  float lamp=gauss(q.x*.16+h.x*3.6-h.y*2.2,3.4)+gauss(q.x*.16+h.x*3.6-h.y*2.2+1.25,5.)*.6+.05;
  foil=mix(vec3(1.),spec(q.x*.21+h.x*2.4+h.y*1.6+n*.25),.72)*line*lamp*1.2;
  }
#elif KIND==3
  {
  // Set 3 R: large sharp shards over the whole card. Only a few are lit at a time, in strong colours.
  vec2 c=g*.92, ip=floor(c), fp=fract(c), id=vec2(0.), at=vec2(0.); float m=9.,m2=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec2 r=o+h2(ip+o)-fp;float k=dot(r,r);if(k<m){m2=m;m=k;id=ip+o;at=r;}else if(k<m2)m2=k;}
  vec2 r=h2(id+7.); float cut=h1(id+3.)*6.28318, side=step(0.,dot(at,vec2(cos(cut),sin(cut)))); r=fract(r+side*vec2(.37,.61));
  float an=r.x*6.28318; vec2 dir=vec2(cos(an),sin(an)); float f=dot(dir,h)+(r.y-.5)*.62;
  foil=spec(dot(dir,h)*2.4+r.y*1.7+dot(g,dir)*.05)*(gauss(f,120.)*1.7+gauss(f,14.)*.12);
  }
#elif KIND==4
  {
  // Set 4 R: a lattice of small broken triangles, flashing white and ice blue.
  vec2 c=mat2(.94,.34,-.34,.94)*g*vec2(2.5,1.5); c.x+=floor(c.y)*.37; vec2 ip=floor(c),fp=fract(c); float side=step(1.,fp.x+fp.y); vec2 r=h2(ip+side*53.);
  vec2 t=side>.5?1.-fp:fp; float an=r.x*6.28318,f=dot(vec2(cos(an),sin(an)),h)+(r.y-.5)*.6, chip=smoothstep(.02,.07,min(t.x,t.y)-r.y*.12)*smoothstep(1.02,.94,t.x+t.y+r.x*.28);
  foil=mix(vec3(.82,.97,1.),spec(r.y+h.x*2.-h.y),.42)*chip*(gauss(f,95.)*1.45+gauss(f,9.)*.13);
  }
#elif KIND==5
  {
  // Set 1 SR: one smooth, wide rainbow sheen from side to side.
  float w=vn(g*.5)*.5; foil=spec(g.x*.12+g.y*.02+h.x*1.7+h.y*.5+w*.12)*(.34+.42*pow(.5+.5*sin(g.x*.62+h.x*9.+h.y*3.+w),1.6)); quiet=.5;
  }
#elif KIND==6
  {
  // Set 2 SR: a smooth sheen on the slant, over slightly pebbled gloss.
  float t=g.x*.62+g.y*.42, w=vn(g*7.)*.10; foil=spec(t*.13+h.x*1.9+h.y*1.3+w)*(.22+.66*pow(.5+.5*sin(t*.72+h.x*10.+h.y*7.+w*3.),2.6)); quiet=.5;
  }
#elif KIND==7
  {
  // Set 3 SR: hair-thin slanting lines, sparkle, and one bright rainbow streak that bends across the card.
  float hatch=.62+.38*sin((g.x+g.y)*26.), y=g.y-h.y*11.-h.x*3.+g.x*g.x*.05-g.x*.1;
  foil=spec(y*.42+g.x*.05)*(gauss(y,1.1)*1.05+gauss(y-4.6,1.4)*.5+.07)*hatch+sand(g,h,11.,.55)*.55; quiet=.6;
  }
#elif KIND==8
  {
  // Set 4 SR: glittering all over, with level rainbow bands that slide up and down.
  float y=g.y-h.y*10.-h.x*1.6+g.x*.05;
  foil=spec(y*.34+g.x*.03)*(gauss(y-1.2,.75)+gauss(y+5.2,.9)*.8+gauss(y-7.6,.9)*.7+.1)*.95+sand(g,h,12.,.75)*.7; quiet=.62;
  }
#elif KIND==9
  {
  // Set 1 UR: plain metal, silver to pale gold, with a white light across it. Hardly any rainbow.
  float t=g.x*.5+g.y*.36; foil=mix(vec3(1.,.96,.86),spec(t*.1+h.x),.1)*(.16+.8*pow(.5+.5*sin(t*.55+h.x*9.+h.y*7.),5.)); quiet=.55;
  }
#elif KIND==10
  {
  // Set 3 UR: strong slanting beams in every colour.
  float t=g.x*.62+g.y*.36, b=pow(.5+.5*sin(t*1.9+h.x*15.+h.y*9.),2.6)*(.7+.3*sin(t*5.3+h.x*6.)); foil=spec(t*.24+h.x*2.4+h.y*1.6)*b*1.3*(.85+.15*sin(t*60.)); quiet=.5;
  }
#elif KIND==11
  {
  // Set 4 UR: a few sharp blades of light, gold and blue, from the upper right to the lower left, over fine sparkle.
  vec2 a=normalize(vec2(.82,.57)); float t=dot(g,vec2(-a.y,a.x)),s=dot(g,a),n=vn(vec2(t*2.2+3.,s*.1)); float u=t+h.x*6.-h.y*8.;
  float b=gauss(sin(u*.55),7.)*pow(n,1.6)*1.9+pow(vn(vec2(t*9.,s*.22)),7.)*gauss(sin(u*.55),2.2)*3.; foil=mix(vec3(1.,.78,.32),spec(t*.2+h.x*2.+n*.4),.62)*b+sand(g,h,12.,.6)*.5; quiet=.34;
  }
#elif KIND==12
  {
  // SE: a woven emboss, with thin arcs of blue and green light.
  vec2 c=g-vec2(5.2,-5.6); float rr=length(c),an=atan(c.y,c.x); float ring=.45+.55*pow(.5+.5*sin(rr*9.+vn(g*1.5)*2.),2.);
  float b=gauss(sin(an*3.1+h.x*7.+h.y*5.+rr*.08),5.)*ring; foil=spec(.52+rr*.05+h.x*1.1+h.y*.7)*b*(.72+.28*sin(g.x*48.)*sin(g.y*48.))*1.15+sand(g,h,14.,.3)*.35; quiet=.6;
  }
#endif
  // Ink hides foil where it is dark; the text box stays calm enough to read.
  float mask=(.14+.86*smoothstep(.03,.5,l))*mix(1.,quiet,smoothstep(.36,.27,vUv.y));
#if KIND==1
  vec2 w=abs(vUv-vec2(.5,.602))-vec2(.437,.247); float inA=1.-smoothstep(-.004,.004,max(w.x,w.y)); mask=mix(mask*.55,mask*1.2,inA);
#endif
  foil*=mask*(.6+.4*clamp(length(h)*3.,0.,1.));
  vec3 c=art; c=c*(1.+foil*(.8-.45*l))+foil*.30*(1.-c*.7);
  float ndh=max(dot(nt,H),0.);
  c+=relief*(pow(ndh,42.)-pow(max(H.z,0.),42.))*.55*vec3(1.,.96,.88);
  // Clear coat: a soft lamp, and a brighter edge at grazing angles.
  float gl=pow(max(H.z,0.),90.)*.2+pow(max(H.z,0.),900.)*.35; c+=gl;
  c+=pow(1.-max(dot(n0,V),0.),3.)*.35;
  c*=.9+.14*smoothstep(-.6,.8,dot(n0,L)); c+=smoothstep(-.035,0.,e)*.08; c=mix(c,vec3(1.),uFlash);
  // A glare that draws back from the lower right to the upper left.
  if(uGlare<1.){float at=((1.-vUv.x)+vUv.y)*.5+vn(vUv*vec2(5.,7.))*.16-.08,line=mix(.16,1.2,uGlare);c=mix(c,vec3(1.),smoothstep(line-.10,line+.08,at));}
  gl_FragColor=vec4(c*a,a)*uReady;
}`
/** Pattern and depth of the embossing, by rarity and then by set. */
const FOILS = { R: [[1, 0], [2, 0], [3, 0], [4, 0]], SR: [[5, .15], [6, .25], [7, .2], [8, .9]], UR: [[9, 1], [9, 1], [10, .8], [11, 1]], SE: [[12, 1], [12, 1], [12, 1], [12, 1]] }
const PROMO = { 'SR+': [6, .25], 'R+': [2, 0], 'UR+': [9, .6] }
export const foilOf = c => c.promo ? /^2[12]\/20/.test(c.number) ? [1, 0] : PROMO[c.rarity] || [0, 0] : FOILS[c.rarity]?.[c.set - 1] || [0, 0]
export const full = id => `cards/full/${id}.webp`
export const thumb = id => `cards/thumb/${id}.webp`
const images = new Map()
export function image(src) {
  if (!images.has(src)) {
    if (images.size > 14) images.delete(images.keys().next().value)
    const i = new Image(); i.src = src
    images.set(src, i.decode().then(() => i, e => { images.delete(src); throw e }))
  }
  return images.get(src)
}

export const BACK = 'art/back.webp'

const lean = leaner()
let leaning = false, seen = 0
function watchLean() {
  if (leaning) return; leaning = true
  addEventListener('deviceorientation', e => {
    if (e.beta === null) return
    if (!state.tilt) { lean.reset(); seen = 0; return }
    const dt = seen ? Math.min(.2, (e.timeStamp - seen) / 1000) : .016; seen = e.timeStamp
    lean.read(e.alpha, e.beta, e.gamma, dt, screen.orientation?.angle || 0)
  })
}
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A canvas with one card in it. Drag turns it, two fingers or a double tap zoom, tilting the phone moves the light. */
export class FoilCard {
  constructor({ size = .8, zoom = true, onTap, onDrag, onPinch, onZoom, onFlip } = {}) {
    this.el = document.createElement('canvas'); this.el.className = 'foil'
    Object.assign(this, { size, canZoom: zoom, onTap, onDrag, onPinch, onZoom, onFlip, fixed: false, glare: -1e9, rx: 0, ry: 0, rz: 0, vx: 0, vy: 0, tx: 0, ty: 0, face: 0, faceNow: 0, x: 0, y: 0, z: 1, X: 0, Y: 0, Z: 1, flash: 0, ready: 0, glow: [0, 0, 0], kind: [0, 0], progs: new Map(), idle: true, t0: performance.now(), soft: .12 })
    watchLean()
    const gl = this.gl = this.el.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true })
    if (gl) this.setup(); this.touch()
    this.el.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true })
    this.el.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.show(this.card) })
    this.loop = this.loop.bind(this); this.frame = requestAnimationFrame(this.loop)
  }
  setup() {
    const gl = this.gl; this.progs.clear(); this.use(this.kind)
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    { const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o }, p = gl.createProgram(), b = gl.createBuffer(); gl.attachShader(p, sh(gl.VERTEX_SHADER, EDGE_V)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, EDGE_F)); gl.bindAttribLocation(p, 0, 'e'); gl.bindAttribLocation(p, 1, 's'); gl.linkProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, OUTLINE, gl.STATIC_DRAW); this.rim = { p, b, u: Object.fromEntries(['uView', 'uRot', 'uPose', 'uReady'].map(n => [n, gl.getUniformLocation(p, n)])) }; gl.cullFace(gl.BACK) }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); this.art = gl.createTexture(); const b = gl.createTexture(); image(BACK).then(i => { if (!this.dead && !this.lost) this.tex(b, i, 1) })
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }
  /** Each foil is its own small program, so a card only pays for the light it needs. */
  use([kind, relief]) {
    const gl = this.gl, key = kind + '/' + relief
    if (!this.progs.has(key)) {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o)); return o }
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#define KIND ${kind}\n#define RELIEF ${relief.toFixed(2)}\n` + FRAG)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); gl.useProgram(p)
      const u = Object.fromEntries(['uView', 'uRot', 'uPose', 'uArt', 'uBack', 'uTime', 'uFlash', 'uReady', 'uGlow', 'uGlare', 'uLift'].map(n => [n, gl.getUniformLocation(p, n)])); gl.uniform1i(u.uArt, 0); gl.uniform1i(u.uBack, 1); this.progs.set(key, { p, u })
    }
    const { p, u } = this.progs.get(key); this.prog = p; this.u = u; gl.useProgram(p)
  }
  tex(t, img, unit) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  }
  /** Shows a card, small picture first so there is no gap. */
  async show(card) {
    this.card = card; this.kind = foilOf(card)
    if (!this.gl) { this.el.style.background = `center/contain no-repeat url(${full(card.id)})`; return }
    const put = async src => { const i = await image(src); if (this.card === card && !this.lost && !this.dead) { this.tex(this.art, i, 0); this.use(this.kind); this.ready = 1; return true } }
    const small = image(full(card.id)).then(() => 0); const t = await Promise.race([small, new Promise(r => setTimeout(r, 40, 1))])
    if (t) await put(thumb(card.id)).catch(() => {}); await put(full(card.id)).catch(() => {})
  }
  touch() {
    const el = this.el, on = new Map(); let moved = 0, t0 = 0, gap = 0, last = 0, startZ = 1, pinched = false, big = false, trail = []
    const told = () => { const b = this.Z > 1.05 && this.canZoom; if (b !== big) this.onZoom?.(big = b) }
    const spread = () => { const [a, b] = [...on.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId) } catch {} on.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (on.size === 1) { moved = 0; t0 = e.timeStamp; pinched = false; trail = [[e.clientX, e.clientY, e.timeStamp]] } else { gap = Math.max(20, spread()); startZ = this.Z; moved = 99; if (this.canZoom && !pinched) { pinched = true; this.onPinch?.() } } this.held = true })
    el.addEventListener('pointermove', e => {
      const p = on.get(e.pointerId); if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); trail.push([e.clientX, e.clientY, e.timeStamp]); if (trail.length > 30) trail.shift()
      if (on.size === 2 && this.canZoom) { // What is between the fingers stays between them.
        const b = el.getBoundingClientRect(), [p1, p2] = [...on.values()], mx = ((p1.x + p2.x) / 2 - b.left - b.width / 2) * 2 / b.height, my = -((p1.y + p2.y) / 2 - b.top - b.height / 2) * 2 / b.height, was = this.Z; this.Z = Math.max(1, Math.min(4.5, startZ * spread() / gap)); const by = this.Z / was
        this.X = mx - (mx - this.X) * by + dx / b.height; this.Y = my - (my - this.Y) * by - dy / b.height; this.bound(); told() }
      else if (on.size === 1 && this.Z > 1.05) { this.X += dx * 2 / el.clientHeight; this.Y -= dy * 2 / el.clientHeight; this.bound() }
      else if (pinched) return // Fingers still down after a pinch don't swipe or turn the card.
      else if (this.fixed) this.onDrag?.(dx, dy, e)
      else if (on.size === 1) { this.ty = Math.max(-1.05, Math.min(1.05, this.ty + dx * .0062)); this.tx = Math.max(-.85, Math.min(.85, this.tx + dy * .0062)); this.onDrag?.(dx, dy, e) }
    })
    const up = e => {
      if (!on.delete(e.pointerId)) return
      // A quick sideways swipe turns the card over, the way it was swiped.
      if (!on.size && this.onFlip && !pinched && this.Z <= 1.05 && e.type === 'pointerup') {
        const late = trail.filter(q => e.timeStamp - q[2] < 100), a = late[0], b = late.at(-1)
        if (late.length > 1) { const x = b[0] - a[0], y = b[1] - a[1]; if (Math.abs(x) > 36 && Math.abs(x) > Math.abs(y) * 1.2 && Math.abs(x) / Math.max(12, b[2] - a[2]) > .65) { this.face += Math.sign(x) * Math.PI; this.onFlip() } }
      }
      if (!on.size) { this.held = false; if (this.Z <= 1.05) this.tx = this.ty = 0
        if (moved < 9 && e.type === 'pointerup' && e.timeStamp - t0 < 350) {
          if (this.canZoom && e.timeStamp - last < 300) { clearTimeout(this.tap); last = 0; this.Z = this.Z > 1.05 ? 1 : 2.6; const b = el.getBoundingClientRect(); this.X = -((e.clientX - b.left) / b.width - .5) * 2 * b.width / b.height * 1.6; this.Y = ((e.clientY - b.top) / b.height - .5) * 2 * 1.6; this.bound() }
          else { last = e.timeStamp; if (this.onTap) this.tap = setTimeout(() => this.onTap(), this.canZoom ? 300 : 0) } } }
      if (this.Z <= 1.05 && (!this.fixed || this.canZoom)) this.Z = 1, this.X = this.Y = 0
      told()
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }
  bound() { const m = Math.max(0, this.Z * this.size - this.size * .55); this.X = Math.max(-m * .72, Math.min(m * .72, this.X)); this.Y = Math.max(-m, Math.min(m, this.Y)) }
  level() { this.face = this.faceNow = 0; this.tx = this.ty = this.X = this.Y = 0; this.Z = 1 }
  loop(t) {
    if (this.dead) return
    this.frame = requestAnimationFrame(this.loop); const gl = this.gl, el = this.el
    if (!gl || this.lost || !el.clientWidth) return
    const r = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(el.clientWidth * r), h = Math.round(el.clientHeight * r); if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
    const s = (t - this.t0) / 1000, sway = this.idle && !this.held && !still() ? 1 : 0, calm = this.Z > 1.05 ? .35 : 1
    const own = this.fixed ? 0 : 1, goX = (this.tx + lean.x * own + sway * Math.sin(s * .9) * .05) * calm, goY = (this.ty + lean.y * own + sway * Math.sin(s * .62) * .11) * calm
    // A light spring while let go, a tight one under the finger.
    const k = this.held ? .3 : .045, dmp = this.held ? .5 : .84
    this.vx = (this.vx + (goX - this.rx) * k) * dmp; this.vy = (this.vy + (goY - this.ry) * k) * dmp; this.rx += this.vx; this.ry += this.vy
    this.faceNow += (this.face - this.faceNow) * this.soft; this.flash *= .9
    for (const [a, b] of [['x', 'X'], ['y', 'Y'], ['z', 'Z']]) this[a] += (this[b] - this[a]) * (this.glide ?? .22)
    this.onFrame?.()
    // Fit the card to the canvas by whichever side is tighter.
    const fit = Math.min(1, w / h / .7157) * this.size
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    const a = this.rx * Math.cos(this.faceNow), b = this.ry + this.faceNow, big = fit * this.z, pose = u => { gl.uniform2f(u.uView, h / w, 1); gl.uniform3f(u.uRot, a, b, this.rz); gl.uniform3f(u.uPose, this.x, this.y, big) }
    // The edge first; the side that faces you lies on top of it.
    const e = this.rim; gl.useProgram(e.p); pose(e.u); gl.uniform1f(e.u.uReady, this.ready); gl.bindBuffer(gl.ARRAY_BUFFER, e.b); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16); gl.enable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, OUTLINE.length / 5); gl.disable(gl.CULL_FACE)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.disableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.useProgram(this.prog); pose(this.u)
    const seen = Math.sin(b) * Math.cos(a) * -this.x + Math.sin(a) * this.y + Math.cos(a) * Math.cos(b) * 4.6; gl.uniform1f(this.u.uLift, seen >= 0 ? DEEP : -DEEP)
    gl.uniform1f(this.u.uTime, s); gl.uniform1f(this.u.uFlash, this.flash); gl.uniform1f(this.u.uGlare, Math.max(0, Math.min(1, (t - this.glare) / 520))); gl.uniform1f(this.u.uReady, this.ready); gl.uniform3fv(this.u.uGlow, this.glow)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  end() { this.dead = true; cancelAnimationFrame(this.frame); clearTimeout(this.tap); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.el.remove() }
}
