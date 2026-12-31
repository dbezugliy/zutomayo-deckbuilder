// The game's Chronos Medal, modelled on a real one: a purple poker chip with grey blocks that run over its edge,
// a ring of dashes in a groove, and a raised centre. The logo and the words come from photos of it. It looks a little
// used: tools/build_coin_wear.py bakes a normal map (scratches, pits, knocks) and masks for shine, rubbing and dirt.
import { h } from '../ui.js'
import { image, still } from '../foil.js'
import { sfx } from '../sound.js'
import { buzz } from '../store.js'

const VERT = `attribute vec3 p; attribute vec3 n; attribute vec2 t; attribute float s; uniform vec4 uQ; uniform vec3 uAt; uniform float uAspect;
varying vec3 vN,vP,vX,vY,vO; varying vec2 vUv; varying float vS;
vec3 q(vec3 v){return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v);}
void main(){vS=s;vUv=t;vO=p;vN=q(n);vX=q(vec3(1.,0.,0.));vY=q(vec3(0.,1.,0.));vec3 w=q(p)+uAt;vP=w;float d=5.2;gl_Position=vec4(w.x*d*min(.7,.36/uAspect),w.y*d*min(.7*uAspect,.36),-w.z*.1*d,d-w.z);}`
const FRAG = `#extension GL_OES_standard_derivatives : enable
precision highp float; uniform sampler2D uInk,uWearN,uWearC; varying vec3 vN,vP,vX,vY,vO; varying vec2 vUv; varying float vS;
const float LABEL=.69,GROOVE=.752;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float wrap(float a,float n){float w=6.28318/n;return mod(a+w*.5,w)-w*.5;}
// Lamps in a dim room, soft because plastic is not a mirror.
vec3 lamps(vec3 r,float soft){return vec3(1.,.95,.86)*smoothstep(1.-soft,1.,dot(r,normalize(vec3(-.45,.8,.75))))+vec3(.55,.66,1.)*.6*smoothstep(1.-soft*1.3,1.,dot(r,normalize(vec3(.85,.1,.55))));}
void main(){
  vec3 N=normalize(vN),V=normalize(vec3(0.,0.,5.2)-vP); vec3 body=vec3(.165,.090,.43),grey=vec3(.50,.545,.555),c; float r=length(vO.xy),a=atan(vO.x,vO.y),gloss=.34,soft=.10,shade=1.;
  float px=fwidth(r)*1.2+.0015, da=wrap(a,6.);
  // The two sides share the maps, turned so that they don't show the same scratches.
  float back=step(1.5,vS);vec2 m=back>.5?vec2(vO.x*-.737-vO.y*.676,vO.x*.676-vO.y*.737):vO.xy;vec2 wuv=vS<.5?vec2(a*.477,.30+vUv.y*.05):m*.5+.5;
  vec3 wn=texture2D(uWearN,wuv).rgb,wc=texture2D(uWearC,wuv).rgb;vec2 slope2=(wn.rg-.5)/1.35;if(back>.5)slope2=vec2(slope2.x*-.737+slope2.y*.676,slope2.x*-.676-slope2.y*.737);if(vS<.5)wc=vec3(smoothstep(.62,1.,abs(vUv.y))*.55+wc.r*.5,wc.g*.4,0.);
  if(vS<.5)c=mix(grey,body,smoothstep(-.006,.006,abs(da)-.205));
  else{
    float k=pow(abs(da)*r/.205,4.)+pow((1.-r)/.17,4.);c=mix(grey,body,smoothstep(1.-px*9.,1.+px*9.,k));
    vec2 o=normalize(vO.xy+1e-5);vec3 out3=vX*o.x+vY*o.y;
    // Heights: the rim, a groove, and the raised centre. Only the slopes between them catch light.
    float slope=smoothstep(.972,1.,r)*1.1-(smoothstep(GROOVE-.012,GROOVE,r)-smoothstep(GROOVE,GROOVE+.014,r))*.9+(smoothstep(LABEL-.022,LABEL-.006,r)-smoothstep(LABEL-.004,LABEL+.006,r))*1.1;
    if(r<GROOVE){float w=wrap(a+.2618,12.);float dash=smoothstep(.166+px,.166-px,abs(w))*smoothstep(LABEL-px,LABEL+px,r)*smoothstep(GROOVE-.006+px,GROOVE-.006-px,r);c=mix(body*.9,grey,dash);shade=mix(.62,1.,smoothstep(LABEL,LABEL+.03,r));}
    float lab=smoothstep(LABEL+px,LABEL-px,r);
    if(lab>0.){
      vec3 t=texture2D(uInk,(vUv-.5)/LABEL+.5).rgb;vec2 g=vUv*330.;float e=.9;vec2 gr=vec2(grain(g+vec2(e,0.))-grain(g-vec2(e,0.)),grain(g+vec2(0.,e))-grain(g-vec2(0.,e)));
      vec3 l=vec3(.195,.098,.44);float keep=1.-wc.b*.72,white=(vS<1.5?t.r:t.b)*keep,black=(vS<1.5?t.g:0.)*keep;l=mix(l,vec3(.02,.015,.02),black);l=mix(l,vec3(.86,.88,.85),white);
      c=mix(c,l,lab);shade=mix(shade,1.,lab);gloss=mix(gloss,.42,lab);soft=mix(soft,.34,lab);N=normalize(N+(vX*gr.x+vY*gr.y)*.07*lab*(1.-white*.6));
    }
    N=normalize(N+out3*slope);
  }
  vec3 tx=vS<.5?normalize(cross(vN,cross(vX,vY))):vX,ty=vS<.5?normalize(cross(vX,vY)):vY;N=normalize(N+(tx*slope2.x+ty*slope2.y)*1.5);
  c=mix(c,c*vec3(.42,.38,.40),wc.g*.62);c=mix(c,mix(c*1.25,vec3(.60,.56,.72),.55),wc.r*.62);c*=.86+.26*(1.-wn.b);
  // Rough places spread the light out and dull it; rubbed places are a bit smoother.
  soft*=.55+1.35*wn.b;gloss*=1.55-1.45*wn.b;
  vec3 L=normalize(vec3(-.45,.8,.95)),R=reflect(-V,N);float d=max(dot(N,L),0.),sky=.5+.5*N.y;
  vec3 col=c*(.30+.22*sky+.85*d)*shade+lamps(R,soft)*gloss*shade*(.35+.65*d);col+=pow(1.-max(dot(N,V),0.),4.)*.16*vec3(.7,.75,1.);
  gl_FragColor=vec4(pow(col/(1.+col*.18)*1.12,vec3(.4545*1.55)),1.);
}`
const T = .1, SEG = 96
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

