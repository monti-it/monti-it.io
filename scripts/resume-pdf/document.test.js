import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { Font, renderToBuffer } from '@react-pdf/renderer'
import { buildResumeDocument } from './document.js'

const resume = JSON.parse(
  readFileSync(new URL('../../src/data/resume.json', import.meta.url), 'utf-8')
)

// Link annotations and the catalog/info dictionaries are plain PDF objects (not
// compressed streams), so their values show up as-is in the raw bytes.
const linkUris = (pdf) =>
  [...pdf.toString('latin1').matchAll(/\/URI \(([^)]*)\)/g)].map(
    ([, uri]) => uri
  )
// A string entry, written inline (`/Lang (fr)`) or as an indirect object
// (`/Title 33 0 R` ... `33 0 obj\n(...)`).
const pdfEntry = (pdf, name) => {
  const raw = pdf.toString('latin1')
  const inline = raw.match(new RegExp(`/${name} \\(([^)]*)\\)`))
  if (inline) return inline[1]
  const ref = raw.match(new RegExp(`/${name} (\\d+) 0 R`))
  return ref
    ? raw.match(new RegExp(`\\n${ref[1]} 0 obj\\n\\(([^)]*)\\)`))?.[1]
    : undefined
}

// Every string the document renders, read from the element tree (the page text
// itself is in compressed content streams).
const renderedText = (element) => {
  if (typeof element === 'string' || typeof element === 'number') {
    return [String(element)]
  }
  if (Array.isArray(element)) return element.flatMap(renderedText)
  if (!element || typeof element !== 'object') return []
  return renderedText(element.props?.children)
}

// Leaf strings found under every `lang` key of resume.json.
const blockStrings = (node, lang, inBlock = false) => {
  if (typeof node === 'string') return inBlock ? [node] : []
  if (Array.isArray(node)) {
    return node.flatMap((item) => blockStrings(item, lang, inBlock))
  }
  if (!node || typeof node !== 'object') return []
  return Object.entries(node).flatMap(([key, value]) =>
    blockStrings(value, lang, inBlock || key === lang)
  )
}

// The shape of a value: its keys and array lengths, not its strings.
const shape = (node) => {
  if (Array.isArray(node)) return node.map(shape)
  if (node && typeof node === 'object') {
    return Object.fromEntries(
      Object.entries(node).map(([key, value]) => [key, shape(value)])
    )
  }
  return typeof node
}

// Every object of resume.json that has a `fr` block, with its path.
const frBlockOwners = (node, path = 'resume') => {
  if (Array.isArray(node)) {
    return node.flatMap((item, index) =>
      frBlockOwners(item, `${path}[${index}]`)
    )
  }
  if (!node || typeof node !== 'object') return []
  const own = 'fr' in node ? [[path, node]] : []
  return [
    ...own,
    ...Object.entries(node).flatMap(([key, value]) =>
      key === 'fr' || key === 'en' ? [] : frBlockOwners(value, `${path}.${key}`)
    )
  ]
}

describe('résumé PDF contact line', () => {
  it('links the phone number to tel: with the spaces of contact.phone removed', async () => {
    const data = {
      ...resume,
      contact: { ...resume.contact, phone: '+33 1 23 45 67 89' }
    }

    const pdf = await renderToBuffer(buildResumeDocument(data, 'fr'))

    expect(linkUris(pdf)).toContain('tel:+33123456789')
  })
})

describe('résumé PDF career history', () => {
  const withEntry = (entry) => ({
    ...resume,
    additional: { ...resume.additional, careerHistory: [entry] }
  })
  const entry = {
    company: 'Acme',
    location: 'Lyon (69)',
    environment: ['C#'],
    fr: {
      period: '2026',
      sector: 'logiciel',
      role: 'Indépendant',
      tasks: ['Une tâche']
    }
  }

  it('lists the responsibilities', () => {
    const text = renderedText(buildResumeDocument(withEntry(entry), 'fr')).join(
      '\n'
    )

    expect(text).toContain('Responsabilités')
    expect(text).toContain('Une tâche')
  })

  it.each([
    ['Acme', 'Projet : Acme'],
    ['Acme ; Globex', 'Projets : Acme ; Globex']
  ])('labels "%s" as %s', (projects, expected) => {
    const text = renderedText(
      buildResumeDocument(
        withEntry({ ...entry, fr: { ...entry.fr, projects } }),
        'fr'
      )
    ).join('\n')

    expect(text).toContain(expected)
  })

  it('renders the context, then the responsibilities', () => {
    const context = 'Acme est un outil de suivi du temps.'
    const text = renderedText(
      buildResumeDocument(
        withEntry({ ...entry, fr: { ...entry.fr, context } }),
        'fr'
      )
    ).join('\n')

    const positions = [context, 'Responsabilités', 'Une tâche'].map((part) =>
      text.indexOf(part)
    )
    expect(positions).not.toContain(-1)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })
})

