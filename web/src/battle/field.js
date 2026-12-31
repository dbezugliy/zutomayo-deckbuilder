// The immersive view: you stand on the field and the cards stand in front of you, many times your size. It borrows
// from how Yu-Gi-Oh! shows its holograms: beams of light build the place around both players, a card races out along
// a road of light and bursts open where it stands, and attacks cross the field. The world follows the game's clock:
// its eighteen marks turn across the sky, and sky, city and light change with them.
import * as T from 'three'
import { full, thumb, still } from '../foil.js'
T.ColorManagement.enabled = false

const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.14;}`
// How high the light stands (c), and from it the colours of night, dusk and day.
const LIGHT = `uniform float uSun;
vec3 mixSky(vec3 night,vec3 dusk,vec3 day){float d=smoothstep(-.12,.5,uSun),k=exp(-uSun*uSun*9.);return mix(mix(night,day,d),dusk,k*.85);}
vec3 zenith(){return mixSky(vec3(.018,.02,.085),vec3(.17,.11,.36),vec3(.13,.36,.80));}
vec3 horizon(){return mixSky(vec3(.13,.10,.34),vec3(1.,.47,.30),vec3(.70,.86,.98));}`
const COLOURS = { Darkness: 0xa44dff, Flame: 0xff6a2b, Electric: 0xffe14a, Wind: 0x5dff9b, Chaos: 0xe6ecff }

const CARD_V = 'varying vec2 vUv;varying vec3 vN,vP;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}'
const CARD_F = `precision highp float;uniform sampler2D uArt,uBack;uniform vec3 uGlow;uniform float uTime,uShow,uHit,uDim,uAura,uFace;varying vec2 vUv;varying vec3 vN,vP;${NOISE}
void main(){
  vec2 q=abs((vUv-.5)*vec2(7.,9.78))-vec2(3.5,4.89)+.33;float e=length(max(q,0.))+min(max(q.x,q.y),0.)-.33;if(e>0.)discard;
  bool front=gl_FrontFacing;vec2 u=front?vUv:vec2(1.-vUv.x,vUv.y);
  // The art shows on both sides, like a projection; a card lying face down shows its back on both.
  vec3 c=uFace>.5?texture2D(uArt,front?vUv:u).rgb:texture2D(uBack,front?vUv:u).rgb;
  float edge=vUv.y+(vn(vUv*vec2(16.,9.))-.5)*.16,on=uShow*1.25-.1;if(edge>on)discard;
  c+=uGlow*smoothstep(on-.10,on,edge)*step(uShow,.995)*2.;
  vec3 V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(V,vN)),2.);
  c+=uGlow*(f*.55+smoothstep(-.30,0.,e)*(.35+.65*uAura));
  float s=vUv.x*.8+vUv.y+uTime*.16;c+=vec3(.9,.95,1.)*pow(max(0.,sin(s*3.14159)),60.)*.16*uFace;
  c+=uGlow*step(.985,fract(vUv.y*90.-uTime*2.))*.05*uFace;
  c=mix(c,vec3(1.,.16,.10),uHit*(.45+.35*vn(vUv*9.+uTime*30.)));c*=1.-uDim*.6;gl_FragColor=vec4(c,1.);
}`
const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }
const ease = t => 1 - (1 - t) ** 3, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k

// Where everything stands. You are at the front; the other side stands across the clock on the floor.
const SPOTS = [
  { bz: [-2.45, 2.5, -.4, 2.7, .42], a: [1.05, 1.35, .6, 1.25, -.3], b: [2.55, 1.35, .3, 1.25, -.35], c: [3.6, 4.6, -4.5, 1.9, -.5] },
  { bz: [1.0, 7.1, -13.8, 8.8, -.07], a: [-5.6, 3.2, -11.6, 2.8, .35], b: [6.4, 2.6, -10, 2.5, -.4], c: [-6.1, 9.4, -14.5, 3.3, .4] },
]
export class Field {
  /** host is the element to fill; centre() gives the middle of the free part of the screen, from 0 to 1. */
  constructor(host, centre, tapped, loose = () => false, undo = () => {}) {
    Object.assign(this, { host, centre, tapped, loose, undo, cards: new Map(), jobs: new Set(), time: 0, pos: 0, sun: 1, yaw: 0, pitch: 0, YAW: 0, PITCH: 0, lean: [0, 0], look: 0, quake: 0, push: 0, rate: 1, side: 0 })
    const r = this.r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.outputColorSpace = T.LinearSRGBColorSpace; this.ratio = Math.min(devicePixelRatio || 1, 1.75); r.setPixelRatio(this.ratio); r.domElement.className = 'field'; host.prepend(r.domElement)
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(60, 1, .1, 500); this.load = new T.TextureLoader(); this.tex = new Map(); this.shared = { uTime: { value: 0 }, uSun: { value: 1 }, uPos: { value: 0 }, uBuild: { value: still() ? 1 : 0 } }
    this.back = this.picture('art/back.webp'); this.world(); this.sparks(); this.touch(); this.resize(); this.run = this.run.bind(this); this.last = performance.now(); this.frame = requestAnimationFrame(this.run)
    if (!still()) { this.play(1700, k => { this.shared.uBuild.value = k }); for (let i = 0; i < 9; i++) this.beam([Math.cos(i * .7) * 13, 0, -9 + Math.sin(i * .7) * 13], 0x9f8bff, 1500, i * 60) }
  }
  picture(src) { if (!this.tex.has(src)) { const t = this.load.load(src); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; this.tex.set(src, t) } return this.tex.get(src) }
  shader(vertexShader, fragmentShader, uniforms = {}, more = {}) { return new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.shared, ...uniforms }, ...more }) }

  world() {
    const s = this.scene
    const sky = new T.Mesh(new T.SphereGeometry(300, 32, 20), this.shader('varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `precision highp float;varying vec3 vD;uniform float uTime,uPos;${LIGHT}${NOISE}
      void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(horizon(),zenith(),pow(y,.5));
      float turn=uPos*.349;vec2 r=vec2(d.x*cos(turn)-d.y*sin(turn),d.x*sin(turn)+d.y*cos(turn));vec2 g=r*46.;vec2 i=floor(g);float n=h1(i+floor(d.z*20.));float st=step(.955,n)*smoothstep(.42,.05,length(fract(g)-.5))*(.6+.4*sin(uTime*3.+n*90.));c+=st*(1.-smoothstep(-.35,.15,uSun))*smoothstep(.02,.2,y);
      vec2 q=d.xz/(d.y+.16)*1.1+vec2(uPos*.9+uTime*.012,uTime*.006);float k=smoothstep(.42,.78,fbm(q));vec3 lit=mix(horizon()*1.05,vec3(1.),smoothstep(0.,.6,uSun));c=mix(c,mix(zenith()*1.6+.05,lit,.75),k*.62*smoothstep(.0,.16,y));
      vec3 top=normalize(vec3(0.,.465,-1.));float a=max(dot(d,top),0.);c+=mix(vec3(.45,.5,1.),vec3(1.,.86,.55),smoothstep(-.1,.4,uSun))*(pow(a,26.)*.42+pow(a,240.)*.5);gl_FragColor=vec4(c,1.);}`, {}, { side: T.BackSide, depthWrite: false })); s.add(sky)
    // The clock's marks, standing in the sky. The wheel turns so that the present time is always at the top.
    this.wheel = new T.Group(); this.wheel.position.set(0, 2, -118); s.add(this.wheel); const marks = this.picture('art/marks.webp')
    for (let i = 0; i < 18; i++) {
      const g = new T.PlaneGeometry(15, 15), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (i + uv.getX(k)) / 18)
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: marks, transparent: true, depthWrite: false, fog: false, color: i <= 4 || i >= 14 ? 0xe3e6ff : 0xfff0b8 })), a = i * Math.PI / 9; m.position.set(Math.sin(a) * 60, Math.cos(a) * 60, 0); this.wheel.add(m)
    }
    const floor = new T.Mesh(new T.PlaneGeometry(420, 420), this.shader('varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', `precision highp float;varying vec3 vP;uniform float uTime,uBuild,uPos;uniform sampler2D uDial;${LIGHT}${NOISE}
      void main(){vec2 p=vP.xz;float far=length(p-vec2(0.,6.));vec3 base=mixSky(vec3(.045,.035,.13),vec3(.16,.09,.17),vec3(.33,.33,.40))*(.78+.4*fbm(p*.6));
      vec2 g=abs(fract(p/4.)-.5);float line=smoothstep(.485,.5,max(g.x,g.y));base+=vec3(.42,.34,1.)*line*.16*exp(-far*.03);
      vec2 u=(p-vec2(0.,-7.))/21.;float a=(uPos-0.)*-.349;u=mat2(cos(a),-sin(a),sin(a),cos(a))*u;vec4 t=texture2D(uDial,vec2(u.x+.5,.5-u.y));float in_=step(max(abs(u.x),abs(u.y)),.5);base+=mix(vec3(.55,.5,1.),vec3(1.,.8,.45),smoothstep(-.1,.4,uSun))*t.a*in_*(.55+.12*sin(uTime*2.));
      float ring=abs(length(p-vec2(0.,-7.))-mix(0.,60.,uBuild));base+=vec3(.7,.6,1.)*smoothstep(1.6,0.,ring)*step(uBuild,.999);
      float fog=1.-exp(-far*.0125);gl_FragColor=vec4(mix(base,horizon()*mix(.55,.92,smoothstep(-.2,.4,uSun)),fog),1.);}`, { uDial: { value: this.picture('art/dial.webp') } })); floor.rotation.x = -Math.PI / 2; s.add(floor)
    // A city all around, lit up at night.
    const N = 120, city = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), this.shader(`varying vec2 vU;varying vec3 vN,vP;varying float vS;uniform float uBuild;void main(){vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);vec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vS=fract(o.x*.137+o.z*.071);vec3 p=position;p.y*=smoothstep(vS*.5,vS*.5+.5,uBuild);vN=normal;vU=abs(normal.y)>.5?vec2(-9.):vec2((abs(normal.x)>.5?position.z*sz.z:position.x*sz.x)+50.,position.y*sz.y);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, `precision highp float;varying vec2 vU;varying vec3 vN,vP;varying float vS;uniform float uTime;${LIGHT}${NOISE}
      void main(){float day=smoothstep(-.1,.4,uSun);vec3 c=mixSky(vec3(.035,.03,.10),vec3(.16,.09,.20),vec3(.44,.48,.60))*(.7+.35*vS)*(abs(vN.x)>.5?.78:1.);
      if(vU.x>0.){vec2 g=vU/vec2(1.5,1.9),i=floor(g),f=fract(g);float w=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.78),n=h1(i+vS*91.);vec3 lamp=n>.93?vec3(1.,.35,.75):n>.86?vec3(.4,.9,1.):vec3(1.,.82,.5);c+=w*(lamp*step(.55,n)*(1.-day)*.85+vec3(.10,.13,.18)*day*(.5+n));}
      float far=length(vP.xz);gl_FragColor=vec4(mix(c,horizon()*mix(.6,.95,day),1.-exp(-far*.0085)),1.);}`), N)
    const m = new T.Matrix4(), rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, far = 44 + rnd(i, 1) * 62, w = 5 + rnd(i, 2) * 8, front = Math.cos(a) > .8, tall = (front ? 7 : 13) + rnd(i, 3) ** 2 * (front ? 17 : 40); m.compose(new T.Vector3(Math.sin(a) * far, 0, -Math.cos(a) * far - 6), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.floor(rnd(i, 4) * 4) * .4), new T.Vector3(w, tall, 5 + rnd(i, 5) * 8)); city.setMatrixAt(i, m) } city.frustumCulled = false; s.add(city)
    // Screens on the buildings, with the pictures of the four sets.
    this.screens = [['1st', -15.5, 15, -44, .26], ['2nd', 17.5, 17, -45, -.28], ['3rd', -36, 21, -30, .8], ['4th', 37, 19, -28, -.85]].map(([k, x, y, z, a]) => { const p = new T.Mesh(new T.PlaneGeometry(15, 8.44), this.shader('varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `precision highp float;varying vec2 vUv;uniform sampler2D uMap;uniform float uTime,uBuild;${LIGHT}void main(){vec3 c=texture2D(uMap,vUv).rgb;vec2 e=min(vUv,1.-vUv)*vec2(15.,8.44);c*=.82+.18*sin(vUv.y*420.);c=mix(c,vec3(.02),step(min(e.x,e.y),.22));gl_FragColor=vec4(c*mix(1.15,.85,smoothstep(-.1,.4,uSun)),smoothstep(.7,1.,uBuild));}`, { uMap: { value: this.picture(`art/kv-${k}.webp`) } }, { transparent: true })); p.position.set(x, y, z); p.rotation.y = a; s.add(p); return p })
  }

  // One pool of glowing dots for sparks, flames, shards and dust.
  sparks() {
    const n = this.max = 900, g = this.dots = new T.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.v = Array.from({ length: n }, () => ({ life: 0 })); this.next = 0
    g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('aC', new T.BufferAttribute(this.c, 4)); g.setAttribute('aS', new T.BufferAttribute(this.s = new Float32Array(n), 1))
    const m = new T.Points(g, this.shader('attribute vec4 aC;attribute float aS;varying vec4 vC;void main(){vC=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(180.,aS*620./max(.5,-p.z));gl_Position=projectionMatrix*p;}', 'precision mediump float;varying vec4 vC;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float r=length(q),star=max(0.,1.-pow(q.x,.5)-pow(q.y,.5));gl_FragColor=vec4(vC.rgb*vC.a*(pow(max(0.,1.-r),2.)+star*1.6),1.);}', {}, ADD)); m.frustumCulled = false; this.scene.add(m)
  }
  puff(at, o = {}) { const q = this.v[this.next], i = this.next; this.next = (i + 1) % this.max; const [x, y, z] = at, a = Math.random() * 6.283, u = Math.random() * 2 - 1, w = Math.sqrt(1 - u * u), sp = (o.speed ?? 3) * (.3 + Math.random()); Object.assign(q, { x: x + (Math.random() - .5) * (o.wide ?? 0), y: y + (Math.random() - .5) * (o.tall ?? o.wide ?? 0), z: z + (Math.random() - .5) * .4, vx: Math.cos(a) * w * sp + (o.to?.[0] ?? 0), vy: Math.sin(a) * w * sp + (o.to?.[1] ?? 0) + (o.up ?? 0), vz: u * sp + (o.to?.[2] ?? 0), g: o.fall ?? 0, life: (o.life ?? 1) * (.5 + Math.random() * .7), size: (o.size ?? .5) * (.5 + Math.random()), col: new T.Color(Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : o.color ?? 0xffffff) }); q.full = q.life }
  burst(at, n, o) { if (still()) n = Math.ceil(n / 5); for (let i = 0; i < n; i++) this.puff(at, o) }

  /** Runs f(0..1) for ms, then resolves. */
  play(ms, f, wait = 0) { return new Promise(done => { const j = { t: -wait, ms, f, done }; this.jobs.add(j) }) }
  beam(at, color, ms = 700, wait = 0, w = .55) { const m = new T.Mesh(new T.PlaneGeometry(w, 60).translate(0, 30, 0), new T.MeshBasicMaterial({ color, opacity: 0, ...ADD })); m.position.set(...at); this.scene.add(m); return this.play(ms, k => { m.material.opacity = Math.sin(k * Math.PI) * .55; m.scale.x = 1 + k * 2; m.lookAt(this.cam.position.x, m.position.y, this.cam.position.z) }, wait).then(() => this.drop(m)) }
  ring(at, color, size = 9, ms = 620, flat = true) { const m = new T.Mesh(new T.RingGeometry(.86, 1, 48), new T.MeshBasicMaterial({ color, ...ADD })); m.position.set(...at); if (flat) m.rotation.x = -Math.PI / 2; else m.lookAt(this.cam.position); this.scene.add(m); return this.play(ms, k => { const s = ease(k) * size + .2; m.scale.set(s, s, s); m.material.opacity = (1 - k) * .9 }).then(() => this.drop(m)) }
  /** A strip of light from one place to another: a road for a card, or a bolt when it is jagged. */
  streak(a, b, color, w = .5, jag = 0) { const n = jag ? 14 : 2, g = new T.BufferGeometry(), pos = new Float32Array(n * 6), idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(pos, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, ...ADD })); m.frustumCulled = false
    m.shape = (from = 0, to = 1) => { for (let i = 0; i < n; i++) { const k = mix(from, to, i / (n - 1)), j = jag && i && i < n - 1 ? jag : 0, x = mix(a[0], b[0], k) + (Math.random() - .5) * j, y = mix(a[1], b[1], k) + (Math.random() - .5) * j, z = mix(a[2], b[2], k); const ww = jag ? w * (.4 + Math.random() * .8) : w; pos.set(jag ? [x - ww * .3, y - ww / 2, z, x + ww * .3, y + ww / 2, z] : [x - ww / 2, y, z, x + ww / 2, y, z], i * 6) } g.attributes.position.needsUpdate = true }; m.shape(); this.scene.add(m); return m }
  drop(m) { this.scene.remove(m); m.geometry?.dispose(); m.material?.dispose() }

  /** Everything that stands on the field right now. want: [{ u, card, w, slot, up, dim }]. */
  sync(want, night, pos) {
    this.night = night; const seen = new Set()
    for (const q of want) {
      seen.add(q.u); let c = this.cards.get(q.u); const [x, y, z, wide, turn] = SPOTS[q.w][q.slot]
      if (!c) {
        const big = q.slot === 'bz', m = this.shader(CARD_V, CARD_F, { uArt: { value: this.picture(big ? full(q.card.id) : thumb(q.card.id)) }, uBack: { value: this.back }, uGlow: { value: new T.Color(COLOURS[q.card.attr]) }, uShow: { value: 0 }, uHit: { value: 0 }, uDim: { value: 0 }, uAura: { value: 0 }, uFace: { value: q.up ? 1 : 0 } }, { side: T.DoubleSide })
        const g = new T.Mesh(this.sheet ??= new T.PlaneGeometry(1, 1.397, 1, 1), m); c = { ...q, g, m, seed: Math.random() * 9, flip: 0, dx: 0, dy: 0, dz: 0, rx: 0, rz: 0, x, y, z, wide, turn, fresh: true }; g.userData.c = c; this.scene.add(g); this.cards.set(q.u, c); this.enter(c)
      }
      const moved = c.slot !== q.slot || c.w !== q.w; if (moved && q.slot === 'bz') { c.m.uniforms.uArt.value = this.picture(full(q.card.id)); this.rise(c, [x, y, z]) }
      Object.assign(c, { w: q.w, slot: q.slot, X: x, Y: y, Z: z, WIDE: wide, TURN: turn, DIM: q.dim ? 1 : 0 }); if (c.fresh) { c.fresh = false; Object.assign(c, { x, y, z, wide, turn }) }
      if (c.up !== q.up) { c.up = q.up; this.turnOver(c) }
    }
    for (const [u, c] of this.cards) if (!seen.has(u)) { this.cards.delete(u); this.leave(c) }
    if (this.busy !== true && pos !== undefined && Math.abs(pos - this.pos) > .01 && !this.turning) { this.pos = pos }
  }
  /** Comes out of its player's hand along a road of light. */
  enter(c) {
    const from = c.w ? [0, 1.5, -26] : [0, .6, 7], u = c.m.uniforms, [x, y, z] = SPOTS[c.w][c.slot]; if (still()) { u.uShow.value = 1; return }
    const road = this.streak([from[0], .06, from[2]], [x, .06, z], u.uGlow.value.getHex(), c.w ? 1.6 : .7); this.play(420, k => { road.shape(Math.max(0, k - .4), k); road.material.opacity = .8 * (1 - k * .5) }).then(() => this.drop(road))
    this.play(520, k => { u.uShow.value = k; c.dy = (1 - ease(k)) * -1.2 }, 160).then(() => { this.burst([x, y, z], c.slot === 'bz' ? 26 : 10, { color: u.uGlow.value.getHex(), wide: c.wide, tall: c.wide * 1.3, speed: 1.5, size: .3, life: .7, up: 1 }); if (c.slot === 'bz' && c.up) this.rise(c, [x, y, z]) })
  }
  turnOver(c) { const f = c.m.uniforms.uFace; if (still()) { f.value = c.up ? 1 : 0; return } this.play(460, k => { c.flip = Math.sin(k * Math.PI) * .001 + (k < .5 ? k * Math.PI : (k - 1) * Math.PI); if (k >= .5) f.value = c.up ? 1 : 0 }).then(() => { c.flip = 0; if (c.up && c.slot === 'bz') this.rise(c, [c.X, c.Y, c.Z]) }) }
  /** A Character takes its place: the card bursts, and it grows to its full size. */
  rise(c, at) {
    const col = c.m.uniforms.uGlow.value.getHex(), big = c.w ? 1 : .55; this.beam([at[0], 0, at[2]], col, 800, 0, 3 * big); this.ring([at[0], .08, at[2]], col, 8 * big, 700); this.burst(at, 90, { color: [col, 0xffffff], wide: 3 * big, tall: 5 * big, speed: 7 * big, size: .55 * big, life: 1, up: 1.5 })
    this.look_(c.w ? 1 : -.6, 900); this.play(620, k => { c.pop = 1 + Math.sin(k * Math.PI) * .22 * (1 - k * .5); c.m.uniforms.uAura.value = 1 - k * .75 })
  }
  leave(c) { const u = c.m.uniforms, col = u.uGlow.value.getHex(); this.burst([c.x, c.y, c.z], 40, { color: [col, 0xffffff], wide: c.wide, tall: c.wide * 1.3, speed: 2, size: c.w ? .5 : .28, life: 1.1, up: 2.5 }); const s = u.uShow.value; this.play(still() ? 1 : 420, k => { u.uShow.value = s * (1 - k); c.dy = k * .8 }).then(() => { this.scene.remove(c.g); c.m.dispose() }); (this.going ??= new Set()).add(c); setTimeout(() => this.going.delete(c), 700) }
  at(w, slot) { for (const c of this.cards.values()) if (c.w === w && c.slot === slot) return c }
  find(u) { return this.cards.get(u) }

  look_(v, ms) { this.want = v; clearTimeout(this.lookT); this.lookT = setTimeout(() => { this.want = 0 }, ms) }
  /** One space of the clock: the wheel in the sky turns a notch, and the light goes with it. */
  async hour(from, to, ms) {
    this.turning = true; this.sky = 1; clearTimeout(this.skyT); let d = to - from; if (d < -9) d += 18; if (d > 9) d -= 18; const p = this.pos; await this.play(ms, k => { const e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; this.pos = p + d * e }); this.pos = ((Math.round(p + d) % 18) + 18) % 18; this.turning = false; this.skyT = setTimeout(() => { this.sky = 0 }, 500)
  }
  /** A card's effect goes off. */
  async effect(u) { const c = this.cards.get(u); if (!c) return; const col = c.m.uniforms.uGlow.value.getHex(); this.ring([c.x, c.y, c.z + .3], col, c.wide * 1.3, 700, false); this.burst([c.x, c.y, c.z], 34, { color: [col, 0xffffff], wide: c.wide, tall: c.wide * 1.3, speed: 2.4, size: c.w ? .5 : .26, up: 1.5 }); await this.play(900, k => { c.m.uniforms.uAura.value = Math.sin(k * Math.PI); c.pop = 1 + Math.sin(k * Math.PI) * .1 }) }

  /** w strikes, n is the damage that gets through to the other player. */
  async strike(w, n) {
    const a = this.at(w, 'bz'), d = this.at(1 - w, 'bz'), end = d ? [d.X, d.Y, d.Z] : w ? [0, 2.6, 7] : [0, 5, -20]; if (!a) return
    const u = a.m.uniforms, col = u.uGlow.value.getHex(), kind = a.card.attr, from = [a.X, a.Y, a.Z], go = [end[0] - from[0], end[1] - from[1], end[2] - from[2]], size = w ? 1 : .8
    // Winding up: it rears back, gathers its element and glows.
    this.look_(w ? .8 : -.5, 1500); await this.play(430, k => { a.dz = (w ? -1 : 1) * ease(k) * 1.1 * size; a.rx = (w ? .18 : -.18) * k; u.uAura.value = k; if (Math.random() < .8) this.puff([from[0] + (Math.random() - .5) * a.wide * 2, from[1] + (Math.random() - .5) * a.wide * 2, from[2]], { color: col, speed: .2, size: .5 * size, life: .4 }) })
    const lunge = this.play(420, k => { const q = Math.sin(clamp(k * 1.1) * Math.PI); a.dz = mix((w ? -1.1 : 1.1) * size, (w ? 3.4 : -3.2) * size, q); a.rx = (w ? -.22 : .22) * q; a.pop = 1 + q * .16 })
    const shot = []
    if (kind === 'Electric') { for (let i = 0; i < 4; i++) shot.push(this.streak(from, end, i ? col : 0xffffff, .5 * size, 2.4)); await this.play(420, () => { for (const s of shot) { s.shape(); s.material.opacity = Math.random() } }) }
    else if (kind === 'Wind') { for (let i = 0; i < 3; i++) { const s = new T.Mesh(new T.RingGeometry(1.5, 2.1, 40, 1, .3, 2.2), new T.MeshBasicMaterial({ color: i % 2 ? 0xffffff : col, ...ADD })); s.scale.setScalar(size * 1.2); this.scene.add(s); shot.push(s) } await this.play(430, k => shot.forEach((s, i) => { const q = clamp(k * 1.4 - i * .18); s.position.set(from[0] + go[0] * q, from[1] + go[1] * q, from[2] + go[2] * q + .2); s.rotation.z = q * 14 + i * 2; s.material.opacity = q > 0 && q < 1 ? .95 : 0; if (q > 0 && q < 1) this.puff([s.position.x, s.position.y, s.position.z], { color: col, speed: 2, size: .35, life: .5 }) })) }
    else await this.play(kind === 'Darkness' ? 520 : 430, k => { const q = kind === 'Flame' ? k : k * k, at = [from[0] + go[0] * q + (kind === 'Darkness' ? Math.sin(k * 16) * .8 : 0), from[1] + go[1] * q + (kind === 'Darkness' ? Math.cos(k * 16) * .8 : Math.sin(k * Math.PI) * .8), from[2] + go[2] * q]; for (let i = 0; i < 6; i++) this.puff(at, kind === 'Flame' ? { color: [0xffd34a, 0xff6a2b, 0xff2a12], speed: 1.8, size: 1.25 * size, life: .5, up: 1.5, wide: .9 } : { color: kind === 'Chaos' ? [0xffffff, 0xff9bd0, 0x9bd8ff, 0xfff0a0] : [col, 0x5a1fb0, 0xff4fd8], speed: 1.6, size: 1.1 * size, life: .55, wide: .7 }) })
    shot.forEach(s => this.drop(s))
    // The hit.
    this.burst(end, n >= 60 ? 170 : 100, { color: [col, 0xffffff, col], speed: w ? 6 : 9, size: w ? .55 : .9, life: .9, fall: 5, wide: 1.5 }); this.ring(end, col, w ? 3.4 : 8, 520, false); this.quake = Math.min(1, .3 + n / 90)
    const hurt = d ? this.play(760, k => { const q = Math.sin(clamp(k * 1.6) * Math.PI); d.m.uniforms.uHit.value = (1 - k) * .9; d.dz = (w ? 1 : -1) * q * 1.5; d.rx = (w ? .3 : -.3) * q; d.rz = Math.sin(k * 26) * .05 * (1 - k) }) : null
    // What is left over goes on to the player behind.
    if (n > 0 && w) { this.flash(col); for (let i = 0; i < 30; i++) this.puff([end[0], end[1], end[2]], { color: col, speed: 2, size: .7, life: .6, to: [(0 - end[0]) * 1.4, .8, 9] }) } else if (n > 0) this.ring([0, 5, -21], 0xff5040, 13, 700, false)
    await Promise.all([lunge, hurt]); a.dz = a.rx = 0; a.pop = 1; u.uAura.value = .25
  }
  /** Both strike and neither gives way. */
  async clash() { const [a, b] = [this.at(0, 'bz'), this.at(1, 'bz')], c = [-.8, 4.2, -7]; await this.play(380, k => { if (a) a.dz = -2.4 * ease(k); if (b) b.dz = 3 * ease(k) }); this.burst(c, 130, { color: [0xffffff, a?.m.uniforms.uGlow.value.getHex() ?? 0xffffff, b?.m.uniforms.uGlow.value.getHex() ?? 0xffffff], speed: 8, size: .8, life: .9 }); this.ring(c, 0xffffff, 8, 500, false); this.quake = .5; await this.play(420, k => { if (a) a.dz = -2.4 * (1 - ease(k)); if (b) b.dz = 3 * (1 - ease(k)) }) }
  flash(color) { this.red ??= (() => { const d = document.createElement('div'); d.className = 'field-flash'; this.host.append(d); return d })(); this.red.style.background = `radial-gradient(circle,#0000 30%,#${new T.Color(color).getHexString()})`; this.red.animate([{ opacity: 0 }, { opacity: .85, offset: .15 }, { opacity: 0 }], { duration: 620 }) }

  touch() {
    const el = this.r.domElement; let from = null, grab = null, timer = 0
    const under = e => { const b = el.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); return r.intersectObjects([...this.cards.values()].map(c => c.g))[0]?.object.userData.c || null }
    el.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY, this.YAW, this.PITCH, false]; clearTimeout(timer); { const c = under(e), b = el.getBoundingClientRect(); if (c) timer = setTimeout(() => { if (from && !from[4]) { from[4] = 'held'; this.hold?.(c, e.clientX - b.left, e.clientY - b.top) } }, 230) } grab = under(e); if (grab && !this.loose(grab)) grab = null; try { el.setPointerCapture(e.pointerId) } catch {} })
    el.addEventListener('pointermove', e => { if (!from || from[4] === 'held') return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (Math.hypot(dx, dy) > 9) from[4] = true; if (from[4] && grab) { grab.dy = Math.max(-1.6, Math.min(0, -dy * .012)); return } if (from[4]) { this.YAW = clamp(from[2] + dx * .0042, -1.1, 1.1); this.PITCH = clamp(from[3] + dy * .0035, -.35, .75) } })
    const up = e => { if (!from) return; const f = from, g = grab; from = grab = null; clearTimeout(timer); if (f[4] === 'held') return this.unhold?.(); if (g && f[4]) { g.dy = 0; if (e.type === 'pointerup' && e.clientY - f[1] > 45) this.undo(g); return } if (!f[4] && e.type === 'pointerup') this.tapped(under(e)); this.homeT = performance.now() }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); this.held = () => !!from
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; const y = this.centre(); this.w = w; this.h = h; this.r.setSize(w, h, false); const c = this.cam
    // The eye level sits in the middle of the free part of the screen, above the hand.
    c.fov = clamp(2 * Math.atan(Math.tan(.36) * h / w) * 57.3, 45, 78); c.aspect = w / h; c.setViewOffset(w, h, 0, (.5 - y) * h, w, h); c.updateProjectionMatrix()
  }
  /** Where a card is on the glass, if it stands on the field. */
  where(u) { const c = this.cards.get(u); if (!c) return null; const v = new T.Vector3(c.x, c.y, c.z).project(this.cam); return [Math.max(40, Math.min(this.w - 40, (v.x + 1) / 2 * this.w)), (1 - v.y) / 2 * this.h] }
  /** Where a card's top is on the glass, for the numbers over it. */
  spot(w) { const c = this.at(w, 'bz'), v = new T.Vector3(c ? c.x + c.dx : SPOTS[w].bz[0], (c ? c.y : SPOTS[w].bz[1]) + SPOTS[w].bz[3] * .78, c ? c.z + c.dz : SPOTS[w].bz[2]).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h] }

  run(now) {
    if (this.dead) return; this.frame = requestAnimationFrame(this.run); const dt = Math.min(.05, (now - this.last) / 1000), real = now - this.last; this.last = now; this.time += dt; const t = this.time
    // If the phone can't keep up, draw fewer pixels, once and for good.
    if (real < 400) this.slow = (this.slow ?? 16) * .96 + real * .04; if (!this.eased && t > 3 && this.slow > 30) { this.eased = true; this.ratio = Math.min(1, this.ratio * .62); this.r.setPixelRatio(this.ratio); this.resize() }
    for (const j of [...this.jobs]) { j.t += dt * 1000 * this.rate; if (j.t < 0) continue; const k = clamp(j.t / j.ms); j.f(k); if (k === 1) { this.jobs.delete(j); j.done() } }
    const u = this.shared; u.uTime.value = t; u.uPos.value = this.pos; u.uSun.value = this.sun = Math.cos((this.pos - 9) * Math.PI / 9); this.wheel.rotation.z = this.pos * Math.PI / 9; for (const m of this.wheel.children) { m.rotation.z = -this.wheel.rotation.z; const up = m.getWorldPosition(new T.Vector3()).y, k = clamp((up - 40) / 22); m.scale.setScalar(.62 + k * .75); m.material.opacity = .28 + k * .72 }
    for (const c of [...this.cards.values(), ...(this.going || [])]) {
      const k = 1 - Math.exp(-dt * 9); for (const [a, b] of [['x', 'X'], ['y', 'Y'], ['z', 'Z'], ['wide', 'WIDE'], ['turn', 'TURN']]) c[a] += ((c[b] ?? c[a]) - c[a]) * k
      const f = Math.sin(t * 1.1 + c.seed), s = c.wide * (c.pop ?? 1), area = c.slot === 'c'; c.g.position.set(c.x, c.y + c.dy + f * .05 * c.wide, c.z + c.dz); c.g.rotation.set(c.rx + f * .012, c.turn + c.flip + (area ? Math.sin(t * .5 + c.seed) * .28 : Math.sin(t * .7 + c.seed) * .025), c.rz); c.g.scale.set(s, s, s); c.m.uniforms.uDim.value += ((c.DIM ?? 0) - c.m.uniforms.uDim.value) * k
      if (c.slot === 'bz' && c.up && Math.random() < dt * 9 && !still()) this.puff([c.x, .4, c.z], { color: c.m.uniforms.uGlow.value.getHex(), wide: c.wide, tall: .4, speed: .2, size: .16 * c.wide ** .5, life: 1.6, up: 1.1 })
    }
    const life = dt; { const dt = life * this.rate; for (let i = 0; i < this.max; i++) { const q = this.v[i]; if (q.life > 0) { q.life -= dt; q.vy -= q.g * dt; q.vx *= 1 - dt * 1.2; q.vy *= 1 - dt * .8; q.vz *= 1 - dt * 1.2; q.x += q.vx * dt; q.y = Math.max(.05, q.y + q.vy * dt); q.z += q.vz * dt; this.p.set([q.x, q.y, q.z], i * 3); const k = clamp(q.life / q.full); this.c.set([q.col.r, q.col.g, q.col.b, k], i * 4); this.s[i] = q.size * (.4 + k * .6) } else this.s[i] = 0 } }
    for (const a of ['position', 'aC', 'aS']) this.dots.attributes[a].needsUpdate = true
    // The camera: your eyes. It breathes, follows a drag, looks where something happens, and shakes when hit.
    if (!this.held() && now - (this.homeT || 0) > 2600) { this.YAW *= 1 - dt * 2.5; this.PITCH *= 1 - dt * 2.5 }
    const s = 1 - Math.exp(-dt * 7), g = 1 - Math.exp(-dt * 3.2); this.yaw += (this.YAW - this.yaw) * s; this.pitch += (this.PITCH - this.pitch) * s; this.push += ((this.want || 0) - this.push) * g; this.look += ((this.sky ? 1 : 0) - this.look) * g; this.quake = Math.max(0, this.quake - dt * 1.7); const q = still() ? 0 : this.quake ** 2 * .5
    this.cam.position.set(Math.sin(t * .4) * .06 + (this.push < 0 ? this.push * .6 : 0) + (Math.random() - .5) * q, 3.1 + Math.sin(t * .63) * .04 + (Math.random() - .5) * q, 9.6 - Math.max(0, this.push) * 1.8 + (Math.random() - .5) * q)
    this.cam.rotation.set(0, 0, 0, 'YXZ'); this.cam.rotation.y = this.yaw + this.lean[1] * .6; this.cam.rotation.x = .10 + this.pitch + this.look * .24 + this.lean[0] * .5; this.cam.rotation.z = (Math.random() - .5) * q * .05; this.r.render(this.scene, this.cam); this.drawn?.()
  }
  end() { this.dead = true; cancelAnimationFrame(this.frame); clearTimeout(this.skyT); clearTimeout(this.lookT); for (const j of this.jobs) j.done(); this.jobs.clear(); this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.() }); for (const t of this.tex.values()) t.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); this.red?.remove() }
}
