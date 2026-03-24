# Module 4: Payment System Integration

> **Customization Note:** Replace `{{STORE_NAME}}` with the user's actual store name. Currency configuration should match the user's target markets.

**Project**: {{STORE_NAME}} (Next.js 14+ App Router with Medusa.js v2 backend)
**Currencies**: USD (US) + CAD (Canada)
**Payment Providers**: Stripe + PayPal
**Updated**: 2026-03-23

> This module covers two payment providers. Stripe handles credit/debit cards, Apple Pay, and Google Pay. PayPal offers its own checkout flow popular with North American shoppers who prefer not to enter card details. Both are configured so the customer can choose at checkout.

---

## 1. Stripe Account Setup

### Create Stripe Account Checklist

- [ ] Go to [stripe.com](https://stripe.com) and create a business account
- [ ] Verify email address
- [ ] Complete identity verification (required for live transactions)
- [ ] Accept Stripe Terms of Service and Privacy Policy
- [ ] Set business type to "E-commerce" or "Retail"
- [ ] Add business information (your business address and tax ID)

### Enable Multi-Currency Support

1. Navigate to **Settings** > **Business Settings** > **Currencies**
2. Enable USD (default in US)
3. Enable CAD (for Canada region)
4. Set default display currency to USD

### Configure Apple Pay and Google Pay

1. Go to **Settings** > **Payment Methods**
2. Under **Wallet payments**, enable:
   - **Apple Pay**: No additional setup required if HTTPS domain is registered
   - **Google Pay**: No additional setup required
3. Verify your domain in **Settings** > **Domains**:
   - Add your production domain (e.g., `{{STORE_SLUG}}.com`)
   - Add your staging domain if applicable

### Retrieve API Keys

1. Navigate to **Developers** > **API Keys**
2. Copy both keys and store securely in `.env.local`:
   ```
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_... (or pk_test_... for testing)
   STRIPE_SECRET_KEY=sk_live_... (or sk_test_... for testing)
   STRIPE_WEBHOOK_SECRET=whsec_... (configured in webhook settings)
   ```
3. For testing, use test mode API keys (prefixed with `pk_test_` and `sk_test_`)

---

## 2. Medusa Stripe Plugin Configuration

### Install Stripe Payment Plugin

In your Medusa backend directory, install the official Stripe plugin:

```bash
npm install @medusajs/payment-stripe
```

### Configure in medusa-config.ts

Update your Medusa configuration file to register the Stripe payment plugin:

```typescript
// medusa-config.ts
import { loadEnv } from "@medusajs/medusa";

loadEnv(process.env.NODE_ENV, process.cwd());

const plugins = [
  // ... other plugins
  {
    resolve: "@medusajs/payment-stripe",
    options: {
      api_key: process.env.STRIPE_API_KEY,
      webhook_secret: process.env.STRIPE_WEBHOOK_SECRET,
    },
  },
];

export default defineConfig({
  projectConfig: {
    // ... your other config
  },
  plugins,
});
```

### Set Up Payment Provider for Regions

Ensure your Medusa database has two regions configured:

```typescript
// In your migrations or seed data
const regions = [
  {
    name: "United States",
    currency_code: "usd",
    tax_rate: 0, // Tax calculated per state
    payment_providers: ["stripe"],
    fulfillment_providers: ["default"],
    countries: [840], // ISO 3166-1 numeric code for US
  },
  {
    name: "Canada",
    currency_code: "cad",
    tax_rate: 0.05, // GST/HST varies by province
    payment_providers: ["stripe"],
    fulfillment_providers: ["default"],
    countries: [124], // ISO 3166-1 numeric code for Canada
  },
];
```

---

## 3. Stripe Client Setup (Storefront)

### Install Stripe React Libraries

In your Next.js frontend directory:

```bash
npm install @stripe/stripe-js @stripe/react-stripe-js
```

### Create Stripe Provider Wrapper Component

Create a reusable wrapper component that initializes Stripe and provides it to your checkout flow.

**`app/components/stripe-provider.tsx`**:

```typescript
'use client';

import React, { useMemo } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';

interface StripeProviderProps {
  children: React.ReactNode;
}

export function StripeProvider({ children }: StripeProviderProps) {
  // Load Stripe with publishable key
  const stripePromise = useMemo(() => {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!key) {
      throw new Error('Stripe publishable key is not configured');
    }
    return loadStripe(key, {
      locale: 'en', // Customize as needed for bilingual support
    });
  }, []);

  // Configure appearance to match {{STORE_NAME}} brand
  const appearance = {
    theme: 'stripe' as const,
    variables: {
      colorPrimary: '#1f2937', // Dark mountain color
      colorBackground: '#ffffff',
      colorText: '#1f2937',
      colorDanger: '#dc2626',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      spacingUnit: '4px',
      borderRadius: '6px',
    },
  };

  return (
    <Elements stripe={stripePromise} options={{ appearance }}>
      {children}
    </Elements>
  );
}
```

### Wrap Checkout Page with Provider

In your checkout layout or page component:

```typescript
// app/checkout/layout.tsx
import { StripeProvider } from '@/app/components/stripe-provider';

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StripeProvider>
      <div className="checkout-container">
        {children}
      </div>
    </StripeProvider>
  );
}
```

---

## 4. Checkout Flow Implementation

### Step-by-Step Checkout Process

1. **Create Medusa Cart** → Retrieve or create a cart via Medusa API
2. **Add Items to Cart** → Use Medusa's line items endpoint
3. **Set Shipping Address** → Store address in cart metadata
4. **Create Payment Session** → Initialize payment session for Stripe
5. **Select Stripe Provider** → User selects Stripe from payment methods
6. **Render Stripe Payment Element** → Display Card Element or Payment Element
7. **Confirm Payment** → Submit payment intent to Stripe
8. **Complete Order** → Mark order as paid in Medusa

### CheckoutPayment Component

**`app/components/checkout-payment.tsx`**:

```typescript
'use client';

import React, { useState } from 'react';
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';
import { StripePaymentElementOptions } from '@stripe/stripe-js';

interface CheckoutPaymentProps {
  cartId: string;
  clientSecret: string;
  amount: number;
  currency: 'usd' | 'cad';
}

export function CheckoutPayment({
  cartId,
  clientSecret,
  amount,
  currency,
}: CheckoutPaymentProps) {
  const stripe = useStripe();
  const elements = useElements();

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Configure Payment Element
  const paymentElementOptions: StripePaymentElementOptions = {
    layout: 'tabs', // 'tabs', 'accordion', or 'auto'
    defaultValues: {
      billingDetails: {
        email: '', // Populate from cart if available
      },
    },
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!stripe || !elements) {
      setErrorMessage('Stripe has not loaded. Please refresh the page.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      // Confirm payment with Stripe
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret,
        redirect: 'if_required',
        confirmParams: {
          return_url: `${window.location.origin}/checkout/confirmation`,
        },
      });

      if (error) {
        // Handle Stripe errors
        setErrorMessage(
          error.message || 'An error occurred while processing your payment.'
        );
        setIsProcessing(false);
      } else if (paymentIntent.status === 'succeeded') {
        // Payment succeeded
        setSuccessMessage('Payment successful! Redirecting...');

        // Complete order in Medusa
        await completeOrder(cartId, paymentIntent.id);

        // Redirect to confirmation
        setTimeout(() => {
          window.location.href = '/checkout/confirmation';
        }, 1500);
      } else if (paymentIntent.status === 'processing') {
        setSuccessMessage('Payment processing. Please wait...');
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setErrorMessage(`Payment failed: ${errorMsg}`);
      setIsProcessing(false);
    }
  };

  const completeOrder = async (cartId: string, paymentIntentId: string) => {
    // Call backend API to complete order in Medusa
    const response = await fetch('/api/orders/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cartId, paymentIntentId }),
    });

    if (!response.ok) {
      throw new Error('Failed to complete order');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="payment-form">
      <h2 className="text-2xl font-bold mb-6">Payment Details</h2>

      {/* Stripe Payment Element */}
      <div className="mb-6">
        <PaymentElement options={paymentElementOptions} />
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Success Message */}
      {successMessage && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
          {successMessage}
        </div>
      )}

      {/* Order Summary */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <div className="flex justify-between items-center text-lg font-semibold">
          <span>Total:</span>
          <span>
            {currency === 'usd' ? '$' : 'CA$'}
            {(amount / 100).toFixed(2)}
          </span>
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isProcessing || !stripe || !elements}
        className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition ${
          isProcessing || !stripe || !elements
            ? 'bg-gray-400 cursor-not-allowed'
            : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
        }`}
      >
        {isProcessing ? 'Processing...' : 'Complete Purchase'}
      </button>

      <p className="text-sm text-gray-600 mt-4 text-center">
        Your payment is secured by Stripe. We never store your card details.
      </p>
    </form>
  );
}
```

---

## 5. Multi-Currency Support (USD/CAD)

### Detect User's Country and Set Currency

Create a utility to detect the user's location and set the appropriate currency.

**`app/lib/currency.ts`**:

```typescript
// Detect user region from IP or geolocation API
export async function detectUserRegion(): Promise<'US' | 'CA'> {
  try {
    // Option 1: Use IP geolocation service (e.g., MaxMind GeoIP2, IP2Location)
    // For demo purposes, use Cloudflare's headers if available
    const response = await fetch('https://api.country.is', { cache: 'no-store' });
    const data = await response.json();

    if (data.country === 'CA') return 'CA';
    if (data.country === 'US') return 'US';

    // Default to US if not in target regions
    return 'US';
  } catch (error) {
    // Fallback to US if detection fails
    console.warn('Could not detect user region:', error);
    return 'US';
  }
}

