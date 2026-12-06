// Name and contact details shared by the print files, the email signature
// and the one-pager. The phone number is read from resume.json (the source
// of truth the résumé PDF already publishes) rather than copied here, so it
// can't drift. It goes only on documents handed to people (cards, flyers,
// roll-up, one-pager, email signature), not on the social images.
import { readFileSync } from 'node:fs'

const resume = JSON.parse(
  readFileSync(new URL('../../src/data/resume.json', import.meta.url), 'utf-8')
)

export const NAME = 'Christophe Monti'
export const EMAIL = 'hello@monti-it.io'
export const PHONE = resume.contact.phone
export const PHONE_LINK = `tel:${PHONE.replace(/\s/g, '')}`
export const SITE = 'monti-it.io'
export const LINKEDIN = 'linkedin.com/in/christophe-monti'
export const GITHUB = 'github.com/monti-it'

// [label, displayed value, link]
export const CONTACTS = [
  ['TEL', PHONE, PHONE_LINK],
  ['MAIL', EMAIL, `mailto:${EMAIL}`],
  ['WEB', SITE, `https://${SITE}`],
  ['IN', LINKEDIN, `https://www.${LINKEDIN}/`],
  ['GIT', GITHUB, `https://${GITHUB}`]
]
