// Plays a whole match over each real relay, one at a time, and then over all of them. Run: node tools/live.mjs
import { RELAYS, Relay, makeCode } from '../src/battle/relay.js'
import { checksum } from '../src/battle/engine.js'
import { pair, playOut } from '../test/players.js'
const nap = ms => new Promise(r => setTimeout(r, ms)), late = (p, ms) => Promise.race([p, nap(ms).then(() => { throw Error('timed out') })])
async function trip(url) {
  globalThis.ZTMY_RELAYS = [url]; const code = makeCode(), got = new Map(), t0 = performance.now(); let up, on = new Promise(r => { up = r }), n = 0
  const a = new Relay(code, 'host', () => {}, () => ++n === 2 && up()), b = new Relay(code, 'join', o => got.set(o.k, performance.now() - o.at), () => ++n === 2 && up())
  try { await late(on, 15000); const joined = performance.now() - t0; for (let k = 0; k < 40; k++) { a.tell({ k, at: performance.now() }); await nap(100) } await nap(2500); const ms = [...got.values()].sort((x, y) => x - y); return `connected in ${joined.toFixed(0)} ms, ${got.size}/40 arrived, delay median ${ms[ms.length >> 1]?.toFixed(0)} ms, worst ${ms.at(-1)?.toFixed(0)} ms` } finally { a.end(); b.end() }
}
async function match(relays) {
  globalThis.ZTMY_RELAYS = relays; const t0 = performance.now(), { a, b, log, ready } = pair(makeCode())
  try { await late(ready, 25000); const met = performance.now() - t0, [x, y] = await late(playOut(a, b), 60000); if (checksum(x) !== checksum(y) || log.flat().includes('split')) throw Error('the phones disagree'); return `met in ${met.toFixed(0)} ms, ${x.turn} turns in ${((performance.now() - t0 - met) / 1000).toFixed(1)} s, both agree` } finally { a.end(); b.end() }
}
const say = async (what, f) => { try { console.log(`${what}: ${await f()}`); return true } catch (e) { console.log(`${what}: FAILED, ${e.message}`); return false } }
// Relays that are not in use yet, to see whether they would do.
const OTHERS = ['wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081/', 'wss://public.mqtthq.com:8084/mqtt', 'wss://broker-cn.emqx.io:8084/mqtt']
for (const u of [...RELAYS, ...OTHERS]) { const h = new URL(u).host; await say(`${h} messages`, () => trip(u)); await say(`${h} match`, () => match([u])) }
let good = 0; for (let k = 0; k < 3; k++) good += await say(`all together, match ${k + 1}`, () => match(RELAYS))
await nap(600); process.exit(good === 3 ? 0 : 1)
