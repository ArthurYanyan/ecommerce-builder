# Module 3: Frontend Core Pages
## Next.js 14+ Ecommerce Frontend

**Project Context:** Ecommerce store built with Next.js 14+ App Router, Tailwind CSS + shadcn/ui, Medusa.js v2 backend.

> **Customization Note:** Replace all `{{STORE_NAME}}` and brand-specific values with the user's actual store information. The examples below use 'Summit Outfitters' as a default.

---

## 1. Medusa Client Setup (`lib/medusa/client.ts`)

The Medusa client is your single point of contact with the backend. Build it as a type-safe HTTP wrapper with built-in error handling.

```typescript
// lib/medusa/client.ts
import { QueryClient } from '@tanstack/react-query'

export const MEDUSA_API_URL = process.env.NEXT_PUBLIC_MEDUSA_URL || 'http://localhost:9000'

interface FetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  headers?: Record<string, string>
  body?: unknown
  cache?: RequestCache
  tags?: string[]
}

// Core HTTP client for Medusa API
export async function medusaFetch<T>(
  path: string,
  options: FetchOptions = {}
): Promise<T> {
  const url = `${MEDUSA_API_URL}${path}`

  try {
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: options.cache || 'default',
      ...(options.tags && { next: { tags: options.tags } }),
    })

    if (!response.ok) {
      throw new Error(`Medusa API error: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error(`Failed to fetch ${path}:`, error)
    throw error
  }
}

// Product API helpers
export async function getProducts(filters?: {
  collection_id?: string
  category_id?: string
  limit?: number
  offset?: number
}) {
  const params = new URLSearchParams()
  if (filters?.collection_id) params.append('collection_id', filters.collection_id)
  if (filters?.category_id) params.append('category_id', filters.category_id)
  params.append('limit', String(filters?.limit || 24))
  params.append('offset', String(filters?.offset || 0))

  return medusaFetch(`/store/products?${params}`, {
    cache: 'revalidate',
    tags: ['products'],
  })
}

export async function getProductByHandle(handle: string) {
  return medusaFetch(`/store/products/${handle}`, {
    cache: 'revalidate',
    tags: [`product-${handle}`],
  })
}

export async function getCollections() {
  return medusaFetch('/store/collections', {
    cache: 'revalidate',
    tags: ['collections'],
  })
}

// Cart API helpers
export async function createCart() {
  return medusaFetch('/store/carts', {
    method: 'POST',
    cache: 'no-store',
  })
}

export async function getCart(cartId: string) {
  return medusaFetch(`/store/carts/${cartId}`, {
    cache: 'no-store',
  })
}

export async function addToCart(cartId: string, items: Array<{ variant_id: string; quantity: number }>) {
  return medusaFetch(`/store/carts/${cartId}/line-items`, {
    method: 'POST',
    body: { items },
    cache: 'no-store',
  })
}

// React Query setup for CSR data fetching
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60000, // 1 minute
      gcTime: 300000, // 5 minutes (formerly cacheTime)
    },
  },
})
```

**Error Handling Pattern:** Wrap API calls in try-catch blocks on client components. For server components, let errors propagate to Next.js error boundaries.

---

## 2. Root Layout (`app/layout.tsx`)

The root layout sets up global providers, fonts, and metadata. Use Suspense boundaries for provider setup.

```typescript
// app/layout.tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { CartProvider } from '@/providers/CartProvider'
import { ToastProvider } from '@/providers/ToastProvider'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: '{{STORE_NAME}} | {{BRAND_DESCRIPTION}}',
  description: '{{BRAND_DESCRIPTION}}',
  keywords: '{{STORE_KEYWORDS}}',
  authors: [{ name: '{{STORE_NAME}}' }],
  openGraph: {
    title: '{{STORE_NAME}}',
    description: '{{BRAND_DESCRIPTION}}',
    url: 'https://{{STORE_DOMAIN}}',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '{{STORE_NAME}}',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex flex-col min-h-screen bg-white text-gray-900">
        {/* Provider wrappers handle cart state and toast notifications globally */}
        <CartProvider>
          <ToastProvider>
            {children}
          </ToastProvider>
        </CartProvider>
      </body>
    </html>
  )
}
```

---

## 3. Header Component (`components/layout/Header.tsx`)

A sticky, responsive header featuring logo, navigation, search, and cart icon. Use Sheet for mobile menu.

```typescript
// components/layout/Header.tsx
'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Menu, Search, ShoppingCart, X } from 'lucide-react'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { useCart } from '@/hooks/useCart'

