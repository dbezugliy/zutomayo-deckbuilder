// A card drawn with light on it. Real foil is a fine grating: which colour it sends to the eye depends on the
// angle between the card, the lamp and the viewer. So every pattern here is a field of groove directions, and
// turning the card changes the colours. N has clear coat only, R shattered ice over the whole
// card and SR slanting beams of light (both as on the real cards), UR clock rings with
// embossing (the printed URs have a relief finish), and SE four-pointed stars.
const VERT = `attribute vec2 p; uniform vec2 uView; uniform vec3 uRot; uniform vec3 uPose; varying vec2 vUv; varying vec3 vPos;
varying mat3 vR;
void main(){
  float cx=cos(uRot.x),sx=sin(uRot.x),cy=cos(uRot.y),sy=sin(uRot.y),cz=cos(uRot.z),sz=sin(uRot.z);
  mat3 X=mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx), Y=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy), Z=mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.);
  vR=Y*X*Z; vUv=p*.5+.5;
  vec3 w=vR*vec3(p*vec2(.7157,1.),0.)*uPose.z+vec3(uPose.xy,0.);
  vPos=w; float d=4.6; gl_Position=vec4(w.xy*uView*d,-w.z*.1*d,d-w.z);
}`
const FRAG = `precision highp float;
uniform sampler2D uArt,uBack; uniform float uKind,uTime,uFlash,uReady; uniform vec3 uGlow; varying vec2 vUv; varying vec3 vPos; varying mat3 vR;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+3.1));}
vec3 spec(float t){return clamp(.5+.62*cos(6.28318*(t+vec3(0.,.33,.67))),0.,1.);}
float lum(vec2 u){vec3 c=texture2D(uArt,u).rgb;return dot(c,vec3(.3,.59,.11));}
float star(vec2 q,float s){q=abs(q);return smoothstep(s,0.,pow(q.x,.5)+pow(q.y,.5));}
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
  float relief=uKind>2.5?1.:uKind>1.5?.25:0.; vec2 d=vec2(1./520.,1./726.);
  vec2 grad=vec2(lum(vUv+vec2(d.x,0.))-lum(vUv-vec2(d.x,0.)),lum(vUv+vec2(0.,d.y))-lum(vUv-vec2(0.,d.y)));
  vec3 nt=normalize(vec3(-grad*2.2*relief,1.));
  vec3 foil=vec3(0.); float bright=0.;
  if(uKind>1.5&&uKind<2.5){
    float t=g.x*.55+g.y*.32; float b=pow(.5+.5*sin(t*2.1+h.x*17.+h.y*9.),3.); float fine=.75+.25*sin(t*70.);
    foil=spec(t*.22+h.x*2.6+h.y*1.7)*b*fine;
  }else if(uKind>.5&&uKind<1.5){
    vec2 c=g*1.15, ip=floor(c), fp=fract(c), id=vec2(0.); float m=9.,m2=9.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec2 r=o+h2(ip+o)-fp;float k=dot(r,r);if(k<m){m2=m;m=k;id=ip+o;}else if(k<m2)m2=k;}
    vec2 r=h2(id+7.); float an=r.x*6.28318; vec2 dir=vec2(cos(an),sin(an)); float f=dot(dir,h)+(r.y-.5)*.5;
    float facet=exp(-f*f*34.); float edge=smoothstep(.0,.05,sqrt(m2)-sqrt(m));
    foil=spec(dot(dir,h)*3.2+r.y+dot(g,dir)*.12)*(facet*1.15+.12)*(.55+.45*edge)+vec3(1.-edge)*facet*.35;
  }else if(uKind>2.5&&uKind<3.5){
    vec2 c=g-vec2(0.,.9); float r=length(c); vec2 rd=c/max(r,.001), tg=vec2(-rd.y,rd.x);
    float ang=atan(c.y,c.x); float seg=floor(ang/6.28318*12.+.5)/12.*6.28318;
    float s=dot(tg,h*3.4+vec2(0.,.0))-.0; float spoke=exp(-s*s*9.); float ring=.5+.5*sin(r*46.); float tick=smoothstep(.06,.0,abs(sin((ang-seg)*.5))*r)*step(.5,fract(r*.5));
    foil=spec(r*.42-dot(rd,h)*3.4)*(spoke*.95+.1)*(.6+.4*ring)+tick*spoke*.5;
  }else if(uKind>3.5){
    foil=spec(g.x*.16+g.y*.11+h.x*2.2-h.y*2.)*(.3+.35*pow(.5+.5*sin(g.y*.9-g.x*.5+h.y*15.),2.));
    for(int k=0;k<2;k++){float sc=k==0?1.5:3.1;vec2 c=g*sc+float(k)*4.7;vec2 ip=floor(c);vec2 r=h2(ip+float(k)*31.);vec2 fp=fract(c)-.5-(r-.5)*.4;
      float an=r.x*6.28318;float tw=pow(max(0.,1.-abs(dot(vec2(cos(an),sin(an)),h)+(r.y-.5)*.6)*2.6),3.);
      foil+=(spec(r.x+h.x*2.)*.6+.6)*star(fp,.72*(.5+r.y*.5))*tw*1.6;}
  }
  // Glitter: each flake has its own tilt and lights up only near its own angle.
  if(uKind>1.5){vec2 c=g*24.;vec2 ip=floor(c);vec2 r=h2(ip);float an=r.x*6.28318;float f=dot(vec2(cos(an),sin(an)),h)+(r.y-.5)*.9;
    float sp=exp(-f*f*900.)*smoothstep(.45,.1,length(fract(c)-.5))*step(.55,h1(ip+9.));foil+=(spec(r.y+h.x*3.)*.5+.7)*sp*(uKind>2.5?1.5:.8);}
  // Ink hides foil where it is dark; the text box stays calm enough to read.
  float mask=smoothstep(.04,.55,l)*mix(1.,.38,smoothstep(.36,.27,vUv.y));
  if(uKind>.5&&uKind<1.5){vec2 w=abs(vUv-vec2(.5,.602))-vec2(.437,.247);float inA=1.-smoothstep(-.004,.004,max(w.x,w.y));mask=mix(mask*.8+.12,mask*1.25,inA);}
  float view=.55+.45*clamp(length(h)*3.,0.,1.);
  foil*=mask*view;
  vec3 c=art; if(uKind>1.5&&uKind<2.5)foil*=1.35; c=c*(1.+foil*.8)+foil*.26*(1.-c*.75);
  float ndh=max(dot(nt,H),0.);
  c+=relief*(pow(ndh,42.)-pow(max(H.z,0.),42.))*.55*vec3(1.,.96,.88);
  // Clear coat: a soft lamp, and a brighter edge at grazing angles.
  float gl=pow(max(H.z,0.),90.)*.2+pow(max(H.z,0.),900.)*.35; c+=gl;
  c+=pow(1.-max(dot(n0,V),0.),3.)*.35;
  c*=.9+.14*smoothstep(-.6,.8,dot(n0,L)); c+=smoothstep(-.035,0.,e)*.08; c=mix(c,vec3(1.),uFlash);
  gl_FragColor=vec4(c*a,a)*uReady;
}`
const KIND = { N: 0, R: 1, SR: 2, UR: 3, SE: 4 }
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

