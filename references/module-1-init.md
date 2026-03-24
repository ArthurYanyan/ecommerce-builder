# Module 1: Project Initialization & Base Architecture

**Objective:** Set up a monorepo structure for the user's ecommerce platform with Next.js 14+ storefront, Medusa.js v2 backend, and shared utilities.

> **Customization Note:** Replace all `{{STORE_NAME}}`, `{{STORE_SLUG}}`, and brand color values below with the user's actual store information collected in Step 0. The examples use "Summit Outfitters" / `summit-outfitters` as defaults.

---

## 1. Create Monorepo Root Directory

```bash
mkdir {{STORE_SLUG}}
cd {{STORE_SLUG}}
```

Initialize root `package.json` as a workspace:

```json
{
  "name": "{{STORE_SLUG}}",
  "version": "1.0.0",
  "description": "{{STORE_NAME}} ecommerce platform",
  "private": true,
  "workspaces": [
    "storefront",
    "backend",
    "packages/*"
  ],
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "type-check": "turbo run type-check"
  },
  "devDependencies": {
    "turbo": "^1.10.0"
  }
}
```

Run:
```bash
npm install
```

---

## 2. Create Turbo Configuration (Optional but Recommended)

Create `turbo.json` in root:

```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": [".env", ".env.local"],
  "pipeline": {
    "dev": {
      "cache": false,
      "persistent": true
    },
    "build": {
      "outputs": [".next/**", "dist/**"],
      "dependsOn": ["^build"]
    },
    "lint": {
      "outputs": []
    },
    "type-check": {
      "outputs": []
    }
  }
}
```

---

## 3. Initialize Next.js Storefront

Navigate to project root and create storefront:

```bash
npx create-next-app@latest storefront \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --no-src-dir \
  --import-alias '@/*' \
  --skip-install
```

After scaffolding, navigate into storefront and install dependencies:

```bash
cd storefront
npm install
cd ..
```

---

## 4. Configure Next.js Project Structure

Restructure `storefront/` to use src directory:

```bash
cd storefront

# Create src directory structure
mkdir -p src/app
mkdir -p src/app/\(shop\)/{products/{[handle\]},cart,checkout,account/{orders,addresses}}
mkdir -p src/components/{ui,layout,product,cart,checkout}
mkdir -p src/lib/{medusa,stripe,hooks}
mkdir -p src/types
mkdir -p src/styles

# Move existing app content
mv app/* src/app/ 2>/dev/null || true
mv public src/public 2>/dev/null || true
rmdir app 2>/dev/null || true

cd ..
```

---

## 5. Update Next.js Configuration

Edit `storefront/next.config.ts`:

```typescript
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
      },
      {
        protocol: 'http',
        hostname: 'localhost:9000',
      },
    ],
  },
  typescript: {
    tsconfigPath: './tsconfig.json',
  },
};

export default nextConfig;
```

---

## 6. Configure TypeScript

Update `storefront/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "jsx": "preserve",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "strict": true,
    "noEmit": true,
    "isolatedModules": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx"],
  "exclude": ["node_modules"]
}
```

---

## 7. Initialize Tailwind CSS with Brand Colors

> **Customization:** Replace the brand colors below with the user's brand palette. The defaults are earthy/outdoor tones — adapt to the user's industry (e.g., pastels for florals, bold colors for tech, warm tones for food).

Update `storefront/tailwind.config.ts`:

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Replace these with the user's brand colors
        brand: {
          primary: '#1b4332',     // Main brand color
          secondary: '#40916c',   // Secondary/hover color
          accent: '#52b788',      // Accent/highlight color
          dark: '#374956',        // Dark text color
          muted: '#6b7280',       // Muted/secondary text
          warm: '#d4a574',        // Warm accent
          light: '#f5f3f0',       // Light background
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      container: {
        center: true,
        padding: {
          DEFAULT: '1rem',
          sm: '1.5rem',
          lg: '2rem',
        },
      },
    },
  },
  plugins: [],
};