// Map region to currency and Medusa region ID
export function getRegionConfig(region: 'US' | 'CA') {
  const configs = {
    US: {
      currency: 'usd' as const,
      symbol: '$',
      medusaRegionId: 'region_us_001',
      name: 'United States',
    },
    CA: {
      currency: 'cad' as const,
      symbol: 'CA$',
      medusaRegionId: 'region_ca_001',
      name: 'Canada',
    },
  };
  return configs[region];
}

// Format price with appropriate currency
export function formatPrice(amount: number, currency: 'usd' | 'cad'): string {
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  });
  return formatter.format(amount / 100); // Stripe uses cents
}
```

### Currency Switcher Component

**`app/components/currency-switcher.tsx`**:

```typescript
'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';

export function CurrencySwitcher() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [currentCurrency, setCurrentCurrency] = useState<'USD' | 'CAD'>('USD');

  useEffect(() => {
    const currency = (searchParams.get('currency') || 'USD') as 'USD' | 'CAD';
    setCurrentCurrency(currency);
  }, [searchParams]);

  const handleCurrencyChange = (newCurrency: 'USD' | 'CAD') => {
    const params = new URLSearchParams(searchParams);
    params.set('currency', newCurrency);
    router.push(`?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="flex gap-2">
      <button
        onClick={() => handleCurrencyChange('USD')}
        className={`px-4 py-2 rounded-lg font-semibold transition ${
          currentCurrency === 'USD'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
        }`}
      >
        USD ($)
      </button>
      <button
        onClick={() => handleCurrencyChange('CAD')}
        className={`px-4 py-2 rounded-lg font-semibold transition ${
          currentCurrency === 'CAD'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
        }`}
      >
        CAD (CA$)
      </button>
    </div>
  );
}
```

### Display Prices in Correct Currency

Update your product and cart components to use the currency utility:

```typescript
// In product listing component
import { formatPrice } from '@/app/lib/currency';

export function ProductCard({ product, currency }) {
  return (
    <div className="product-card">
      <h3>{product.name}</h3>
      <p className="text-xl font-bold">
        {formatPrice(product.prices[currency], currency)}
      </p>
    </div>
  );
}
```

---

## 6. Apple Pay / Google Pay Integration

### Add Payment Request Button

**`app/components/express-checkout.tsx`**:

```typescript
'use client';

import { useState, useEffect } from 'react';
import {
  useStripe,
  PaymentRequestButtonElement,
} from '@stripe/react-stripe-js';
import { StripePaymentRequestButtonElementOptions } from '@stripe/stripe-js';

interface ExpressCheckoutProps {
  amount: number;
  currency: 'usd' | 'cad';
  cartItems: Array<{ name: string; amount: number; quantity: number }>;
}

export function ExpressCheckout({
  amount,
  currency,
  cartItems,
}: ExpressCheckoutProps) {
  const stripe = useStripe();
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    // Check if Payment Request API is supported
    if (!stripe) return;

    const paymentRequest = stripe.paymentRequest({
      country: currency === 'cad' ? 'CA' : 'US',
      currency: currency,
      total: {
        label: '{{STORE_NAME}} Order',
        amount,
      },
      displayItems: cartItems.map((item) => ({
        label: item.name,
        amount: item.amount * item.quantity,
      })),
      requestPayerName: true,
      requestPayerEmail: true,
    });

    paymentRequest.canMakePayment().then((result) => {
      setIsSupported(!!result);
    });
  }, [stripe, amount, currency, cartItems]);

  if (!isSupported) {
    return null; // Don't render if device doesn't support Apple Pay/Google Pay
  }

  const paymentRequestOptions: StripePaymentRequestButtonElementOptions = {
    paymentRequest: stripe!.paymentRequest({
      country: currency === 'cad' ? 'CA' : 'US',
      currency: currency,
      total: {
        label: '{{STORE_NAME}} Order',
        amount,
      },
    }),
  };

  return (
    <div className="mb-6 p-4 border-b-2 border-gray-200">
      <p className="text-sm text-gray-600 mb-4">Express checkout available</p>
      <PaymentRequestButtonElement options={paymentRequestOptions} />
    </div>
  );
}
```

---

## 7. PayPal Integration

PayPal is the second most popular payment method in North America after credit cards. Adding it gives customers who don't want to type card details a one-click option. The integration uses PayPal's JavaScript SDK (v2) with server-side order capture via the PayPal REST API.

### 7.1 PayPal Account Setup

- [ ] Create a PayPal Business account at [developer.paypal.com](https://developer.paypal.com)
- [ ] Create a REST API app in the Developer Dashboard → **Apps & Credentials**
- [ ] Note down **Client ID** and **Secret** for both Sandbox and Live
- [ ] Enable "Accept payments" capability
- [ ] Add these to your `.env.local`:

```
NEXT_PUBLIC_PAYPAL_CLIENT_ID=AYour-sandbox-or-live-client-id
PAYPAL_CLIENT_SECRET=EYour-sandbox-or-live-secret
PAYPAL_API_URL=https://api-m.sandbox.paypal.com   # Change to https://api-m.paypal.com for production
```

### 7.2 Medusa PayPal Plugin Configuration

Install the PayPal payment plugin in the Medusa backend:

```bash
npm install @medusajs/payment-paypal
```

Update `medusa-config.ts` to register both Stripe and PayPal:

```typescript
// medusa-config.ts
const plugins = [
  // Stripe plugin (already configured)
  {
    resolve: "@medusajs/payment-stripe",
    options: {
      api_key: process.env.STRIPE_API_KEY,
      webhook_secret: process.env.STRIPE_WEBHOOK_SECRET,
    },
  },
  // PayPal plugin
  {
    resolve: "@medusajs/payment-paypal",
    options: {
      sandbox: process.env.NODE_ENV !== "production", // true for dev, false for prod
      client_id: process.env.PAYPAL_CLIENT_ID,
      client_secret: process.env.PAYPAL_CLIENT_SECRET,
      auth_webhook_id: process.env.PAYPAL_AUTH_WEBHOOK_ID, // For webhook verification
    },
  },
];
```

Update your region seed/migration to include both payment providers:

```typescript
const regions = [
  {
    name: "United States",
    currency_code: "usd",
    tax_rate: 0,
    payment_providers: ["stripe", "paypal"], // Both enabled
    fulfillment_providers: ["default"],
    countries: [840],
  },
  {
    name: "Canada",
    currency_code: "cad",
    tax_rate: 0.05,
    payment_providers: ["stripe", "paypal"], // Both enabled
    fulfillment_providers: ["default"],
    countries: [124],
  },
];
```

### 7.3 PayPal Server-Side API Helper

Create a server-side helper to interact with PayPal's REST API for creating and capturing orders.

**`app/lib/paypal.ts`**:

```typescript
// Server-side PayPal API helper — never import this in client components

const PAYPAL_API_URL = process.env.PAYPAL_API_URL || "https://api-m.sandbox.paypal.com";

/** Get an OAuth2 access token from PayPal */
async function getAccessToken(): Promise<string> {
  const credentials = Buffer.from(
    `${process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString("base64");

  const response = await fetch(`${PAYPAL_API_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!response.ok) {
    throw new Error(`PayPal auth failed: ${response.statusText}`);
  }

  const data = await response.json();
  return data.access_token;
}

/** Create a PayPal order that matches the Medusa cart total */
export async function createPayPalOrder(
  amount: number,
  currency: "USD" | "CAD",
  cartId: string
): Promise<{ id: string; status: string }> {
  const token = await getAccessToken();

  const response = await fetch(`${PAYPAL_API_URL}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          amount: {
            currency_code: currency,
            value: (amount / 100).toFixed(2), // Convert cents to dollars
          },
          custom_id: cartId, // Link back to Medusa cart
          description: "{{STORE_NAME}} Order",
        },
      ],
      application_context: {
        brand_name: "{{STORE_NAME}}",
        shipping_preference: "GET_FROM_FILE", // Use address from PayPal account
        user_action: "PAY_NOW",
      },
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`PayPal order creation failed: ${JSON.stringify(error)}`);
  }

  return response.json();
}

