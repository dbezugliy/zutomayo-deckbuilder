// Carries short messages between two phones that share a code, wherever they are. It uses free public MQTT relays,
// several at once, so one being down does not matter. Anyone can listen to such a relay, so every message is
// encrypted with a key made from the code, and even the channel's name says nothing.
export const RELAYS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt']
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ' // Nothing that looks alike.
export const makeCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => ABC[b % 32]).join('')
/** The code as typed, tidied up, or null when it cannot be one. */
export function readCode(text) { const s = text.toUpperCase().replace(/[\s-]/g, ''); return s.length === 8 && [...s].every(c => ABC.includes(c)) ? s : null }

const utf = new TextEncoder(), text = new TextDecoder()
async function keys(code) {
  const base = await crypto.subtle.importKey('raw', utf.encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf.encode('ztmy-decks 1'), iterations: 150000 }, base, 512))
  return { room: [...bits.slice(32, 48)].map(b => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) }
}

// MQTT 3.1.1, only the parts needed: connect, subscribe, publish without receipts, ping.
const str = s => { const b = utf.encode(s); return [b.length >> 8, b.length & 255, ...b] }
function packet(head, body) { const len = []; let n = body.length; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; len.push(b) } while (n); return new Uint8Array([head, ...len, ...body]) }
/** One relay. It keeps connecting until it is closed. */
class Line {
  constructor(url, topic, heard, state) { Object.assign(this, { url, topic, heard, state, on: false, tries: 0 }); this.dial() }
  dial() {
    if (this.over) return; let w; clearTimeout(this.timer); clearInterval(this.beat); this.rest = new Uint8Array()
    try { w = this.ws = new WebSocket(this.url, 'mqtt') } catch { return this.later() }
    w.binaryType = 'arraybuffer'; const slow = setTimeout(() => { if (!this.on) w.close() }, 9000)
    w.onopen = () => w.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('zd' + makeCode() + makeCode())]))
    w.onmessage = m => { if (w === this.ws) this.take(new Uint8Array(m.data)) }
    w.onclose = () => { clearTimeout(slow); if (w !== this.ws) return; clearInterval(this.beat); if (this.on) { this.on = false; this.state() } this.later() }
    w.onerror = () => {}
  }
  later() { if (!this.over) this.timer = setTimeout(() => this.dial(), Math.min(15000, 800 * 2 ** Math.min(5, this.tries++))) }
  take(data) {
    let b = new Uint8Array(this.rest.length + data.length); b.set(this.rest); b.set(data, this.rest.length)
    for (;;) {
      let len = 0, mul = 1, i = 1, more = true; while (more && i < b.length && i < 5) { len += (b[i] & 127) * mul; mul *= 128; more = b[i] > 127; i++ }
      if (more || b.length < i + len) break; const kind = b[0] >> 4, body = b.subarray(i, i + len)
      if (len > 60000) return this.ws.close()
      if (kind === 2) { if (body[1]) return this.ws.close(); this.ws.send(packet(0x82, [0, 1, ...str(this.topic), 0])) }
      if (kind === 9) { this.tries = 0; this.on = true; this.beat = setInterval(() => { if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xc0, 0])) }, 25000); this.state() }
      if (kind === 3) this.heard(body.slice(2 + (body[0] << 8) + body[1]))
      b = b.slice(i + len)
    }
    this.rest = b
  }
  say(topic, bytes) { if (this.on && this.ws.readyState === 1) this.ws.send(packet(0x30, [...str(topic), ...bytes])) }
  end() { this.over = true; clearTimeout(this.timer); clearInterval(this.beat); try { this.ws?.close() } catch {} }
}

/** heard(object) gets each message once. state(n) says how many relays are connected. */
export class Relay {
  constructor(code, role, heard, state = () => {}) {
    this.id = makeCode(); this.n = 0; this.seen = new Set(); this.lines = []; this.role = role
    this.ready = keys(code).then(({ room, key }) => {
      if (this.over) return; this.key = key; this.to = `ztmy/${room}/${role === 'host' ? 'join' : 'host'}`
      const take = async bytes => {
        try {
          const o = JSON.parse(text.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: utf.encode(role) }, key, bytes.slice(12))))
          const tag = o.id + ':' + o.n; if (this.over || this.seen.has(tag)) return; this.seen.add(tag); if (this.seen.size > 4000) this.seen.delete(this.seen.values().next().value); heard(o.o, o.id)
        } catch {} // Not for us, or not from our friend.
      }
      this.lines = (globalThis.ZTMY_RELAYS || RELAYS).map(u => new Line(u, `ztmy/${room}/${role}`, take, () => state(this.count())))
    })
  }
  count() { return this.lines.filter(l => l.on).length }
  async tell(o) {
    await this.ready; if (this.over) return; const n = ++this.n, iv = crypto.getRandomValues(new Uint8Array(12)), other = this.role === 'host' ? 'join' : 'host'
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf.encode(other) }, this.key, utf.encode(JSON.stringify({ id: this.id, n, o }))))
    const bytes = new Uint8Array(12 + sealed.length); bytes.set(iv); bytes.set(sealed, 12); for (const l of this.lines) l.say(this.to, bytes)
  }
  end() { this.over = true; for (const l of this.lines) l.end() }
}