export default config;
```

---

## 8. Create Root Layout with Global Styles

Create `storefront/src/app/layout.tsx`:

```typescript
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '{{STORE_NAME}}',
  description: '{{BRAND_DESCRIPTION}}',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-brand-light text-brand-dark">
        {children}
      </body>
    </html>
  );
}
```

Create `storefront/src/app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  font-family: system-ui, -apple-system, sans-serif;
  line-height: 1.5;
}

@layer components {
  .btn-primary {
    @apply px-4 py-2 bg-brand-primary text-white rounded hover:bg-brand-secondary transition-colors;
  }

  .btn-secondary {
    @apply px-4 py-2 border border-brand-muted text-brand-dark rounded hover:bg-brand-light transition-colors;
  }

  .container-main {
    @apply container mx-auto px-4 py-8;
  }
}
```

---

## 9. Set Up shadcn/ui

In storefront directory:

```bash
npx shadcn-ui@latest init -d
```

Choose:
- Style: Default
- Base color: Slate (we'll customize)
- CSS variables: Yes

Install essential components:

```bash
npx shadcn-ui@latest add button card input select sheet dialog badge separator skeleton toast
```

Update `storefront/components/ui/` to match brand colors by editing generated CSS variables in `src/app/globals.css`.

---

## 10. Create Shared Types Package

```bash
mkdir -p packages/shared/src
cd packages/shared
```

Create `packages/shared/package.json`:

```json
{
  "name": "@{{STORE_SLUG}}/shared",
  "version": "1.0.0",
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./types": "./src/types/index.ts"
  },
  "files": ["src"],
  "dependencies": {}
}
```

Create `packages/shared/src/types/index.ts`:

```typescript
// Product types
export interface Product {
  id: string;
  handle: string;
  title: string;
  description: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  images: Image[];
  variants: Variant[];
  category: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Variant {
  id: string;
  sku: string;
  title: string;
  price: number;
  options: Record<string, string>;
  inventory: number;
}

export interface Image {
  id: string;
  url: string;
  altText?: string;
  position: number;
}

// Cart types
export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
  price: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  currency: string;
}

// Order types
export interface Order {
  id: string;
  cartId: string;
  customerId: string;
  items: CartItem[];
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  total: number;
  createdAt: Date;
}

// Customer types
export interface Customer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  addresses: Address[];
  createdAt: Date;
}

export interface Address {
  id: string;
  firstName: string;
  lastName: string;
  company?: string;
  address1: string;
  address2?: string;
  city: string;
  province: string;
  postalCode: string;
  country: string;
  phone?: string;
  isDefault: boolean;
}
```

Create `packages/shared/src/index.ts`:

```typescript
export * from './types';
```

---

## 11. Update Storefront tsconfig to Include Shared Package

Update `storefront/tsconfig.json` paths:

```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"],
      "@{{STORE_SLUG}}/shared": ["../packages/shared/src"],
      "@{{STORE_SLUG}}/shared/*": ["../packages/shared/src/*"]
    }
  }
}
```

---

## 12. Create Environment Variables Template

Create `.env.example` in root:

```env
# Medusa Backend
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
MEDUSA_API_KEY=your_api_key_here

# Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_key_here
STRIPE_SECRET_KEY=sk_test_your_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here

# Meilisearch
NEXT_PUBLIC_MEILISEARCH_HOST=http://localhost:7700
MEILISEARCH_ADMIN_KEY=masterKey

# AWS S3 Storage
S3_BUCKET_NAME={{STORE_SLUG}}-prod
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=your_access_key_here
S3_SECRET_ACCESS_KEY=your_secret_key_here

