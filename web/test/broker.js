// A tiny MQTT relay for the tests, so they need no internet. lose drops that share of the messages.
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
export function broker({ lose = 0, port = 0 } = {}) {
  const socks = new Set(), heard = [], http = createServer(), frame = b => Buffer.concat([b.length < 126 ? Buffer.from([0x82, b.length]) : Buffer.from([0x82, 126, b.length >> 8, b.length & 255]), b])
  http.on('upgrade', (req, s) => {
    s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: mqtt\r\nSec-WebSocket-Accept: ${createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`)
    s.topics = []; socks.add(s); s.on('close', () => socks.delete(s)); s.on('error', () => {}); let raw = Buffer.alloc(0)
    s.on('data', d => {
      raw = Buffer.concat([raw, d])
      while (raw.length >= 6) {
        let n = raw[1] & 127, at = 2; if (n === 126) { n = raw.readUInt16BE(2); at = 4 } if (raw.length < at + 4 + n) break
        const op = raw[0] & 15, mask = raw.subarray(at, at + 4), b = Buffer.from(raw.subarray(at + 4, at + 4 + n).map((x, i) => x ^ mask[i & 3])); raw = raw.subarray(at + 4 + n); if (op === 8) { s.end(); return } if (op !== 2) continue
        let len = 0, mul = 1, i = 1, c; do { c = b[i++]; len += (c & 127) * mul; mul *= 128 } while (c & 128); const body = b.subarray(i, i + len), kind = b[0] >> 4
        if (kind === 1) s.write(frame(Buffer.from([0x20, 2, 0, 0]))); if (kind === 12) s.write(frame(Buffer.from([0xd0, 0])))
        if (kind === 8) { s.topics.push(body.subarray(4, 4 + body.readUInt16BE(2)).toString()); s.write(frame(Buffer.from([0x90, 3, body[0], body[1], 0]))) }
        if (kind === 3) { const topic = body.subarray(2, 2 + body.readUInt16BE(0)).toString(); heard.push(Buffer.from(b)); if (Math.random() >= lose) for (const o of socks) if (o.topics.includes(topic)) o.write(frame(b)) }
      }
    })
  })
  return new Promise(r => http.listen(port, '127.0.0.1', () => r({ url: `ws://127.0.0.1:${http.address().port}/mqtt`, heard, cut: () => socks.forEach(s => s.destroy()), close: () => { socks.forEach(s => s.destroy()); http.close() } })))
}
