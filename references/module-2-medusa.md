# Module 2: Medusa.js v2 Backend Setup

## Overview
Set up a Medusa.js v2 backend server for the user's ecommerce store. This module covers server initialization, database configuration, product data modeling, admin setup, and API routes for a ~1000 SKU catalog.

> **Customization Note:** Replace `{{STORE_NAME}}`, `{{STORE_SLUG}}`, product categories, and custom product attributes with the user's actual store information. The examples below use an outdoor apparel store as a default — adapt all product-specific fields to match the user's business.

---

## 1. Medusa v2 Server Initialization

### Create the Project
Run the Medusa CLI to scaffold a new backend project:

```bash
npx create-medusa-app@latest {{STORE_SLUG}}-backend
cd {{STORE_SLUG}}-backend
```

When prompted, choose:
- **Storefront**: No (we'll integrate a separate Next.js storefront in Module 3)
- **Database**: PostgreSQL
- **Admin**: Yes (we'll configure it in this module)

### Project Structure
After initialization, your `backend/` directory will look like this:

```
backend/
├── src/
│   ├── api/                    # Custom API routes
│   │   ├── admin/              # Admin-only routes
│   │   └── store/              # Public storefront routes
│   │       └── custom/         # Extended store APIs
│   ├── modules/                # Custom business logic modules
│   ├── workflows/              # Medusa workflow definitions
│   ├── subscribers/            # Event handlers
│   ├── jobs/                   # Background/scheduled jobs
│   ├── links/                  # Module dependency links
│   └── index.ts                # App entry point
├── medusa-config.ts            # Core Medusa configuration
├── .env                        # Environment variables
├── package.json
├── tsconfig.json
└── docker-compose.yml          # Database & cache containers
```

---

## 2. PostgreSQL & Redis Setup

### Docker Compose Configuration
Create `backend/docker-compose.yml`:

```yaml
version: '3.9'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: medusa_password
      POSTGRES_DB: medusa
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

Start the containers:

```bash
docker-compose up -d
```

Verify connections:

```bash
# Test PostgreSQL
psql postgresql://postgres:medusa_password@localhost:5432/medusa

# Test Redis
redis-cli ping  # Should return PONG
```

---

## 3. Medusa Configuration

### Configure `medusa-config.ts`
Update the main configuration file:

```typescript
import { defineConfig } from '@medusajs/medusa';
import { loadEnv } from '@medusajs/framework/utils';

loadEnv(process.env.NODE_ENV || 'development', process.cwd());

export const config = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL ||
      'postgresql://postgres:medusa_password@localhost:5432/medusa',
    http: {
      storeCors: process.env.STORE_CORS || 'http://localhost:3000',
      adminCors: process.env.ADMIN_CORS || 'http://localhost:7001',
      authCors: process.env.AUTH_CORS ||
        'http://localhost:3000,http://localhost:7001',
      jwtSecret: process.env.JWT_SECRET || 'super-secret-jwt-key',
      cookieSecret: process.env.COOKIE_SECRET || 'super-secret-cookie-key',
    },
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    admin: {
      onboarding: {
        type: process.env.MEDUSA_ADMIN_ONBOARDING_TYPE || 'default',
      },
    },
  },
  modules: [
    {
      resolve: '@medusajs/medusa/modules/cache',
      options: {
        redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
      },
    },
    {
      resolve: '@medusajs/medusa/modules/event-bus',
      options: {
        redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
      },
    },
    {
      resolve: '@medusajs/medusa/modules/inventory',
    },
    {
      resolve: '@medusajs/medusa/modules/stock-location',
    },
  ],
});
```

### Database Migrations
Run migrations to set up the schema:

```bash
npm run build
npm run db:migrate
```

---

## 4. Product Data Model Design

### Create Custom Product Module
Create `src/modules/products/index.ts` to extend the product module with custom fields specific to the user's business:

> **Customization:** The `CustomProductFields` interface, `PRODUCT_CATEGORIES`, and `PRODUCT_OPTIONS` below are **examples for an outdoor apparel store**. Replace them entirely with the user's actual product attributes, categories, and options. For example, a coffee roaster might use `roast_level`, `origin`, `flavor_notes` instead; a electronics store might use `wattage`, `connectivity`, `compatibility`.

```typescript
import { defineQueryConfig } from '@medusajs/medusa';