# Application Config
NEXT_PUBLIC_STORE_URL=http://localhost:3000
NEXT_PUBLIC_STORE_NAME={{STORE_NAME}}
NEXT_PUBLIC_DEFAULT_CURRENCY=usd
NEXT_PUBLIC_DEFAULT_REGION=US
```

Copy to `.env.local`:

```bash
cp .env.example .env.local
```

---

## 13. Set Up ESLint and Prettier

Update `.eslintrc.json` in storefront:

```json
{
  "extends": [
    "next/core-web-vitals",
    "next/typescript"
  ],
  "rules": {
    "react/react-in-jsx-scope": "off",
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": [
      "error",
      { "argsIgnorePattern": "^_" }
    ]
  }
}
```

Create `.prettierrc.json` in storefront:

```json
{
  "semi": true,
  "singleQuote": true,
  "tabWidth": 2,
  "useTabs": false,
  "printWidth": 100,
  "trailingComma": "es5",
  "bracketSpacing": true,
  "arrowParens": "always"
}
```

---

## 14. Configure Git

Create `.gitignore` in root:

```
# Dependencies
node_modules/
/.pnp
.pnp.js
package-lock.json
yarn.lock
pnpm-lock.yaml

# Environment
.env
.env.local
.env.*.local
.env.production.local

# Next.js
.next/
out/
build/

# Testing
coverage/
.nyc_output/

# Misc
.DS_Store
*.pem
.vscode/
.idea/
*.swp
*.swo

# Logs
logs/
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
lerna-debug.log*

# Turbo
.turbo/
dist-ssr/
*.local
```

Initialize git:

```bash
git init
git add .
git commit -m "Initial monorepo setup: Next.js storefront with shared types"
```

---

## 15. Create Base Page Structure

Create `storefront/src/app/(shop)/page.tsx` (Homepage):

```typescript
export const metadata = {
  title: 'Home | {{STORE_NAME}}',
};

export default function HomePage() {
  return (
    <main className="container-main">
      <section className="py-12">
        <h1 className="text-4xl font-bold text-brand-primary mb-4">
          Welcome to {{STORE_NAME}}
        </h1>
        <p className="text-lg text-brand-muted mb-8">
          {{BRAND_DESCRIPTION}}
        </p>
        <a href="/products" className="btn-primary">
          Shop Now
        </a>
      </section>
    </main>
  );
}
```

Create `storefront/src/app/(shop)/products/page.tsx` (Product Listing):

```typescript
export const metadata = {
  title: 'Products | {{STORE_NAME}}',
};

export default function ProductsPage() {
  return (
    <main className="container-main">
      <h1 className="text-3xl font-bold text-brand-primary mb-8">
        Our Products
      </h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Product cards will be rendered here */}
        <p className="text-brand-muted">Loading products...</p>
      </div>
    </main>
  );
}
```

Create `storefront/src/app/(shop)/cart/page.tsx` (Shopping Cart):

```typescript
export const metadata = {
  title: 'Shopping Cart | {{STORE_NAME}}',
};

export default function CartPage() {
  return (
    <main className="container-main">
      <h1 className="text-3xl font-bold text-brand-primary mb-8">
        Shopping Cart
      </h1>
      <p className="text-brand-muted">Your cart is empty.</p>
    </main>
  );
}
```

---

## 16. Verify Setup and Run Development Server

From root directory:

```bash
cd storefront
npm run dev
```

The storefront should be accessible at `http://localhost:3000`.

---

## 17. Backend Directory Placeholder

Create backend directory structure (details in Module 2):

```bash
mkdir -p backend/src
cd backend

cat > package.json << 'EOF'
{
  "name": "@{{STORE_SLUG}}/backend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "medusa develop",
    "build": "medusa build",
    "start": "medusa start"
  },
  "dependencies": {
    "@medusajs/medusa": "^2.0.0",
    "express": "^4.18.0"
  }
}
EOF

cd ..
```

---

## Checklist

- [ ] Monorepo root with workspace configuration created
- [ ] Turbo configuration in place
- [ ] Next.js storefront scaffolded with App Router
- [ ] TypeScript strict mode enabled
- [ ] Tailwind CSS configured with brand colors
- [ ] shadcn/ui initialized with essential components
- [ ] Shared types package created
- [ ] Environment variables template added
- [ ] ESLint and Prettier configured
- [ ] Git initialized
- [ ] Base page structure created
- [ ] Development server runs successfully on `http://localhost:3000`

---

## Next Steps

Proceed to Module 2: Medusa.js v2 Backend Setup to configure the backend server and database.
