import { describe, it, expect } from 'vitest'
import { translations } from './translations'

const NOT_RAG = {
  fr: /(non|pas de) (un )?RAG/,
  en: /(not a|no) RAG/
}

const WHY = {
  fr: /similarit/,
  en: /similarity/
}

const KEYS = [
  'contexte',
  'decision',
  'frontiere',
  'identite',
  'risque',
  'enseignement'
]

describe.each(['fr', 'en'])('agenticCaseStudy (%s)', (lang) => {
  const study = translations[lang].agenticCaseStudy

  it('has the six cards, in order, each with a title and a description', () => {
    expect(Object.keys(study.items)).toEqual(KEYS)
    for (const item of Object.values(study.items)) {
      expect(item.title).toBeTruthy()
      expect(item.description).toBeTruthy()
    }
  })

  it('states an outcome in the section title, without "IA" / "AI"', () => {
    expect(study.title).toBeTruthy()
    expect(study.title).not.toMatch(/\b(IA|AI)\b/i)
  })

  it('names RAG in the decision card and says it was not used, and why', () => {
    const { description } = study.items.decision
    expect(description).toMatch(NOT_RAG[lang])
    expect(description).toMatch(WHY[lang])
  })
})