/** Capture a PayPal order after buyer approval */
export async function capturePayPalOrder(
  orderId: string
): Promise<{ id: string; status: string; purchase_units: any[] }> {
  const token = await getAccessToken();

  const response = await fetch(
    `${PAYPAL_API_URL}/v2/checkout/orders/${orderId}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`PayPal capture failed: ${JSON.stringify(error)}`);
  }

  return response.json();
}
```

### 7.4 PayPal API Routes

Create Next.js API routes that the frontend PayPal buttons call to create and capture orders.

**`app/api/paypal/create-order/route.ts`**:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { createPayPalOrder } from "@/app/lib/paypal";

export async function POST(request: NextRequest) {
  try {
    const { amount, currency, cartId } = await request.json();

    if (!amount || !currency || !cartId) {
      return NextResponse.json(
        { error: "Missing required fields: amount, currency, cartId" },
        { status: 400 }
      );
    }

    const order = await createPayPalOrder(amount, currency.toUpperCase(), cartId);
    return NextResponse.json(order);
  } catch (error) {
    console.error("PayPal create order error:", error);
    return NextResponse.json(
      { error: "Failed to create PayPal order" },
      { status: 500 }
    );
  }
}
```

**`app/api/paypal/capture-order/route.ts`**:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { capturePayPalOrder } from "@/app/lib/paypal";

export async function POST(request: NextRequest) {
  try {
    const { orderId, cartId } = await request.json();

    if (!orderId) {
      return NextResponse.json(
        { error: "Missing orderId" },
        { status: 400 }
      );
    }

    const captureData = await capturePayPalOrder(orderId);

    if (captureData.status === "COMPLETED") {
      // Complete the Medusa order
      const medusaResponse = await fetch(
        `${process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL}/store/carts/${cartId}/complete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        }
      );

      if (!medusaResponse.ok) {
        console.error("Failed to complete Medusa order after PayPal capture");
      }
    }

    return NextResponse.json(captureData);
  } catch (error) {
    console.error("PayPal capture error:", error);
    return NextResponse.json(
      { error: "Failed to capture PayPal order" },
      { status: 500 }
    );
  }
}
```

### 7.5 PayPal Checkout Buttons Component

Install the official PayPal React SDK:

```bash
npm install @paypal/react-paypal-js
```

**`app/components/paypal-checkout.tsx`**:

```typescript
"use client";

