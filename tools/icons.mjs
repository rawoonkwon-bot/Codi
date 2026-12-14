import { Resvg } from '@resvg/resvg-js'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const svg = readFileSync('src/ui/duck.svg', 'utf8').replace('0 0 200 180', '0 -10 200 200')
function png(width, tile = false) {
  const art = tile
    ? svg.replace(
        '<g id="pose">',
        '<rect x="4" y="-6" width="192" height="192" rx="46" stroke="none" fill="#ffda72"/><g id="pose" transform="translate(12 10) scale(.88)">',
      )
    : svg
  return Buffer.from(new Resvg(art, { fitTo: { mode: 'width', value: width } }).render().asPng())
}
mkdirSync('build', { recursive: true })
writeFileSync('dist/tray.png', png(64))
const sizes = [16, 32, 48, 64, 128, 256]
const ico = Buffer.alloc(6 + sizes.length * 16)
ico.writeUInt16LE(1, 2)
ico.writeUInt16LE(sizes.length, 4)
let pos = ico.length
const images = sizes.map((size, i) => {
  const data = png(size),
    offset = 6 + i * 16
  ico[offset] = ico[offset + 1] = size % 256
  ico.writeUInt16LE(1, offset + 4)
  ico.writeUInt16LE(32, offset + 6)
  ico.writeUInt32LE(data.length, offset + 8)
  ico.writeUInt32LE(pos, offset + 12)
  pos += data.length
  return data
})
writeFileSync('build/icon.ico', Buffer.concat([ico, ...images]))
function record(tag, content) {
  const head = Buffer.alloc(8)
  head.write(tag)
  head.writeUInt32BE(content.length + 8, 4)
  return Buffer.concat([head, content])
}
const mac = ['icp4', 'icp5', 'icp6', 'ic07', 'ic08', 'ic09', 'ic10'].map((tag, i) =>
  record(tag, png(16 << i, true)),
)
writeFileSync('build/icon.icns', record('icns', Buffer.concat(mac)))