export function Header() {
  const [searchOpen, setSearchOpen] = useState(false)
  const { cart } = useCart()

  const itemCount = cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0

  const navItems = [
    { label: 'Shop', href: '/products' },
    { label: 'Categories', href: '#' }, // Mega-menu trigger on desktop
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ]

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo */}
          <Link href="/" className="flex-shrink-0 font-bold text-xl">
            {{STORE_NAME}}
          </Link>

          {/* Desktop navigation */}
          <nav className="hidden md:flex gap-8">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-sm font-medium text-gray-700 hover:text-gray-900 transition"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right section: Search, Cart, Menu */}
          <div className="flex items-center gap-4">

            {/* Search bar */}
            {searchOpen ? (
              <input
                type="text"
                placeholder="Search products..."
                className="hidden md:flex px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
                onBlur={() => setSearchOpen(false)}
              />
            ) : (
              <button onClick={() => setSearchOpen(true)} className="p-2 text-gray-700 hover:text-gray-900">
                <Search className="w-5 h-5" />
              </button>
            )}

            {/* Cart icon with badge */}
            <Link href="/cart" className="relative p-2 text-gray-700 hover:text-gray-900">
              <ShoppingCart className="w-5 h-5" />
              {itemCount > 0 && (
                <span className="absolute top-1 right-1 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                  {itemCount}
                </span>
              )}
            </Link>

            {/* Mobile menu */}
            <Sheet>
              <SheetTrigger className="md:hidden p-2">
                <Menu className="w-5 h-5" />
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <nav className="flex flex-col gap-6 mt-8">
                  {navItems.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="text-lg font-medium text-gray-700 hover:text-gray-900"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  )
}
```

---

## 4. Footer Component (`components/layout/Footer.tsx`)

A multi-section footer with company info, navigation, newsletter signup, and payment icons.

```typescript
// components/layout/Footer.tsx
import Link from 'next/link'
import { Mail } from 'lucide-react'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="bg-gray-900 text-gray-100 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">

        {/* Main grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">

          {/* Company info */}
          <div>
            <h3 className="font-bold text-lg mb-4">{{STORE_NAME}}</h3>
            <p className="text-sm text-gray-400">
              {{BRAND_DESCRIPTION}}
            </p>
          </div>

          {/* Navigation */}
          <div>
            <h4 className="font-semibold mb-4">Shop</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/products" className="text-gray-400 hover:text-white">All Products</Link></li>
              <li><Link href="/products?category=clothing" className="text-gray-400 hover:text-white">Clothing</Link></li>
              <li><Link href="/products?category=gear" className="text-gray-400 hover:text-white">Gear</Link></li>
              <li><Link href="/products?sale=true" className="text-gray-400 hover:text-white">Sale</Link></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-semibold mb-4">Support</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/about" className="text-gray-400 hover:text-white">About Us</Link></li>
              <li><Link href="/contact" className="text-gray-400 hover:text-white">Contact</Link></li>
              <li><Link href="/shipping" className="text-gray-400 hover:text-white">Shipping Info</Link></li>
              <li><Link href="/returns" className="text-gray-400 hover:text-white">Returns</Link></li>
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h4 className="font-semibold mb-4">Newsletter</h4>
            <p className="text-sm text-gray-400 mb-3">Get updates on new products and offers.</p>
            <div className="flex">
              <input
                type="email"
                placeholder="Your email"
                className="flex-1 px-3 py-2 bg-gray-800 text-white text-sm rounded-l-md focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-r-md hover:bg-blue-700">
                <Mail className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-gray-800 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-sm text-gray-400">
            &copy; {currentYear} {{STORE_NAME}}. All rights reserved.
          </p>
          {/* Payment icons placeholder */}
          <div className="flex gap-3">
            <span className="px-3 py-1 bg-gray-800 text-xs rounded text-gray-300">Visa</span>
            <span className="px-3 py-1 bg-gray-800 text-xs rounded text-gray-300">Mastercard</span>
            <span className="px-3 py-1 bg-gray-800 text-xs rounded text-gray-300">Amex</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
```

---

## 5. Homepage (`app/(shop)/page.tsx`)

The homepage features a hero banner, category showcase, trending products carousel, and newsletter signup with ISR.

```typescript
// app/(shop)/page.tsx
import Image from 'next/image'
import Link from 'next/link'
import { getProducts, getCollections } from '@/lib/medusa/client'
import { ProductCard } from '@/components/product/ProductCard'
import { Suspense } from 'react'

