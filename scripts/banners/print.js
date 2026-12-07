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
import QRCode from 'qrcode'
import { CONTACTS, EMAIL, NAME, PHONE, SITE } from './identity.js'

const BLEED = 3
const DPI = 300

const CARD_BG = '#2a3563' // --bg-contrast

// Rounded card with a gold accent strip clipped to its corners
let clipId = 0
// (k scales the corner radius and strip width for larger formats)
const cardBox = (x, y, w, h, strip, k = 1) => {
  const id = `card${clipId++}`
  const size =
    strip === 'left'
      ? `width="${1.6 * k}" height="${h}"`
      : `width="${w}" height="${1.2 * k}"`
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${3 * k}"/></clipPath>
<g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${CARD_BG}"/>
<rect x="${x}" y="${y}" ${size} fill="${GOLD}"/></g>`
}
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
    `${peaks(48, 22, 0.42, 0.07)}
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

// Contact footer: note, then site, email and phone on one row
const footer = (measure, note) => {
  const y = A5_H - A5_SAFE - 9
  return `<rect x="${COL_X}" y="${y - 6}" width="${COL_W}" height="0.35" fill="${GOLD}" opacity="0.6"/>
${text(COL_X, y, 3.2, MUTED, note)}
${text(COL_X, y + 6, 4.4, TEXT, SITE, { weight: 700 })}
${text(COL_X + measure(SITE, 4.4, 700) + 4, y + 6, 4.4, GOLD, EMAIL)}
${text(COL_X + COL_W, y + 6, 4.4, TEXT, PHONE, { weight: 700, anchor: 'end' })}`
}

// Same footer with a QR code at its right, the text stacked on three lines
// beside it (the one-row version is too wide once the QR code takes 23 mm)
const FOOTER_QR = 18
const qrFooter = (measure, note, url) => {
  const top = A5_H - A5_SAFE - FOOTER_QR
  const qrX = COL_X + COL_W - FOOTER_QR
  const emailX = COL_X + measure(SITE, 4.4, 700) + 4
  checkClear(emailX + measure(EMAIL, 4.4, 400), qrX - 5, 'footer')
  checkClear(COL_X + measure(note, 3.2, 400), qrX - 5, 'footer')
  return `<rect x="${COL_X}" y="${top}" width="${qrX - 5 - COL_X}" height="0.35" fill="${GOLD}" opacity="0.6"/>
${text(COL_X, top + 5.5, 3.2, MUTED, note)}
${text(COL_X, top + 11.5, 4.4, TEXT, SITE, { weight: 700 })}
${text(emailX, top + 11.5, 4.4, GOLD, EMAIL)}
${text(COL_X, top + 17.2, 4.4, TEXT, PHONE, { weight: 700 })}
${qrCode(url, qrX, top, FOOTER_QR)}`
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

export const flyerBack = ({ quote, fieldTitle, fieldItems, url }, measure) => {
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
  const qr = 30
  const qrX = A5_W - COL_X - qr
  svg += qrCode(url, qrX, y + 4, qr)
  checkClear(COL_X + contactsWidth(measure, 3.5), qrX - 4, 'flyer back')
  checkFits(y + 17 + 3 * 6, A5_H - A5_SAFE, 'flyer back')
  checkFits(y + 4 + qr, A5_H - A5_SAFE, 'flyer back QR code')
  return page(A5_W, A5_H, svg)
}

// --- A5 field-services flyer (one side), for local businesses --------------

const bullets = (measure, x, y, items, size, maxWidth) => {
  let svg = ''
  let bottom = y - size * 1.5
  for (const item of items) {
    const p = paragraph(
      measure,
      x + 4,
      bottom + size * 1.5,
      item,
      size,
      TEXT,
      maxWidth - 4
    )
    svg += `<rect x="${x}" y="${bottom + size * 1.5 - size * 0.45}" width="1.4" height="1.4" fill="${GOLD}"/>${p.svg}`
    bottom = p.bottom
  }
  return { svg, bottom }
}

export const fieldFlyer = ({ fieldServices, note, url }, measure) => {
  let svg = `${peaks(70, 12, 0.6, 0.06)}
${lockup(COL_X, A5_SAFE + 2, 13, 1.35)}`
  let y = A5_SAFE + 23
  for (const s of fieldServices) {
    const pad = 5
    const tx = COL_X + pad + 2
    const w = COL_W - 2 * pad - 2
    let inner = text(tx, y + pad + 3, 2.9, GOLD, s.eyebrow.toUpperCase(), {
      weight: 700
    })
    const t = paragraph(measure, tx, y + pad + 10, s.title, 4.6, TEXT, w, {
      weight: 700
    })
    const sub = paragraph(
      measure,
      tx,
      t.bottom + 5.5,
      s.subtitle,
      3.2,
      MUTED,
      w
    )
    const b = bullets(measure, tx, sub.bottom + 6.5, s.details, 3.2, w)
    inner += t.svg + sub.svg + b.svg
    const h = b.bottom - y + pad
    svg += `${cardBox(COL_X, y, COL_W, h, 'left')}\n${inner}`
    y += h + 3.5
  }
  checkFits(y - 3.5, A5_H - A5_SAFE - FOOTER_QR - 3, 'field flyer')
  return page(A5_W, A5_H, `${svg}\n${qrFooter(measure, note, url)}`)
}

// --- Stickers (no text to translate), 2 mm bleed ---------------------------

const STICKER_BLEED = { bleed: 2 }

// 50 x 50 mm, die-cut along the mark's rounded square
export const stickerMark = () =>
  page(
    50,
    50,
    `<path transform="scale(${50 / 64})" d="M14 47 L23 20 L32 35 L41 20 L50 47 Z" fill="${GOLD}"/>`,
    STICKER_BLEED
  )

// 90 x 30 mm rectangle: logo lockup and the domain
export const stickerLockup = () => {
  const markSize = 14
  const px = 1.45
  const x = (90 - lockupWidth(markSize, px)) / 2
  return page(
    90,
    30,
    `${lockup(x, 5, markSize, px)}
${pixelText(SITE.toUpperCase(), 90 / 2 - pixelWidth(SITE, 0.55) / 2, 23, 0.55, TEXT)}`,
    STICKER_BLEED
  )
}

// --- Roll-up banner, 850 x 2000 mm, 100 dpi (seen from a distance) --------
// Few words, big type: no lead paragraph. The bottom 150 mm usually
// disappears into the stand: nothing goes there.

export const rollUp = (
  { tagline, title, offersEyebrow, offers, note },
  measure
) => {
  const W = 850
  const H = 2000
  const X = 70
  const CW = W - 2 * X
  let svg = `${peaks(330, 560, 4.8, 0.05)}
${lockup(X + (CW - lockupWidth(100, 11)) / 2, 120, 100, 11)}
<rect x="${X}" y="300" width="${CW}" height="3" fill="${GOLD}" opacity="0.6"/>`
  const eb = paragraph(measure, X, 380, tagline, 30, GOLD, CW, { weight: 700 })
  const t = paragraph(measure, X, eb.bottom + 105, title, 76, TEXT, CW, {
    weight: 700,
    leading: 1.12
  })
  svg += eb.svg + t.svg
  let y = t.bottom + 130
  svg += text(X, y, 28, GOLD, offersEyebrow.toUpperCase(), { weight: 700 })
  y += 35
  for (const offer of offers) {
    const pad = 32
    const d = paragraph(
      measure,
      X + pad + 10,
      y + pad + 82,
      offer.description,
      26,
      MUTED,
      CW - 2 * pad - 10
    )
    const h = d.bottom - y + pad + 6
    svg += `${cardBox(X, y, CW, h, 'left', 7)}
${text(X + pad + 10, y + pad + 34, 38, TEXT, offer.title, { weight: 700 })}
${d.svg}`
    y += h + 28
  }
  const bottom = H - 150 - 40
  checkFits(y + 20, bottom - 210, 'roll-up')
  svg += `<rect x="${X}" y="${bottom - 210}" width="${CW}" height="3" fill="${GOLD}" opacity="0.6"/>
${text(W / 2, bottom - 140, 28, MUTED, note, { anchor: 'middle' })}
${text(W / 2, bottom - 60, 64, TEXT, SITE, { weight: 700, anchor: 'middle' })}
${text(W / 2, bottom, 44, GOLD, PHONE, { weight: 700, anchor: 'middle' })}`
  return page(W, H, svg, { bleed: 5, dpi: 100 })
}