import { useState } from "react";
import {
  PayPalScriptProvider,
  PayPalButtons,
  usePayPalScriptReducer,
} from "@paypal/react-paypal-js";

interface PayPalCheckoutProps {
  amount: number;        // Total in cents
  currency: "usd" | "cad";
  cartId: string;
  onSuccess: (orderId: string) => void;
  onError: (message: string) => void;
}

// Inner component that uses the PayPal context
function PayPalButtonWrapper({
  amount,
  currency,
  cartId,
  onSuccess,
  onError,
}: PayPalCheckoutProps) {
  const [{ isPending }] = usePayPalScriptReducer();
  const [isProcessing, setIsProcessing] = useState(false);

  if (isPending) {
    return (
      <div className="animate-pulse bg-gray-200 h-12 rounded-lg" />
    );
  }

  return (
    <div className="paypal-button-container">
      <PayPalButtons
        style={{
          layout: "vertical",    // "vertical" or "horizontal"
          color: "gold",         // "gold", "blue", "silver", "white", "black"
          shape: "rect",         // "rect" or "pill"
          label: "paypal",       // "paypal", "checkout", "pay", "buynow"
          height: 48,
        }}
        disabled={isProcessing}
        // Step 1: Create the PayPal order when buyer clicks the button
        createOrder={async () => {
          try {
            const response = await fetch("/api/paypal/create-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                amount,
                currency: currency.toUpperCase(),
                cartId,
              }),
            });

            if (!response.ok) {
              throw new Error("Failed to create PayPal order");
            }

            const data = await response.json();
            return data.id; // Return PayPal order ID to the SDK
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Unknown error";
            onError(msg);
            throw err;
          }
        }}
        // Step 2: Capture the order after buyer approves in PayPal popup
        onApprove={async (data) => {
          setIsProcessing(true);
          try {
            const response = await fetch("/api/paypal/capture-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: data.orderID,
                cartId,
              }),
            });

            if (!response.ok) {
              throw new Error("Failed to capture PayPal payment");
            }

            const captureData = await response.json();

            if (captureData.status === "COMPLETED") {
              onSuccess(captureData.id);
            } else {
              onError(`Payment status: ${captureData.status}. Please try again.`);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Capture failed";
            onError(msg);
          } finally {
            setIsProcessing(false);
          }
        }}
        // Handle cancellation
        onCancel={() => {
          console.log("PayPal checkout cancelled by buyer");
        }}
        // Handle SDK-level errors
        onError={(err) => {
          console.error("PayPal SDK error:", err);
          onError("PayPal encountered an error. Please try another payment method.");
        }}
      />

      {isProcessing && (
        <div className="mt-3 text-center text-sm text-gray-600">
          Processing your PayPal payment...
        </div>
      )}
    </div>
  );
}

