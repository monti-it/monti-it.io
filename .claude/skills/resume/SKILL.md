---
name: resume
description: Update the résumé/CV from a conversational request (e.g. "I got a new certification, add it", "tighten the Clauger description", "bump my years of experience"). Edits src/data/resume.json (both languages where relevant), updates any site component/translation that mirrors the same fact, and regenerates public/resume-fr.pdf and public/resume-en.pdf. Leaves everything unstaged for review — never commits. With `from <owner/repo>` (read through gh, issues included) or `from <path>` it first reads an application repo (read-only) and proposes an objectives paragraph (what was expected, deduced from the issues) and résumé facts, each with its evidence, displayed by default even for a private repo (with a warning), applied only once confirmed. Use when asked to "update my résumé from this repo", "add Ledgy to my CV", or when asked to "update/add to my résumé", "add a certification/role/skill to my CV", "regenerate the resume PDF", or "sync a résumé change to the site".
---

# Résumé (CV) update

`src/data/resume.json` is the source of truth for the generated PDF
(`npm run resume:pdf` → [scripts/generate-resume-pdf.js](../../../scripts/generate-resume-pdf.js) → `public/resume-fr.pdf` and `public/resume-en.pdf`, one per language,
via [scripts/resume-pdf/document.js](../../../scripts/resume-pdf/document.js) and `@react-pdf/renderer`).

**The site does not read `resume.json`.** [src/pages/Resume.jsx](../../../src/pages/Resume.jsx) embeds
the generated PDF of the page's language directly (path and download name in `translations.js` →
`resume.pdfPath`/`resume.pdfFileName`), but the surrounding site content (the live "Experience" timeline, "Languages"
cards, "Skills" grid, footer contact links, hero tagline) is separately hard-coded in components and
`translations.js`, following the i18n conventions in [CLAUDE.md](../../../CLAUDE.md). These two stores
overlap in subject matter but are **not** kept in sync automatically (a test only flags drift on a few shared facts, see step 3) — this skill's job is to make the
requested edit in `resume.json` and then decide, fact by fact, whether the same information also lives on
the site and needs the same edit there.

## 1. Pin down exactly what changed

Read the request as a diff on real-world facts (new cert, new role, tightened wording, corrected date,
new skill), not as an instruction to touch a specific file. One conversational request can span zero, one,
or several of the areas below.

When the request is `from <owner/repo>` or `from <path>` (an application repo) or `from <file.md>` (a brief), follow
[from-repo.md](from-repo.md) first. The objectives and rows of the brief the user confirms are the request.

## 2. Edit `src/data/resume.json`

Structure (see the file for full examples):

- `name`, `title`, `contact` — language-neutral, top-level.
- `profile.fr` / `profile.en` — the CV summary paragraph, translate both.
- `experience[]` — objects keyed by `key`, with language-neutral `company`/`location`/`environment`
  and per-language `fr`/`en` blocks (`period`, `sector`, `description`, `results`). Only the 3 most
  relevant roles are curated here for the one-page PDF.
- `languages[]` — keyed by `key`, per-language `name`/`level`.
- `skills.categories.<key>` — language-neutral `items` array, per-language `title`.
- `additional.*` — **PDF-only**, per the file's own `additional.note`: `softSkills.fr`/`en` (two
  lists), `education[]` (neutral `year`/`institution`, per-language `title`) and `careerHistory[]`
  (neutral `company`/`location`/`environment`, per-language `period`, `sector`, `role`, `projects`,
  `tasks`; a language block may also carry its own `environment` when the entry's isn't just proper
  nouns, an optional `context` and an optional `objectives`). The PDF renders each entry as: the
  _Projet_ line, the `context` paragraph (what the project is), the _Objectifs_ paragraph (what was
  expected), the _Responsabilités_ list (`tasks`, what I did), then the environment. Translate both
  languages. Nothing here has a site counterpart — never touch site files for these.

### Writing rules (career history)

Recruiters and account managers read the career history to see what I was responsible for and what
the project was. A list of nouns ("Conception/développement des besoins", "Harmonisation des process")
doesn't tell them. So:

- **`context`**: 1–2 sentences on the project itself: what the product or application does, for whom,
  and the team size when known ("MyClauger3E est la plateforme industrielle de Clauger qui valorise les
  données de capteurs, avec un volet DataViz. Elle est développée par une équipe de 20 personnes.").
  Don't repeat the objectives. Leave it out rather than guess: when an entry has no known context, list
  it in the hand-off as a question for the user.
- **`objectives`**: 2–3 sentences, what the client or employer expected (unchanged).
- **`tasks`** (rendered as _Responsabilités_ / _Responsibilities_): one complete sentence per
  responsibility, ending with a period. French in the first person, passé composé or imparfait ("J'ai
  mis en place l'intégration et le déploiement continus sous Azure DevOps.", "J'étais le référent
  technique de la solution."); English verb-first in the past tense, without "I" ("Set up continuous
  integration and deployment under Azure DevOps."). Say what I did and how, with the technical detail
  that makes it concrete; vary the verbs. Lead with the responsibilities that carry weight (leading a
  team, technical lead, architecture), then the rest.
- **No new facts.** Rewording turns an existing fact into a sentence; it never adds a team size, a
  result, a technology or a responsibility that isn't already in the file, the site or the user's
  words. Don't inflate ("encadré" only for real line or technical leadership, "piloté" only for a part
  of the team I actually led).
- Apply the same rules to the `experience[].description` paragraphs on page 1, which are already
  prose.

Every `fr` block needs an `en` block with the same keys and list lengths: `npm run test` fails
otherwise (`scripts/resume-pdf/document.test.js`), and it also fails if the English PDF would render a
French-only string.

Keep the language-neutral/per-language split exactly as-is (this was deliberately deduped in #43 — don't
reintroduce duplicated proper nouns into both `fr` and `en`).

## 3. Check whether the site mirrors the same fact — and if so, update it too

The site's résumé-adjacent content is **independently curated**, not a superset or subset of
`resume.json` — do not assume every entry has a counterpart. Check each area the edit touches:

| `resume.json` area             | Site counterpart                                                                                                                                                                                                   | Notes                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contact.email` / social links | [src/data/contact.js](../../../src/data/contact.js) `CONTACT_EMAIL` (used by Header, Navbar and Footer) + [src/components/Footer.jsx](../../../src/components/Footer.jsx) social hrefs                             | email **checked by `resume.test.js`**; social links are not                                                                                                                                                                                                                                                                         |
| `profile.fr`/`en`              | `translations.js` → `header.lead`                                                                                                                                                                                  | **not a direct mirror** — the hero lead is site-voice marketing copy, not the CV summary; only touch it if the request is clearly about both                                                                                                                                                                                        |
| `experience[]` entry           | [src/components/Experience.jsx](../../../src/components/Experience.jsx)'s `experienceMeta` (company/location/project/tech) + `translations.js` → `experience.items.<key>` (period/sector/description/achievements) | site has 5 curated roles, `resume.json` has 3 — both use the same `key` (`clauger`, `deeplink`, `sncf`), not array position; a role may exist in only one place. `period` and `sector` of shared roles are **checked by `resume.test.js`** (hyphen vs en dash ignored); descriptions/achievements are worded differently on purpose |
| `languages[]` entry            | [src/components/Languages.jsx](../../../src/components/Languages.jsx)'s `languageMeta` + `translations.js` → `languages.items.<key>`                                                                               | 1:1 by `key` (`french`, `english`); `name` and `level` **checked by `resume.test.js`**                                                                                                                                                                                                                                              |
| `skills.categories.<key>`      | [src/components/Skills.jsx](../../../src/components/Skills.jsx)'s `skillCategories` + `translations.js` → `competences.categories.<key>`                                                                           | category keys overlap (`backend`, `frontend`, `database`, `devops`, `architecture`) but the site has more categories (`tools`, `securite`) and longer item lists than the trimmed PDF version — adding a skill on one side doesn't imply adding it on the other unless the request says so                                          |
| `additional.*`                 | none                                                                                                                                                                                                               | PDF-only, skip                                                                                                                                                                                                                                                                                                                      |

[src/data/resume.test.js](../../../src/data/resume.test.js) (`npm run test`, runs in CI) fails when a fact
marked **checked** above differs between the two stores, in either language. Entries on one side only are
skipped. Everything else in the table is still synced by hand. Keep `resume.json` imported only by that test
and the PDF script: a site import would bundle it, phone number included, into the public JS.

When editing translations, update **both** `fr` and `en` entries in `translations.js` and follow the
existing conventions: proper nouns (company, tech, project names) stay local to the component, translated
prose (descriptions, achievements, titles) goes in `translations.js`.

## 4. Regenerate the PDFs

```bash
npm run resume:pdf
```

Regenerates both `public/resume-fr.pdf` and `public/resume-en.pdf` from the updated `resume.json`
(always both, even for a one-language wording fix). If the edit added a non-trivial amount of text (a new
role, a long achievement), spot-check that, in **both** PDFs, the first page still holds everything up
to the career history and nothing overflows (English often runs longer):

```bash
pdftoppm -jpeg -r 100 public/resume-fr.pdf /tmp/resume-check-fr
pdftoppm -jpeg -r 100 public/resume-en.pdf /tmp/resume-check-en
```

Read the resulting `/tmp/resume-check-*.jpg` with the Read tool. Skip this check for small wording tweaks.

## 5. Lint and test

```bash
npm run lint
npm run test
```

Always run both: lint also runs Prettier's `format:check`, which covers `resume.json` and
`translations.js`, and `npm run test` runs the drift check from step 3 (a failure names the field on
both sides).

## 6. Hand off

Leave every change in the working tree, unstaged, for the user to review and commit themselves — **never
`git add`, commit, or push**. Summarize in your final message which files changed and why, calling out
explicitly any area from the table above you deliberately left untouched (e.g. "site Experience section
has no Addactis entry, so I only updated resume.json").
