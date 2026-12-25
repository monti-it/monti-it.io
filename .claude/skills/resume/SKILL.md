---
name: resume
description: Update the résumé/CV from a conversational request (e.g. "I got a new certification, add it", "tighten the Clauger description", "bump my years of experience"). Edits src/data/resume.json (both languages where relevant), updates any site component/translation that mirrors the same fact, and regenerates public/resume-fr.pdf and public/resume-en.pdf. Leaves everything unstaged for review — never commits. With `from <owner/repo>` (read through gh, issues included) or `from <path>` it first reads an application repo (read-only) and proposes the project context and résumé facts, each with its evidence, displayed by default even for a private repo (with a warning), applied only once confirmed. Use when asked to "update my résumé from this repo", "add Ledgy to my CV", or when asked to "update/add to my résumé", "add a certification/role/skill to my CV", "regenerate the resume PDF", or "sync a résumé change to the site".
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
[from-repo.md](from-repo.md) first. The context and rows of the brief the user confirms are the request.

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
  nouns, and an optional `context`). The PDF renders each entry as: the _Projet_ line, the `context`
  paragraph (what the project is), the _Responsabilités_ list (`tasks`, what I did), then the
  environment. An optional language-neutral `secondarySkills` array holds the tools the 10-tool
  `environment` leaves out (IDEs, OS, generic web tech, test and build tools): the PDF never prints
  it, it's the memory of what the role really used, to draw on when rewording `context`/`tasks` or
  for the site; a tool never sits in both lists. When a tool leaves `environment`, move it there
  rather than deleting it (except a tool the user says they never used). Likewise an optional per-language
  `notes` array keeps facts the short printed lines leave out (features, constraints, figures, old
  objectives): never printed, same number of lines in `fr` and `en`; when a fact leaves `context` or
  `tasks`, move it there rather than deleting it. Draw on both when rewording, still under _No new
  facts_. An entry for the user's own solo project carries `"solo": true` (language-neutral)
  and its `projects` line shows no team size (never "1 pers."); every other entry ends its
  `projects` line with one ("- N pers." / "- N people"), which `resume.test.js` checks. There is no objectives field: a constraint that shaped the project goes in the
  `context` or in the responsibility that met it. Translate both
  languages. Nothing here has a site counterpart — never touch site files for these.

### PDF structure: CV, then dossier de compétences

One PDF holds two documents. Page 1 is the CV (profile, skills, notable experience, Formation /
Langues) and must hold all of it: that is the only length limit. Page 2 onwards is the _Dossier de
compétences_ / _Skills dossier_, in this order:

1. _Rôles de Tech Lead_ / _Tech Lead roles_: `additional.dossier.techLead`
   (`fr`/`en` lists), one line per role (team lead, technical référent, part of a team led).
2. _Usage de l'IA_ / _AI usage_: `additional.dossier.aiUsage`, one line per use (agents, LLM, MCP,
   guardrails, assistants).
3. The missions (`careerHistory`).

Both lists are written by hand from facts already in the career history, never generated from it:
a new fact about team leadership or AI use updates its career history entry **and** the matching
line of these two sections. No new fact goes in them that the user did not confirm.

### Writing rules (career history)

Recruiters and account managers skim the career history in seconds: they want what the project was
and what I was responsible for, in lines they can scan. Vague nouns ("Conception/développement des
besoins") don't tell them; neither do long first-person sentences, which pushed the PDF to 7 pages.
So each entry is short and concrete (`resume.test.js` checks the limits):

- **`projects`** (the _Projet_ line): the project's name and team size only ("ATLAS - 14 pers."),
  never a description, which belongs in the `context`. An entry with no `context` may keep a short
  description there. Several projects are separated by ";" (the label then turns plural).
- **`context`**: one sentence on the project itself, up to 3 printed lines for every entry (320
  characters at most, which `resume.test.js` checks; check the line count in the PDF's extracted
  text). The one accepted exception is Deeplink's French context, at 4 lines: leave it as it is. These
  counts assume words wrap whole: `scripts/resume-pdf/document.js` turns automatic hyphenation off,
  so turning it back on means counting every context's lines again. Don't repeat the project's name (unless the entry has several projects, so each is told apart). Build it from
  the user's answers to four questions, tailored to the project (with `from <repo>`, the repo gives a
  draft that the answers complete): **what** the product does in business
  terms, **for whom** (its users and clients), its **scale** (sites, users, volumes) and its
  **stakes** (what made it critical or hard). Ask them, show the French and English sentence, and
  apply it only after the user's yes. No number, user or client the user didn't give: a number they
  aren't sure of is left out, not approximated, and a client is named only if it publishes the
  relationship itself. The team size is already on the _Projet_ line: don't repeat it. Leave it out
  rather than guess: when an entry has no known context, list it in the hand-off as a question for
  the user. In French, put a non-breaking space (U+00A0) before ":" and ";" so they never start a
  line.
- **`tasks`** (rendered as _Responsabilités_ / _Responsibilities_): at most 8 lines (the dossier is where
  recruiters read a mission in detail; page 1 doesn't use them), each on one printed
  line (95 characters at most, which `resume.test.js` checks; a line full of capitals or acronyms
  can still wrap below that, so check the PDF), the weightiest
  first (leading a team, technical lead, architecture). French as an action noun ("Encadrement de 5
  développeurs : répartition, affectation et suivi des tâches"), English verb-first in the past tense
  ("Led 5 developers: distributing, assigning and tracking tasks"); no "J'ai" / "I", no final period.
  One concrete detail per line (the technology, the scope); merge related facts rather than adding a
  line, and drop generic ones ("développement des nouvelles fonctionnalités"). A mission of a month or two whose
  only responsibility would restate the _Projet_ line has no `tasks` at all (`[]`): the _Projet_ line
  says it.
- **`environment`**: at most 10 tools, the ones a recruiter searches for: platform, frameworks,
  database, CI/CD and hosting, plus what serves the positioning (security, AI) and the practices #174
  put there (TDD, CQRS). A version only on the main platform (".Net 10", "Angular 19"). Drop IDEs,
  OS, package managers and generic web tech (HTML5, CSS3, Git, NuGet, Windows).
- **No new facts.** Rewording shortens or merges existing facts; it never adds a team size, a
  result, a technology or a responsibility that isn't already in the file, the site or the user's
  words. Don't inflate ("encadré" only for real line or technical leadership, "piloté" only for a part
  of the team I actually led).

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
role, a long achievement), spot-check that, in **both** PDFs, the first page still holds the whole CV (it ends with
Formation / Langues: `pdftotext -f 1 -l 1`) and nothing overflows (English often runs longer):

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