// Define custom product fields — ADAPT to user's business
// Example below is for outdoor apparel; replace with user's product attributes
export interface CustomProductFields {
  // Add fields specific to the user's product type
  // Examples:
  //   activity_type?: 'skiing' | 'hiking' | 'climbing' | 'running' | 'camping';
  //   roast_level?: 'light' | 'medium' | 'dark';
  //   material?: string;
  [key: string]: string | number | boolean | undefined;
}

// Product categories — REPLACE with user's actual categories
export const PRODUCT_CATEGORIES: Record<string, string> = {
  // Example: 'SKI_SNOWBOARD': 'Ski & Snowboard',
  // Populate with user's categories from Step 0
};

// Variant options — ADAPT to user's product type
export const PRODUCT_OPTIONS = {
  // Common options (keep what applies, remove what doesn't):
  SIZE: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  COLORS: ['Black', 'Navy', 'Gray', 'Red', 'Blue', 'Green', 'White'],
  // Add user-specific options here
};
```

### Product Structure Example
When creating products in the admin dashboard or via API, follow this structure. Adapt the `metadata` fields to match the user's custom product attributes:

```json
{
  "title": "Example Product Name",
  "handle": "example-product-name",
  "description": "Product description here",
  "metadata": {
    // Add user-specific attributes here, e.g.:
    // "activity_type": "skiing",
    // "roast_level": "medium",
    // "material": "cotton"
  },
  "options": [
    { "title": "Size", "values": ["XS", "S", "M", "L", "XL", "XXL"] },
    { "title": "Color", "values": ["Black", "Navy Blue", "Red"] }
  ],
  "variants": [
    {
      "title": "Size: M, Color: Black",
      "sku": "PROD-001-M-BLK",
      "price": 49999,    // Price in cents
      "inventory_quantity": 50
    }
  ]
}
```

---

## 5. Admin Dashboard Configuration

### Enable Admin UI
The admin dashboard is included by default. Access it at `http://localhost:7001` after startup.

### Create Initial Admin User
During first startup, Medusa prompts you to create an admin account:

```bash
npm run dev
# Follow the CLI prompts to create admin user
# Example: email: admin@{{STORE_SLUG}}.com, password: SecurePass123!
```

### Admin Sections Overview
- **Products**: Create/edit product catalog with variants, options, and metadata
- **Orders**: View and manage customer orders, track fulfillment
- **Customers**: Manage customer accounts and order history
- **Inventory**: Track stock levels across locations
- **Settings**: Configure store information, currencies, tax rates

---

## 6. API Routes

### Public Store API Routes
Create `src/api/store/custom/products/route.ts`:

```typescript
import { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';

// GET /store/products — List products with filtering
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { query } = req;
  const { activity_type, weather_rating, limit = 20, offset = 0 } = query;

  // Fetch products from database with filters
  const products = await req.scope.resolve('productService').list({
    take: limit,
    skip: offset,
    relations: ['variants', 'options'],
  });

  res.json({ products, total: products.length });
}

// GET /store/products/:handle — Get single product by handle
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { handle } = req.params;
  const product = await req.scope.resolve('productService').retrieve(handle);
  res.json({ product });
}

// POST /store/cart/line-items — Add product to cart
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { variant_id, quantity } = req.body;
  const cart = await req.scope.resolve('cartService').addLineItem(
    req.cartId,
    { variant_id, quantity }
  );
  res.json({ cart });
}
```

### Featured Products Route
Create `src/api/store/custom/featured/route.ts`:

```typescript
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  // Retrieve products tagged as "featured" for homepage
  const products = await req.scope.resolve('productService').list({
    tags: ['featured'],
    take: 12,
    relations: ['variants', 'images'],
  });

  res.json({ products });
}
```

### Filter Options Route
Create `src/api/store/custom/filters/route.ts`:

```typescript
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  // Return available filter options for storefront filters
  // ADAPT: Replace with user's actual filterable attributes
  res.json({
    // Example filters — replace with user's product attributes:
    // activities: ['skiing', 'hiking', 'climbing', 'running', 'camping'],
    // roast_levels: ['light', 'medium', 'dark', 'espresso'],
    categories: [/* user's categories */],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    priceRanges: [
      { min: 0, max: 5000 },
      { min: 5000, max: 15000 },
      { min: 15000, max: 30000 },
      { min: 30000, max: 999999 },
    ],
  });
}
```

### Admin Routes (Authenticated)
Protected routes require authentication header: `Authorization: Bearer <admin_token>`