describe('résumé PDF dossier de compétences', () => {
  it.each([
    ['fr', ['Dossier de compétences', 'Rôles de Tech Lead', "Usage de l'IA"]],
    ['en', ['Skills dossier', 'Tech Lead roles', 'AI usage']]
  ])(
    '%s: opens with the dossier, the tech lead roles, the AI usage, then the missions',
    (lang, titles) => {
      const text = renderedText(buildResumeDocument(resume, lang)).join('\n')
      // The first mission's context, not its company name, which a dossier line
      // may also cite.
      const firstMission = resume.additional.careerHistory[0][lang].context

      const positions = [
        ...titles,
        resume.additional.dossier.techLead[lang][0],
        resume.additional.dossier.aiUsage[lang][0]
      ].map((part) => text.indexOf(part))
      expect(positions).not.toContain(-1)
      expect(positions.slice(0, 3)).toEqual(
        [...positions.slice(0, 3)].sort((a, b) => a - b)
      )
      const lastAiLine = resume.additional.dossier.aiUsage[lang].at(-1)
      expect(text.indexOf(firstMission)).toBeGreaterThan(
        text.indexOf(lastAiLine)
      )
      expect(text).not.toContain('Résumé de carrière')
      expect(text).not.toContain('Career history')
    }
  )
})

describe('resume.json translations', () => {
  it('has English content for the additional block', () => {
    expect(frBlockOwners(resume.additional, 'additional')).not.toEqual([])
  })

  it.each(frBlockOwners(resume))(
    '%s has an en block shaped like its fr block',
    (_path, node) => {
      expect(node.en).toBeDefined()
      expect(shape(node.en)).toEqual(shape(node.fr))
    }
  )
})

describe('résumé PDF language', () => {
  it.each([
    ['fr', 'Christophe MONTI - CV'],
    ['en', 'Christophe MONTI - Resume']
  ])('the %s PDF declares its language and title', async (lang, title) => {
    const pdf = await renderToBuffer(buildResumeDocument(resume, lang))

    expect(pdfEntry(pdf, 'Lang')).toBe(lang)
    expect(pdfEntry(pdf, 'Title')).toBe(title)
  })

  it('the en PDF renders no French text', () => {
    const text = renderedText(buildResumeDocument(resume, 'en')).join('\n')
    const english = new Set(blockStrings(resume, 'en'))
    const frenchOnly = blockStrings(resume, 'fr').filter(
      (value) => !english.has(value)
    )
    const frenchLabels = [
      'Profil professionnel',
      'Compétences techniques',
      'Expériences notables',
      'Formation',
      'Langues',
      'Résumé de carrière',
      'Dossier de compétences',
      'Rôles de Tech Lead',
      "Usage de l'IA",
      'Résultats',
      'Environnement',
      'Projet',
      'Responsabilités',
      'Objectifs'
    ]

    for (const french of [...frenchOnly, ...frenchLabels]) {
      expect(text, `"${french}" in the en PDF`).not.toContain(french)
    }
  })

  it('the en PDF renders the en blocks', () => {
    const text = renderedText(buildResumeDocument(resume, 'en')).join('\n')

    expect(text).toContain(resume.profile.en)
    expect(text).toContain(resume.additional.careerHistory[0].en.role)
    expect(text).toContain(resume.additional.softSkills.en[0])
  })

  it('rejects an unknown language', () => {
    expect(() => buildResumeDocument(resume, 'de')).toThrow(/de/)
  })
})

describe('résumé PDF hyphenation', () => {
  it('does not hyphenate words: each is a single part', () => {
    const hyphenate = Font.getHyphenationCallback()
    expect(hyphenate).toBeTypeOf('function')
    expect(hyphenate('stabilisation')).toEqual(['stabilisation'])
    expect(hyphenate('teleradiology')).toEqual(['teleradiology'])
  })
})
