// The eighteen marks of the clock, drawn from the measurements of the official field mat. Each is centred in a
// square from -100 to 100. Space 0 is midnight, space 9 is noon; the second half mirrors the first.
const tri = (x, base, tip, w) => `M${x} ${tip}L${x + w} ${base}H${x - w}Z`
const line = (d, more = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="5.2" stroke-linejoin="round" ${more}/>`, solid = d => `<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`
const disc = r => `<circle r="${r}" fill="currentColor"/>`, turned = (n, d) => Array.from({ length: n }, (_, i) => line(d, `transform="rotate(${360 / n * i})"`)).join('')
const FOUR = (v, u, k) => `M0 ${-v}L${k} ${-k}L${u} 0L${k} ${k}L0 ${v}L${-k} ${k}L${-u} 0L${-k} ${-k}Z`
const up = tri(0, -52, -85, 22)
const HALF = [
  solid(`M0 -67A67 67 0 1 1 0 67A67 67 0 1 1 0 -67Z${FOUR(50, 48, 12)}${FOUR(31, 27, 7.5)}`),
  solid('M0 -65A66.6 66.6 0 0 1 0 65A66.6 66.6 0 0 1 0 -65Z'),
  // The half and the crescent are centred by their weight, not by their outline, or they look pushed to one side.
  `<g transform="translate(-5.1 0)">${solid('M33.5 -67A67 67 0 0 0 33.5 67Z')}</g>`,
  `<g transform="translate(11 0)">${solid('M44 -64A67 67 0 1 0 44 64A64 64 0 1 1 44 -64Z')}</g>`,
  `<circle r="49" fill="none" stroke="currentColor" stroke-width="12" stroke-dasharray="9 6.394"/>`,
  disc(34) + turned(2, up),
  disc(38) + line(up) + line(tri(-53, 47, 11, 20)) + line(tri(53, 47, 11, 20)),
  disc(36) + turned(4, up),
  disc(38) + turned(6, up),
  disc(43) + turned(8, tri(0, -57, -91, 23.6)),
]
/** The drawing for one space of the clock, in the current text colour. */
export const markArt = p => p < 10 ? HALF[p] : `<g transform="scale(-1 1)">${HALF[18 - p]}</g>`
export const markSvg = (p, cls = '') => `<svg viewBox="-100 -100 200 200" class="${cls}" aria-hidden="true">${markArt(p)}</svg>`