// Outer component that provides the PayPal script context
export function PayPalCheckout(props: PayPalCheckoutProps) {
  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;

  if (!clientId) {
    console.error("PayPal client ID is not configured");
    return null;
  }

  return (
    <PayPalScriptProvider
      options={{
        clientId,
        currency: props.currency.toUpperCase(),
        intent: "capture",
        components: "buttons", // Only load the buttons component
      }}
    >
      <PayPalButtonWrapper {...props} />
    </PayPalScriptProvider>
  );
}
```

### 7.6 PayPal Webhook Handler

Create a webhook endpoint to handle PayPal events (refunds, disputes, etc.). Register this URL in the PayPal Developer Dashboard under **Webhooks**.

**`app/api/webhooks/paypal/route.ts`**:

```typescript
import { NextRequest, NextResponse } from "next/server";

const PAYPAL_API_URL = process.env.PAYPAL_API_URL || "https://api-m.sandbox.paypal.com";

// Verify PayPal webhook signature
async function verifyWebhookSignature(
  headers: Headers,
  body: string
): Promise<boolean> {
  const credentials = Buffer.from(
    `${process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString("base64");

  // Get access token
  const tokenRes = await fetch(`${PAYPAL_API_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const { access_token } = await tokenRes.json();

  // Verify the webhook signature with PayPal
  const verifyRes = await fetch(
    `${PAYPAL_API_URL}/v1/notifications/verify-webhook-signature`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        auth_algo: headers.get("paypal-auth-algo"),
        cert_url: headers.get("paypal-cert-url"),
        transmission_id: headers.get("paypal-transmission-id"),
        transmission_sig: headers.get("paypal-transmission-sig"),
        transmission_time: headers.get("paypal-transmission-time"),
        webhook_id: process.env.PAYPAL_AUTH_WEBHOOK_ID,
        webhook_event: JSON.parse(body),
      }),
    }
  );

  const verifyData = await verifyRes.json();
  return verifyData.verification_status === "SUCCESS";
}

