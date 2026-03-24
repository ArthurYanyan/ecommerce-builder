# ecommerce-builder

A [Claude Code Skill](https://docs.anthropic.com/en/docs/claude-code/skills) that builds **production-ready ecommerce websites** from scratch — for any physical product business.

Give it your store name, brand colors, and product categories. It generates a complete, deployable online store with payments, search, and cloud hosting.

## What It Builds

```
Frontend (Next.js 14+ on Vercel)
    │
    │  REST API
    │
Backend (Medusa.js v2 on Railway/Render)
    │
    ├── Stripe + PayPal (payments)
    ├── Meilisearch (product search)
    ├── PostgreSQL (database)
    ├── S3 / Cloudflare R2 (images)
    └── SendGrid (emails)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14+ (App Router), Tailwind CSS, shadcn/ui |
| Backend | Medusa.js v2, PostgreSQL, Redis |
| Payments | Stripe (cards, Apple Pay, Google Pay) + PayPal |
| Search | Meilisearch (faceted filtering, typo-tolerant) |
| Deploy | Vercel (frontend) + Railway/Render (backend) |
| CI/CD | GitHub Actions |

## 6 Modular Steps

| Module | What It Creates |
|--------|----------------|
| 1. Init | Next.js monorepo, Tailwind + shadcn/ui, TypeScript, env config |
| 2. Backend | Medusa v2 server, PostgreSQL, admin dashboard, product API |
| 3. Frontend | Homepage, catalog, product detail, cart, checkout, account pages |
| 4. Payments | Stripe + PayPal, multi-currency, Apple/Google Pay, webhooks |
| 5. Search | Meilisearch, faceted filters, CSV import, inventory management |
| 6. Deploy | Vercel + Railway deployment, SSL, security headers, CI/CD |

Modules 4–6 can run in any order after Module 3.

## Fully Customizable

This skill adapts to **any product type** — not just one vertical. Before building, it asks for:

- Store name & brand colors
- Product categories & custom attributes
- Target markets & currencies

Whether you're selling outdoor gear, coffee beans, electronics, or handmade crafts, the same skill generates a store tailored to your business.

## Install

### From GitHub (this repo)

```bash
claude skill install --from github:ArthurYanyan/ecommerce-builder
```

### From local file

```bash
claude skill install ecommerce-builder.skill
```

## Usage

Once installed, just tell Claude Code what you want to build:

```
> Build me an online store for my coffee roasting business.
  We sell beans, equipment, and gift sets. Customers are in the US and Canada.
```

The skill will:
1. Ask for your store details (name, colors, categories)
2. Walk through each module, generating production-ready code
3. Deploy to Vercel + Railway with CI/CD

You can also jump to a specific module:

```
> Set up Stripe payments for my store (Module 4)
```

## Project Structure

```
ecommerce-builder/
├── SKILL.md              # Main skill definition & execution flow
├── references/
│   ├── module-1-init.md        # Project scaffolding
│   ├── module-2-medusa.md      # Backend setup
│   ├── module-3-frontend.md    # Storefront pages
│   ├── module-4-payments.md    # Stripe + PayPal
│   ├── module-5-search.md      # Meilisearch + filters
│   └── module-6-deploy.md      # Deployment & security
├── scripts/
│   └── seed-sample-data.ts     # Example seed script (outdoor apparel)
├── evals/
│   └── evals.json              # Skill evaluation test cases
└── assets/                     # (reserved for future use)
```

## What Makes This Different

Most ecommerce "skills" on GitHub are either advisory (tell you what to do) or platform-locked (Shopify only). This one:

- **Actually generates code** — full-stack, production-ready
- **Works for any product type** — not locked to one vertical
- **Includes deployment** — not just scaffolding, but CI/CD and security hardening
- **Modular** — use all 6 modules or just the ones you need

## Contributing

Issues and PRs welcome. If you adapt this skill for a new business type and find improvements, please contribute them back.

## License

MIT
