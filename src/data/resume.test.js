import { existsSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
// Only this test may import resume.json: a production import would bundle the
// whole file (phone number included) into the public JS.
import resume from './resume.json'
import { CONTACT_EMAIL } from './contact'
import { translations } from '../i18n/translations'

// resume.json feeds the PDF, translations.js feeds the site. They are kept
// separate on purpose, so this only checks the facts both of them carry.
// Entries present on one side only are intentional and not compared.

const langs = ['fr', 'en']

// Typography, not a fact: the PDF uses an en dash in periods, the site a hyphen.
const normalizeDashes = (value) => value.replace(/[\u2010-\u2015]/g, '-')

describe('resume.json stays in sync with the site', () => {
  it('uses the same contact email', () => {
    expect(
      resume.contact.email,
      'resume.json contact.email vs src/data/contact.js CONTACT_EMAIL'
    ).toBe(CONTACT_EMAIL)
  })

  describe.each(langs)('%s', (lang) => {
    const siteLanguages = translations[lang].languages.items
    const sharedLanguages = resume.languages.filter(
      ({ key }) => key in siteLanguages
    )

    it.each(sharedLanguages)(
      'language "$key" has the same name and level',
      (entry) => {
        const site = siteLanguages[entry.key]
        for (const field of ['name', 'level']) {
          expect(
            entry[lang][field],
            `resume.json languages[${entry.key}].${lang}.${field} vs translations.${lang}.languages.items.${entry.key}.${field}`
          ).toBe(site[field])
        }
      }
    )

    const siteExperience = translations[lang].experience.items
    const sharedRoles = resume.experience.filter(
      ({ key }) => key in siteExperience
    )

    it.each(sharedRoles)(
      'role "$company" has the same period and sector',
      (role) => {
        const site = siteExperience[role.key]
        expect(
          normalizeDashes(role[lang].period),
          `resume.json experience[${role.key}].${lang}.period vs translations.${lang}.experience.items.${role.key}.period`
        ).toBe(normalizeDashes(site.period))
        expect(
          role[lang].sector,
          `resume.json experience[${role.key}].${lang}.sector vs translations.${lang}.experience.items.${role.key}.sector`
        ).toBe(site.sector)
      }
    )
  })

  it.each(langs)('%s: has shared entries to compare', (lang) => {
    // Guards against a key rename silently turning every check into a no-op.
    const shared = (entries, siteItems) =>
      entries.filter(({ key }) => key in siteItems)
    expect(
      shared(resume.experience, translations[lang].experience.items)
    ).not.toHaveLength(0)
    expect(
      shared(resume.languages, translations[lang].languages.items)
    ).not.toHaveLength(0)
  })
})

describe('resume.json contact', () => {
  it('gives the phone number in international format', () => {
    // Spaced for reading; the PDF strips the spaces for its tel: link.
    expect(resume.contact.phone).toMatch(/^\+33 \d( \d{2}){4}$/)
  })
})

describe('resume.json career history', () => {
  const companies = resume.additional.careerHistory.map(
    ({ company }) => company
  )
  // Same letters, any case or separator: catches "Acme-Corp" for "ACME CORP".
  const letters = (name) => name.toUpperCase().replace(/[^A-Z]/g, '')

  it.each(['OBJET DIRECT', 'DEEPLINK MEDICAL'])(
    'spells "%s" as the company does',
    (spelling) => {
      const variants = companies.filter(
        (company) => letters(company) === letters(spelling)
      )
      expect(variants).not.toHaveLength(0)
      for (const variant of variants) expect(variant).toBe(spelling)
    }
  )

  // Short lines a recruiter can scan: no objectives, at most 8
  // responsibilities that each fit on one printed line (about 95 characters at
  // the PDF's font size), no trailing period, no "J'ai" / "I"; at most 10
  // tools; a one-sentence context of at most 3 printed lines (CONTEXT_MAX
  // characters; the longest, Deeplink's French, is 310 and the one accepted
  // 4-line exception).
  const CONTEXT_MAX = 320
  const entries = resume.additional.careerHistory.flatMap((entry) =>
    ['fr', 'en'].map((lang) => ({
      lang,
      company: entry.company,
      block: entry[lang],
      environment: entry[lang].environment ?? entry.environment
    }))
  )
  const cases = entries.map((e) => [e.lang, e.company, e])

  it.each(cases)(
    '%s %s: no objectives, at most 8 short responsibility lines',
    (_lang, _company, { block }) => {
      expect(block).not.toHaveProperty('objectives')
      const lines = block.tasks ?? []
      expect(lines.length).toBeLessThanOrEqual(8)
      for (const line of lines) {
        expect(line.length).toBeLessThanOrEqual(95)
        expect(line).not.toMatch(/[.]$/)
        expect(line).not.toMatch(/^(J'|Je |I )/)
      }
    }
  )

  it.each(cases)(
    '%s %s: at most 10 tools in the environment',
    (_lang, _company, { environment }) => {
      expect(environment.length).toBeLessThanOrEqual(10)
    }
  )

  it.each(cases)(
    '%s %s: the context is one sentence of at most 320 characters',
    (_lang, _company, { block }) => {
      if (!block.context) return
      expect(block.context.length).toBeLessThanOrEqual(CONTEXT_MAX)
      expect(block.context).toMatch(/[.]$/)
      expect(block.context.slice(0, -1)).not.toMatch(/[.!?] /)
    }
  )

  // Team size: every entry shows it on its `projects` line ("- N pers." /
  // "- N people"), unless it is marked `solo`, which never carries one.
  const TEAM_SIZE = /- \d+ (pers\.|people|person)$/
  const teamSizeCases = resume.additional.careerHistory.flatMap((entry) =>
    ['fr', 'en'].map((lang) => [lang, entry.company, entry, entry[lang]])
  )

  it.each(teamSizeCases)(
    '%s %s: shows a team size unless solo, and a solo entry shows none',
    (_lang, _company, entry, block) => {
      // Several projects share the size at the end ("ViaPatient ; Mocas - 14 pers.").
      const lastProject = block.projects?.split(';').pop().trim() ?? ''
      if (entry.solo) {
        expect(entry.solo).toBe(true)
        expect(block.projects ?? '').not.toMatch(/- \d+ (pers\.|people|person)/)
      } else {
        expect(lastProject).toMatch(TEAM_SIZE)
      }
    }
  )

  it('mentions Terraform nowhere', () => {
    expect(JSON.stringify(resume)).not.toMatch(/terraform/i)
  })

  it('says Kubernetes, never k3s', () => {
    expect(JSON.stringify(resume)).not.toMatch(/\bk3s\b/i)
  })

  // secondarySkills keeps the tools trimmed from `environment` (IDEs, OS,
  // generic web tech, test and build tools): never printed, kept to reword the
  // context and responsibilities and maybe for the site. A tool sits in one
  // list or the other, not both.
  it.each(
    resume.additional.careerHistory.map((entry) => [entry.company, entry])
  )('%s: secondarySkills never repeat the environment', (_company, entry) => {
    const secondary = entry.secondarySkills ?? []
    expect(new Set(secondary).size).toBe(secondary.length)
    for (const tool of secondary) expect(entry.environment).not.toContain(tool)
  })

  // `notes` keeps facts trimmed from the printed lines (old objectives and
  // responsibilities): never printed, written in both languages.
  it.each(
    resume.additional.careerHistory.map((entry) => [entry.company, entry])
  )('%s: notes have as many lines in French as in English', (_c, entry) => {
    expect(entry.fr.notes?.length ?? 0).toBe(entry.en.notes?.length ?? 0)
  })
})

describe('résumé page PDF', () => {
  it.each([
    ['fr', '/resume-fr.pdf', 'MONTI Christophe CV.pdf'],
    ['en', '/resume-en.pdf', 'MONTI Christophe resume.pdf']
  ])(
    '%s: shows the generated %s and downloads it as "%s"',
    (lang, pdfPath, fileName) => {
      const { resume: page } = translations[lang]
      expect(page.pdfPath).toBe(pdfPath)
      expect(page.pdfFileName).toBe(fileName)
      expect(
        existsSync(new URL(`../../public${pdfPath}`, import.meta.url)),
        `public${pdfPath} (npm run resume:pdf)`
      ).toBe(true)
    }
  )
})