export async function POST(request: NextRequest) {
  const body = await request.text();

  // Verify webhook authenticity
  const isValid = await verifyWebhookSignature(request.headers, body);
  if (!isValid) {
    console.error("PayPal webhook signature verification failed");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(body);

  try {
    switch (event.event_type) {
      case "PAYMENT.CAPTURE.COMPLETED":
        // Payment captured successfully — order is already completed
        // during the onApprove flow, but this is a good place to
        // double-check and send confirmation emails
        console.log(
          `PayPal capture completed: ${event.resource.id}`,
          `Amount: ${event.resource.amount.value} ${event.resource.amount.currency_code}`
        );
        break;

      case "PAYMENT.CAPTURE.REFUNDED":
        // A refund was issued — update order status in Medusa
        console.log(`PayPal refund: ${event.resource.id}`);
        // TODO: Call Medusa admin API to mark order as refunded
        break;

      case "PAYMENT.CAPTURE.REVERSED":
        // Payment was reversed (chargeback) — alert admin
        console.error(`PayPal reversal (chargeback): ${event.resource.id}`);
        // TODO: Alert admin team via email or Slack
        break;

      case "CUSTOMER.DISPUTE.CREATED":
        // Customer opened a dispute
        console.error(`PayPal dispute created: ${event.resource.dispute_id}`);
        // TODO: Alert admin for investigation
        break;

      default:
        console.log(`Unhandled PayPal event: ${event.event_type}`);
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("PayPal webhook processing error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
```

**Register the webhook in PayPal Developer Dashboard:**
1. Go to **Apps & Credentials** → Select your app
2. Scroll to **Webhooks** → **Add Webhook**
3. URL: `https://yourdomain.com/api/webhooks/paypal`
4. Subscribe to events: `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.CAPTURE.REVERSED`, `CUSTOMER.DISPUTE.CREATED`
5. Copy the **Webhook ID** and set it as `PAYPAL_AUTH_WEBHOOK_ID` in your `.env`

---

## 8. Unified Payment Method Selector

The checkout page should let customers choose between Stripe and PayPal. This component renders both options and conditionally shows the relevant payment form.

**`app/components/payment-method-selector.tsx`**:

```typescript
"use client";

import { useState } from "react";
import { CheckoutPayment } from "./checkout-payment";
import { PayPalCheckout } from "./paypal-checkout";
import { ExpressCheckout } from "./express-checkout";

interface PaymentMethodSelectorProps {
  cartId: string;
  clientSecret: string;  // Stripe client secret for the payment intent
  amount: number;        // Total in cents
  currency: "usd" | "cad";
  cartItems: Array<{ name: string; amount: number; quantity: number }>;
}

type PaymentMethod = "stripe" | "paypal";

export function PaymentMethodSelector({
  cartId,
  clientSecret,
  amount,
  currency,
  cartItems,
}: PaymentMethodSelectorProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("stripe");
  const [error, setError] = useState<string | null>(null);

  const handlePayPalSuccess = (paypalOrderId: string) => {
    // Redirect to confirmation page
    window.location.href = `/checkout/confirmation?provider=paypal&order_id=${paypalOrderId}`;
  };

  return (
    <div className="space-y-6">
      {/* Express checkout — Apple Pay / Google Pay (Stripe-powered) */}
      <ExpressCheckout amount={amount} currency={currency} cartItems={cartItems} />

      {/* Divider */}
      <div className="flex items-center gap-4">
        <div className="flex-1 border-t border-gray-200" />
        <span className="text-sm text-gray-500">Or pay with</span>
        <div className="flex-1 border-t border-gray-200" />
      </div>

      {/* Payment method tabs */}
      <div className="flex gap-3">
        <button
          onClick={() => { setSelectedMethod("stripe"); setError(null); }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg border-2 transition font-medium ${
            selectedMethod === "stripe"
              ? "border-blue-600 bg-blue-50 text-blue-700"
              : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
          }`}
        >
          {/* Stripe / Credit Card icon */}
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5zm2 0v3h14V5H5zm0 5v9h14v-9H5zm2 2h3v2H7v-2z" />
          </svg>
          Credit / Debit Card
        </button>
        <button
          onClick={() => { setSelectedMethod("paypal"); setError(null); }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg border-2 transition font-medium ${
            selectedMethod === "paypal"
              ? "border-yellow-500 bg-yellow-50 text-yellow-700"
              : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
          }`}
        >
          {/* PayPal wordmark */}
          <svg className="w-16 h-5" viewBox="0 0 101 32" fill="currentColor">
            <path d="M 12.237 2.8 L 4.437 2.8 C 3.937 2.8 3.437 3.2 3.337 3.7 L 0.237 23.7 C 0.137 24.1 0.437 24.4 0.837 24.4 L 4.537 24.4 C 5.037 24.4 5.537 24 5.637 23.5 L 6.437 18.1 C 6.537 17.6 6.937 17.2 7.537 17.2 L 10.037 17.2 C 15.137 17.2 18.137 14.7 18.937 9.8 C 19.237 7.7 18.937 6 17.937 4.8 C 16.837 3.5 14.837 2.8 12.237 2.8 Z" />
          </svg>
          PayPal
        </button>
      </div>

      {/* Error display */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Conditional payment form */}
      <div className="min-h-[200px]">
        {selectedMethod === "stripe" && (
          <CheckoutPayment
            cartId={cartId}
            clientSecret={clientSecret}
            amount={amount}
            currency={currency}
          />
        )}

        {selectedMethod === "paypal" && (
          <PayPalCheckout
            amount={amount}
            currency={currency}
            cartId={cartId}
            onSuccess={handlePayPalSuccess}
            onError={(msg) => setError(msg)}
          />
        )}
      </div>

      {/* Trust badges */}
      <div className="flex items-center justify-center gap-6 pt-4 border-t border-gray-100">
        <span className="text-xs text-gray-400 flex items-center gap-1">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
          </svg>
          Secure checkout
        </span>
        <span className="text-xs text-gray-400">256-bit SSL encryption</span>
        <span className="text-xs text-gray-400">PCI DSS compliant</span>
      </div>
    </div>
  );
}
```

### Integration in Checkout Page

Update your checkout page to use the unified selector instead of just the Stripe component:

```typescript
// app/(shop)/checkout/page.tsx — payment section
import { PaymentMethodSelector } from "@/components/checkout/payment-method-selector";

// Inside your checkout page component, replace the standalone
// <CheckoutPayment /> with:
<PaymentMethodSelector
  cartId={cart.id}
  clientSecret={stripeClientSecret}
  amount={cart.total}
  currency={cart.region.currency_code as "usd" | "cad"}
  cartItems={cart.items.map((item) => ({
    name: item.title,
    amount: item.unit_price,
    quantity: item.quantity,
  }))}
/>
```

---

## 9. Stripe Webhook Handler

### Stripe Webhook Verification and Processing

Create a webhook handler in your Next.js API route to process Stripe events.

**`app/api/webhooks/stripe/route.ts`**:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-04-10',
});

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

// Process webhook requests
export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { error: 'Missing Stripe signature' },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    const body = await request.text();
    // Verify webhook signature to ensure it's from Stripe
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (error) {
    console.error('Webhook signature verification failed:', error);
    return NextResponse.json(
      { error: 'Invalid Stripe signature' },
      { status: 401 }
    );
  }

  // Handle different Stripe events
  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;

      case 'payment_intent.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
        break;

      case 'charge.refunded':
        await handleChargeRefunded(event.data.object as Stripe.Charge);
        break;

      case 'charge.dispute.created':
        await handleDisputeCreated(event.data.object as Stripe.Dispute);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}

// Handle successful payment
async function handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  const metadata = paymentIntent.metadata;
  const cartId = metadata?.cart_id;
  const orderId = metadata?.order_id;

  if (!cartId || !orderId) {
    console.warn('Missing metadata in payment intent');
    return;
  }

  // Call Medusa to mark order as paid
  const response = await fetch(`${process.env.MEDUSA_BACKEND_URL}/admin/orders/${orderId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.MEDUSA_ADMIN_TOKEN}`,
    },
    body: JSON.stringify({
      payment_collection_id: paymentIntent.id,
    }),
  });

  if (!response.ok) {
    console.error('Failed to mark order as paid in Medusa');
  }
}