export const revalidate = 3600 // Revalidate every hour (ISR)

async function FeaturedProducts() {
  const { products } = await getProducts({ limit: 8 })

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {products.slice(0, 8).map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  )
}

export default function HomePage() {
  return (
    <div>
      {/* Hero Banner */}
      <section className="relative h-96 md:h-screen overflow-hidden bg-gray-900">
        <Image
          src="/images/hero-banner.jpg"
          alt="{{STORE_NAME}} hero"
          fill
          className="object-cover opacity-60"
          priority
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-white z-10">
            <h1 className="text-4xl md:text-6xl font-bold mb-4">Ready for Adventure?</h1>
            <p className="text-lg md:text-xl mb-8 text-gray-200">{{BRAND_DESCRIPTION}}</p>
            <Link
              href="/products"
              className="inline-block px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition"
            >
              Shop Now
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold mb-12">Shop by Category</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {['Hiking Gear', 'Water Sports', 'Climbing'].map((cat) => (
            <Link
              key={cat}
              href={`/products?category=${cat.toLowerCase().replace(' ', '-')}`}
              className="group relative h-48 rounded-lg overflow-hidden"
            >
              <Image
                src={`/images/category-${cat.toLowerCase().replace(' ', '-')}.jpg`}
                alt={cat}
                fill
                className="object-cover group-hover:scale-105 transition duration-300"
              />
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/50 transition">
                <h3 className="text-2xl font-bold text-white">{cat}</h3>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Trending Products */}
      <section className="max-w-7xl mx-auto px-4 py-16 border-t">
        <h2 className="text-3xl font-bold mb-12">New Arrivals</h2>
        <Suspense fallback={<div className="text-center py-8">Loading products...</div>}>
          <FeaturedProducts />
        </Suspense>
      </section>

      {/* Newsletter */}
      <section className="bg-blue-50 py-12 mt-16">
        <div className="max-w-2xl mx-auto text-center px-4">
          <h2 className="text-2xl font-bold mb-4">Stay Updated</h2>
          <p className="text-gray-600 mb-6">Subscribe to get 10% off your first order.</p>
          <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
            <input
              type="email"
              placeholder="Enter your email"
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
            >
              Subscribe
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}
```

---

## 6. Product Listing Page (`app/(shop)/products/page.tsx`)

A fully-filtered product grid with sidebar filters, sorting, and URL-based state management using searchParams.

```typescript
// app/(shop)/products/page.tsx
import { Suspense } from 'react'
import { getProducts } from '@/lib/medusa/client'
import { ProductCard } from '@/components/product/ProductCard'
import { ProductFilters } from '@/components/product/ProductFilters'
import { ProductSort } from '@/components/product/ProductSort'

export const revalidate = 300 // 5 minutes

interface ProductsPageProps {
  searchParams: {
    category?: string
    size?: string
    color?: string
    minPrice?: string
    maxPrice?: string
    sort?: string
    page?: string
  }
}

async function ProductGrid({ searchParams }: ProductsPageProps) {
  // Build filter object from searchParams
  const filters: Record<string, any> = {
    limit: 24,
    offset: (parseInt(searchParams.page || '1') - 1) * 24,
  }

  if (searchParams.category) filters.category_id = searchParams.category
  if (searchParams.minPrice) filters.price_min = parseInt(searchParams.minPrice)
  if (searchParams.maxPrice) filters.price_max = parseInt(searchParams.maxPrice)

  // Fetch products with filters
  const { products, count } = await getProducts(filters)

  // Apply client-side sort if needed
  let sortedProducts = [...products]
  if (searchParams.sort === 'price_asc') {
    sortedProducts.sort((a, b) => (a.variants?.[0]?.prices?.[0]?.amount || 0) - (b.variants?.[0]?.prices?.[0]?.amount || 0))
  } else if (searchParams.sort === 'price_desc') {
    sortedProducts.sort((a, b) => (b.variants?.[0]?.prices?.[0]?.amount || 0) - (a.variants?.[0]?.prices?.[0]?.amount || 0))
  } else if (searchParams.sort === 'newest') {
    sortedProducts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }

  if (sortedProducts.length === 0) {
    return (
      <div className="col-span-full text-center py-12">
        <p className="text-gray-500 text-lg">No products found. Try adjusting your filters.</p>
      </div>
    )
  }

  return (
    <>
      {sortedProducts.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </>
  )
}

export default function ProductsPage({ searchParams }: ProductsPageProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Shop Products</h1>

      <div className="flex gap-8">
        {/* Sidebar Filters */}
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <ProductFilters currentFilters={searchParams} />
        </aside>

        {/* Main content */}
        <div className="flex-1">
          {/* Sort dropdown */}
          <ProductSort currentSort={searchParams.sort} />

          {/* Product grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <Suspense fallback={<SkeletonGrid count={24} />}>
              <ProductGrid searchParams={searchParams} />
            </Suspense>
          </div>

          {/* Pagination */}
          <div className="mt-12 flex justify-center gap-2">
            {/* Implement pagination links using current searchParams */}
          </div>
        </div>
      </div>
    </div>
  )
}

