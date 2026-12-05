# Anonymous Multilingual Survey System

A self-contained survey application built with Cloudflare Pages, Pages Functions, D1, and vanilla JavaScript. It supports six interface languages, three response workflows, and privacy-conscious data collection without third-party form services.

[简体中文](README.zh-CN.md) | [English](README.en.md)

## Features

- **Six locales:** Simplified Chinese, Traditional Chinese (Taiwan), Traditional Chinese (Hong Kong), English, Japanese, and Korean.
- **Three response workflows:** online submission, printable paper forms, and browser-side encrypted paper forms.
- **Paper workbench:** digital answering with local draft recovery, scroll-aware section navigation, responsive mobile layout, and black-and-white A4 printing.
- **Inclusive questions:** 158 searchable gender-identity options across 10 groups, with localized labels and English parallel wording.
- **Consent and age screening:** explicit consent, separate cross-border consent, and an adult-only gate.
- **Privacy controls:** no name, student ID, phone number, government ID, or social account fields; IP addresses are stored only as daily-salted SHA-256 digests for duplicate-submission prevention.
- **Optional human verification:** Turnstile integration can be enabled through environment variables.
- **Protected CSV export:** token-authenticated export with UTF-8 BOM for spreadsheet compatibility.

## Architecture

```text
Browser
  ├─ Online form ──────────────┐
  ├─ Paper workbench ── print  │
  └─ Encrypted paper form      │
                               ▼
                   Cloudflare Pages / Functions
                               │
                               ▼
                       D1 (SQLite at the edge)
                               │
                     Token-protected CSV export
```

The browser handles all translation and, for encrypted paper responses, all encryption. Cloudflare Pages serves static assets, Pages Functions validates submissions, and D1 stores responses.

## Project layout

```text
.
├── public/
│   ├── index.html                  # Online questionnaire
│   ├── paper.html                  # Paper workbench and A4 form
│   ├── paper-encrypt.html          # Browser-side AES-256-GCM encryption
│   ├── paper-decode.html           # Local decryption utility
│   ├── paper-editor.js             # Draft persistence, navigation, printing
│   ├── immersive.css / .js         # Responsive landing-page effects
│   ├── styles.css                  # Form and modal styles
│   ├── js/i18n.js                  # Zero-dependency i18n engine
│   ├── locales/                    # zh-CN, zh-TW, zh-HK, en, ja, ko
│   └── licenses/                   # Bundled font licenses
├── functions/api/
│   ├── submit.js                   # Validated submission endpoint
│   └── export.csv.js               # Token-protected CSV export
├── migrations/                     # D1 schema migrations
├── analysis/                       # R analysis and plotting scripts
├── figures/                        # Report figures
├── 社会实践报告.md                  # Accompanying practice report (Chinese)
└── wrangler.toml                   # Cloudflare configuration template
```

## Quick start

Requirements: Node.js 22 or later and a Cloudflare account.

### 1. Install dependencies

```bash
npm install
```

### 2. Configure deployment-specific values

This public release contains placeholders rather than a live deployment identity. Before deploying, replace the following in all six `public/locales/*.json` files and the matching static fallbacks in `public/*.html`:

| Placeholder | Value |
|---|---|
| `{CONTACT_EMAIL}` | Survey contact address |
| `{MAILING_ADDRESS}` | Postal address for paper responses |
| `{ORGANIZATION}` | Organization name |
| `{MAILING_POSTCODE}` | Postal code |
| `{SURVEY_URL}` / `{SURVEY_HOST}` | Optional links used in documentation |

Update `wrangler.toml` with your own D1 `database_id`. Never commit credentials, access tokens, live database IDs, or personal contact details.

The online questionnaire uses a same-origin API by default. If the API is hosted separately, configure `window.SURVEY_API_BASE` in `public/index.html`.

### 3. Create and migrate the database

```bash
npx wrangler login
npx wrangler d1 create survey-db
```

Copy the returned database ID into `wrangler.toml`, then apply the schema:

```bash
npx wrangler d1 migrations apply survey-db --remote
```

### 4. Configure secrets

```bash
npx wrangler pages secret put EXPORT_TOKEN
```

Use a long random value. Optional Turnstile variables are `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`; human verification is disabled when they are absent.

### 5. Run locally

```bash
npx wrangler d1 migrations apply survey-db --local
npm run dev
```

### 6. Deploy

```bash
npm run deploy
```

Or connect the repository to Cloudflare Pages and select `public/` as the build output directory.

## Data export

```text
https://<your-domain>/api/export.csv?token=<EXPORT_TOKEN>
```

The token is sent in the query string and may appear in browser history or proxy logs. Do not share authenticated export links, and rotate the token when the survey closes.

## Privacy notes

- Questionnaire answers are not processed by AI services.
- The server stores only a SHA-256 digest of `IP + date`, used to limit duplicate submissions on the same day. Plaintext IP addresses are not stored.
- Open-ended responses must not contain identifying information.
- Respondents can skip sensitive questions or choose “Prefer not to say”.
- Cloudflare processes infrastructure metadata; deployers remain responsible for configuring an appropriate data jurisdiction and publishing accurate consent text for their own use.
- The paper workbench keeps drafts in browser local storage and does not upload them.

## Analysis scripts

The `analysis/` directory contains the R workflow used for the accompanying report. Raw response files are intentionally not included. Set `SURVEY_PROJECT_ROOT` to the directory containing your local data and output folders:

```bash
SURVEY_PROJECT_ROOT=/path/to/project Rscript analysis/01_stats.R
```

See `analysis/analysis_public.R` for a compact, path-independent reproduction of the report's core calculations.

## Technology

| Component | Purpose |
|---|---|
| Cloudflare Pages | Static hosting |
| Pages Functions | Serverless API endpoints |
| D1 | Serverless SQLite database |
| Turnstile | Optional human verification |
| Vanilla JavaScript | Frontend and local encryption |
| R | Statistical analysis and figures |

## License

No license file is currently included. Add an appropriate license before redistributing or reusing the code beyond the terms you intend to grant.
