// Print layout: business card (85x55 mm), front and back, with 3 mm bleed
// on every side. Units are millimetres (the SVG viewBox),
// rendered at 300 dpi by generate-banners.js. Colors, mark and pixel
// wordmark are the same as the banners (layouts.js).
import {
  GOLD,
  MUTED,
  NAVY,
  NAVY_DARK,
  TEXT,
  escapeXml,
  mark,
  pixelText,
  pixelWidth
} from './layouts.js'
import QRCode from 'qrcode'
import { CONTACTS, NAME } from './identity.js'

const BLEED = 3
const DPI = 300

const FONT = 'font-family="Inter"'

// Document of `trimW` x `trimH` mm plus bleed; content coordinates are given
// relative to the trim box (0,0 = top-left corner of the cut).
const page = (trimW, trimH, content, { bleed = BLEED, dpi = DPI } = {}) => {
  const w = trimW + 2 * bleed
  const h = trimH + 2 * bleed
  const px = (mm) => Math.round((mm / 25.4) * dpi)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px(w)}" height="${px(h)}" viewBox="${-bleed} ${-bleed} ${w} ${h}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="${NAVY_DARK}"/></linearGradient></defs>
<rect x="${-bleed}" y="${-bleed}" width="${w}" height="${h}" fill="url(#bg)"/>
${content}
</svg>`
}

const peaks = (x, y, scale, opacity) =>
  `<path transform="translate(${x} ${y}) scale(${scale})" d="M0 100 L32 0 L64 55 L96 0 L128 100 Z" fill="${MUTED}" opacity="${opacity}"/>`

const text = (x, y, size, fill, s, { weight = 400, anchor } = {}) =>
  `<text x="${x}" y="${y}" ${FONT} font-size="${size}" font-weight="${weight}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}>${escapeXml(s)}</text>`

// Greedy word wrap using the real glyph widths (measure comes from resvg)
// A text made of ' · '-separated items breaks only between items, without
// leaving the dot at the end of a line.
const wrap = (measure, s, size, weight, maxWidth) => {
  const sep = s.includes(' · ') ? ' · ' : ' '
  const lines = []
  let line = ''
  for (const word of s.split(sep)) {
    const candidate = line ? `${line}${sep}${word}` : word
    if (line && measure(candidate, size, weight) > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  return lines
}

// Wrapped paragraph; returns the SVG and the y just below its last line
const paragraph = (measure, x, y, s, size, fill, maxWidth, opts = {}) => {
  const { weight = 400, leading = 1.4 } = opts
  const lines = wrap(measure, s, size, weight, maxWidth)
  const svg = lines
    .map((l, i) => text(x, y + i * size * leading, size, fill, l, { weight }))
    .join('\n')
  return { svg, bottom: y + (lines.length - 1) * size * leading }
}

// Lighter tile with a gold outline: the plain NAVY tile disappears on the
// card's navy background, and print flattens close dark shades further.
const PRINT_TILE = '#2e3d80'

const lockup = (x, y, markSize, px) =>
  `${mark(x, y, markSize, { tile: PRINT_TILE, stroke: GOLD })}
${pixelText('MONTI IT', x + markSize * 1.25, y + (markSize - 7 * px) / 2, px, GOLD)}`

const lockupWidth = (markSize, px) =>
  markSize * 1.25 + pixelWidth('MONTI IT', px)

const contactLines = (x, y, size, gap) =>
  CONTACTS.map(
    ([label, value], i) =>
      `${text(x, y + i * gap, size * 0.72, GOLD, label, { weight: 700 })}
${text(x + size * 3.4, y + i * gap, size, TEXT, value)}`
  ).join('\n')

// QR code of `size` mm (quiet zone included): dark navy modules on a white
// tile, since a light-on-dark code scans badly. Each row's dark runs are
// merged into one rect, and crispEdges keeps adjacent modules seamless.
const QR_QUIET = 4
const qrCode = (url, x, y, size) => {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' })
  const n = modules.size
  const m = size / (n + 2 * QR_QUIET)
  const rects = []
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (!modules.get(row, col)) continue
      const start = col
      while (col + 1 < n && modules.get(row, col + 1)) col++
      rects.push(
        `<rect x="${(start + QR_QUIET) * m}" y="${(row + QR_QUIET) * m}" width="${(col - start + 1) * m}" height="${m}"/>`
      )
    }
  }
  return `<g transform="translate(${x} ${y})"><rect width="${size}" height="${size}" rx="${m * 1.5}" fill="#ffffff"/>
<g fill="${NAVY_DARK}" shape-rendering="crispEdges">${rects.join('')}</g></g>`
}

// Fails loudly rather than printing text over the cut line
const checkFits = (bottom, limit, what) => {
  if (bottom > limit) {
    throw new Error(
      `${what}: content ends at ${bottom.toFixed(1)} mm, past the safe zone (${limit} mm)`
    )
  }
}

const checkClear = (right, limit, what) => {
  if (right > limit) {
    throw new Error(
      `${what}: text ends at ${right.toFixed(1)} mm, over the QR code (${limit.toFixed(1)} mm)`
    )
  }
}

const contactsWidth = (measure, size) =>
  size * 3.4 + Math.max(...CONTACTS.map(([, v]) => measure(v, size, 400)))

// --- Business card, 85 x 55 mm, 4 mm safe zone ---------------------------

const CARD_W = 85
const CARD_H = 55
const CARD_SAFE = 4.5

export const businessCardFront = ({ title }, measure) => {
  const markSize = 11
  const px = 1.15
  const x = (CARD_W - lockupWidth(markSize, px)) / 2
  const y = 15
  const ruleW = lockupWidth(markSize, px)
  const t = paragraph(measure, 0, 0, title, 3, MUTED, CARD_W - 2 * 10)
  const lines = t.svg
    .split('\n')
    .map((l) => l.replace(/x="0"/, `x="${CARD_W / 2}" text-anchor="middle"`))
    .join('\n')
  return page(
    CARD_W,
    CARD_H,
    `${peaks(48, 22, 0.42, 0.18)}
${lockup(x, y, markSize, px)}
<rect x="${x}" y="${y + markSize + 4}" width="${ruleW}" height="0.35" fill="${GOLD}" opacity="0.6"/>
<g transform="translate(0 ${y + markSize + 10})">${lines}</g>`
  )
}

export const businessCardBack = ({ tagline, url }, measure) => {
  const x = CARD_SAFE + 1.5
  const maxW = CARD_W - 2 * x - 12
  const role = paragraph(measure, x, 15.5, tagline, 2.5, MUTED, maxW)
  const ruleY = role.bottom + 4
  const contactY = ruleY + 6.5
  const gap = 4.4
  checkFits(contactY + 3 * gap, CARD_H - CARD_SAFE, 'business card back')
  // QR code bottom-right, its white tile on the safe-zone corner
  const qr = 19
  const qrX = CARD_W - CARD_SAFE - qr
  const qrY = CARD_H - CARD_SAFE - qr
  checkClear(x + contactsWidth(measure, 2.6), qrX - 2, 'business card back')
  return page(
    CARD_W,
    CARD_H,
    `${qrCode(url, qrX, qrY, qr)}
${text(x, 10.5, 4.6, TEXT, NAME, { weight: 700 })}
${role.svg}
<rect x="${x}" y="${ruleY}" width="14" height="0.35" fill="${GOLD}"/>
${contactLines(x, contactY, 2.6, gap)}`
  )
}
