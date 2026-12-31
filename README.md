# QNOTQ Lab

Personal technical laboratory and publishing site by forest1040.

> **QNOTQ Lab** — Not Only Quantum.
> Notes, experiments, books, essays, and questionable ideas.

https://forest1040.github.io/

## Stack

Astro + TypeScript + Markdown/MDX (Content Collections) → GitHub Actions → GitHub Pages.
No backend, no database, no CMS: **Markdown → Git → GitHub → Astro build → Pages**.

## Development

```sh
npm install
npm run dev      # http://localhost:4321
npm run check    # type / content schema check
npm run build    # → dist/
```

## Adding content

Put a Markdown (or MDX) file in one of:

| Directory              | URL               | `type`                          |
| ---------------------- | ----------------- | ------------------------------- |
| `src/content/books/`   | `/books/<file>/`  | `book` (+ e.g. `lab`)           |
| `src/content/works/`   | `/works/<file>/`  | `lab` / `note` / `guide` / `slides` |
| `src/content/essays/`  | `/essays/<file>/` | `essay`                         |
| `src/content/toys/`    | `/toys/<file>/`   | `toy`                           |

```yaml
---
title: "量子情報処理を数学的構造で読む"
description: >
  探索・測定から誤り訂正と符号変換まで
type: "note"            # or a list: ["lab", "book"]
published: 2026-12-04
updated: 2026-12-05     # optional
status: "beta"          # idea | experimental | beta | stable | archived
featured: true          # show on the top page
draft: false            # true = dev only, excluded from build
tags: [quantum, mathematics, qec]
language: "ja"          # ja | en
author: "Toshio Mori / forest1040"   # default
github: "https://github.com/forest1040/..."   # optional
pdf: "/files/xxx.pdf"   # optional (put the file in public/files/)
url: "https://..."      # optional external site
x: "https://x.com/..."  # optional: original X post (QNOTQ Lab = 原本, X = 配信経路)
---
```

The schema lives in `src/content.config.ts`; `npm run check` fails on invalid frontmatter.
Each entry automatically gets a page, an OG/X card image (`/og/<section>/<file>.png`), an RSS item, a sitemap entry, and JSON-LD.

## Research data

`/about/research/` is rendered from `src/data/researchmap.json`, a snapshot of https://researchmap.jp/forest1040.
Refresh it with `npm run researchmap` and commit the result. Sources researchmap lacks can be added in `LINK_OVERRIDES` in `scripts/researchmap.mjs`.

## Syncing book PDFs

`public/files/books/quantum_math_structures.pdf` is copied from the local `quantum-math-structures` build.
After rebuilding the PDF, run `npm run sync:qms` (override the source path with `QMS_PDF_PATH=/path/to/quantum_math_structures.pdf` or `--src <path>`, and changelog with `QMS_CHANGELOG_PATH`) to copy the updated PDF and refresh page count, file size, `updated:`, and the changelog section in `src/content/books/quantum-math-structures.md`, then commit and push.

## Generated metadata

- `/rss.xml` — Works + Essays + Toys
- `/sitemap-index.xml`, `/robots.txt`
- `/og/*.png` — Open Graph / X Card images, rendered at build time with satori + resvg (Noto Sans JP)
- canonical / Open Graph / Twitter Card / JSON-LD in every page head

## Deployment

`.github/workflows/deploy.yml` builds and deploys on every push to `main`.
Repository settings → Pages → Source: **GitHub Actions**.

Analytics (optional): set the repository variable `PUBLIC_CF_BEACON_TOKEN` to a Cloudflare Web Analytics token. Unset = no analytics.

## Layout

```
public/          logo/, images/, files/ (PDFs; slides in files/slides/), favicon.svg
src/components/  Header, Footer, WorkCard, Tag, StatusBadge, Seo, toys/
src/content/     books/, works/, essays/, toys/
src/layouts/     BaseLayout, EntryLayout, SectionIndex
src/lib/         site.ts (site constants), content.ts (queries), og.ts (OG renderer)
src/pages/       index, works/, essays/, toys/, about/, 404, rss.xml, robots.txt, og/
ref/             design brief (01.md) and QNOTQ Design Book
```