// Handle payment failure
async function handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
  const orderId = paymentIntent.metadata?.order_id;

  if (!orderId) {
    console.warn('Missing order ID in failed payment');
    return;
  }

  console.error(`Payment failed for order: ${orderId}`);
  // Optionally notify customer via email or update order status
}

// Handle refund
async function handleChargeRefunded(charge: Stripe.Charge) {
  const orderId = charge.metadata?.order_id;

  if (!orderId) {
    console.warn('Missing order ID in refund');
    return;
  }

  console.log(`Refund processed for order: ${orderId}`);
  // Update order status in Medusa and notify customer
}

// Handle dispute (chargeback)
async function handleDisputeCreated(dispute: Stripe.Dispute) {
  const chargeId = dispute.charge;
  console.error(`Dispute created for charge: ${chargeId}`);
  // Alert admin and log for investigation
}
```

---

## 10. Order Confirmation

### Confirmation Page Component

**`app/checkout/confirmation/page.tsx`**:

```typescript
'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

interface Order {
  id: string;
  display_id: number;
  email: string;
  total: number;
  currency_code: string;
  items: Array<{
    title: string;
    quantity: number;
    unit_price: number;
  }>;
  shipping_address: {
    first_name: string;
    last_name: string;
    address_1: string;
    city: string;
    postal_code: string;
  };
}

