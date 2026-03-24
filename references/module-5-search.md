# Module 5: Search & Product Management

## Next.js 14+ & Medusa.js v2 Implementation

> **Customization Note:** Adapt the search index attributes, synonyms, and filter categories to match the user's product type. The examples below use outdoor apparel — replace with the user's actual product attributes.

This module covers full-text search, product discovery, inventory management, and CSV product import for ~1000 SKUs.

---

## 1. Meilisearch Setup

### Docker Compose Integration

Deploy Meilisearch locally with Docker:

```yaml
# docker-compose.yml
version: '3.8'
services:
  meilisearch:
    image: getmeili/meilisearch:v1.6
    ports:
      - "7700:7700"
    environment:
      MEILI_MASTER_KEY: your-master-key-here
      MEILI_ENV: development
    volumes:
      - meilisearch_data:/meili_data
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:7700/health"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  meilisearch_data:
```

Start the service:
```bash
docker-compose up -d meilisearch
```

Access Meilisearch at http://localhost:7700.

### Medusa Plugin Configuration

Install the Meilisearch plugin in Medusa:

```bash
npm install @meilisearch/meilisearch-medusa-plugin
```

Configure in `medusa-config.js`:

```javascript
module.exports = {
  plugins: [
    {
      resolve: `@meilisearch/meilisearch-medusa-plugin`,
      options: {
        config: {
          host: process.env.MEILISEARCH_HOST || "http://localhost:7700",
          apiKey: process.env.MEILI_MASTER_KEY,
        },
        settings: {
          products: {
            indexName: "products",
            primaryKey: "id",
          },
        },
      },
    },
  ],
};
```

---

## 2. Product Index Configuration

### Meilisearch Index Settings

Define what gets indexed and how it's searchable. Create `scripts/setup-meilisearch.ts`:

```typescript
// scripts/setup-meilisearch.ts
import { MeiliSearch } from 'meilisearch';

const client = new MeiliSearch({
  host: 'http://localhost:7700',
  apiKey: process.env.MEILI_MASTER_KEY,
});

async function setupIndex() {
  const index = client.index('products');

  // Configure searchable attributes
  await index.updateSearchableAttributes([
    'title',
    'description',
    'handle',
    'category',
    'collection',
    'tags',
  ]);

  // Configure filterable attributes for faceted search
  await index.updateFilterableAttributes([
    'category',
    'color',
    'size',
    'gender',
    'activity_type',
    'weather_rating',
    'material',
    'price',
    'in_stock',
  ]);

  // Configure sortable attributes
  await index.updateSortableAttributes(['price', 'created_at', 'title']);

  // ADAPT: Add synonyms relevant to the user's product domain
  // Example for outdoor apparel:
  // await index.updateSynonyms({
  //   jacket: ['coat', 'shell', 'outer'],
  //   pants: ['trousers', 'bottoms'],
  // });
  await index.updateSynonyms({
    // Add user's domain-specific synonyms here
  });

  // Configure ranking rules
  await index.updateRankingRules([
    'sort',
    'words',
    'typo',
    'proximity',
    'attribute',
    'exactness',
  ]);

  // Enable typo tolerance
  await index.updateTypoTolerance({
    enabled: true,
    minWordSizeForTypos: {
      oneTypo: 5,
      twoTypos: 9,
    },
  });

  console.log('Meilisearch index configured successfully');
}

setupIndex().catch(console.error);
```

Run once:
```bash
npx ts-node scripts/setup-meilisearch.ts
```

---

## 3. Search Sync Pipeline

### Medusa Event Subscriber

Create `src/subscribers/product-search-sync.ts`:

