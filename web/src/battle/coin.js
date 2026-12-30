// The game's Night/Day marker as a real coin: a sun on one side, a moon on the other, from the official starter deck.
import { h } from '../ui.js'
import { image, still } from '../foil.js'
import { sfx } from '../sound.js'
import { buzz } from '../store.js'

const VERT = `attribute vec3 p; attribute vec3 n; attribute vec2 t; attribute float s; uniform vec4 uQ; uniform vec3 uAt; uniform float uAspect;
varying vec3 vN,vP,vT,vB; varying vec2 vUv; varying float vS;
vec3 q(vec3 v){return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v);}
void main(){vS=s;vUv=t;vN=q(n);vT=q(vec3(s>1.5?-1.:1.,0.,0.));vB=q(vec3(0.,1.,0.));vec3 w=q(p)+uAt;vP=w;float d=5.2;gl_Position=vec4(w.x*d*min(.7,.36/uAspect),w.y*d*min(.7*uAspect,.36),-w.z*.1*d,d-w.z);}`
const FRAG = `precision highp float; uniform sampler2D uDay,uNight; varying vec3 vN,vP,vT,vB; varying vec2 vUv; varying float vS;
float lum(vec2 u){vec3 c=vS<1.5?texture2D(uDay,u).rgb:texture2D(uNight,u).rgb;return dot(c,vec3(.3,.59,.11));}
// A small photo studio to reflect: a wide lamp overhead, a strip to the side, a dark floor.
vec3 room(vec3 r){float up=r.y*.5+.5;vec3 c=mix(vec3(.05,.05,.1),vec3(.42,.46,.6),smoothstep(.2,1.,up));
  c+=vec3(1.5,1.42,1.25)*smoothstep(.16,.02,abs(r.y-.62))*smoothstep(1.,.2,abs(r.x));c+=vec3(.75,.85,1.25)*smoothstep(.13,.02,abs(r.x+.62));c+=vec3(1.1,.8,.6)*smoothstep(.1,.0,abs(r.x-.75))*.6;return c;}
void main(){
  vec3 N=normalize(vN),V=normalize(vec3(0.,0.,5.2)-vP); vec3 metal; float depth=1.;
  if(vS<.5){ // The milled edge.
    float g=sin(vUv.x*6.28318*96.);N=normalize(N+normalize(cross(N,normalize(vB+vec3(.001))))*g*.32);metal=mix(vec3(.95,.74,.38),vec3(.72,.74,.84),smoothstep(-.2,.2,vUv.y));depth=.72+.28*g;
  }else{
    vec2 c=vUv-.5;float r=length(c)*2.;float e=1.6/720.;
    vec2 gr=vec2(lum(vUv+vec2(e,0.))-lum(vUv-vec2(e,0.)),lum(vUv+vec2(0.,e))-lum(vUv-vec2(0.,e)));
    // A raised rim, then the struck design.
    float rim=smoothstep(.925,.945,r)-smoothstep(.985,1.,r);float slope=(smoothstep(.915,.935,r)-smoothstep(.935,.955,r))*-1.1+smoothstep(.97,1.,r)*1.2;
    vec2 o=normalize(c+1e-5);N=normalize(N+vT*(-gr.x*3.4+o.x*slope)+vB*(-gr.y*3.4+o.y*slope));
    vec3 pr=vS<1.5?texture2D(uDay,vUv).rgb:texture2D(uNight,vUv).rgb;float l=lum(vUv);depth=mix((vS<1.5?smoothstep(.48,.76,l):smoothstep(.12,.72,l))*.7+.3,1.,rim);
    metal=vS<1.5?mix(vec3(.50,.27,.07),vec3(1.,.79,.40),smoothstep(.56,.76,l)):mix(vec3(.17,.14,.34),vec3(.86,.88,.98),smoothstep(.25,.7,l));// The blue and violet parts of the print are enamel, set lower than the metal.
    float en=smoothstep(.0,.05,pr.b-pr.r)*(1.-rim);metal=mix(metal,vS<1.5?vec3(.20,.52,.80):vec3(.24,.16,.55),en*.85);depth=mix(depth,vS<1.5?.62:.75,en);if(rim>.5)metal=vS<1.5?vec3(1.,.79,.42):vec3(.84,.86,.95);
  }
  vec3 R=reflect(-V,N);vec3 L=normalize(vec3(-.5,1.1,1.6));float f=pow(1.-max(dot(N,V),0.),4.);
  vec3 c=metal*(room(R)*.95+.34*max(dot(N,L),0.)+.16)*depth;c+=vec3(1.,.96,.88)*pow(max(dot(R,L),0.),70.)*1.1;c+=f*.25;
  gl_FragColor=vec4(pow(c/(1.+c*.32)*1.18,vec3(.92)),1.);
}`
const T = .085, SEG = 96
function mesh() {
  const v = [], add = (p, n, t, s) => v.push(...p, ...n, ...t, s)
  for (let i = 0; i < SEG; i++) {
    const a = i / SEG * Math.PI * 2, b = (i + 1) / SEG * Math.PI * 2, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]
    // Turning the coin over about its side axis keeps the moon the right way up.
    for (const [z, s] of [[T, 1], [-T, 2]]) for (const q of s === 1 ? [[0, 0], A, B] : [[0, 0], B, A]) add([q[0], q[1], z], [0, 0, z > 0 ? 1 : -1], [q[0] * .5 + .5, (s === 1 ? q[1] : -q[1]) * .5 + .5], s)
    for (const [q, z, u] of [[A, T, i], [A, -T, i], [B, T, i + 1], [B, T, i + 1], [A, -T, i], [B, -T, i + 1]]) add([q[0], q[1], z], [q[0], q[1], 0], [u / SEG, -z / T], 0)
  }
  return new Float32Array(v)
}
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
const turn = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)] }

