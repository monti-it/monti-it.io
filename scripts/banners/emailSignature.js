// HTML email signature. Email clients need table layout, inline styles and
// an absolute PNG URL (no SVG): the logo is public/email-logo.png, served at
// https://monti-it.io/email-logo.png once deployed. Colors are for a white
// background: navy text, and the darker amber the résumé PDF uses for text
// on white (#fecb57 is unreadable on white).
import { escapeXml } from './layouts.js'
import { EMAIL, LINKEDIN, NAME, PHONE, PHONE_LINK, SITE } from './identity.js'

const NAVY = '#1b244f'
const MUTED = '#4a5578'
const AMBER_TEXT = '#b45309'
const GOLD = '#fecb57'

export const EMAIL_LOGO_SIZE = 64 // displayed size in px; the PNG is 2x

export const emailSignature = ({ lang, tagline, title, siteUrl }) => {
  const link = (href, label) =>
    `<a href="${href}" style="color:${AMBER_TEXT};text-decoration:none;">${escapeXml(label)}</a>`
  const sep = `<span style="color:${MUTED};">&nbsp;&middot;&nbsp;</span>`
  return `<!-- Email signature (${lang}). Open this file in a browser, select all, copy, and paste it into your email client's signature settings. -->
<table cellpadding="0" cellspacing="0" border="0" style="font-family:Inter,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:1.5;color:${NAVY};">
  <tr>
    <td style="padding-right:14px;vertical-align:top;">
      <a href="${siteUrl}"><img src="https://${SITE}/email-logo.png" width="${EMAIL_LOGO_SIZE}" height="${EMAIL_LOGO_SIZE}" alt="Monti IT" style="display:block;border:0;"></a>
    </td>
    <td style="border-left:3px solid ${GOLD};padding-left:14px;vertical-align:top;">
      <div style="font-size:16px;font-weight:700;color:${NAVY};">${escapeXml(NAME)}</div>
      <div style="color:${MUTED};">${escapeXml(tagline)}</div>
      <div style="color:${NAVY};font-style:italic;padding-bottom:4px;">${escapeXml(title)}</div>
      <div>${link(PHONE_LINK, PHONE)}${sep}${link(`mailto:${EMAIL}`, EMAIL)}${sep}${link(siteUrl, SITE)}${sep}${link(`https://www.${LINKEDIN}/`, 'LinkedIn')}</div>
    </td>
  </tr>
</table>
`
}
