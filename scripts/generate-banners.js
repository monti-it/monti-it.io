import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { renderToFile } from '@react-pdf/renderer'
import { Resvg } from '@resvg/resvg-js'
import { translations } from '../src/i18n/translations.js'
import { withLangPrefix } from '../src/i18n/localePaths.js'
import { EMAIL_LOGO_SIZE, emailSignature } from './banners/emailSignature.js'
import { SITE } from './banners/identity.js'
import {
  githubSocialPreview,
  linkedinBanner,
  logoLockup,
  mark
} from './banners/layouts.js'
import { buildOnePager } from './banners/onePager.js'
import {
  businessCardBack,
  businessCardFront,
  fieldFlyer,
  flyerBack,
  flyerFront,
  rollUp,
  stickerLockup,
  stickerMark
} from './banners/print.js'
import {
  linkedinOfferPost,
  linkedinQuotePost,
  maltCover
} from './banners/social.js'
import { woffToTtf } from './banners/woffToTtf.js'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const outputDir = path.join(scriptDir, '../branding')
const printDir = path.join(outputDir, 'print')
const socialDir = path.join(outputDir, 'social')
const SCALE = 2 // render at 2x so the images stay crisp on high-DPI screens

// Pin the text font to the bundled Inter (same as the site) instead of
// whatever the machine has, so the output is reproducible. resvg-js only
// takes font file paths, hence the temp TTFs.
const require = createRequire(import.meta.url)
const fontDir = mkdtempSync(path.join(tmpdir(), 'banners-'))
const fontFiles = [400, 700].map((weight) => {
  const woff = readFileSync(
    require.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`)
  )
  const file = path.join(fontDir, `inter-${weight}.ttf`)
  writeFileSync(file, woffToTtf(woff))
  return file
})

const fontOptions = {
  loadSystemFonts: false,
  fontFiles,
  defaultFontFamily: 'Inter'
}

const render = (svg, scale = 1) =>
  new Resvg(svg, {
    fitTo: { mode: 'zoom', value: scale },
    font: fontOptions
  })
    .render()
    .asPng()

const write = (file, content, kind) => {
  writeFileSync(file, content)
  console.log(`${kind} written to ${file}`)
}

// Width of a line of text in user units, measured by resvg with the same
// fonts, so layouts can wrap paragraphs exactly
const measure = (text, size, weight) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200"><text x="0" y="150" font-family="Inter" font-size="100" font-weight="${weight}">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`
  const box = new Resvg(svg, { font: fontOptions }).getBBox()
  return box ? ((box.x + box.width) * size) / 100 : 0
}

const siteUrl = (lang, pagePath = '/') =>
  `https://${SITE}${withLangPrefix(pagePath, lang)}`

// Copy for every layout, all from the site's dictionary
const copyFor = (lang) => {
  const t = translations[lang]
  const pick = (keys) => keys.map((k) => t.themes.items[k])
  return {
    tagline: t.header.eyebrow,
    title: t.header.title,
    lead: t.header.lead,
    note: t.header.panelAuthor,
    offersEyebrow: t.themes.eyebrow,
    offers: pick(['expertise', 'competences', 'securite']),
    fieldTitle: t.themes.secondaryTitle,
    fieldItems: pick(['reseau', 'domotique', 'maintenance']),
    fieldServices: ['reseau', 'domotique', 'maintenance'].map((k) => ({
      ...t[k],
      // the first offer's checklist of each field-service page
      details: Object.values(t[k].items)[0].details.slice(0, 3)
    })),
    quote: t.quote,
    // target of the QR codes on the print files
    url: siteUrl(lang)
  }
}

const banners = {
  'github-social-preview': githubSocialPreview,
  'linkedin-banner': linkedinBanner
}

// 300 dpi PNGs with bleed (the roll-up is 100 dpi), see banners/print.js
const printItems = {
  'business-card-front': businessCardFront,
  'business-card-back': businessCardBack,
  'flyer-a5-front': flyerFront,
  'flyer-a5-back': flyerBack,
  'flyer-a5-field-services': fieldFlyer,
  'roll-up-85x200': rollUp
}

const OFFER_PAGES = {
  expertise: '/expertise',
  competences: '/competences',
  securite: '/securite'
}

for (const dir of [outputDir, printDir, socialDir]) {
  mkdirSync(dir, { recursive: true })
}

write(path.join(outputDir, 'logo-lockup.svg'), logoLockup(), 'Logo')

// Language-neutral files: stickers, and the email signature's logo, which
// email clients load from the live site (hence public/)
write(
  path.join(printDir, 'sticker-mark-50mm.png'),
  render(stickerMark()),
  'Print file'
)
write(
  path.join(printDir, 'sticker-lockup-90x30mm.png'),
  render(stickerLockup()),
  'Print file'
)
const markSvg = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${mark(0, 0, size)}</svg>`
write(
  path.join(scriptDir, '../public/email-logo.png'),
  render(markSvg(EMAIL_LOGO_SIZE), 2),
  'Email logo'
)
const onePagerLogo = render(markSvg(64), 4)

try {
  for (const lang of ['fr', 'en']) {
    const copy = copyFor(lang)
    for (const [name, layout] of Object.entries(banners)) {
      write(
        path.join(outputDir, `${name}-${lang}.png`),
        render(layout(copy), SCALE),
        'Banner'
      )
    }
    for (const [name, layout] of Object.entries(printItems)) {
      write(
        path.join(printDir, `${name}-${lang}.png`),
        render(layout(copy, measure)),
        'Print file'
      )
    }

    write(
      path.join(socialDir, `malt-cover-${lang}.png`),
      render(maltCover(copy, measure)),
      'Social image'
    )
    write(
      path.join(socialDir, `linkedin-post-quote-${lang}.png`),
      render(linkedinQuotePost({ quote: copy.quote, siteUrl: SITE }, measure)),
      'Social image'
    )
    for (const [key, pagePath] of Object.entries(OFFER_PAGES)) {
      const svg = linkedinOfferPost(
        {
          eyebrow: copy.tagline.split(' · ')[0],
          offer: translations[lang].themes.items[key],
          url: siteUrl(lang, pagePath).replace('https://', '')
        },
        measure
      )
      write(
        path.join(socialDir, `linkedin-post-${key}-${lang}.png`),
        render(svg),
        'Social image'
      )
    }

    write(
      path.join(outputDir, `email-signature-${lang}.html`),
      emailSignature({ lang, ...copy, siteUrl: siteUrl(lang) }),
      'Email signature'
    )
    const pdfPath = path.join(outputDir, `one-pager-${lang}.pdf`)
    await renderToFile(
      buildOnePager({
        t: translations[lang],
        logo: onePagerLogo,
        siteUrl: siteUrl(lang)
      }),
      pdfPath
    )
    console.log(`One-pager written to ${pdfPath}`)
  }
} finally {
  rmSync(fontDir, { recursive: true, force: true })
}