/** Shows the coin, waits for a flick, and lands it on night or day. */
export async function flipCoin(host, night, fast = () => false) {
  const [day, dark] = await Promise.all(['coin/day.webp', 'coin/night.webp'].map(image)).catch(() => []); if (!day) return
  return new Promise(done => {
    const canvas = h('canvas', { 'aria-hidden': 'true' }), shadow = h('div', { class: 'coin-shadow' }), word = h('div', { class: 'coin-word', 'aria-live': 'polite' }, h('h2', {}, 'Night or day?'), h('p', {}, 'Flick the coin up to flip it. The side that lands face up is yours.'))
    const el = h('div', { class: 'coin', role: 'button', tabindex: 0, 'aria-label': 'Flip the coin' }, shadow, canvas, word); host.append(el)
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }); let state = 'rest', t0 = 0, spins = 5, high = 2.1, time = 1.55, tilt = 0, lean = [0, 0], held = null, over = false
    const end = () => { if (over) return; over = true; el.classList.add('out'); setTimeout(() => { gl?.getExtension('WEBGL_lose_context')?.loseContext(); el.remove() }, 260); done() }
    const landed = () => { state = 'down'; sfx.coin(); buzz(45); sfx.good(); word.replaceChildren(h('h2', {}, night ? 'Night' : 'Day'), h('p', {}, night ? 'You are the night side. Your effects go first while it is night.' : 'You are the day side. Your effects go first while it is day.')); word.classList.add('big'); setTimeout(end, fast() ? 1100 : 2300) }
    if (!gl) { el.onclick = () => state === 'rest' ? landed() : end(); return }
    const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o }
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p)
    const data = mesh(), u = n => gl.getUniformLocation(p, n), uQ = u('uQ'), uAt = u('uAt'), uAspect = u('uAspect'); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    let off = 0; for (const [n, k] of [['p', 3], ['n', 3], ['t', 2], ['s', 1]]) { const a = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, gl.FLOAT, false, 36, off); off += k * 4 }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); [day, dark].forEach((img, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v) })
    gl.uniform1i(u('uDay'), 0); gl.uniform1i(u('uNight'), 1); gl.enable(gl.DEPTH_TEST)

    const flip = (speed = 1, side = 0) => { if (state !== 'rest') return state === 'down' && end(); state = 'air'; t0 = performance.now(); spins = Math.round(4 + Math.min(4, speed * 2)); high = 1.5 + Math.min(1, speed * .5); time = still() ? .5 : (1.25 + Math.min(.55, speed * .25)) * (fast() ? .65 : 1); tilt = side; word.classList.add('gone'); sfx.ping(); buzz(25) }
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); held = [e.clientX, e.clientY, e.timeStamp] }
    el.onpointermove = e => { if (held && state === 'rest') lean = [(e.clientY - held[1]) * .006, (e.clientX - held[0]) * .008] }
    el.onpointerup = e => { if (!held) return; const up = held[1] - e.clientY, ms = Math.max(30, e.timeStamp - held[2]), tap = Math.hypot(e.clientX - held[0], up) < 10; const x = e.clientX - held[0]; held = null; if (up > 30) flip(up / ms, Math.max(-.5, Math.min(.5, x / 260))); else if (tap) flip(1); else lean = [0, 0] }
    el.onpointercancel = () => { held = null; lean = [0, 0] }; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(1) } }
    let now = [0, 0], sit = 0
    const frame = t => {
      if (over) return; requestAnimationFrame(frame)
      const r = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(canvas.clientWidth * r), H = Math.round(canvas.clientHeight * r); if (!w) return; if (canvas.width !== w || canvas.height !== H) { canvas.width = w; canvas.height = H }
      now = now.map((v, i) => v + (lean[i] - v) * .18); const s = t / 1000, base = night ? Math.PI : 0; let y = -.15, rot, roll = 0
      if (state === 'rest') rot = [-.32 + Math.sin(s * 1.1) * .07 + now[0], Math.sin(s * .8) * .3 + now[1]]
      else {
        const k = Math.min(1, (t - t0) / 1000 / time)
        if (state === 'air') { y = -.15 + 4 * high * k * (1 - k); rot = [-.32 + (base + spins * Math.PI * 2 + .32) * k + now[0] * (1 - k), now[1] * (1 - k) + tilt * Math.sin(k * Math.PI)]; roll = tilt * Math.sin(k * Math.PI) * .6; if (k === 1) { sit = t; landed() } }
        // Rattling to a stop: the wobble gets smaller and faster.
        if (state === 'down') { const d = (t - sit) / 1000, a = still() ? 0 : .34 * Math.exp(-d * 4.6), v = d * (16 + d * 16); y = -.15 + Math.abs(Math.sin(d * 11)) * .16 * Math.exp(-d * 6); rot = [base + Math.cos(v) * a - Math.min(1, d * 1.6) * .14 + Math.sin(d * 1.4) * .05, Math.sin(v) * a + Math.sin(d * 1.1) * .12] }
      }
      const q = qmul(turn(0, 0, 1, roll), qmul(turn(0, 1, 0, rot[1]), turn(1, 0, 0, rot[0])))
      gl.viewport(0, 0, w, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4fv(uQ, q); gl.uniform3f(uAt, tilt * (state === 'air' ? Math.sin(Math.min(1, (t - t0) / 1000 / time) * Math.PI) * .5 : 0), y, state === 'air' ? (y + .15) * .28 : 0); gl.uniform1f(uAspect, w / H); gl.drawArrays(gl.TRIANGLES, 0, data.length / 9)
      const far = Math.max(0, y + .15); shadow.style.transform = `translate(-50%,-50%) scale(${1 - far * .16})`; shadow.style.opacity = .75 - far * .22
    }
    requestAnimationFrame(frame)
  })
}
