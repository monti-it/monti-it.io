// One-page A4 PDF presentation ("plaquette") for agencies, recruiters and
// clients, rendered with @react-pdf/renderer like the résumé. Light page for
// print and email; same palette rules as scripts/resume-pdf/document.js.
// All copy comes from translations.js, the logo is a PNG rendered by resvg.
import React from 'react'
import {
  Document,
  Font,
  Image,
  Link,
  Page,
  StyleSheet,
  Text,
  View
} from '@react-pdf/renderer'
import { EMAIL, LINKEDIN, NAME, PHONE, PHONE_LINK, SITE } from './identity.js'

const e = React.createElement

// No automatic hyphenation: it splits French words at odd places
Font.registerHyphenationCallback((word) => [word])

const NAVY = '#0f1829'
const NAVY_SOFT = '#1b244f'
const AMBER = '#fecb57'
const AMBER_TEXT = '#b45309'
const HEADER_MUTED = '#c9d1ea'
const TEXT = '#161b2e'
const MUTED = '#4a5578'
const RULE = '#c7cde0'
const CARD = '#f1f3f9'

const PAD_X = 44

const styles = StyleSheet.create({
  page: {
    paddingBottom: 40,
    fontSize: 9.5,
    fontFamily: 'Helvetica',
    color: TEXT
  },
  band: {
    backgroundColor: NAVY,
    borderBottomWidth: 3,
    borderBottomColor: AMBER,
    paddingVertical: 22,
    paddingHorizontal: PAD_X,
    flexDirection: 'row',
    alignItems: 'center'
  },
  logo: { width: 52, height: 52, marginRight: 16 },
  name: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: '#ffffff' },
  tagline: { fontSize: 10.5, color: AMBER, marginTop: 2 },
  contactRow: { flexDirection: 'row', gap: 12, marginTop: 5 },
  contact: { fontSize: 8.5, color: HEADER_MUTED, textDecoration: 'none' },
  body: { paddingHorizontal: PAD_X },
  title: {
    fontSize: 21,
    fontFamily: 'Helvetica-Bold',
    color: NAVY_SOFT,
    marginTop: 22
  },
  lead: { fontSize: 10.5, lineHeight: 1.5, marginTop: 8, color: TEXT },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: NAVY_SOFT,
    borderBottomWidth: 1,
    borderBottomColor: RULE,
    paddingBottom: 3,
    marginTop: 18,
    marginBottom: 9
  },
  pillars: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pillar: {
    width: '48.8%',
    backgroundColor: CARD,
    borderLeftWidth: 3,
    borderLeftColor: AMBER,
    padding: 9
  },
  pillarTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10.5,
    marginBottom: 2
  },
  muted: { color: MUTED },
  skills: { flexDirection: 'row', flexWrap: 'wrap' },
  skill: {
    width: '50%',
    flexDirection: 'row',
    marginBottom: 4,
    paddingRight: 10
  },
  bullet: { width: 9, color: AMBER_TEXT },
  bold: { fontFamily: 'Helvetica-Bold' },
  quoteBox: {
    borderLeftWidth: 3,
    borderLeftColor: AMBER,
    paddingLeft: 12,
    marginTop: 2
  },
  quoteTitle: { fontSize: 13, fontFamily: 'Helvetica-Bold', color: NAVY_SOFT },
  quoteText: { fontSize: 9.5, lineHeight: 1.45, marginTop: 4 },
  footer: {
    position: 'absolute',
    bottom: 22,
    left: PAD_X,
    right: PAD_X,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: RULE,
    paddingTop: 6,
    fontSize: 8.5,
    color: MUTED
  },
  footerLink: { color: AMBER_TEXT, textDecoration: 'none' }
})

const contactLink = (href, label) =>
  e(Link, { key: label, src: href, style: styles.contact }, label)

export const buildOnePager = ({ t, logo, siteUrl }) =>
  e(
    Document,
    { title: `${NAME} · ${t.header.title}`, author: NAME },
    e(
      Page,
      { size: 'A4', style: styles.page },
      e(
        View,
        { style: styles.band },
        e(Image, { style: styles.logo, src: { data: logo, format: 'png' } }),
        e(
          View,
          { style: { flex: 1 } },
          e(Text, { style: styles.name }, NAME),
          e(Text, { style: styles.tagline }, t.header.eyebrow),
          e(
            View,
            { style: styles.contactRow },
            contactLink(PHONE_LINK, PHONE),
            contactLink(`mailto:${EMAIL}`, EMAIL),
            contactLink(siteUrl, SITE),
            contactLink(`https://www.${LINKEDIN}/`, LINKEDIN)
          )
        )
      ),
      e(
        View,
        { style: styles.body },
        e(Text, { style: styles.title }, t.header.title),
        e(Text, { style: styles.lead }, t.header.lead),
        e(Text, { style: styles.sectionTitle }, t.expertise.title),
        e(
          View,
          { style: styles.pillars },
          Object.entries(t.expertise.pillars).map(([key, p]) =>
            e(
              View,
              { key, style: styles.pillar, wrap: false },
              e(Text, { style: styles.pillarTitle }, p.title),
              e(Text, { style: styles.muted }, p.pitch)
            )
          )
        ),
        e(Text, { style: styles.sectionTitle }, t.expertise.eyebrow),
        e(
          View,
          { style: styles.skills },
          Object.entries(t.expertise.items).map(([key, item]) =>
            e(
              View,
              { key, style: styles.skill },
              e(Text, { style: styles.bullet }, '•'),
              e(
                Text,
                { style: { flex: 1 } },
                e(Text, { style: styles.bold }, item.title),
                e(Text, { style: styles.muted }, ` · ${item.description}`)
              )
            )
          )
        ),
        e(Text, { style: styles.sectionTitle }, t.quote.eyebrow),
        e(
          View,
          { style: styles.quoteBox },
          e(Text, { style: styles.quoteTitle }, t.quote.title),
          e(Text, { style: styles.quoteText }, t.quote.text),
          e(Text, { style: [styles.muted, { marginTop: 3 }] }, t.quote.author)
        )
      ),
      e(
        View,
        { style: styles.footer, fixed: true },
        e(Text, null, t.header.panelAuthor),
        e(Link, { src: siteUrl, style: styles.footerLink }, SITE)
      )
    )
  )
