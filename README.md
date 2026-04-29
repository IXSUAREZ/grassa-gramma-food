# Grassa Gramma Food

Duolingo-style Grassa Gramma menu trainer for new servers.

## Requirements

- Node.js 20+ (recommended: current Active LTS)
- npm 10+

## Install

```bash
npm ci
```

## Local Development

Start Vite dev server:

```bash
npm run dev
```

Create production build:

```bash
npm run build
```

Preview production build locally:

```bash
npm run preview
```

Run tests:

```bash
npm run test:run
```

## Data Pipeline (Scrape + Build + Validate)

Run all scraping/build steps in order:

```bash
npm run scrape:all
```

Or run individual steps:

```bash
npm run scrape:site
npm run scrape:pdf
npm run scrape:toast
npm run data:build
npm run data:validate
```

## Deployment

This app is currently intended for a standalone deployment URL rather than the account-level GitHub Pages custom domain.

- Current live URL: `https://dist-mak2frhnb-diegoasuarez02-3007s-projects.vercel.app`
- Build command: `npm run build`
- Build output: `dist`

The Vite base path is `/` so the built app works from a normal root deployment.

## Source Assumptions And Permissions

- Scrapers read from:
  - Grassa Gramma public site content
  - Grassa Gramma PDF/menu assets
  - Toast web ordering pages
- Assume all scraped sources are either public or explicitly authorized for internal training use.
- Do not scrape protected/private endpoints without account owner permission.
- Review and respect source terms of service before running recurring scrape jobs.

## Notes For Maintainers

- `public/404.html` is included for GitHub Pages SPA route fallback.
- If the GitHub repo name changes, update the Vite `base` path and expected Pages URL accordingly.