let back
/** The back of a card: the game's clock, midnight at the top, night in blue and day in red. */
export function backArt() {
  if (back) return back
  const c = back = document.createElement('canvas'); c.width = 700; c.height = 978
  const x = c.getContext('2d')
  x.fillStyle = '#0c1022'; x.fillRect(0, 0, 700, 978); x.strokeStyle = '#f2f0e6'; x.lineWidth = 5; x.strokeRect(34, 34, 632, 910)
  x.translate(350, 489)
  for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + i * Math.PI / 9, day = i > 4 && i < 14; x.beginPath(); x.arc(0, 0, 232, a - .14, a + .14); x.lineWidth = 46; x.strokeStyle = day ? '#e8382e' : '#3a63e0'; x.stroke() }
  x.fillStyle = '#f2f0e6'; star4(x, 0, 0, 150); x.font = '800 54px "Archivo Variable"'; x.fontStretch = 'expanded'; x.textAlign = 'center'
  x.fillText('ZTMY', 0, -330); x.save(); x.rotate(Math.PI); x.fillText('ZTMY', 0, -330); x.restore()
  return c
}
export function star4(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 4; x[i ? 'lineTo' : 'moveTo'](cx + Math.sin(a) * r, cy - Math.cos(a) * r); x.lineTo(cx + Math.sin(b) * r * .2, cy - Math.cos(b) * r * .2) } x.closePath(); x.fill() }