```typescript
// POST /admin/products — Create new product (admin only)
// DELETE /admin/products/:id — Delete product (admin only)
// PATCH /admin/products/:id — Update product (admin only)
```

---

## 7. Database Seeding Script

### Create Seed File
Create `src/scripts/seed.ts`:

```typescript
import { dataSource } from '../loaders/database';
import { ProductService } from '@medusajs/medusa/services';

async function seed() {
  const connection = await dataSource.initialize();
  const productService = new ProductService(connection.manager);

  // ADAPT: Replace with user's actual products and categories
  // The structure below shows the pattern — populate with real product data
  const products = [
    {
      title: 'Example Product 1',
      handle: 'example-product-1',
      description: 'Product description here',
      metadata: { /* user's custom attributes */ },
      variants: [
        { sku: 'PROD-001-M-BLK', price: 9999, size: 'M', color: 'Black' },
      ],
    },
    // Add more products matching the user's catalog...
  ];

  for (const productData of products) {
    await productService.create(productData);
  }

  console.log('Seed completed: sample products created');
  await connection.close();
}

seed().catch(console.error);
```

Run the seed script:

```bash
npm run seed
```

---

## 8. Event Subscribers

### Order Confirmation Email Subscriber
Create `src/subscribers/order-confirmation.ts`:

```typescript
import type { SubscriberArgs, SubscriberConfig } from '@medusajs/framework';

export default async function orderConfirmationHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const orderId = event.data.id;

  // Fetch order details
  const orderService = container.resolve('orderService');
  const order = await orderService.retrieve(orderId);

  // Send confirmation email
  const emailService = container.resolve('emailService');
  await emailService.send({
    to: order.email,
    template: 'order-confirmation',
    data: {
      order_id: order.id,
      total: order.total,
      customer_name: order.shipping_address?.first_name,
    },
  });

  console.log(`Order confirmation email sent for order ${orderId}`);
}

export const config: SubscriberConfig = {
  event: 'order.placed',
  ignoreDuplicates: true,
};
```

### Low Inventory Alert Subscriber
Create `src/subscribers/low-inventory.ts`:

```typescript
import type { SubscriberArgs, SubscriberConfig } from '@medusajs/framework';

export default async function lowInventoryHandler({
  event,
  container,
}: SubscriberArgs<{ variant_id: string; quantity: number }>) {
  const MIN_STOCK = 10;
  const variant = event.data;

  if (variant.quantity < MIN_STOCK) {
    const emailService = container.resolve('emailService');
    await emailService.send({
      to: process.env.ADMIN_EMAIL || 'admin@example.com',
      template: 'low-inventory-alert',
      data: {
        variant_id: variant.variant_id,
        current_stock: variant.quantity,
      },
    });

    console.log(`Low inventory alert for variant ${variant.variant_id}`);
  }
}

export const config: SubscriberConfig = {
  event: 'inventory.updated',
  ignoreDuplicates: true,
};
```

---

## 9. Environment Variables

### Create `.env` File
Create `backend/.env`:

```env
# Database Configuration
DATABASE_URL=postgresql://postgres:medusa_password@localhost:5432/medusa

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Admin Setup
MEDUSA_ADMIN_ONBOARDING_TYPE=default

# CORS Configuration
STORE_CORS=http://localhost:3000
ADMIN_CORS=http://localhost:7001
AUTH_CORS=http://localhost:3000,http://localhost:7001

# Security Keys
JWT_SECRET=your-super-secret-jwt-key-change-in-production
COOKIE_SECRET=your-super-secret-cookie-key-change-in-production

# Store Configuration
NODE_ENV=development
LOG_LEVEL=info
```

**Important**: In production, use strong, randomly generated secrets and environment-specific values.

---

## 10. Startup & Testing

### Start the Server
```bash
npm run dev
```

Expected output:
```
Starting Medusa server...
Database migrations completed
Admin dashboard available at http://localhost:7001
Store API available at http://localhost:9000
```

### Test API Endpoints
```bash
# Get products list
curl http://localhost:9000/store/products

# Get featured products
curl http://localhost:9000/store/products/featured

# Get filter options
curl http://localhost:9000/store/products/filters
```

### Access Admin Dashboard
Open `http://localhost:7001` in your browser and log in with the admin credentials created during initialization.

---

## Summary
You now have a fully configured Medusa.js v2 backend with PostgreSQL, Redis, product modeling, API routes, event subscribers, and seed data. Proceed to Module 3 to build the Next.js storefront that consumes these APIs.
