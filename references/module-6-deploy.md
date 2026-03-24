# Module 6: Deployment & Security

Complete guide for deploying {{STORE_NAME}} (Next.js 14+ frontend on Vercel, Medusa.js v2 backend on Railway/Render, PostgreSQL, Meilisearch, S3/R2 storage).

---

## 1. Vercel Deployment (Frontend)

### Connect and Configure GitHub Repository

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub
2. Click "Add New..." → "Project"
3. Select your GitHub repository containing the Next.js storefront
4. Configure project settings:
   - **Framework Preset**: Next.js
   - **Root Directory**: `storefront`
   - **Build Command**: `npm run build`
   - **Output Directory**: `.next`
   - **Install Command**: `npm install`

### Environment Variables

In Vercel dashboard → Project Settings → Environment Variables, add:

```
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_STRIPE_KEY=pk_live_...
NEXT_PUBLIC_MEILISEARCH_HOST=https://meilisearch.yourdomain.com
NEXT_PUBLIC_MEILISEARCH_KEY=<search-only-key>
```

### Production `next.config.js` Settings

```javascript
// next.config.js
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

module.exports = withBundleAnalyzer({
  reactStrictMode: true,
  swcMinify: true,

  images: {
    domains: ['yourbucket.s3.amazonaws.com', 'yourbucket.r2.cloudflarestorage.com', 'cdn.yourdomain.com'],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
  },

  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-XSS-Protection', value: '1; mode=block' },
      ],
    },
  ],

  redirects: async () => [
    { source: '/old-product/:slug', destination: '/products/:slug', permanent: true },
  ],

  experimental: {
    optimizePackageImports: ['@medusajs/medusa-react'],
  },
});
```

### Enable Analytics & Speed Insights

In Vercel dashboard, enable:
- **Web Analytics** (automatic page load tracking)
- **Speed Insights** (Core Web Vitals monitoring)

### Custom Domain & Preview Deployments

1. Go to Project Settings → Domains
2. Add custom domain (e.g., `storefront.yourdomain.com`)
3. Update DNS records per Vercel instructions
4. Enable "Automatic Git Integration" for PR previews

### Geolocation & Currency Detection (Edge Function)

Create `vercel/functions/geolocation.js`:

```javascript
// vercel/functions/geolocation.js
// Detect user's currency based on geography via Vercel Edge Functions

export default function handler(request) {
  const country = request.headers.get('cloudflare-ipcountry') || 'US';

  const currencyMap = {
    US: 'USD',
    CA: 'CAD',
    GB: 'GBP',
    EU: 'EUR',
    AU: 'AUD',
  };

  const currency = currencyMap[country] || 'USD';

  return new Response(
    JSON.stringify({ country, currency }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}
```

---

## 2. Railway Deployment (Backend — Option A)

### Create Railway Project and Deploy