const lean = { x: 0, y: 0, base: null }
let leaning = false
function watchLean() {
  if (leaning) return; leaning = true
  addEventListener('deviceorientation', e => {
    if (e.beta === null) return
    // Whatever way the phone is held becomes level, slowly, so it works lying down too.
    lean.base ??= { b: e.beta, g: e.gamma }
    const db = e.beta - lean.base.b, dg = e.gamma - lean.base.g
    if (Math.abs(dg) > 60 || Math.abs(db) > 60) { lean.base = { b: e.beta, g: e.gamma }; return }
    lean.base.b += db * .01; lean.base.g += dg * .01
    lean.x = Math.max(-25, Math.min(25, db)) * .013; lean.y = Math.max(-25, Math.min(25, dg)) * .016
  })
}
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A canvas with one card in it. Drag turns it, two fingers or a double tap zoom, tilting the phone moves the light. */
export class FoilCard {
  constructor({ size = .8, zoom = true, onTap } = {}) {
    this.el = document.createElement('canvas'); this.el.className = 'foil'
    Object.assign(this, { size, canZoom: zoom, onTap, rx: 0, ry: 0, rz: 0, vx: 0, vy: 0, tx: 0, ty: 0, face: 0, faceNow: 0, x: 0, y: 0, z: 1, X: 0, Y: 0, Z: 1, flash: 0, ready: 0, glow: [0, 0, 0], kind: 0, idle: true, t0: performance.now(), soft: .12 })
    watchLean()
    const gl = this.gl = this.el.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true })
    if (gl) this.setup(); this.touch()
    this.el.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true })
    this.el.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.show(this.card) })
    this.loop = this.loop.bind(this); this.frame = requestAnimationFrame(this.loop)
  }
  setup() {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o)); return o }
    const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p)
    this.u = Object.fromEntries(['uView', 'uRot', 'uPose', 'uArt', 'uBack', 'uKind', 'uTime', 'uFlash', 'uReady', 'uGlow'].map(n => [n, gl.getUniformLocation(p, n)]))
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const at = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); this.art = gl.createTexture(); this.tex(gl.createTexture(), backArt(), 1); this.wide = gl.getExtension('EXT_texture_filter_anisotropic')
    gl.uniform1i(this.u.uArt, 0); gl.uniform1i(this.u.uBack, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }
  tex(t, img, unit) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  }
  /** Shows a card, small picture first so there is no gap. */
  async show(card) {
    this.card = card; this.kind = KIND[card.rarity]
    if (!this.gl) { this.el.style.background = `center/contain no-repeat url(${full(card.id)})`; return }
    const put = async src => { const i = await image(src); if (this.card === card && !this.lost && !this.dead) { this.tex(this.art, i, 0); this.ready = 1; return true } }
    const small = image(full(card.id)).then(() => 0); const t = await Promise.race([small, new Promise(r => setTimeout(r, 40, 1))])
    if (t) await put(thumb(card.id)).catch(() => {}); await put(full(card.id)).catch(() => {})
  }
  touch() {
    const el = this.el, on = new Map(); let moved = 0, t0 = 0, gap = 0, last = 0, startZ = 1
    const spread = () => { const [a, b] = [...on.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId) } catch {} on.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (on.size === 1) { moved = 0; t0 = e.timeStamp } else { gap = spread(); startZ = this.Z; moved = 99 } this.held = true })
    el.addEventListener('pointermove', e => {
      const p = on.get(e.pointerId); if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy)
      if (on.size === 2 && this.canZoom) { this.Z = Math.max(1, Math.min(4.5, startZ * spread() / gap)); this.X += dx / el.clientHeight; this.Y -= dy / el.clientHeight; this.bound() }
      else if (on.size === 1 && this.Z > 1.05) { this.X += dx * 2 / el.clientHeight; this.Y -= dy * 2 / el.clientHeight; this.bound() }
      else if (on.size === 1) { this.ty = Math.max(-1.05, Math.min(1.05, this.ty + dx * .0062)); this.tx = Math.max(-.85, Math.min(.85, this.tx + dy * .0062)) }
    })
    const up = e => {
      if (!on.delete(e.pointerId)) return
      if (!on.size) { this.held = false; if (this.Z <= 1.05) this.tx = this.ty = 0
        if (moved < 9 && e.type === 'pointerup' && e.timeStamp - t0 < 350) {
          if (this.canZoom && e.timeStamp - last < 300) { clearTimeout(this.tap); last = 0; this.Z = this.Z > 1.05 ? 1 : 2.6; const b = el.getBoundingClientRect(); this.X = -((e.clientX - b.left) / b.width - .5) * 2 * b.width / b.height * 1.6; this.Y = ((e.clientY - b.top) / b.height - .5) * 2 * 1.6; this.bound() }
          else { last = e.timeStamp; if (this.onTap) this.tap = setTimeout(() => this.onTap(), this.canZoom ? 300 : 0) } } }
      if (this.Z <= 1.05) this.Z = 1, this.X = this.Y = 0
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }
  bound() { const m = Math.max(0, this.Z * this.size - this.size * .55); this.X = Math.max(-m * .72, Math.min(m * .72, this.X)); this.Y = Math.max(-m, Math.min(m, this.Y)) }
  level() { this.tx = this.ty = this.X = this.Y = 0; this.Z = 1 }
  loop(t) {
    if (this.dead) return
    this.frame = requestAnimationFrame(this.loop); const gl = this.gl, el = this.el
    if (!gl || this.lost || !el.clientWidth) return
    const r = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(el.clientWidth * r), h = Math.round(el.clientHeight * r); if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
    const s = (t - this.t0) / 1000, sway = this.idle && !this.held && !still() ? 1 : 0, calm = this.Z > 1.05 ? .35 : 1
    const goX = (this.tx + lean.x + sway * Math.sin(s * .9) * .07) * calm, goY = (this.ty + lean.y + sway * Math.sin(s * .62) * .16) * calm
    // A light spring while let go, a tight one under the finger.
    const k = this.held ? .3 : .045, dmp = this.held ? .5 : .84
    this.vx = (this.vx + (goX - this.rx) * k) * dmp; this.vy = (this.vy + (goY - this.ry) * k) * dmp; this.rx += this.vx; this.ry += this.vy
    this.faceNow += (this.face - this.faceNow) * this.soft; this.flash *= .9
    for (const [a, b] of [['x', 'X'], ['y', 'Y'], ['z', 'Z']]) this[a] += (this[b] - this[a]) * (this.glide ?? .22)
    // Fit the card to the canvas by whichever side is tighter.
    const fit = Math.min(1, w / h / .7157) * this.size
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.prog)
    gl.uniform2f(this.u.uView, h / w, 1); gl.uniform3f(this.u.uRot, this.rx, this.ry + this.faceNow, this.rz); gl.uniform3f(this.u.uPose, this.x, this.y, fit * this.z)
    gl.uniform1f(this.u.uKind, this.kind); gl.uniform1f(this.u.uTime, s); gl.uniform1f(this.u.uFlash, this.flash); gl.uniform1f(this.u.uReady, this.ready); gl.uniform3fv(this.u.uGlow, this.glow)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  end() { this.dead = true; cancelAnimationFrame(this.frame); clearTimeout(this.tap); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.el.remove() }
}