function SkeletonGrid({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-gray-200 h-64 rounded-lg animate-pulse" />
      ))}
    </>
  )
}
```

---

## 7. Product Card Component (`components/product/ProductCard.tsx`)

A reusable product card with image hover effect, color swatches, and quick-add button.

```typescript
// components/product/ProductCard.tsx
'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { ShoppingCart } from 'lucide-react'

interface Product {
  id: string
  handle: string
  title: string
  description?: string
  variants: Array<{
    id: string
    title: string
    prices: Array<{ amount: number; currency_code: string }>
  }>
  images: Array<{ url: string }>
  options?: Array<{ name: string; values: Array<{ value: string }> }>
}

export function ProductCard({ product }: { product: Product }) {
  const [hoveredIndex, setHoveredIndex] = useState(0)
  const [isAdding, setIsAdding] = useState(false)

  const variant = product.variants?.[0]
  const price = variant?.prices?.[0]?.amount || 0
  const displayPrice = (price / 100).toFixed(2) // Medusa stores prices in cents

  // Get color options if available
  const colorOption = product.options?.find((opt) => opt.name.toLowerCase() === 'color')
  const colors = colorOption?.values?.slice(0, 3) || []

  async function handleQuickAdd() {
    setIsAdding(true)
    // Add to cart logic will be implemented in Module 3
    setTimeout(() => setIsAdding(false), 1000)
  }

  return (
    <div className="group">
      {/* Image with hover effect */}
      <Link href={`/products/${product.handle}`}>
        <div className="relative h-64 bg-gray-100 rounded-lg overflow-hidden mb-4">
          <Image
            src={product.images?.[hoveredIndex]?.url || '/placeholder.jpg'}
            alt={product.title}
            fill
            className="object-cover group-hover:scale-105 transition duration-300"
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
          {/* Show second image on hover */}
          {product.images?.[1] && (
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition"
              onMouseEnter={() => setHoveredIndex(1)}
              onMouseLeave={() => setHoveredIndex(0)}
            >
              <Image
                src={product.images[1].url}
                alt={`${product.title} alternate`}
                fill
                className="object-cover"
              />
            </div>
          )}
        </div>
      </Link>

      {/* Product info */}
      <Link href={`/products/${product.handle}`}>
        <h3 className="font-semibold text-sm text-gray-900 truncate hover:underline">
          {product.title}
        </h3>
      </Link>

      <p className="text-lg font-bold text-gray-900 mt-1">
        ${displayPrice}
      </p>

      {/* Color swatches */}
      {colors.length > 0 && (
        <div className="flex gap-2 mt-3">
          {colors.map((color) => (
            <div
              key={color.value}
              className="w-5 h-5 rounded-full border-2 border-gray-300 cursor-pointer hover:border-gray-900"
              style={{ backgroundColor: getColorHex(color.value) }}
              title={color.value}
            />
          ))}
        </div>
      )}

      {/* Quick add button */}
      <button
        onClick={handleQuickAdd}
        disabled={isAdding}
        className="w-full mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
      >
        <ShoppingCart className="w-4 h-4" />
        {isAdding ? 'Adding...' : 'Quick Add'}
      </button>
    </div>
  )
}