1. Sign in to [railway.app](https://railway.app)
2. Create new project → "Deploy from GitHub repo"
3. Select your Medusa backend repository
4. Railway will auto-detect `package.json`

### Railway.toml Configuration

Create `railway.toml` in backend root:

```toml
[build]
builder = "nixpacks"
buildCommand = "npm run build"

[deploy]
startCommand = "npm run start"
healthcheckPath = "/health"
healthcheckTimeout = 30
restartPolicyType = "on_failure"
restartPolicyMaxRetries = 3
```

### Database Services (PostgreSQL + Redis)

1. In Railway project, click "Add Service" → "PostgreSQL"
2. Configure: Set database name to `medusa_db`
3. Add another service → "Redis"
4. Copy connection strings from service details

### Environment Variables in Railway

In project Variables tab, add:

```
DATABASE_URL=postgresql://user:pass@host:5432/medusa_db
REDIS_URL=redis://user:pass@host:6379
NODE_ENV=production
JWT_SECRET=<generate-random-32-char-secret>
COOKIE_SECRET=<generate-random-32-char-secret>
STRIPE_API_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
AWS_ACCESS_KEY_ID=<your-s3-key>
AWS_SECRET_ACCESS_KEY=<your-s3-secret>
AWS_REGION=us-east-1
AWS_BUCKET_NAME=yourbucket
MEILISEARCH_HOST=https://meilisearch.yourdomain.com
MEILISEARCH_API_KEY=<master-key>
CORS_ORIGIN=https://storefront.yourdomain.com
```

### Custom Domain

In Railway, go to project → Networking → Add Custom Domain → `api.yourdomain.com`

### Scaling

In Railway, set resource allocation:
- vCPU: 0.5 (starter), scale to 2 for production
- Memory: 1GB (starter), scale to 4GB as traffic grows
- Enable auto-restart on crash

---

## 3. Render Deployment (Backend — Option B)

### Create Web Service

1. Go to [render.com](https://render.com) and sign in
2. Create new → "Web Service"
3. Connect your Medusa GitHub repository
4. Configure:
   - **Environment**: Node
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
   - **Plan**: Standard ($7/month minimum)

### Managed Database (PostgreSQL)

1. Create new → "PostgreSQL"
2. Copy connection string: `postgresql://user:pass@host:5432/dbname`
3. In Web Service variables, set `DATABASE_URL=<connection-string>`

### Add Redis

1. Create new → "Redis"
2. Copy internal connection URL
3. In Web Service variables, set `REDIS_URL=<redis-url>`

### Environment Variables

In Web Service → Environment, add:

```
NODE_ENV=production
DATABASE_URL=<from-PostgreSQL-service>
REDIS_URL=<from-Redis-service>
JWT_SECRET=<generate-random>
STRIPE_API_KEY=sk_live_...
AWS_ACCESS_KEY_ID=<s3-key>
AWS_SECRET_ACCESS_KEY=<s3-secret>
CORS_ORIGIN=https://storefront.yourdomain.com
```

### Health Check

In Web Service settings, set:
- **Health Check Path**: `/health`
- **Health Check Timeout**: 20 seconds

### Custom Domain & Auto-Deploy

1. Settings → Custom Domain → `api.yourdomain.com`
2. Enable "Auto-Deploy" on push to main branch

---

## 4. PostgreSQL Database

### Option A: Railway PostgreSQL (Auto-Provisioned)

Railway automatically creates the database when you add the PostgreSQL service. Copy the connection string from the service details panel.

### Option B: Supabase PostgreSQL (Managed)

1. Go to [supabase.com](https://supabase.com) → Create new project
2. Choose region closest to your users
3. Copy connection string from project settings
4. In Medusa environment, set `DATABASE_URL=<supabase-connection-string>`

### Database Backups

**Railway**: Automatic daily backups, retained for 7 days (included in service).

**Supabase**: Enable nightly backups in Project Settings → Backups.

**Pre-Deployment Migration**:

In your CI/CD pipeline (GitHub Actions), run migrations before deploying:

```bash
npm run typeorm migration:run
# or
npm run db:migrate
```

---

## 5. Meilisearch Deployment

### Option A: Railway Meilisearch

1. In Railway project, add service → "Marketplace"
2. Search for Meilisearch → Deploy
3. Copy the internal URL: `http://meilisearch:7700`

### Option B: Meilisearch Cloud (Managed)

1. Go to [cloud.meilisearch.com](https://cloud.meilisearch.com)
2. Create project (hosted, no maintenance required)
3. Copy API URL and master key

### Configuration

Set Medusa environment variables:

```
MEILISEARCH_HOST=http://meilisearch:7700  # internal for Railway
MEILISEARCH_API_KEY=<master-key>
```

For frontend (Vercel), create search-only API key in Meilisearch dashboard:

```
NEXT_PUBLIC_MEILISEARCH_KEY=<search-only-key>
```

### Initial Index Population

After deployment, run indexing script:

```bash
# Connect to your deployed backend and run:
npm run db:seed -- --seed=products-search

# Or manually index in Medusa admin:
# Admin Dashboard → Products → Sync Meilisearch
```

---

## 6. File Storage Configuration

### AWS S3 Setup

1. Create S3 bucket: `{{STORE_SLUG}}-prod`
2. Block public access (use CloudFront for delivery)
3. Create IAM user with policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::{{STORE_SLUG}}-prod/*"
    }
  ]
}
```

4. Configure CORS:

```json
[
  {
    "AllowedOrigins": ["https://admin.yourdomain.com"],
    "AllowedMethods": ["PUT", "POST"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3000
  }
]
```

5. (Optional) Add CloudFront CDN in front of S3 for faster delivery and caching.

### Cloudflare R2 Setup (Recommended)

1. Go to Cloudflare → R2 → Create bucket: `{{STORE_SLUG}}-prod`
2. Create API token with S3 permissions
3. Generate S3-compatible credentials (Access Key + Secret Key)
4. No egress fees (unlike AWS S3)

### Medusa File Storage Plugin

In Medusa `medusa-config.js`:

```javascript
const modules = {
  fileService: {
    resolve: '@medusajs/file-s3',
    options: {
      s3_url: process.env.AWS_S3_URL,
      bucket: process.env.AWS_BUCKET_NAME,
      region: process.env.AWS_REGION,
      access_key_id: process.env.AWS_ACCESS_KEY_ID,
      secret_access_key: process.env.AWS_SECRET_ACCESS_KEY,
    },
  },
};
```

For R2 (S3-compatible):

```javascript
// Use S3 provider with R2 endpoint
options: {
  s3_url: process.env.R2_PUBLIC_URL,
  bucket: process.env.R2_BUCKET_NAME,
  region: 'auto',
  access_key_id: process.env.R2_ACCESS_KEY_ID,
  secret_access_key: process.env.R2_SECRET_ACCESS_KEY,
  endpoint: 'https://youraccount.r2.cloudflarestorage.com',
}
```

---

## 7. SSL/HTTPS Configuration

All platforms (Vercel, Railway, Render) provide automatic SSL certificates for custom domains.

**Force HTTPS Redirect** in `next.config.js`:

```javascript
headers: async () => [
  {
    source: '/:path*',
    headers: [
      {
        key: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains; preload',
      },
    ],
  },
]
```

Or in Medusa Express middleware:

```javascript
app.use((req, res, next) => {
  if (process.env.NODE_ENV === 'production' && !req.secure) {
    return res.redirect(301, `https://${req.headers.host}${req.url}`);
  }
  next();
});
```

---

## 8. Security Headers & Middleware

### Next.js Security Headers Middleware

Create `storefront/src/middleware.ts`:

```typescript
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Prevent MIME type sniffing
  response.headers.set('X-Content-Type-Options', 'nosniff');

  // Disable iframe embedding
  response.headers.set('X-Frame-Options', 'DENY');

  // XSS protection
  response.headers.set('X-XSS-Protection', '1; mode=block');

  // Referrer policy for privacy
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Restrict browser features
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(self), payment=(self)'
  );

  // Strict CSP for production
  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' cdn.vercel-insights.com; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://api.yourdomain.com https://*.stripe.com; frame-src 'self' https://*.stripe.com"
    );
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### Rate Limiting (Medusa Backend)

Install: `npm install @upstash/ratelimit @upstash/redis`

Create `backend/src/loaders/rate-limit.ts`:

```typescript
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

// Browse limit: 100 requests/minute
export const browseLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(100, '1 m'),
  analytics: true,
});

// Checkout limit: 10 requests/minute
export const checkoutLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, '1 m'),
  analytics: true,
});

// Login limit: 5 requests/minute
export const loginLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, '1 m'),
  analytics: true,
});
```

Apply in route middleware:

```typescript
// Applied to /admin/auth/login route
const { success } = await loginLimit.limit(req.ip || 'anonymous');
if (!success) return res.status(429).json({ error: 'Too many requests' });
```

### Input Validation with Zod

```typescript
import { z } from 'zod';

export const ProductQuerySchema = z.object({
  search: z.string().min(1).max(100).optional(),
  category: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

// In route handler
const validated = ProductQuerySchema.parse(req.query);
```

### CSRF Protection with SameSite Cookies

In Medusa session config:

```javascript
sessionConfig: {
  ttl: 24 * 60 * 60 * 1000, // 24 hours
  cookie: {
    sameSite: 'strict', // or 'lax' for cross-site requests
    secure: true, // HTTPS only
    httpOnly: true, // JS cannot access
  },
}
```

---

## 9. CI/CD Pipeline (GitHub Actions)

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy {{STORE_NAME}}

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test-and-build:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: medusa_test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432

    steps:
      - uses: actions/checkout@v4

      # Test & Lint Frontend
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci --workspace=storefront

      - name: Run tests (Frontend)
        run: npm run test --workspace=storefront
        env:
          CI: true

      - name: Lint (Frontend)
        run: npm run lint --workspace=storefront

      - name: Type check (Frontend)
        run: npm run type-check --workspace=storefront

      - name: Build (Frontend)
        run: npm run build --workspace=storefront

      # Test & Lint Backend
      - name: Install dependencies (Backend)
        run: npm ci --workspace=backend

      - name: Run tests (Backend)
        run: npm run test --workspace=backend
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/medusa_test
          NODE_ENV: test

      - name: Lint (Backend)
        run: npm run lint --workspace=backend

      - name: Type check (Backend)
        run: npm run type-check --workspace=backend

      - name: Build (Backend)
        run: npm run build --workspace=backend

  deploy-frontend:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    needs: test-and-build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to Vercel
        uses: vercel/action@main
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          working-directory: storefront

  deploy-backend:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    needs: test-and-build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Deploy to Railway
        run: |
          npm install -g @railway/cli
          railway link ${{ secrets.RAILWAY_PROJECT_ID }}
          railway up
        env:
          RAILWAY_TOKEN: ${{ secrets.RAILWAY_TOKEN }}

      - name: Run database migrations
        run: |
          npm ci --workspace=backend
          npm run db:migrate --workspace=backend
        env:
          DATABASE_URL: ${{ secrets.PROD_DATABASE_URL }}
```

---

## 10. Monitoring, Logging & Error Tracking

### Sentry Configuration

Install: `npm install @sentry/nextjs @sentry/node`

**Frontend** (`storefront/sentry.client.config.ts`):

```typescript
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  integrations: [
    new Sentry.Replay({ maskAllText: true, blockAllMedia: true }),
  ],
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
});
```

**Backend** (`backend/src/loaders/sentry.ts`):

```typescript
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
});

// Add to Express error handler
app.use(Sentry.Handlers.errorHandler());
```

### Structured Logging (Pino)

```typescript
import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
    },
  },
});

// In request handlers
logger.info({ orderId: order.id }, 'Order created');
logger.error({ error: err.message }, 'Payment failed');
```

### Uptime Monitoring

Use [UptimeRobot](https://uptimerobot.com) or [Better Uptime](https://betteruptime.com):
- Monitor `/health` endpoint (both frontend and API)
- Alert channels: Email + Slack webhook
- Check interval: every 5 minutes
- Acceptable downtime: none (retry 2x within 30s)

### Vercel Analytics

Automatically enabled on Vercel dashboard. Track:
- Page performance (FCP, LCP, CLS)
- User geography
- Device types

### Stripe Webhook Monitoring

Monitor webhook events in Stripe Dashboard → Developers → Webhooks:
- `payment_intent.succeeded`
- `charge.failed`
- `customer.subscription.updated`

Alert on failures; log all events to Sentry.

---

## 11. Pre-Launch Security & Performance Checklist

### Environment & Secrets
- [ ] All production environment variables configured in Vercel, Railway/Render dashboards
- [ ] No `.env` files or secrets committed to GitHub
- [ ] Stripe account in **live mode** (not test mode)
- [ ] API keys rotated within last 90 days

### SSL & Security
- [ ] Custom domains have valid SSL certificates (verify with https://www.ssllabs.com)
- [ ] HSTS header enabled and preload listed
- [ ] Security headers verified on [securityheaders.com](https://securityheaders.com)
- [ ] CSP policy allows only trusted script sources

### Database & Backups
- [ ] Automated daily backups configured (Railway/Supabase)
- [ ] Test restore from backup
- [ ] Database connection in production uses read replicas for reads (if scaling)

### Performance Targets (Lighthouse)
- [ ] Performance: ≥90 (audit with `npm run lighthouse`)
- [ ] SEO: ≥90
- [ ] Accessibility: ≥90
- [ ] Best Practices: ≥90

Run: `npm run lighthouse -- --config-path=./lighthouse.config.js`

### Load Testing

Simulate peak traffic with [Apache JMeter](https://jmeter.apache.org) or [k6](https://k6.io):

```bash
k6 run --vus 100 --duration 5m load-test.js
```

Monitor database and API response times. Scale if p95 latency > 200ms.

### Payment Flow

- [ ] Test order creation with test card `4242 4242 4242 4242`
- [ ] Verify email confirmation sent
- [ ] Confirm order appears in admin dashboard
- [ ] Test refund flow
- [ ] Verify webhook events logged

### Email Delivery

- [ ] Test transactional emails (order confirmation, shipping, password reset)
- [ ] Verify SPF, DKIM, DMARC records configured
- [ ] Check spam folder (may take 24h to propagate)

### SEO & Indexing

- [ ] `robots.txt` allows search engines
- [ ] `sitemap.xml` generated and submitted to Google Search Console
- [ ] Open Graph tags configured (products, categories)
- [ ] Google Search Console & Analytics linked
- [ ] Verify no 404 errors on product pages

### Error Pages

- [ ] Custom 404 page created (`storefront/app/not-found.tsx`)
- [ ] Custom error boundary in place (`storefront/app/error.tsx`)
- [ ] 500 error page styled and functional

### Monitoring Live

- [ ] Sentry project created and DSN configured
- [ ] Error alerts routed to email/Slack
- [ ] Uptime monitoring active (health check every 5 min)
- [ ] Vercel Analytics dashboard accessible
- [ ] Stripe webhook logs monitored

### Documentation

- [ ] Deployment runbook created (how to hotfix, rollback, scale)
- [ ] Team access granted to monitoring dashboards
- [ ] Incident response plan documented

---

## 12. Post-Launch Operations

### Weekly Tasks
- Review Sentry errors and fix critical issues
- Check Vercel Analytics for performance regressions
- Verify uptime monitoring alerts (should be green)
- Scan security headers with [securityheaders.com](https://securityheaders.com)

### Monthly Tasks
- Rotate API keys and secrets
- Review database backups (test restore)
- Analyze user behavior and traffic patterns
- Audit Cloud Storage (S3/R2) for unused files and costs
- Review Stripe reconciliation

### Quarterly Tasks
- Security audit (OWASP Top 10 checklist)
- Load test with increased traffic simulation
- Dependency updates (npm audit, security patches)
- Review and optimize database indexes (slow queries)
- Disaster recovery drill (restore from backup)

---

## Quick Reference: Environment Variables

### Vercel (Frontend)

```
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_STRIPE_KEY
NEXT_PUBLIC_MEILISEARCH_HOST
NEXT_PUBLIC_MEILISEARCH_KEY
NEXT_PUBLIC_SENTRY_DSN
```

### Railway/Render (Backend)

```
DATABASE_URL
REDIS_URL
NODE_ENV
JWT_SECRET
COOKIE_SECRET
STRIPE_API_KEY
STRIPE_WEBHOOK_SECRET
AWS_ACCESS_KEY_ID / R2_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY / R2_SECRET_ACCESS_KEY
AWS_REGION / R2_BUCKET_NAME
MEILISEARCH_HOST
MEILISEARCH_API_KEY
CORS_ORIGIN
SENTRY_DSN
LOG_LEVEL
```

---

## Troubleshooting

**Build fails on deploy**: Check `npm run build` locally. Verify all environment variables are set. Check build logs in Vercel/Railway dashboard.

**Database connection errors**: Verify `DATABASE_URL` format. Test connection locally: `psql $DATABASE_URL`. Ensure IP allowlist includes platform IPs.

**Payment webhook failures**: Verify webhook signing secret in Stripe. Check logs in Sentry. Re-attempt failed webhooks from Stripe dashboard.

**Image loading issues**: Verify S3/R2 bucket is public or CloudFront is configured. Check CORS headers. Test direct bucket URL in browser.

**Performance degradation**: Run Lighthouse audit. Check database slow query logs. Scale Railway/Render resources if CPU/memory maxing out.

---

Deployment complete. {{STORE_NAME}} is live, secure, and monitored.