```typescript
// src/subscribers/product-search-sync.ts
import { ProductService, EventBusService } from '@medusajs/medusa';
import { MeiliSearch } from 'meilisearch';

class ProductSearchSyncSubscriber {
  private client: MeiliSearch;

  constructor(private container) {
    this.client = new MeiliSearch({
      host: process.env.MEILISEARCH_HOST || 'http://localhost:7700',
      apiKey: process.env.MEILI_MASTER_KEY,
    });
  }

  async onProductCreate({ id }): Promise<void> {
    await this.syncProduct(id);
  }

  async onProductUpdate({ id }): Promise<void> {
    await this.syncProduct(id);
  }

  async onProductDelete({ id }): Promise<void> {
    const index = this.client.index('products');
    await index.deleteDocument(id);
  }

  private async syncProduct(productId: string): Promise<void> {
    const productService = this.container.resolve('productService');
    const product = await productService.retrieve(productId, {
      relations: ['variants', 'options', 'images'],
    });

    // Denormalize variant data for search
    const searchDoc = {
      id: product.id,
      title: product.title,
      description: product.description,
      handle: product.handle,
      category: product.metadata?.category || 'uncategorized',
      collection: product.collection_id,
      tags: product.tags || [],
      variants: product.variants.map((v) => ({
        id: v.id,
        title: v.title,
        size: v.options?.find((o) => o.option_id === 'size')?.value,
        color: v.options?.find((o) => o.option_id === 'color')?.value,
        price: v.prices[0]?.amount / 100,
      })),
      sizes: [...new Set(product.variants.map((v) => v.options?.find((o) => o.option_id === 'size')?.value))],
      colors: [...new Set(product.variants.map((v) => v.options?.find((o) => o.option_id === 'color')?.value))],
      price: Math.min(...product.variants.map((v) => v.prices[0]?.amount / 100)),
      price_max: Math.max(...product.variants.map((v) => v.prices[0]?.amount / 100)),
      in_stock: product.variants.some((v) => v.inventory_quantity > 0),
      material: product.metadata?.material,
      activity_type: product.metadata?.activity_type,
      weather_rating: product.metadata?.weather_rating,
      gender: product.metadata?.gender,
      created_at: product.created_at.toISOString(),
      image_url: product.images[0]?.url,
    };

    const index = this.client.index('products');
    await index.updateDocuments([searchDoc]);
  }
}

export default ProductSearchSyncSubscriber;
```

### Full Reindex Script

Create `scripts/reindex-products.ts`:

```typescript
// scripts/reindex-products.ts
import { createMedusaApp } from '@medusajs/medusa';
import { MeiliSearch } from 'meilisearch';

async function reindexProducts() {
  const app = await createMedusaApp();
  const productService = app.container.resolve('productService');
  const client = new MeiliSearch({
    host: process.env.MEILISEARCH_HOST || 'http://localhost:7700',
    apiKey: process.env.MEILI_MASTER_KEY,
  });

  const index = client.index('products');

  // Batch reindex in chunks of 100
  const batchSize = 100;
  let offset = 0;

  console.log('Starting full reindex...');

  while (true) {
    const products = await productService.list(
      {},
      { skip: offset, take: batchSize, relations: ['variants', 'options', 'images'] }
    );

    if (products.length === 0) break;

    const docs = products.map((product) => ({
      id: product.id,
      title: product.title,
      description: product.description,
      handle: product.handle,
      category: product.metadata?.category,
      price: Math.min(...product.variants.map((v) => v.prices[0]?.amount / 100)),
      in_stock: product.variants.some((v) => v.inventory_quantity > 0),
      created_at: product.created_at.toISOString(),
    }));

    await index.updateDocuments(docs);
    offset += batchSize;
    console.log(`Indexed ${offset} products...`);
  }

  console.log('Reindex complete');
  process.exit(0);
}

reindexProducts().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

---

## 4. Frontend Search Components

### SearchBar Component

Create `app/components/SearchBar.tsx`:

```typescript
// app/components/SearchBar.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { MeiliSearch } from 'meilisearch';

interface SearchResult {
  id: string;
  title: string;
  handle: string;
  image_url?: string;
}