// Helper to map color names to hex values
function getColorHex(colorName: string): string {
  const colorMap: Record<string, string> = {
    'Black': '#000000',
    'White': '#FFFFFF',
    'Red': '#EF4444',
    'Blue': '#3B82F6',
    'Green': '#10B981',
    'Gray': '#9CA3AF',
    'Navy': '#001F3F',
    'Charcoal': '#36454F',
  }
  return colorMap[colorName] || '#cccccc'
}
```

---

## 8. Product Detail Page (`app/(shop)/products/[handle]/page.tsx`)

The detailed product view with image gallery, size/color selection, quantity selector, and related products.

```typescript
// app/(shop)/products/[handle]/page.tsx
import { Metadata } from 'next'
import Image from 'next/image'
import { getProductByHandle, getProducts } from '@/lib/medusa/client'
import { ProductImageGallery } from '@/components/product/ProductImageGallery'
import { AddToCartForm } from '@/components/product/AddToCartForm'
import { ProductAccordion } from '@/components/product/ProductAccordion'
import { notFound } from 'next/navigation'

export const revalidate = 300

export async function generateMetadata({
  params,
}: {
  params: { handle: string }
}): Promise<Metadata> {
  const { product } = await getProductByHandle(params.handle).catch(() => ({ product: null }))

  if (!product) return { title: 'Product Not Found' }

  const price = product.variants?.[0]?.prices?.[0]?.amount || 0
  const displayPrice = (price / 100).toFixed(2)

  return {
    title: `${product.title} | {{STORE_NAME}}`,
    description: product.description || '{{BRAND_DESCRIPTION}}',
    openGraph: {
      title: product.title,
      description: product.description,
      images: [product.images?.[0]?.url || '/placeholder.jpg'],
      type: 'product',
    },
  }
}

// Generate static paths for top products
export async function generateStaticParams() {
  const { products } = await getProducts({ limit: 50 })
  return products.map((product) => ({ handle: product.handle }))
}

