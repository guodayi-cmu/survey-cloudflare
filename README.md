# College Students' Love Life Survey

**English** | [简体中文](README.zh-CN.md)

An anonymous, privacy-first questionnaire system built for a university social-practice course, together with the research report and analysis code it produced. It runs entirely on Cloudflare Pages, Pages Functions and D1.

**Live survey:** <https://surveycmu.66110721.xyz>

![System architecture](figures/fig01_architecture.png)

## Why build our own

The questionnaire asks about gender identity, sexual orientation, relationship history and emotional stress. Commercial survey platforms would have been faster, but they would also hold that data under terms we could not inspect. We built a small system instead, so that every privacy decision (what is collected, how it is stored, who can export it) is visible in this repository.

## Research report

**[Love Life and Public Intimacy Boundaries Among College Students](社会实践报告.md)** (in Chinese)

A mixed-channel survey covering 95 valid responses from this system plus an independent shared dataset of 226 responses. The two datasets are analysed separately and never pooled. The report includes the abstract, methodology, statistical results, figures and a de-identified copy of the core R analysis code.

## Interface

The frontend has been redesigned as an immersive, Monet-inspired landing experience with layered artwork, subtle parallax and pollen motion. The questionnaire itself uses a calm editorial layout for readability. Responsive layouts cover small phones, phones, tablet portrait, phone landscape, laptops and desktop screens. The interface respects reduced-motion preferences.

API requests use the same origin on Cloudflare Pages and local development. Static preview hosts fall back to the configured live survey API, and the submission endpoint includes CORS support for preview deployments.

## Features

| Feature | Details |
|---|---|
| **Six languages** | Simplified Chinese, Traditional Chinese (Taiwan), Traditional Chinese (Hong Kong), English, Japanese, Korean |
| **Anonymous by design** | No name, student ID, phone number, national ID or other direct identifiers |
| **Age gate** | Respondents under 18 are stopped before the questionnaire |
| **Inclusive gender options** | 158 gender identity options in 10 searchable groups |
| **Country/region picker** | Shown automatically when the respondent is not a mainland China resident |
| **Cross-border consent** | Separate consent for storing and processing data outside mainland China (PIPL Art. 39) |
| **Paper questionnaire** | Print a blank A4 form to mail in, or encrypt answers in the browser and mail the ciphertext |
| **End-to-end encryption** | `paper-encrypt.html` encrypts with AES-256-GCM locally; the server never sees plaintext |
| **CSV export** | Token-protected endpoint, UTF-8 with BOM so Excel opens it correctly |
| **Minimal device metadata** | Platform, screen size, time zone and network type only; IP addresses are never stored in plaintext |

## Privacy

- **No AI touches the data.** Responses are never sent to or processed by any AI service.
- **No plaintext IP addresses.** The server stores only a SHA-256 digest of the IP combined with the current date, and uses it for one purpose: blocking duplicate submissions on the same day. The digest cannot be reversed, and because the date changes daily, records from different days cannot be linked to each other. Stored request headers contain no IP fields.
- **Open-ended answers** should not include anything that identifies you.
- **Purpose limitation.** Data is used only for statistical analysis in this course assignment.
- **Infrastructure.** Cloudflare's security and privacy programmes are independently audited against ISO 27001, ISO 27701, ISO 27018 and SOC 2 Type II, among others.

## Project structure

```text
survey-cloudflare/
├── public/                      # Static frontend served by Pages
│   ├── index.html               # Online questionnaire
│   ├── paper.html               # Printable blank A4 questionnaire
│   ├── paper-encrypt.html       # Paper questionnaire with in-browser AES-256-GCM encryption
│   ├── paper-decode.html        # Decryption demo for encrypted paper responses
│   ├── immersive.css / .js       # Layered landing, parallax and pollen motion
│   ├── styles.css                # Questionnaire and modal design system
│   ├── js/i18n.js               # Zero-dependency i18n engine
│   └── locales/                 # zh-CN, zh-TW, zh-HK, en, ja, ko
├── functions/api/               # Pages Functions (backend)
│   ├── submit.js                # Submission endpoint
│   └── export.csv.js            # Token-protected CSV export
├── migrations/                  # D1 schema migrations (0001–0005)
├── analysis/                    # R scripts for statistics and figures
│   ├── 00_setup.R               # Shared setup: data loading, fonts, palette, theme
│   ├── 01_stats.R               # Statistical tests
│   ├── 02_figures_main.R        # Main figures
│   ├── 03_figures_advanced.R    # Correlation heatmap, MCA biplot, word cloud
│   └── analysis_public.R        # De-identified core analysis (as in the report appendix)
├── figures/                     # Figures used in the report
├── 社会实践报告.md               # Research report (Chinese)
└── wrangler.toml                # Cloudflare configuration
```

## Getting started

**Prerequisites:** Node.js 22+ and a Cloudflare account.

1. Install dependencies

   ```bash
   npm install
   ```

2. Log in to Cloudflare

   ```bash
   npx wrangler login
   ```

3. Create the D1 database, then copy the printed `database_id` into `wrangler.toml`

   ```bash
   npx wrangler d1 create survey-db
   ```

4. Apply the migrations

   ```bash
   npx wrangler d1 migrations apply survey-db --remote
   ```

5. Set the export token (use a long random string)

   ```bash
   npx wrangler pages secret put EXPORT_TOKEN
   ```

6. Deploy

   ```bash
   npx wrangler pages deploy public --project-name survey-cloudflare
   ```

   You can also connect this repository in the Cloudflare dashboard for automatic deployments.

### Local development

```bash
npx wrangler d1 migrations apply survey-db --local
npm run dev
```

## Exporting data

Open the following URL in a browser:

```text
https://<your-domain>/api/export.csv?token=<EXPORT_TOKEN>
```

The token travels in the query string, so it can end up in browser history and proxy logs. Don't share the link, and rotate the token after the survey closes.

## Tech stack

| Component | Role |
|---|---|
| Cloudflare Pages | Static hosting |
| Pages Functions | Serverless API |
| D1 | Serverless SQLite database |
| Turnstile | Bot protection (can be enabled as needed) |
| R | Statistical analysis and figures |
