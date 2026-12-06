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
import { Resvg } from '@resvg/resvg-js'
import { translations } from '../src/i18n/translations.js'
import {
  githubSocialPreview,
  linkedinBanner,
  logoLockup
} from './banners/layouts.js'
import {
  businessCardBack,
  businessCardFront,
  flyerBack,
  flyerFront
} from './banners/print.js'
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

const banners = {
  'github-social-preview': githubSocialPreview,
  'linkedin-banner': linkedinBanner
}

const fontOptions = {
  loadSystemFonts: false,
  fontFiles,
  defaultFontFamily: 'Inter'
}

// Width of a line of text in user units, measured by resvg with the same
// fonts, so the print layouts can wrap paragraphs exactly
const measure = (text, size, weight) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200"><text x="0" y="150" font-family="Inter" font-size="100" font-weight="${weight}">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`
  const box = new Resvg(svg, { font: fontOptions }).getBBox()
  return box ? ((box.x + box.width) * size) / 100 : 0
}

// Print copy, all from the site's dictionary
const printCopy = (t) => {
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
    quote: t.quote
  }
}

const printItems = {
  'business-card-front': businessCardFront,
  'business-card-back': businessCardBack,
  'flyer-a5-front': flyerFront,
  'flyer-a5-back': flyerBack
}

mkdirSync(outputDir, { recursive: true })
mkdirSync(printDir, { recursive: true })

const lockupPath = path.join(outputDir, 'logo-lockup.svg')
writeFileSync(lockupPath, logoLockup())
console.log(`Logo written to ${lockupPath}`)

try {
  for (const lang of ['fr', 'en']) {
    const { eyebrow: tagline, title } = translations[lang].header
    for (const [name, layout] of Object.entries(banners)) {
      const png = new Resvg(layout({ tagline, title }), {
        fitTo: { mode: 'zoom', value: SCALE },
        font: fontOptions
      })
        .render()
        .asPng()
      const outputPath = path.join(outputDir, `${name}-${lang}.png`)
      writeFileSync(outputPath, png)
      console.log(`Banner written to ${outputPath}`)
    }
    // Print files: 300 dpi PNG, 3 mm bleed included, ready for an online printer
    const copy = printCopy(translations[lang])
    for (const [name, layout] of Object.entries(printItems)) {
      const png = new Resvg(layout(copy, measure), { font: fontOptions })
        .render()
        .asPng()
      const outputPath = path.join(printDir, `${name}-${lang}.png`)
      writeFileSync(outputPath, png)
      console.log(`Print file written to ${outputPath}`)
    }
  }
} finally {
  rmSync(fontDir, { recursive: true, force: true })
}
