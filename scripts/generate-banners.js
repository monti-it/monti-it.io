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
import { businessCardBack, businessCardFront } from './banners/print.js'
import { woffToTtf } from './banners/woffToTtf.js'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const outputDir = path.join(scriptDir, '../branding')
const printDir = path.join(outputDir, 'print')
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

const siteUrl = (lang) => `https://${SITE}${withLangPrefix('/', lang)}`

// Copy for every layout, all from the site's dictionary
const copyFor = (lang) => {
  const t = translations[lang]
  return {
    tagline: t.header.eyebrow,
    title: t.header.title,
    // target of the business card's QR code
    url: siteUrl(lang)
  }
}

const banners = {
  'github-social-preview': githubSocialPreview,
  'linkedin-banner': linkedinBanner
}

// Business card, 300 dpi PNGs with bleed, see banners/print.js
const printItems = {
  'business-card-front': businessCardFront,
  'business-card-back': businessCardBack
}

for (const dir of [outputDir, printDir]) {
  mkdirSync(dir, { recursive: true })
}

write(path.join(outputDir, 'logo-lockup.svg'), logoLockup(), 'Logo')
// The same lockup at a stable URL, https://monti-it.io/logo-lockup.svg: the
// sign-in page at auth.m3i.io links it as its logo (hence public/)
write(
  path.join(scriptDir, '../public/logo-lockup.svg'),
  logoLockup(),
  'Public logo'
)

// The email signature's logo, which email clients load from the live site
// (hence public/)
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