export default function ConfirmationPage() {
  const searchParams = useSearchParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paymentIntentId = searchParams.get('payment_intent');
    if (paymentIntentId) {
      fetchOrder(paymentIntentId);
    }
  }, [searchParams]);

  const fetchOrder = async (paymentIntentId: string) => {
    try {
      const response = await fetch(
        `/api/orders?payment_intent=${paymentIntentId}`
      );
      const data = await response.json();
      setOrder(data);

      // Send confirmation email
      await sendConfirmationEmail(data.id, data.email);
    } catch (error) {
      console.error('Failed to fetch order:', error);
    } finally {
      setLoading(false);
    }
  };

  const sendConfirmationEmail = async (orderId: string, email: string) => {
    await fetch('/api/emails/send-confirmation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, email }),
    });
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  if (!order) {
    return (
      <div className="text-center py-12 text-red-600">
        Order not found. Please check your email for confirmation.
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-12">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-green-600 mb-2">
          Order Confirmed!
        </h1>
        <p className="text-gray-600">
          Thank you for your purchase from {{STORE_NAME}}.
        </p>
      </div>

      <div className="bg-gray-50 p-6 rounded-lg mb-6">
        <h2 className="text-xl font-bold mb-4">Order Details</h2>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span>Order Number:</span>
            <span className="font-semibold">#{order.display_id}</span>
          </div>
          <div className="flex justify-between">
            <span>Email:</span>
            <span>{order.email}</span>
          </div>
          <div className="flex justify-between">
            <span>Total:</span>
            <span className="font-semibold">
              {order.currency_code === 'cad' ? 'CA$' : '$'}
              {(order.total / 100).toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 p-6 rounded-lg mb-6">
        <h3 className="text-lg font-bold mb-4">Items</h3>
        <div className="space-y-4">
          {order.items.map((item, idx) => (
            <div key={idx} className="flex justify-between">
              <div>
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-gray-600">Qty: {item.quantity}</p>
              </div>
              <span>
                {order.currency_code === 'cad' ? 'CA$' : '$'}
                {(item.unit_price / 100).toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-blue-50 p-6 rounded-lg">
        <h3 className="font-bold mb-2">Shipping Address</h3>
        <p>{order.shipping_address.first_name} {order.shipping_address.last_name}</p>
        <p>{order.shipping_address.address_1}</p>
        <p>
          {order.shipping_address.city}, {order.shipping_address.postal_code}
        </p>
      </div>

      <button
        onClick={() => window.location.href = '/shop'}
        className="w-full mt-8 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700"
      >
        Continue Shopping
      </button>
    </div>
  );
}
```

---

## 11. Security Considerations

### PCI Compliance

- **Never log, store, or transmit full card numbers**. Stripe handles all sensitive card data.
- Use Stripe-hosted Payment Element instead of building custom card capture.
- Verify all payment amounts server-side before marking orders as complete.

### HTTPS Requirement

- Stripe.js **requires HTTPS** in production. Use localhost for development.
- All payment pages must use HTTPS (TLS 1.2+).

### Fraud Detection

- Enable **Stripe Radar** in your Stripe Dashboard (Settings > Radar).
- Configure rules to automatically decline suspicious transactions or require 3D Secure.

### Webhook Security

- Always verify webhook signatures using the webhook secret (Stripe) or PayPal's verification API.
- Use idempotency keys for critical operations to prevent duplicate processing.
- Log all webhook events for audit purposes.

### PayPal-Specific Security

- Never expose `PAYPAL_CLIENT_SECRET` to the client. Only `NEXT_PUBLIC_PAYPAL_CLIENT_ID` is safe for the browser.
- Always capture payments server-side (never trust the client's claim that payment succeeded).
- Verify the captured amount matches the expected cart total before completing the Medusa order.
- Use PayPal's webhook signature verification for all incoming webhook events.

---

## 12. Testing

### Stripe Test Mode

1. Go to **Developers** > **API Keys** and toggle to **Test Mode**
2. Copy test keys:
   - Publishable: `pk_test_...`
   - Secret: `sk_test_...`

### Test Card Numbers

Use these card numbers in test mode (any future expiry, any CVC):

| Card Type | Number | Result |
|-----------|--------|--------|
| Visa | `4242 4242 4242 4242` | Success |
| Visa (3D Secure) | `4000 0025 0000 3155` | Requires authentication |
| Card Declined | `4000 0000 0000 0002` | Declined |
| Expired Card | `4000 0000 0000 0069` | Expired |

### Testing Webhooks Locally

**Stripe CLI:**

```bash
# Install Stripe CLI (https://stripe.com/docs/stripe-cli)
brew install stripe/stripe-cli/stripe

# Login to your Stripe account
stripe login

# Forward events to your local server
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# In another terminal, trigger test events
stripe trigger payment_intent.succeeded
```

**PayPal Webhooks:**

PayPal sandbox webhooks require a publicly reachable URL. Use a tunnel for local testing:

```bash
# Use ngrok or similar to expose localhost
ngrok http 3000

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
# In PayPal Developer Dashboard → Webhooks, set URL to:
#   https://abc123.ngrok.io/api/webhooks/paypal
```

### PayPal Sandbox Test Accounts

1. Go to **PayPal Developer Dashboard** → **Sandbox** → **Accounts**
2. Use the default sandbox buyer account for testing (email: `sb-buyer@personal.example.com`)
3. Default sandbox test card: `4032039317984658` (Visa), any future expiry, any CVC
4. To test specific scenarios:
   - Successful payment: use the default sandbox buyer
   - Declined payment: create a sandbox buyer with a negative balance
   - Pending payment: use a sandbox buyer from a country with manual review

---

## Summary Checklist

### Stripe
- [ ] Stripe account created and verified
- [ ] USD and CAD currencies enabled
- [ ] Stripe API keys stored in `.env.local`
- [ ] `@medusajs/payment-stripe` installed and configured
- [ ] `@stripe/stripe-js` and `@stripe/react-stripe-js` installed
- [ ] StripeProvider component created and integrated
- [ ] CheckoutPayment component built with Payment Element
- [ ] Express checkout (Apple Pay/Google Pay) integrated
- [ ] Stripe webhook handler created and tested
- [ ] Stripe CLI webhook testing completed

### PayPal
- [ ] PayPal Business Developer account created
- [ ] REST API app created (sandbox + live)
- [ ] PayPal API keys stored in `.env.local`
- [ ] `@medusajs/payment-paypal` installed and configured
- [ ] `@paypal/react-paypal-js` installed
- [ ] PayPal server-side API helper created (`lib/paypal.ts`)
- [ ] PayPal create-order and capture-order API routes created
- [ ] PayPalCheckout component with PayPal Buttons integrated
- [ ] PayPal webhook handler created and verified
- [ ] PayPal sandbox testing completed

### Shared
- [ ] Medusa regions (US + Canada) configured with both providers
- [ ] Unified PaymentMethodSelector component built
- [ ] Currency detection and switcher implemented
- [ ] Order confirmation page handles both providers
- [ ] Email notifications configured
- [ ] Security best practices reviewed for both providers
- [ ] Production deployment checklist finalized