export function SearchBar() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const debounceTimer = useRef<NodeJS.Timeout>();
  const searchRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Load recent searches from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('recentSearches');
    if (stored) setRecentSearches(JSON.parse(stored));
  }, []);

  // Debounced search
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    if (!query.trim()) {
      setResults([]);
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      try {
        const client = new MeiliSearch({
          host: process.env.NEXT_PUBLIC_MEILISEARCH_HOST || 'http://localhost:7700',
          apiKey: process.env.NEXT_PUBLIC_MEILI_SEARCH_KEY,
        });

        const response = await client.index('products').search(query, {
          limit: 8,
          attributesToHighlight: ['title', 'description'],
        });

        setResults(response.hits as SearchResult[]);
        setIsOpen(true);
      } catch (error) {
        console.error('Search error:', error);
      }
    }, 300);

    return () => clearTimeout(debounceTimer.current);
  }, [query]);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (searchQuery: string) => {
    const updated = [searchQuery, ...recentSearches.filter((s) => s !== searchQuery)].slice(0, 5);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
    setRecentSearches(updated);
    router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    setIsOpen(false);
  };

  return (
    <div ref={searchRef} className="relative w-full max-w-md">
      <input
        type="text"
        placeholder="Search products..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && query.trim()) handleSearch(query);
        }}
        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
      />

      {isOpen && (
        <div className="absolute top-full mt-2 w-full bg-white border border-gray-300 rounded-lg shadow-lg max-h-96 overflow-y-auto z-50">
          {results.length > 0 ? (
            results.map((result) => (
              <button
                key={result.id}
                onClick={() => handleSearch(result.title)}
                className="w-full text-left px-4 py-3 hover:bg-gray-100 border-b last:border-b-0 flex gap-3"
              >
                {result.image_url && (
                  <img
                    src={result.image_url}
                    alt={result.title}
                    className="w-12 h-12 object-cover rounded"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{result.title}</p>
                </div>
              </button>
            ))
          ) : query.trim() ? (
            <div className="px-4 py-3 text-gray-500 text-sm">No results found</div>
          ) : recentSearches.length > 0 ? (
            <div>
              <p className="px-4 py-2 text-xs font-semibold text-gray-600">Recent Searches</p>
              {recentSearches.map((search) => (
                <button
                  key={search}
                  onClick={() => handleSearch(search)}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                >
                  {search}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
```

---

## 5. Search Results Page

Create `app/(shop)/search/page.tsx`:

```typescript
// app/(shop)/search/page.tsx
'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MeiliSearch } from 'meilisearch';
import { FilterSidebar } from '@/app/components/FilterSidebar';
import { ProductGrid } from '@/app/components/ProductGrid';

interface SearchFilters {
  category?: string[];
  size?: string[];
  color?: string[];
  price?: [number, number];
  activity_type?: string[];
  gender?: string[];
}

export default function SearchPage() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q') || '';

  const [results, setResults] = useState([]);
  const [facets, setFacets] = useState({});
  const [filters, setFilters] = useState<SearchFilters>({});
  const [loading, setLoading] = useState(false);
  const [searchTime, setSearchTime] = useState(0);

  useEffect(() => {
    async function search() {
      if (!q.trim()) return;

      setLoading(true);
      const start = Date.now();

      try {
        const client = new MeiliSearch({
          host: process.env.NEXT_PUBLIC_MEILISEARCH_HOST || 'http://localhost:7700',
          apiKey: process.env.NEXT_PUBLIC_MEILI_SEARCH_KEY,
        });

        // Build filter string from active filters
        let filterStr = '';
        if (filters.category?.length) {
          filterStr += `category IN [${filters.category.map((c) => `"${c}"`).join(',')}]`;
        }
        if (filters.price) {
          filterStr += ` AND price >= ${filters.price[0]} AND price <= ${filters.price[1]}`;
        }

        const response = await client.index('products').search(q, {
          limit: 100,
          facets: ['category', 'size', 'color', 'gender', 'activity_type'],
          filter: filterStr || undefined,
        });

        setResults(response.hits);
        setFacets(response.facetDistribution || {});
        setSearchTime(Date.now() - start);
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setLoading(false);
      }
    }

    search();
  }, [q, filters]);

  return (
    <div className="flex gap-6 p-6">
      <FilterSidebar facets={facets} onFiltersChange={setFilters} />

      <main className="flex-1">
        <h1 className="text-3xl font-bold mb-2">Search Results</h1>
        <p className="text-gray-600 mb-6">
          Found {results.length} results for "{q}" ({searchTime}ms)
        </p>

        {results.length > 0 ? (
          <ProductGrid products={results} />
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-600 mb-4">No products found matching your search.</p>
            <p className="text-sm text-gray-500">Try different keywords or filters.</p>
          </div>
        )}
      </main>
    </div>
  );
}
```

---

## 6. Filter Sidebar Component

Create `app/components/FilterSidebar.tsx`:

```typescript
// app/components/FilterSidebar.tsx
'use client';

import { useState } from 'react';

interface FilterSidebarProps {
  facets: Record<string, Record<string, number>>;
  onFiltersChange: (filters: any) => void;
}

export function FilterSidebar({ facets, onFiltersChange }: FilterSidebarProps) {
  const [selectedFilters, setSelectedFilters] = useState({
    category: [] as string[],
    size: [] as string[],
    color: [] as string[],
    gender: [] as string[],
  });

  const [priceRange, setPriceRange] = useState<[number, number]>([0, 500]);

  const handleFilterChange = (filterType: string, value: string) => {
    setSelectedFilters((prev) => {
      const updated = { ...prev };
      const arr = updated[filterType] || [];
      const idx = arr.indexOf(value);
      if (idx > -1) {
        arr.splice(idx, 1);
      } else {
        arr.push(value);
      }
      updated[filterType] = arr;
      return updated;
    });

    onFiltersChange({
      ...selectedFilters,
      price: priceRange,
    });
  };

  const handleClearAll = () => {
    setSelectedFilters({
      category: [],
      size: [],
      color: [],
      gender: [],
    });
    setPriceRange([0, 500]);
    onFiltersChange({});
  };

  const renderFilterGroup = (title: string, key: string) => {
    const options = facets[key] || {};
    if (Object.keys(options).length === 0) return null;

    return (
      <div key={key} className="border-b pb-4 mb-4">
        <h3 className="font-bold text-sm mb-3">{title}</h3>
        <div className="space-y-2">
          {Object.entries(options).map(([option, count]) => (
            <label key={option} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedFilters[key]?.includes(option) || false}
                onChange={() => handleFilterChange(key, option)}
                className="w-4 h-4"
              />
              <span className="text-sm">{option}</span>
              <span className="text-xs text-gray-500">({count})</span>
            </label>
          ))}
        </div>
      </div>
    );
  };

  return (
    <aside className="w-48 bg-gray-50 p-4 rounded-lg h-fit">
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-bold">Filters</h2>
        {(selectedFilters.category.length > 0 ||
          selectedFilters.size.length > 0 ||
          selectedFilters.color.length > 0) && (
          <button
            onClick={handleClearAll}
            className="text-xs text-blue-600 hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {renderFilterGroup('Category', 'category')}
      {renderFilterGroup('Size', 'size')}
      {renderFilterGroup('Color', 'color')}
      {renderFilterGroup('Gender', 'gender')}

      <div className="border-b pb-4 mb-4">
        <h3 className="font-bold text-sm mb-3">Price</h3>
        <div className="space-y-2">
          <input
            type="range"
            min="0"
            max="500"
            value={priceRange[0]}
            onChange={(e) => {
              const newRange: [number, number] = [parseInt(e.target.value), priceRange[1]];
              setPriceRange(newRange);
              onFiltersChange({ ...selectedFilters, price: newRange });
            }}
            className="w-full"
          />
          <input
            type="range"
            min="0"
            max="500"
            value={priceRange[1]}
            onChange={(e) => {
              const newRange: [number, number] = [priceRange[0], parseInt(e.target.value)];
              setPriceRange(newRange);
              onFiltersChange({ ...selectedFilters, price: newRange });
            }}
            className="w-full"
          />
          <p className="text-sm text-gray-600">
            ${priceRange[0]} - ${priceRange[1]}
          </p>
        </div>
      </div>
    </aside>
  );
}
```

---

## 7. CSV Product Import

### CSV Format Specification

```csv
title,handle,description,category,price_usd,size,color,material,activity_type,weather_rating,gender,weight_grams,waterproof_rating,image_url
Alpine Summit Jacket,alpine-summit-jacket,Premium waterproof alpine jacket with DWR coating,Jackets,349.99,XS/S/M/L/XL,Black/Navy/Red,Gore-Tex,Mountaineering,Extreme,Unisex,650,5,https://example.com/alpine.jpg
Trail Hikers Boot,trail-hikers-boot,Lightweight trekking boot with ankle support,Footwear,129.99,6-13,Brown/Black,Leather/Mesh,Hiking,Moderate,Unisex,800,4,https://example.com/boot.jpg
```

### Import Script

Create `scripts/import-products.ts`:

```typescript
// scripts/import-products.ts
import csv from 'csv-parser';
import fs from 'fs';
import { createMedusaApp } from '@medusajs/medusa';

interface ProductRow {
  title: string;
  handle: string;
  description: string;
  category: string;
  price_usd: string;
  size: string;
  color: string;
  material: string;
  activity_type: string;
  weather_rating: string;
  gender: string;
  weight_grams: string;
  waterproof_rating: string;
  image_url: string;
}

async function importProducts(csvFile: string, dryRun = false) {
  const app = await createMedusaApp();
  const productService = app.container.resolve('productService');

  const products: ProductRow[] = [];

  console.log(`Reading CSV from ${csvFile}...`);

  await new Promise((resolve, reject) => {
    fs.createReadStream(csvFile)
      .pipe(csv())
      .on('data', (row: ProductRow) => products.push(row))
      .on('end', resolve)
      .on('error', reject);
  });

  console.log(`Found ${products.length} products to import`);

  for (const row of products) {
    try {
      const sizes = row.size.split('/').map((s) => s.trim());
      const colors = row.color.split('/').map((c) => c.trim());

      // Create product
      const product = await productService.create({
        title: row.title,
        handle: row.handle,
        description: row.description,
        metadata: {
          category: row.category,
          material: row.material,
          activity_type: row.activity_type,
          weather_rating: row.weather_rating,
          gender: row.gender,
          weight_grams: parseInt(row.weight_grams),
          waterproof_rating: parseInt(row.waterproof_rating),
        },
      });

      // Create variants for each size/color combo
      for (const size of sizes) {
        for (const color of colors) {
          await productService.addVariant(product.id, {
            title: `${row.title} - ${size} ${color}`,
            options: [
              { option_id: 'size', value: size },
              { option_id: 'color', value: color },
            ],
            prices: [
              {
                currency_code: 'usd',
                amount: Math.round(parseFloat(row.price_usd) * 100),
              },
              {
                currency_code: 'cad',
                amount: Math.round(parseFloat(row.price_usd) * 130 * 100), // 1.30 conversion
              },
            ],
          });
        }
      }

      if (!dryRun) {
        console.log(`✓ Imported ${row.title}`);
      } else {
        console.log(`[DRY RUN] Would import ${row.title}`);
      }
    } catch (error) {
      console.error(`✗ Failed to import ${row.title}:`, error);
    }
  }

  console.log('Import complete');
  process.exit(0);
}

// Usage: npx ts-node scripts/import-products.ts products.csv [--dry-run]
const file = process.argv[2] || 'products.csv';
const dryRun = process.argv.includes('--dry-run');
importProducts(file, dryRun).catch((error) => {
  console.error(error);
  process.exit(1);
});
```

Run the import:
```bash
# Dry run to validate
npx ts-node scripts/import-products.ts products.csv --dry-run

# Actual import
npx ts-node scripts/import-products.ts products.csv
```

---

## 8. Inventory Management

### Low Stock Alert Subscriber

Create `src/subscribers/low-stock-alert.ts`:

```typescript
// src/subscribers/low-stock-alert.ts
import { EventBusService } from '@medusajs/medusa';

class LowStockAlertSubscriber {
  constructor(private container) {}

  async onInventoryUpdated({ variant_id, quantity }): Promise<void> {
    if (quantity > 0 && quantity <= 5) {
      console.warn(`Low stock alert: Variant ${variant_id} has only ${quantity} units`);
      // Send notification to admin
    }

    if (quantity === 0) {
      console.warn(`Out of stock: Variant ${variant_id} is now unavailable`);
    }
  }
}

export default LowStockAlertSubscriber;
```

---

## 9. Performance at Scale

### Caching Strategy

In Next.js 14+, use fetch cache + revalidation:

```typescript
// lib/products.ts
export async function getProduct(handle: string) {
  const res = await fetch(`${process.env.MEDUSA_API}/admin/products?handle=${handle}`, {
    next: { revalidate: 3600, tags: [`product-${handle}`] },
  });
  return res.json();
}

// Revalidate on product update
import { revalidateTag } from 'next/cache';
revalidateTag(`product-${handle}`);
```

### Incremental Static Regeneration

Configure ISR for product pages:

```typescript
// app/(shop)/products/[handle]/page.tsx
export async function generateStaticParams() {
  // Pre-generate top 100 products
  const products = await fetch(`${process.env.MEDUSA_API}/admin/products?limit=100`);
  return products.map((p) => ({ handle: p.handle }));
}

export const revalidate = 86400; // Revalidate daily
```

### Search Response Optimization

Meilisearch handles ~1000 SKUs with sub-50ms response times. Configure:

```typescript
// Pagination: cap at 100 results
const response = await index.search(query, { limit: 100 });

// Use offset-based pagination for browsing
const page = searchParams.get('page') || '1';
const offset = (parseInt(page) - 1) * 20;
```

### Image Optimization

Use Next.js Image component with dynamic sizing:

```typescript
import Image from 'next/image';

export function ProductCard({ product }) {
  return (
    <Image
      src={product.image_url}
      alt={product.title}
      width={300}
      height={300}
      className="object-cover"
      priority={false}
    />
  );
}
```

---

## Environment Variables

```bash
# .env.local
NEXT_PUBLIC_MEILISEARCH_HOST=http://localhost:7700
NEXT_PUBLIC_MEILI_SEARCH_KEY=your-search-key
MEILI_MASTER_KEY=your-master-key
MEILISEARCH_HOST=http://meilisearch:7700
MEDUSA_API=http://localhost:9000
```

---

## Checklist

- [ ] Docker Compose Meilisearch running
- [ ] Meilisearch plugin configured in Medusa
- [ ] Index settings applied (searchable, filterable, sortable attributes)
- [ ] Event subscribers created and enabled
- [ ] Full reindex script tested
- [ ] SearchBar component integrated
- [ ] Search results page and filters tested
- [ ] CSV import script validates and creates products
- [ ] Inventory tracking enabled
- [ ] Image optimization configured
- [ ] ISR and caching strategy verified
- [ ] Performance tested at scale (~1000 SKUs)
