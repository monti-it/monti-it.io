// Screen layouts in pixels: Malt profile cover and LinkedIn post visuals.
// Same palette, mark and pixel wordmark as layouts.js; paragraphs wrap with
// text widths measured by resvg (measure), like the print layouts.
import {
  GOLD,
  MUTED,
  NAVY,
  NAVY_DARK,
  TEXT,
  escapeXml,
  mark,
  pixelText
} from './layouts.js'
import { SITE } from './identity.js'

const FONT = 'font-family="Inter"'

const frame = (
  w,
  h,
  content
) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="${NAVY_DARK}"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#bg)"/>
${content}
</svg>`

const peaks = (x, y, scale, opacity) =>
  `<path transform="translate(${x} ${y}) scale(${scale})" d="M0 100 L32 0 L64 55 L96 0 L128 100 Z" fill="${MUTED}" opacity="${opacity}"/>`

const text = (x, y, size, fill, s, { weight = 400, anchor } = {}) =>
  `<text x="${x}" y="${y}" ${FONT} font-size="${size}" font-weight="${weight}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}>${escapeXml(s)}</text>`

const paragraph = (measure, x, y, s, size, fill, maxWidth, opts = {}) => {
  const { weight = 400, leading = 1.4 } = opts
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
  return {
    svg: lines
      .map((l, i) => text(x, y + i * size * leading, size, fill, l, { weight }))
      .join('\n'),
    bottom: y + (lines.length - 1) * size * leading
  }
}

const lockup = (x, y, markSize, px) =>
  `${mark(x, y, markSize)}
${pixelText('MONTI IT', x + markSize * 1.25, y + (markSize - 7 * px) / 2, px, GOLD)}`

const checkFits = (bottom, limit, what) => {
  if (bottom > limit) {
    throw new Error(
      `${what}: content ends at ${Math.round(bottom)} px, past ${limit} px`
    )
  }
}

// Malt profile cover. Malt doesn't publish a size; 1920x480 (4:1) with the
// content kept in the middle 1400 px, so a wider or narrower crop still works.
export const maltCover = ({ tagline, title }, measure) => {
  const x = 300
  const w = 1320
  const t = paragraph(measure, x, 300, tagline, 30, TEXT, w, { weight: 700 })
  return frame(
    1920,
    480,
    `${peaks(1300, 60, 4.4, 0.07)}
${lockup(x, 110, 110, 11)}
<rect x="${x}" y="250" width="${w}" height="3" fill="${GOLD}" opacity="0.6"/>
${t.svg}
${text(x, t.bottom + 46, 26, MUTED, title)}`
  )
}

// LinkedIn post visuals, 1200x1200: big headline, body, then the logo and
// the page's address at the bottom.
const POST = 1200
const PX = 110
const PW = POST - 2 * PX

const postFooter = (
  url
) => `<rect x="${PX}" y="1010" width="${PW}" height="3" fill="${GOLD}" opacity="0.6"/>
${lockup(PX, 1050, 64, 6.4)}
${text(POST - PX, 1094, 30, TEXT, url, { weight: 700, anchor: 'end' })}`

export const linkedinQuotePost = ({ quote, siteUrl }, measure) => {
  const t = paragraph(measure, PX, 290, quote.title, 92, TEXT, PW, {
    weight: 700,
    leading: 1.1
  })
  const q = paragraph(
    measure,
    PX + 40,
    t.bottom + 100,
    quote.text,
    34,
    TEXT,
    PW - 40,
    {
      leading: 1.5
    }
  )
  checkFits(q.bottom + 80, 960, 'LinkedIn quote post')
  return frame(
    POST,
    POST,
    `${peaks(620, 640, 4.6, 0.05)}
${text(PX, 170, 30, GOLD, quote.eyebrow.toUpperCase(), { weight: 700 })}
${t.svg}
<rect x="${PX}" y="${t.bottom + 62}" width="8" height="${q.bottom - t.bottom - 40}" fill="${GOLD}"/>
${q.svg}
${text(PX + 40, q.bottom + 72, 30, MUTED, quote.author)}
${postFooter(siteUrl)}`
  )
}

export const linkedinOfferPost = ({ eyebrow, offer, url }, measure) => {
  const t = paragraph(measure, PX, 470, offer.title, 100, TEXT, PW, {
    weight: 700,
    leading: 1.1
  })
  const d = paragraph(
    measure,
    PX,
    t.bottom + 100,
    offer.description,
    44,
    MUTED,
    PW,
    {
      leading: 1.4
    }
  )
  checkFits(d.bottom, 960, `LinkedIn post ${offer.title}`)
  return frame(
    POST,
    POST,
    `${peaks(560, 120, 5, 0.06)}
${mark(PX, 140, 120)}
${text(PX, 335, 30, GOLD, eyebrow.toUpperCase(), { weight: 700 })}
${t.svg}
${d.svg}
${postFooter(url)}`
  )
}