/** Shows the coin, waits for a flick, and lands it on night (the logo) or day (the words). */
export async function flipCoin(host, night, fast = () => false) {
  const [ink, wearN, wearC] = await Promise.all(['ink', 'wear-n', 'wear-c'].map(n => image(`coin/${n}.webp`))).catch(() => []); if (!ink) return
  return new Promise(done => {
    const canvas = h('canvas', { 'aria-hidden': 'true' }), shadow = h('div', { class: 'coin-shadow' }), word = h('div', { class: 'coin-word', 'aria-live': 'polite' }, h('h2', {}, 'Night or day?'), h('p', {}, 'Flick the coin up. Logo is night, words are day.'))
    const el = h('div', { class: 'coin', role: 'button', tabindex: 0, 'aria-label': 'Flip the coin' }, shadow, canvas, word); host.append(el)
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }); let state = 'rest', hop = 0, hopAt = 0, t0 = 0, spins = 5, high = 2.1, time = 1.55, tilt = 0, lean = [0, 0], held = null, over = false
    const end = () => { if (over) return; over = true; el.classList.add('out'); setTimeout(() => { gl?.getExtension('WEBGL_lose_context')?.loseContext(); el.remove() }, 260); done() }
    const landed = () => { state = 'down'; sfx.coin(); buzz(45); sfx.good(); word.replaceChildren(h('h2', {}, night ? 'Night' : 'Day'), h('p', {}, night ? 'The logo is up, so you are the night side. Your effects go first while it is night.' : 'The words are up, so you are the day side. Your effects go first while it is day.')); word.classList.add('big'); setTimeout(end, fast() ? 1100 : 2300) }
    if (!gl) { el.onclick = () => state === 'rest' ? landed() : end(); return }
    gl.getExtension('OES_standard_derivatives'); const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o }
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p)
    const data = mesh(), u = n => gl.getUniformLocation(p, n), uQ = u('uQ'), uAt = u('uAt'), uAspect = u('uAspect'); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    let off = 0; for (const [n, k] of [['p', 3], ['n', 3], ['t', 2], ['s', 1]]) { const a = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, gl.FLOAT, false, 36, off); off += k * 4 }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, ink); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    for (const [k, i, n] of [[1, wearN, 'uWearN'], [2, wearC, 'uWearC']]) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.uniform1i(u(n), k) }
    gl.uniform1i(u('uInk'), 0); gl.enable(gl.DEPTH_TEST)

    const flip = (speed = 1, side = 0) => { if (state !== 'rest') return state === 'down' && end(); state = 'air'; t0 = performance.now(); spins = Math.round(4 + Math.min(4, speed * 2)); high = 1.5 + Math.min(1, speed * .5); time = still() ? .5 : (1.15 + Math.min(.45, speed * .25)) * (fast() ? .65 : 1); tilt = side; word.classList.add('gone'); sfx.ping(); buzz(25) }
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); held = [e.clientX, e.clientY, e.timeStamp] }
    el.onpointermove = e => { if (held && state === 'rest') lean = [(e.clientY - held[1]) * .006, (e.clientX - held[0]) * .008] }
    el.onpointerup = e => { if (!held) return; const up = held[1] - e.clientY, ms = Math.max(30, e.timeStamp - held[2]), tap = Math.hypot(e.clientX - held[0], up) < 10; const x = e.clientX - held[0]; held = null; if (up > 30) flip(up / ms, Math.max(-.5, Math.min(.5, x / 260))); else if (tap) flip(1); else lean = [0, 0] }
    el.onpointercancel = () => { held = null; lean = [0, 0] }; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(1) } }
    let now = [0, 0], sit = 0
    const frame = t => {
      if (over) return; requestAnimationFrame(frame)
      const r = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(canvas.clientWidth * r), H = Math.round(canvas.clientHeight * r); if (!w) return; if (canvas.width !== w || canvas.height !== H) { canvas.width = w; canvas.height = H }
      now = now.map((v, i) => v + (lean[i] - v) * .18); const s = t / 1000, base = night ? 0 : Math.PI; let y = -.15, rot, roll = 0
      if (state === 'rest') rot = [-.32 + Math.sin(s * 1.1) * .07 + now[0], Math.sin(s * .8) * .3 + now[1]]
      else {
        const k = Math.min(1, (t - t0) / 1000 / time)
        if (state === 'air') { y = -.15 + 4 * high * k * (1 - k); rot = [-.32 + (base + spins * Math.PI * 2 + .32) * k + now[0] * (1 - k), now[1] * (1 - k) + tilt * Math.sin(k * Math.PI)]; roll = tilt * Math.sin(k * Math.PI) * .6; if (k === 1) { if (still()) { sit = t; landed() } else { state = 'bounce'; hop = 0; hopAt = t; sfx.clack(1); buzz(40) } } }
        // Each time it hits the ground it comes up again, lower and lower, tumbling once more on the first bounce.
        if (state === 'bounce') {
          const HOPS = [.30, .115, .035, .009], long = q => time * 1000 * Math.sqrt(HOPS[q])
          while (state === 'bounce' && t - hopAt >= long(hop)) { hopAt += long(hop); hop++; if (hop === HOPS.length) { state = 'down'; sit = t; landed() } else { sfx.clack(.75 / (hop + .4)); buzz(Math.max(8, 28 - hop * 9)) } }
          if (state === 'bounce') { const j = (t - hopAt) / long(hop), arc = Math.sin(j * Math.PI), side = hop % 2 ? -1 : 1; y = -.15 + 4 * high * HOPS[hop] * j * (1 - j); rot = [base + (hop ? side * [0, .62, .3, .12][hop] * arc : Math.PI * 2 * j), side * [.5, .4, .2, .08][hop] * arc]; roll = side * [.28, .2, .1, .04][hop] * arc }
        }
        // Rattling to a stop: the wobble gets smaller and faster.
        if (state === 'down') { const d = (t - sit) / 1000, a = still() ? 0 : .34 * Math.exp(-d * 4.6), v = d * (16 + d * 16); y = -.15; rot = [base + Math.cos(v) * a - Math.min(1, d * 1.6) * .14 + Math.sin(d * 1.4) * .05, Math.sin(v) * a + Math.sin(d * 1.1) * .12] }
      }
      const q = qmul(turn(0, 0, 1, roll), qmul(turn(0, 1, 0, rot[1]), turn(1, 0, 0, rot[0])))
      gl.viewport(0, 0, w, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4fv(uQ, q); gl.uniform3f(uAt, tilt * (state === 'air' ? Math.sin(Math.min(1, (t - t0) / 1000 / time) * Math.PI) * .5 : 0), y, state === 'air' ? (y + .15) * .28 : 0); gl.uniform1f(uAspect, w / H); gl.drawArrays(gl.TRIANGLES, 0, data.length / 9)
      const far = Math.max(0, y + .15); shadow.style.transform = `translate(-50%,-50%) scale(${1 - far * .16})`; shadow.style.opacity = .75 - far * .22
    }
    requestAnimationFrame(frame)
  })
}
