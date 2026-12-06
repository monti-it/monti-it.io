// Print layouts: business card (85x55 mm) and A5 flyer (148x210 mm), both
// with 3 mm bleed on every side. Units are millimetres (the SVG viewBox),
// rendered at 300 dpi by generate-banners.js. Colors, mark and pixel
// wordmark are the same as the social banners (layouts.js).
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

export const BLEED = 3
export const DPI = 300

const CARD_BG = '#2a3563' // --bg-contrast

// Rounded card with a gold accent strip clipped to its corners
let clipId = 0
const cardBox = (x, y, w, h, strip) => {
  const id = `card${clipId++}`
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/></clipPath>
<g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${CARD_BG}"/>
<rect x="${x}" y="${y}" ${strip === 'left' ? `width="1.6" height="${h}"` : `width="${w}" height="1.2"`} fill="${GOLD}"/></g>`
}
const FONT = 'font-family="Inter"'

// Public contact details only (the phone number stays out of the repo's
// generated images, as it stays out of the site).
const NAME = 'Christophe Monti'
const CONTACTS = [
  ['MAIL', 'hello@monti-it.io'],
  ['WEB', 'monti-it.io'],
  ['IN', 'linkedin.com/in/christophe-monti'],
  ['GIT', 'github.com/monti-it']
]

// Document of `trimW` x `trimH` mm plus bleed; content coordinates are given
// relative to the trim box (0,0 = top-left corner of the cut).
const page = (trimW, trimH, content) => {
  const w = trimW + 2 * BLEED
  const h = trimH + 2 * BLEED
  const px = (mm) => Math.round((mm / 25.4) * DPI)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px(w)}" height="${px(h)}" viewBox="${-BLEED} ${-BLEED} ${w} ${h}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="${NAVY_DARK}"/></linearGradient></defs>
<rect x="${-BLEED}" y="${-BLEED}" width="${w}" height="${h}" fill="url(#bg)"/>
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

const lockup = (x, y, markSize, px) =>
  `${mark(x, y, markSize)}
${pixelText('MONTI IT', x + markSize * 1.25, y + (markSize - 7 * px) / 2, px, GOLD)}`

const lockupWidth = (markSize, px) =>
  markSize * 1.25 + pixelWidth('MONTI IT', px)

const contactLines = (x, y, size, gap) =>
  CONTACTS.map(
    ([label, value], i) =>
      `${text(x, y + i * gap, size * 0.72, GOLD, label, { weight: 700 })}
${text(x + size * 3.4, y + i * gap, size, TEXT, value)}`
  ).join('\n')

// Fails loudly rather than printing text over the cut line
const checkFits = (bottom, limit, what) => {
  if (bottom > limit) {
    throw new Error(
      `${what}: content ends at ${bottom.toFixed(1)} mm, past the safe zone (${limit} mm)`
    )
  }
}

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
    `${peaks(48, 22, 0.42, 0.07)}
${lockup(x, y, markSize, px)}
<rect x="${x}" y="${y + markSize + 4}" width="${ruleW}" height="0.35" fill="${GOLD}" opacity="0.6"/>
<g transform="translate(0 ${y + markSize + 10})">${lines}</g>`
  )
}

export const businessCardBack = ({ tagline }, measure) => {
  const x = CARD_SAFE + 1.5
  const maxW = CARD_W - 2 * x - 12
  const role = paragraph(measure, x, 15.5, tagline, 2.5, MUTED, maxW)
  const ruleY = role.bottom + 4
  const contactY = ruleY + 6.5
  const gap = 4.4
  checkFits(contactY + 3 * gap, CARD_H - CARD_SAFE, 'business card back')
  return page(
    CARD_W,
    CARD_H,
    `${mark(CARD_W - x - 9, CARD_SAFE + 2, 9)}
${text(x, 10.5, 4.6, TEXT, NAME, { weight: 700 })}
${role.svg}
<rect x="${x}" y="${ruleY}" width="14" height="0.35" fill="${GOLD}"/>
${contactLines(x, contactY, 2.6, gap)}`
  )
}

// --- A5 flyer, 148 x 210 mm, 10 mm safe zone ------------------------------

const A5_W = 148
const A5_H = 210
const A5_SAFE = 10
const COL_X = A5_SAFE + 2
const COL_W = A5_W - 2 * COL_X

const offerCard = (measure, y, { title, description }) => {
  const pad = 5
  const tx = COL_X + pad + 2
  const desc = paragraph(
    measure,
    tx,
    y + pad + 9.5,
    description,
    3.3,
    MUTED,
    COL_W - 2 * pad - 2
  )
  const h = desc.bottom - y + pad + 1
  return {
    svg: `${cardBox(COL_X, y, COL_W, h, 'left')}
${text(tx, y + pad + 4, 4.2, TEXT, title, { weight: 700 })}
${desc.svg}`,
    bottom: y + h
  }
}

const footer = (measure, note) => {
  const y = A5_H - A5_SAFE - 9
  return `<rect x="${COL_X}" y="${y - 6}" width="${COL_W}" height="0.35" fill="${GOLD}" opacity="0.6"/>
${text(COL_X, y, 3.2, MUTED, note)}
${text(COL_X, y + 6, 4.4, TEXT, 'monti-it.io', { weight: 700 })}
${text(COL_X + measure('monti-it.io', 4.4, 700) + 4, y + 6, 4.4, GOLD, 'hello@monti-it.io')}`
}

export const flyerFront = (
  { tagline, title, lead, offersEyebrow, offers, note },
  measure
) => {
  let svg = `${peaks(70, 12, 0.6, 0.06)}
${lockup(COL_X, A5_SAFE + 2, 13, 1.35)}`
  let y = A5_SAFE + 30
  const eyebrow = paragraph(measure, COL_X, y, tagline, 3.4, GOLD, COL_W, {
    weight: 700
  })
  svg += eyebrow.svg
  const t = paragraph(
    measure,
    COL_X,
    eyebrow.bottom + 11,
    title,
    8.5,
    TEXT,
    COL_W,
    {
      weight: 700,
      leading: 1.15
    }
  )
  svg += t.svg
  const l = paragraph(measure, COL_X, t.bottom + 9, lead, 3.6, TEXT, COL_W, {
    leading: 1.5
  })
  svg += l.svg
  y = l.bottom + 10
  svg += text(COL_X, y, 3.2, GOLD, offersEyebrow.toUpperCase(), { weight: 700 })
  y += 4
  for (const offer of offers) {
    const card = offerCard(measure, y, offer)
    svg += card.svg
    y = card.bottom + 3
  }
  checkFits(y - 3, A5_H - A5_SAFE - 17, 'flyer front')
  return page(A5_W, A5_H, `${svg}\n${footer(measure, note)}`)
}

export const flyerBack = ({ quote, fieldTitle, fieldItems }, measure) => {
  let svg = peaks(-20, 120, 1.4, 0.05)
  let y = A5_SAFE + 12
  svg += text(COL_X, y, 3.2, GOLD, quote.eyebrow.toUpperCase(), { weight: 700 })
  const qt = paragraph(measure, COL_X, y + 13, quote.title, 9.5, TEXT, COL_W, {
    weight: 700,
    leading: 1.15
  })
  svg += qt.svg
  const qx = paragraph(
    measure,
    COL_X + 6,
    qt.bottom + 11,
    quote.text,
    3.8,
    TEXT,
    COL_W - 6,
    {
      leading: 1.55
    }
  )
  svg += `<rect x="${COL_X}" y="${qt.bottom + 7}" width="1.2" height="${qx.bottom - qt.bottom - 4}" fill="${GOLD}"/>
${qx.svg}`
  svg += text(COL_X + 6, qx.bottom + 8, 3.4, MUTED, quote.author)
  y = qx.bottom + 22

  svg += text(COL_X, y, 3.2, GOLD, fieldTitle.toUpperCase(), { weight: 700 })
  y += 4
  const gap = 4
  const colW = (COL_W - 2 * gap) / 3
  const cells = fieldItems.map((item, i) => {
    const cx = COL_X + i * (colW + gap)
    const tl = paragraph(
      measure,
      cx + 3.5,
      y + 7.5,
      item.title,
      3.4,
      TEXT,
      colW - 7,
      {
        weight: 700,
        leading: 1.25
      }
    )
    const d = paragraph(
      measure,
      cx + 3.5,
      tl.bottom + 5,
      item.description,
      2.9,
      MUTED,
      colW - 7
    )
    return { cx, svg: tl.svg + d.svg, bottom: d.bottom }
  })
  const cellH = Math.max(...cells.map((c) => c.bottom)) - y + 4.5
  for (const c of cells) {
    svg += `${cardBox(c.cx, y, colW, cellH, 'top')}
${c.svg}`
  }
  y += cellH + 14

  svg += text(COL_X, y, 3.2, GOLD, 'CONTACT', { weight: 700 })
  svg += text(COL_X, y + 9, 5.4, TEXT, NAME, { weight: 700 })
  svg += contactLines(COL_X, y + 17, 3.5, 6)
  svg += mark(A5_W - COL_X - 24, y + 4, 24)
  checkFits(y + 17 + 3 * 6, A5_H - A5_SAFE, 'flyer back')
  return page(A5_W, A5_H, svg)
}