export default async function ProductDetailPage({
  params,
}: {
  params: { handle: string }
}) {
  const { product } = await getProductByHandle(params.handle).catch(() => ({ product: null }))

  if (!product) notFound()

  const price = product.variants?.[0]?.prices?.[0]?.amount || 0
  const displayPrice = (price / 100).toFixed(2)

  // Get related products
  const { products: relatedProducts } = await getProducts({ limit: 4 })

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">

        {/* Left: Image gallery */}
        <div>
          <ProductImageGallery images={product.images || []} />
        </div>

        {/* Right: Product info and add to cart */}
        <div>
          <h1 className="text-3xl font-bold mb-2">{product.title}</h1>
          <p className="text-2xl font-bold text-gray-900 mb-4">${displayPrice}</p>

          <p className="text-gray-600 mb-6 leading-relaxed">
            {product.description}
          </p>

          {/* Add to cart form with size/color selection */}
          <AddToCartForm product={product} />

          {/* Product details accordion */}
          <ProductAccordion product={product} />
        </div>
      </div>

      {/* Related products section */}
      <section className="border-t pt-12">
        <h2 className="text-2xl font-bold mb-8">You Might Also Like</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {relatedProducts.slice(0, 4).map((relProd) => (
            <Link key={relProd.id} href={`/products/${relProd.handle}`} className="group">
              <div className="relative h-48 bg-gray-100 rounded-lg overflow-hidden mb-3">
                <Image
                  src={relProd.images?.[0]?.url || '/placeholder.jpg'}
                  alt={relProd.title}
                  fill
                  className="object-cover group-hover:scale-105 transition"
                />
              </div>
              <p className="font-semibold text-sm truncate">{relProd.title}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
```

---

## 9. Cart Page (`app/(shop)/cart/page.tsx`)

Display cart items with adjustment controls, order summary, and checkout CTA. Use CartContext for state.

```typescript
// app/(shop)/cart/page.tsx
'use client'

import { useCart } from '@/hooks/useCart'
import Image from 'next/image'
import Link from 'next/link'
import { Trash2, Plus, Minus } from 'lucide-react'

export default function CartPage() {
  const { cart, removeItem, updateQuantity } = useCart()

  if (!cart?.items || cart.items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 className="text-3xl font-bold mb-4">Your Cart is Empty</h1>
        <p className="text-gray-600 mb-8">Start shopping to add items to your cart.</p>
        <Link
          href="/products"
          className="inline-block px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
        >
          Continue Shopping
        </Link>
      </div>
    )
  }

  const subtotal = cart.items.reduce((sum, item) => {
    const price = item.variant?.prices?.[0]?.amount || 0
    return sum + price * item.quantity
  }, 0)

  const estimatedShipping = subtotal > 10000 ? 0 : 1500 // Free shipping over $100
  const estimatedTax = Math.round(subtotal * 0.08) // Simplified 8% tax
  const total = subtotal + estimatedShipping + estimatedTax

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Shopping Cart</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Cart items */}
        <div className="lg:col-span-2">
          <div className="space-y-4 border-b pb-6">
            {cart.items.map((item) => {
              const price = item.variant?.prices?.[0]?.amount || 0
              const displayPrice = (price / 100).toFixed(2)

              return (
                <div key={item.id} className="flex gap-4 pb-4 border-b">
                  {/* Product image */}
                  <div className="relative h-24 w-24 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                    <Image
                      src={item.variant?.product?.images?.[0]?.url || '/placeholder.jpg'}
                      alt={item.variant?.product?.title || 'Product'}
                      fill
                      className="object-cover"
                    />
                  </div>

                  {/* Product details */}
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">
                      {item.variant?.product?.title}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {item.variant?.title}
                    </p>
                    <p className="font-bold text-gray-900 mt-2">${displayPrice}</p>
                  </div>

                  {/* Quantity and remove */}
                  <div className="flex flex-col items-end gap-4">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-red-600 hover:text-red-700 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-2 border rounded-lg">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="p-1 text-gray-600 hover:text-gray-900 disabled:opacity-50"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-2 text-sm font-semibold">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="p-1 text-gray-600 hover:text-gray-900"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Order summary sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-gray-50 rounded-lg p-6 sticky top-20">
            <h2 className="text-xl font-bold mb-6">Order Summary</h2>

            <div className="space-y-3 mb-6 pb-6 border-b">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-semibold">${(subtotal / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Shipping</span>
                <span className="font-semibold">
                  {estimatedShipping === 0 ? 'FREE' : `$${(estimatedShipping / 100).toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Est. Tax</span>
                <span className="font-semibold">${(estimatedTax / 100).toFixed(2)}</span>
              </div>
            </div>

            <div className="flex justify-between text-lg font-bold mb-6">
              <span>Total</span>
              <span>${(total / 100).toFixed(2)}</span>
            </div>

            <Link
              href="/checkout"
              className="block w-full px-4 py-3 bg-blue-600 text-white text-center font-semibold rounded-lg hover:bg-blue-700 transition mb-3"
            >
              Proceed to Checkout
            </Link>

            <Link
              href="/products"
              className="block w-full px-4 py-3 bg-white text-gray-900 border border-gray-300 text-center font-semibold rounded-lg hover:bg-gray-50 transition"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
```

---

## 10. Checkout Page (`app/(shop)/checkout/page.tsx`)

Multi-step or single-page checkout with contact, shipping, method selection, and payment placeholder.

```typescript
// app/(shop)/checkout/page.tsx
'use client'

import { useState } from 'react'
import { useCart } from '@/hooks/useCart'
import Link from 'next/link'

interface CheckoutFormData {
  email: string
  firstName: string
  lastName: string
  address: string
  city: string
  state: string
  postalCode: string
  country: string
  shippingMethod: 'standard' | 'express' | 'overnight'
}

export default function CheckoutPage() {
  const { cart } = useCart()
  const [step, setStep] = useState<'contact' | 'shipping' | 'payment' | 'review'>('contact')
  const [formData, setFormData] = useState<CheckoutFormData>({
    email: '',
    firstName: '',
    lastName: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'US',
    shippingMethod: 'standard',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  if (!cart?.items || cart.items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Your cart is empty</h1>
        <Link href="/products" className="text-blue-600 hover:underline">
          Return to shopping
        </Link>
      </div>
    )
  }

  // Calculate totals
  const subtotal = cart.items.reduce((sum, item) => {
    const price = item.variant?.prices?.[0]?.amount || 0
    return sum + price * item.quantity
  }, 0)

  const shippingCost = formData.shippingMethod === 'standard' ? 1500 : formData.shippingMethod === 'express' ? 2500 : 4000
  const tax = Math.round(subtotal * 0.08)
  const total = subtotal + shippingCost + tax

  function validateStep(currentStep: typeof step): boolean {
    const newErrors: Record<string, string> = {}

    if (currentStep === 'contact') {
      if (!formData.email) newErrors.email = 'Email is required'
      if (!formData.firstName) newErrors.firstName = 'First name is required'
      if (!formData.lastName) newErrors.lastName = 'Last name is required'
    }

    if (currentStep === 'shipping') {
      if (!formData.address) newErrors.address = 'Address is required'
      if (!formData.city) newErrors.city = 'City is required'
      if (!formData.state) newErrors.state = 'State is required'
      if (!formData.postalCode) newErrors.postalCode = 'Postal code is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function handleNext() {
    if (!validateStep(step)) return

    const steps: Array<typeof step> = ['contact', 'shipping', 'payment', 'review']
    const nextIndex = steps.indexOf(step) + 1
    if (nextIndex < steps.length) {
      setStep(steps[nextIndex])
    }
  }

  function handleInputChange(field: keyof CheckoutFormData, value: string) {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Checkout form */}
        <div className="lg:col-span-2">

          {/* Step indicator */}
          <div className="flex gap-2 mb-8">
            {['contact', 'shipping', 'payment', 'review'].map((s, i) => (
              <div key={s} className={`flex-1 h-1 rounded ${step === s ? 'bg-blue-600' : 'bg-gray-300'}`} />
            ))}
          </div>

          {/* Contact Information Step */}
          {step === 'contact' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold mb-6">Contact Information</h2>
              <input
                type="email"
                placeholder="Email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.email ? 'border-red-500' : 'border-gray-300'}`}
              />
              {errors.email && <p className="text-red-600 text-sm">{errors.email}</p>}

              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="First Name"
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.firstName ? 'border-red-500' : 'border-gray-300'}`}
                />
                <input
                  type="text"
                  placeholder="Last Name"
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.lastName ? 'border-red-500' : 'border-gray-300'}`}
                />
              </div>
            </div>
          )}

          {/* Shipping Address Step */}
          {step === 'shipping' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold mb-6">Shipping Address</h2>
              <input
                type="text"
                placeholder="Street Address"
                value={formData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.address ? 'border-red-500' : 'border-gray-300'}`}
              />
              {errors.address && <p className="text-red-600 text-sm">{errors.address}</p>}

              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="City"
                  value={formData.city}
                  onChange={(e) => handleInputChange('city', e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.city ? 'border-red-500' : 'border-gray-300'}`}
                />
                <select
                  value={formData.state}
                  onChange={(e) => handleInputChange('state', e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.state ? 'border-red-500' : 'border-gray-300'}`}
                >
                  <option value="">Select State</option>
                  <option value="CA">California</option>
                  <option value="CO">Colorado</option>
                  <option value="WA">Washington</option>
                  {/* Add all US states */}
                </select>
              </div>

              <input
                type="text"
                placeholder="Postal Code"
                value={formData.postalCode}
                onChange={(e) => handleInputChange('postalCode', e.target.value)}
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.postalCode ? 'border-red-500' : 'border-gray-300'}`}
              />

              <h3 className="font-semibold mt-6">Shipping Method</h3>
              <div className="space-y-2">
                {[
                  { id: 'standard', label: 'Standard (5-7 days)', cost: 15 },
                  { id: 'express', label: 'Express (2-3 days)', cost: 25 },
                  { id: 'overnight', label: 'Overnight', cost: 40 },
                ].map((method) => (
                  <label key={method.id} className="flex items-center p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="shippingMethod"
                      value={method.id}
                      checked={formData.shippingMethod === method.id}
                      onChange={(e) => handleInputChange('shippingMethod', e.target.value as any)}
                      className="w-4 h-4"
                    />
                    <span className="flex-1 ml-3 font-medium">{method.label}</span>
                    <span className="text-gray-600">${method.cost}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Payment Step (Module 4 territory) */}
          {step === 'payment' && (
            <div>
              <h2 className="text-xl font-bold mb-6">Payment</h2>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center text-gray-500">
                <p>Stripe Elements payment form will be integrated in Module 4</p>
              </div>
            </div>
          )}

          {/* Review Step */}
          {step === 'review' && (
            <div>
              <h2 className="text-xl font-bold mb-6">Review Your Order</h2>
              <div className="bg-gray-50 rounded-lg p-6 space-y-3">
                <p><strong>Email:</strong> {formData.email}</p>
                <p><strong>Ship To:</strong> {formData.firstName} {formData.lastName}, {formData.address}, {formData.city}, {formData.state}</p>
                <p><strong>Shipping:</strong> {formData.shippingMethod}</p>
              </div>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex gap-4 mt-8">
            <button
              onClick={() => {
                const steps: Array<typeof step> = ['contact', 'shipping', 'payment', 'review']
                const prevIndex = steps.indexOf(step) - 1
                if (prevIndex >= 0) setStep(steps[prevIndex])
              }}
              disabled={step === 'contact'}
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg font-semibold hover:bg-gray-50 disabled:opacity-50"
            >
              Back
            </button>
            <button
              onClick={handleNext}
              className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700"
            >
              {step === 'review' ? 'Place Order' : 'Continue'}
            </button>
          </div>
        </div>

        {/* Order summary sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-gray-50 rounded-lg p-6 sticky top-20 space-y-4">
            <h2 className="text-lg font-bold">Order Summary</h2>

            <div className="space-y-2 border-b pb-4 max-h-48 overflow-y-auto">
              {cart.items.map((item) => {
                const price = item.variant?.prices?.[0]?.amount || 0
                return (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span>{item.variant?.product?.title} × {item.quantity}</span>
                    <span>${((price * item.quantity) / 100).toFixed(2)}</span>
                  </div>
                )
              })}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span>${(subtotal / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Shipping</span><span>${(shippingCost / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Tax</span><span>${(tax / 100).toFixed(2)}</span></div>
            </div>

            <div className="border-t pt-4 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>${(total / 100).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
```

---

## 11. Account Pages (`app/(shop)/account/`)

Create these file structure and implement progressively:

```
app/(shop)/account/
├── page.tsx           // Login/Register page
├── orders/
│   ├── page.tsx       // Order history
│   └── [id]/
│       └── page.tsx   // Order detail
├── addresses/
│   ├── page.tsx       // Address book
│   └── [id]/
│       └── page.tsx   // Edit address
└── settings/
    └── page.tsx       // Profile settings
```

**Key patterns:**
- Protect pages with middleware authentication check
- Use form validation for address and password changes
- Display order status badges (Processing, Shipped, Delivered)
- Allow add/edit/delete for addresses with confirmation dialogs

---

## 12. Responsive Design Patterns

### Mobile-First Approach
- Start with mobile styles in base CSS
- Add breakpoints: `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`
- Use Tailwind's responsive prefixes: `md:grid-cols-3`, `lg:hidden`

### Touch-Friendly Targets
- Minimum 44×44px touch targets (buttons, links)
- Use `p-3` (12px padding) or `p-4` (16px padding) for interactive elements
- Increase spacing on mobile: `gap-4` on mobile → `gap-6` on desktop

### Swipeable Galleries
```typescript
// Use react-swiper or native touch events for image galleries on mobile
<div className="overflow-x-auto snap-x snap-mandatory">
  {images.map((img) => (
    <div key={img.id} className="snap-center flex-shrink-0 w-full">
      <Image src={img.url} alt="Product" fill className="object-cover" />
    </div>
  ))}
</div>
```

### Collapsible Filters
```typescript
<Sheet>
  <SheetTrigger className="lg:hidden">Filters</SheetTrigger>
  <SheetContent side="left" className="w-80">
    <ProductFilters />
  </SheetContent>
</Sheet>
```

---

## 13. Performance Patterns

### Image Optimization
```typescript
// Always use next/image with proper sizing
<Image
  src={url}
  alt={alt}
  width={400}
  height={400}
  sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
  className="object-cover"
/>
```

### Skeleton Loading States
```typescript
// Use Suspense + skeleton components for data-dependent sections
<Suspense fallback={<ProductGridSkeleton count={24} />}>
  <ProductGrid />
</Suspense>

function ProductGridSkeleton({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-gray-200 h-64 rounded-lg animate-pulse" />
      ))}
    </>
  )
}
```

### Dynamic Imports
```typescript
// Use for heavy components like image galleries or advanced filters
const ProductImageGallery = dynamic(() => import('@/components/product/ProductImageGallery'), {
  loading: () => <div className="h-96 bg-gray-100 rounded-lg animate-pulse" />,
})
```

### Revalidation Strategies
```typescript
// ISR for static pages with periodic updates
export const revalidate = 3600 // Revalidate every hour

// On-demand revalidation after mutations
revalidatePath('/products')
revalidateTag('products')
```

---

## Summary

This Module 3 guide provides:

1. **Type-safe Medusa client** with built-in error handling
2. **Root layout** with global providers and SEO metadata
3. **Header/Footer** components with responsive design
4. **Homepage** with ISR, hero banner, and product showcase
5. **Product listing** with URL-based filtering and pagination
6. **Product cards** with hover states and quick-add
7. **Product detail** with image gallery, variants, and related products
8. **Cart page** with quantity management and order summary
9. **Checkout flow** with multi-step validation and shipping options
10. **Account structure** for orders and address management
11. **Mobile-first responsive patterns** with touch optimization
12. **Performance best practices** using Suspense, dynamic imports, and ISR

All code emphasizes developer clarity and is structured for extension in subsequent modules (payment integration, order management, analytics).
