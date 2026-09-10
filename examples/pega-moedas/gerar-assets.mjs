// Gera os assets placeholder dos exemplos, para o repositório não depender de arte externa.
// Rode com: node examples/pega-moedas/gerar-assets.mjs
//
// Escreve nos dois lugares que precisam dos mesmos arquivos:
//   public/exemplo/                      o que o Next serve para o Pega-moedas
//   examples/projeto-exemplo/assets/     o projeto de exemplo, aberto pelo editor

import { deflateSync } from 'node:zlib'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..', '..')
const outDir = path.join(root, 'public', 'exemplo')
const mirrorDir = path.join(root, 'examples', 'projeto-exemplo', 'assets')

const CRC_TABLE = new Int32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  CRC_TABLE[n] = c
}

function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** Escreve um PNG RGBA a partir de um array plano de bytes. */
function writePng(file, width, height, pixels) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bits por canal
  header[9] = 6 // RGBA
  header[10] = 0
  header[11] = 0
  header[12] = 0

  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0 // filtro: nenhum
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])

  writeFileSync(file, png)
  console.log(`${path.basename(file)}  ${width}x${height}  ${png.length} bytes`)
}

function canvas(width, height) {
  const pixels = Buffer.alloc(width * height * 4)
  const put = (x, y, [r, g, b, a = 255]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const i = (y * width + x) * 4
    pixels[i] = r
    pixels[i + 1] = g
    pixels[i + 2] = b
    pixels[i + 3] = a
  }
  const rect = (x, y, w, h, color) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) put(x + dx, y + dy, color)
  }
  return { pixels, put, rect }
}

const SKIN = [240, 200, 160]
const SHIRT = [126, 231, 135]
const PANTS = [43, 47, 58]
const OUTLINE = [15, 18, 25]
const GOLD = [242, 201, 76]
const GOLD_DARK = [191, 155, 48]

/** Quatro quadros de 16x16: parado, passo esquerdo, parado, passo direito. */
function heroSheet() {
  const width = 64
  const height = 16
  const { pixels, rect } = canvas(width, height)
  const legOffsets = [0, 1, 0, -1]

  for (let frame = 0; frame < 4; frame++) {
    const x = frame * 16
    const lift = legOffsets[frame]

    rect(x + 5, 2, 6, 5, SKIN) // cabeça
    rect(x + 5, 1, 6, 1, OUTLINE) // cabelo
    rect(x + 6, 4, 1, 1, OUTLINE) // olhos
    rect(x + 9, 4, 1, 1, OUTLINE)
    rect(x + 4, 7, 8, 5, SHIRT) // tronco
    rect(x + 5, 12, 2, 3 + lift, PANTS) // perna esquerda
    rect(x + 9, 12, 2, 3 - lift, PANTS) // perna direita
  }

  writePng(path.join(outDir, 'heroi.png'), width, height, pixels)
}

/** Quatro quadros de 8x8: a moeda girando, larga, fina, larga de novo. */
function coinSheet() {
  const width = 32
  const height = 8
  const { pixels, rect } = canvas(width, height)
  const widths = [6, 4, 2, 4]

  for (let frame = 0; frame < 4; frame++) {
    const w = widths[frame]
    const x = frame * 8 + Math.floor((8 - w) / 2)

    rect(x, 1, w, 6, GOLD)
    rect(x, 1, w, 1, GOLD_DARK)
    rect(x, 6, w, 1, GOLD_DARK)
    if (w > 3) rect(x + Math.floor(w / 2) - 1, 3, 1, 2, GOLD_DARK)
  }

  writePng(path.join(outDir, 'moeda.png'), width, height, pixels)
}

/** Um "ding" curto de duas notas, em WAV PCM 16 bits mono. */
function coinSound() {
  const rate = 22050
  const seconds = 0.18
  const total = Math.floor(rate * seconds)
  const samples = Buffer.alloc(total * 2)

  for (let i = 0; i < total; i++) {
    const t = i / rate
    const frequency = t < seconds / 2 ? 988 : 1319 // si5 e mi6
    const decay = Math.exp(-9 * t)
    const value = Math.sin(2 * Math.PI * frequency * t) * decay * 0.35
    samples.writeInt16LE(Math.round(value * 32767), i * 2)
  }

  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + samples.length, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(1, 22) // mono
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(samples.length, 40)

  const file = path.join(outDir, 'moeda.wav')
  writeFileSync(file, Buffer.concat([header, samples]))
  console.log(`moeda.wav  ${seconds}s  ${44 + samples.length} bytes`)
}

mkdirSync(outDir, { recursive: true })
mkdirSync(mirrorDir, { recursive: true })

heroSheet()
coinSheet()
coinSound()

for (const name of ['heroi.png', 'moeda.png', 'moeda.wav']) {
  copyFileSync(path.join(outDir, name), path.join(mirrorDir, name))
}

console.log(`\nGerado em ${outDir}`)
console.log(`Copiado para ${mirrorDir}`)
