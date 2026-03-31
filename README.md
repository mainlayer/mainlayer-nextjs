# @mainlayer/nextjs

Official Next.js integration for [Mainlayer](https://mainlayer.fr) payments.

Gate any Next.js route, API, or component behind a Mainlayer payment in minutes — with full TypeScript support, Edge-compatible middleware, React hooks, Server Actions, and a Route Handler HOC.

**Documentation:** [docs.mainlayer.fr](https://docs.mainlayer.fr)

---

## Table of Contents

- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Quick Start](#quick-start)
- [API Reference](#api-reference)
  - [Middleware — `withMainlayerAuth`](#middleware--withmainlayerauth)
  - [Route Handler HOC — `withMainlayer`](#route-handler-hoc--withmainlayer)
  - [Server — `checkAccess`](#server--checkaccess)
  - [Server Actions — `createPaymentAction`](#server-actions--createpaymentaction)
  - [Server Actions — `createAccessAndPayAction`](#server-actions--createaccessandpayaction)
  - [Hook — `useMainlayer`](#hook--usemainlayer)
  - [Hook — `useSubscription`](#hook--usesubscription)
  - [Hook — `useAccess`](#hook--useaccess)
  - [Hook — `usePayment`](#hook--usepayment)
  - [`MainlayerProvider`](#mainlayerprovider)
- [TypeScript Types](#typescript-types)
- [Examples](#examples)
  - [App Router — Full Example](#app-router--full-example)
  - [Pages Router — Full Example](#pages-router--full-example)
  - [Server Action Payment Form](#server-action-payment-form)
- [Error Handling](#error-handling)
- [Import Map](#import-map)
- [License](#license)

---

## Installation

```bash
npm install @mainlayer/nextjs
# or
yarn add @mainlayer/nextjs
# or
pnpm add @mainlayer/nextjs
```

**Requirements**

| Peer dependency | Minimum |
|---|---|
| `next` | 14.0.0 |
| `react` | 18.0.0 |

---

## Environment Variables

Add these to your `.env.local`:

```bash
# Server-side only — never expose to the browser
MAINLAYER_API_KEY=ml_live_...
MAINLAYER_RESOURCE_ID=res_...

# Client-safe public key (for browser-side hooks)
NEXT_PUBLIC_MAINLAYER_KEY=ml_pub_...
NEXT_PUBLIC_MAINLAYER_RESOURCE_ID=res_...
```

> **Security note:** `MAINLAYER_API_KEY` must never appear in client bundles.
> Browser-facing hooks (`useMainlayer`, `useAccess`, `useSubscription`, `usePayment`)
> hit the Mainlayer API directly using public credentials. For production payments,
> route through a Server Action or Route Handler so your secret key stays on the server.

---

## Quick Start

### 1. Add the Provider

```tsx
// app/layout.tsx
import { MainlayerProvider } from '@mainlayer/nextjs'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>
        <MainlayerProvider apiKey={process.env.NEXT_PUBLIC_MAINLAYER_KEY}>
          {children}
        </MainlayerProvider>
      </body>
    </html>
  )
}
```

### 2. Protect routes with Middleware (Edge Runtime)

```ts
// middleware.ts (project root)
import { withMainlayerAuth } from '@mainlayer/nextjs'

export default withMainlayerAuth({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
  paymentUrl: '/upgrade',
})

export const config = {
  matcher: ['/api/premium/:path*', '/premium/:path*'],
}
```

### 3. Protect a Route Handler with `withMainlayer`

```ts
// app/api/premium/route.ts
import { withMainlayer } from '@mainlayer/nextjs/server'

const guard = {
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
}

export const GET = withMainlayer(guard, async (request) => {
  return Response.json({ data: 'premium content' })
})
```

### 4. Check access in a Server Component or Route Handler

```ts
// app/api/report/route.ts
import { checkAccess } from '@mainlayer/nextjs/server'

export async function GET(request: Request) {
  const wallet = request.headers.get('x-wallet-address')

  const { hasAccess } = await checkAccess({
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    payerWallet: wallet!,
    apiKey: process.env.MAINLAYER_API_KEY!,
  })

  if (!hasAccess) {
    return Response.json({ error: 'payment_required' }, { status: 402 })
  }

  return Response.json({ data: 'premium content' })
}
```

### 5. Use hooks in a Client Component

```tsx
'use client'
import { useMainlayer } from '@mainlayer/nextjs'

export function PremiumGate({ resourceId, wallet, children }) {
  const { hasAccess, isLoading, pay, isPaying } = useMainlayer({ resourceId, wallet })

  if (isLoading) return <p>Checking access...</p>
  if (hasAccess) return <>{children}</>

  return (
    <button onClick={pay} disabled={isPaying}>
      {isPaying ? 'Processing...' : 'Pay with Mainlayer'}
    </button>
  )
}
```

---

## API Reference

### Middleware — `withMainlayerAuth`

Edge-compatible middleware that validates Mainlayer entitlements on every matching request. Use this in `middleware.ts` at the project root.

```ts
import { withMainlayerAuth } from '@mainlayer/nextjs'

export default withMainlayerAuth(options: WithMainlayerAuthOptions)
```

**Options**

| Option | Type | Required | Description |
|---|---|---|---|
| `resourceId` | `string` | Yes | The Mainlayer resource ID to gate. |
| `apiKey` | `string` | Yes | Your server-side Mainlayer API key. |
| `walletExtractor` | `(req: Request) => string \| null` | No | Custom function to extract the wallet. Defaults to the `x-wallet-address` header. |
| `paymentUrl` | `string` | No | Path to redirect users who have not paid. Returns 402 JSON if omitted. |
| `authUrl` | `string` | No | Path to redirect users with no wallet. Returns 401 JSON if omitted. |
| `baseUrl` | `string` | No | Mainlayer API base URL override. Defaults to `https://api.mainlayer.fr`. |
| `onAccessDenied` | `(info: AccessDeniedInfo) => void` | No | Callback invoked on every denied request. |

**Behaviour**

1. Extracts wallet from `x-wallet-address` header (or `walletExtractor`).
2. Calls `GET /entitlements/check` on the Mainlayer API.
3. On success, forwards `x-mainlayer-wallet` and `x-mainlayer-resource` headers downstream.
4. On failure, redirects to `paymentUrl`/`authUrl` or returns structured JSON.

**Compose multiple guards**

```ts
import { composeMainlayerAuth, withMainlayerAuth } from '@mainlayer/nextjs'

export default composeMainlayerAuth(
  withMainlayerAuth({ resourceId: 'res_base', apiKey, paymentUrl: '/upgrade' }),
  withMainlayerAuth({ resourceId: 'res_pro',  apiKey, paymentUrl: '/upgrade-pro' }),
)
```

---

### Route Handler HOC — `withMainlayer`

Higher-order function that wraps a Next.js App Router Route Handler with Mainlayer payment enforcement. Best for per-handler access control without global middleware.

```ts
import { withMainlayer } from '@mainlayer/nextjs/server'
import type { NextRequest } from 'next/server'

const guard = {
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
}

// Protect GET and POST independently
export const GET = withMainlayer(guard, async (request: NextRequest) => {
  return Response.json({ data: 'premium content' })
})

export const POST = withMainlayer(guard, async (request: NextRequest) => {
  const body = await request.json()
  return Response.json({ received: body })
})
```

**Options**

| Option | Type | Required | Description |
|---|---|---|---|
| `resourceId` | `string` | Yes | The Mainlayer resource ID to gate. |
| `apiKey` | `string` | Yes | Your server-side Mainlayer API key. |
| `walletExtractor` | `(req: NextRequest) => string \| null` | No | Custom wallet extractor. Defaults to `x-mainlayer-wallet` then `x-wallet-address`. |
| `baseUrl` | `string` | No | Mainlayer API base URL override. |

**Custom wallet extraction:**

```ts
export const GET = withMainlayer(
  {
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    apiKey: process.env.MAINLAYER_API_KEY!,
    walletExtractor: (req) => req.cookies.get('wallet')?.value,
  },
  async (request) => Response.json({ data: 'content' })
)
```

Returns 401 when no wallet is present, 402 when access is denied, 503 when the Mainlayer API is unreachable.

---

### Server — `checkAccess`

Low-level server helper for checking entitlements in Route Handlers, Server Components, and Server Actions.

```ts
import { checkAccess } from '@mainlayer/nextjs/server'

const { hasAccess, entitlement } = await checkAccess(options: CheckAccessOptions)
```

**Options**

| Option | Type | Required | Description |
|---|---|---|---|
| `resourceId` | `string` | Yes | Resource to check. |
| `payerWallet` | `string` | Yes | Wallet address to check. |
| `apiKey` | `string` | Yes | Server-side API key. |
| `baseUrl` | `string` | No | API base URL override. |

**Returns** `Promise<EntitlementCheckResult>`

```ts
interface EntitlementCheckResult {
  hasAccess: boolean
  entitlement?: EntitlementRecord
}
```

Throws `MainlayerError` on API errors or network failures.

**Server Component usage:**

```tsx
// app/premium/page.tsx (Server Component — no 'use client')
import { checkAccess } from '@mainlayer/nextjs/server'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function PremiumPage() {
  const wallet = (await headers()).get('x-wallet-address')

  if (!wallet) redirect('/connect-wallet')

  const { hasAccess } = await checkAccess({
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    payerWallet: wallet,
    apiKey: process.env.MAINLAYER_API_KEY!,
  })

  if (!hasAccess) redirect('/upgrade')

  return <div>Premium content here</div>
}
```

---

### Server Actions — `createPaymentAction`

Factory that returns a strongly-typed Next.js Server Action for processing payments.

```ts
// app/actions.ts
'use server'
import { createPaymentAction } from '@mainlayer/nextjs/server'

export const payForAccess = createPaymentAction({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
})
```

The returned Server Action accepts `{ payerWallet: string }` and returns:

```ts
interface PaymentActionResult {
  success: boolean
  transactionId?: string
  error?: string
}
```

---

### Server Actions — `createAccessAndPayAction`

Combines an access check and payment into one round-trip.

```ts
'use server'
import { createAccessAndPayAction } from '@mainlayer/nextjs/server'

export const getOrPayForAccess = createAccessAndPayAction({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
})
```

Returns `{ hadAccess: boolean, paymentResult?: PaymentActionResult, error?: string }`.

---

### Hook — `useMainlayer`

Combined hook that exposes both access state and payment controls in one call.

```ts
'use client'
import { useMainlayer } from '@mainlayer/nextjs'

const {
  // Access state
  hasAccess,
  entitlement,
  isLoading,
  error,
  refresh,

  // Payment controls
  pay,
  isPaying,
  isSuccess,
  reset,
} = useMainlayer(options: UseMainlayerOptions)
```

**Options**

| Option | Type | Required | Description |
|---|---|---|---|
| `resourceId` | `string` | Yes | Resource to check and pay for. |
| `wallet` | `string \| null` | No | Payer wallet. Hook is inactive when falsy. |
| `baseUrl` | `string` | No | API base URL override. |
| `refreshInterval` | `number` | No | Poll interval in ms for access checks. 0 = no polling. |
| `onPaySuccess` | `(result: PayResult) => void` | No | Called after successful payment. |
| `onPayError` | `(error: Error) => void` | No | Called after payment failure. |

---

### Hook — `useSubscription`

Tracks whether the current user has an active Mainlayer subscription. Polls every 60 seconds by default to keep the UI in sync with server-side entitlement state.

```tsx
'use client'
import { useSubscription } from '@mainlayer/nextjs'

const {
  isSubscribed,   // boolean — true when wallet holds an active subscription
  subscription,   // EntitlementRecord | undefined
  isLoading,      // boolean
  error,          // Error | null
  refresh,        // () => void — trigger a manual re-check
} = useSubscription(options: UseSubscriptionOptions)
```

**Options**

| Option | Type | Required | Description |
|---|---|---|---|
| `resourceId` | `string` | Yes | Resource to check. |
| `wallet` | `string \| null` | No | Payer wallet. Hook is inactive when falsy. |
| `baseUrl` | `string` | No | API base URL override. |
| `refreshInterval` | `number` | No | Poll interval in ms. Defaults to 60 000. Set to 0 to disable. |

**Example:**

```tsx
'use client'
import { useSubscription } from '@mainlayer/nextjs'

function SubscriptionStatus({ resourceId, wallet }) {
  const { isSubscribed, isLoading, subscription } = useSubscription({
    resourceId,
    wallet,
    refreshInterval: 30_000, // re-check every 30s
  })

  if (isLoading) return <span>Checking subscription...</span>
  if (!isSubscribed) return <span>No active subscription</span>

  return (
    <span>
      Active subscription
      {subscription?.expires_at && ` — expires ${subscription.expires_at}`}
    </span>
  )
}
```

---

### Hook — `useAccess`

Focused hook for one-shot access checking.

```ts
'use client'
import { useAccess } from '@mainlayer/nextjs'

const { hasAccess, entitlement, isLoading, error, refresh } = useAccess({
  resourceId: 'res_abc',
  wallet: userWallet,
  refreshInterval: 30_000,
})
```

---

### Hook — `usePayment`

Focused hook for executing payments.

```ts
'use client'
import { usePayment } from '@mainlayer/nextjs'

const { pay, isPaying, isSuccess, error, reset } = usePayment({
  resourceId: 'res_abc',
  wallet: userWallet,
  onSuccess: (result) => console.log('paid!', result.transactionId),
  onError: (err) => console.error('payment failed', err),
})
```

---

### `MainlayerProvider`

Context provider that configures the base URL and public API key for all hooks.

```tsx
import { MainlayerProvider } from '@mainlayer/nextjs'

<MainlayerProvider
  apiKey={process.env.NEXT_PUBLIC_MAINLAYER_KEY}
  baseUrl="https://api.mainlayer.fr"  // optional
>
  {children}
</MainlayerProvider>
```

All hooks read configuration from the nearest `MainlayerProvider`. Per-hook `baseUrl` options take precedence.

---

## TypeScript Types

```ts
import type {
  // Middleware
  WithMainlayerAuthOptions,
  AccessDeniedInfo,

  // Route Handler HOC
  WithMainlayerOptions,

  // Server
  CheckAccessOptions,
  EntitlementCheckResult,
  EntitlementRecord,
  CreatePaymentActionOptions,
  PaymentActionInput,
  PaymentActionResult,
  PayOptions,
  PayResult,

  // Client / Hooks
  UseAccessOptions,
  UseAccessResult,
  UsePaymentOptions,
  UsePaymentResult,
  UseMainlayerOptions,
  UseMainlayerResult,
  UseSubscriptionOptions,
  UseSubscriptionResult,
  MainlayerProviderProps,

  // Error
  MainlayerError,
} from '@mainlayer/nextjs'
```

---

## Examples

### App Router — Full Example

**Directory structure**
```
app/
  layout.tsx              # Add MainlayerProvider here
  premium/
    page.tsx              # Client Component with useMainlayer
  subscription/
    page.tsx              # Client Component with useSubscription
  api/
    protected/
      route.ts            # Route Handler with withMainlayer HOC
    report/
      route.ts            # Route Handler with checkAccess
  actions.ts              # Server Actions with createPaymentAction
middleware.ts             # Edge middleware with withMainlayerAuth
```

**`middleware.ts`**
```ts
import { withMainlayerAuth } from '@mainlayer/nextjs'

export default withMainlayerAuth({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
  paymentUrl: '/upgrade',
})

export const config = {
  matcher: ['/api/premium/:path*', '/premium/:path*'],
}
```

**`app/api/protected/route.ts` — Route Handler HOC**
```ts
import { withMainlayer } from '@mainlayer/nextjs/server'

export const GET = withMainlayer(
  {
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    apiKey: process.env.MAINLAYER_API_KEY!,
  },
  async (request) => {
    return Response.json({ data: 'premium content', timestamp: Date.now() })
  }
)
```

**`app/actions.ts`**
```ts
'use server'
import { createPaymentAction } from '@mainlayer/nextjs/server'

export const payForAccess = createPaymentAction({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
})
```

**`app/premium/page.tsx` — Client Component**
```tsx
'use client'
import { useMainlayer } from '@mainlayer/nextjs'
import { payForAccess } from '../actions'

export default function PremiumPage() {
  const wallet = 'your-wallet-hook-here'

  const { hasAccess, isLoading, pay, isPaying } = useMainlayer({
    resourceId: process.env.NEXT_PUBLIC_MAINLAYER_RESOURCE_ID!,
    wallet,
    onPaySuccess: () => window.location.reload(),
  })

  if (isLoading) return <p>Checking access...</p>
  if (hasAccess) return <p>Welcome! You have access.</p>

  return (
    <form action={payForAccess.bind(null, { payerWallet: wallet ?? '' })}>
      <button type="submit" disabled={isPaying}>
        {isPaying ? 'Processing...' : 'Pay with Mainlayer'}
      </button>
    </form>
  )
}
```

**`app/subscription/page.tsx` — Subscription Status**
```tsx
'use client'
import { useSubscription } from '@mainlayer/nextjs'

export default function SubscriptionPage() {
  const wallet = 'your-wallet-hook-here'

  const { isSubscribed, isLoading, subscription } = useSubscription({
    resourceId: process.env.NEXT_PUBLIC_MAINLAYER_RESOURCE_ID!,
    wallet,
    refreshInterval: 30_000,
  })

  if (isLoading) return <p>Checking subscription...</p>

  return (
    <div>
      <h1>Subscription Status</h1>
      {isSubscribed ? (
        <p>Active subscription{subscription?.expires_at && ` — expires ${subscription.expires_at}`}</p>
      ) : (
        <p>No active subscription. <a href="/upgrade">Upgrade now</a></p>
      )}
    </div>
  )
}
```

---

### Pages Router — Full Example

**`middleware.ts`**
```ts
import { withMainlayerAuth } from '@mainlayer/nextjs'

export default withMainlayerAuth({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
  paymentUrl: '/upgrade',
})

export const config = {
  matcher: ['/premium/:path*'],
}
```

**`pages/api/protected.ts`**
```ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { checkAccess } from '@mainlayer/nextjs/server'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const wallet = req.headers['x-wallet-address'] as string

  if (!wallet) return res.status(401).json({ error: 'authentication_required' })

  const { hasAccess } = await checkAccess({
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    payerWallet: wallet,
    apiKey: process.env.MAINLAYER_API_KEY!,
  })

  if (!hasAccess) return res.status(402).json({ error: 'payment_required' })

  res.json({ data: 'premium content' })
}
```

**`pages/premium.tsx`** with `getServerSideProps`
```ts
import { checkAccess } from '@mainlayer/nextjs/server'
import type { GetServerSideProps } from 'next'

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const wallet = ctx.req.headers['x-wallet-address'] as string

  const { hasAccess } = await checkAccess({
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    payerWallet: wallet,
    apiKey: process.env.MAINLAYER_API_KEY!,
  })

  if (!hasAccess) {
    return { redirect: { destination: '/upgrade', permanent: false } }
  }

  return { props: { wallet } }
}
```

---

### Server Action Payment Form

```tsx
// app/upgrade/page.tsx
'use client'
import { useFormState } from 'react-dom'
import { payForAccess } from '../actions'

export default function UpgradePage() {
  const [state, formAction] = useFormState(
    async (prev: unknown, formData: FormData) => {
      const wallet = formData.get('wallet') as string
      return payForAccess({ payerWallet: wallet })
    },
    null
  )

  return (
    <form action={formAction}>
      <input name="wallet" placeholder="Your wallet address" required />
      <button type="submit">Pay with Mainlayer</button>
      {state?.error && <p style={{ color: 'red' }}>{state.error}</p>}
      {state?.success && <p style={{ color: 'green' }}>Payment successful!</p>}
    </form>
  )
}
```

---

## Error Handling

All server-side helpers throw `MainlayerError` on failure:

```ts
import { checkAccess, MainlayerError } from '@mainlayer/nextjs/server'

try {
  const { hasAccess } = await checkAccess({ ... })
} catch (err) {
  if (err instanceof MainlayerError) {
    console.error(err.code, err.statusCode, err.details)
  }
}
```

**Error codes**

| Code | Cause |
|---|---|
| `MISSING_RESOURCE_ID` | `resourceId` was empty |
| `MISSING_WALLET` | `payerWallet` was empty |
| `MISSING_API_KEY` | `apiKey` was empty |
| `NETWORK_ERROR` | Fetch failed (timeout, DNS, etc.) |
| `API_ERROR` | Mainlayer API returned a non-2xx / non-404 status |
| `PARSE_ERROR` | Response body was not valid JSON |

Client-side hooks (`useAccess`, `usePayment`, `useMainlayer`, `useSubscription`) surface errors through the `error` field — they never throw.

---

## Import Map

| What you need | Import from |
|---|---|
| Middleware (`withMainlayerAuth`, `composeMainlayerAuth`) | `@mainlayer/nextjs` |
| Route Handler HOC (`withMainlayer`) | `@mainlayer/nextjs/server` |
| React hooks | `@mainlayer/nextjs` |
| `MainlayerProvider` | `@mainlayer/nextjs` |
| `checkAccess` | `@mainlayer/nextjs/server` |
| `executePayment` | `@mainlayer/nextjs/server` |
| `createPaymentAction` | `@mainlayer/nextjs/server` |
| `createAccessAndPayAction` | `@mainlayer/nextjs/server` |
| TypeScript types | `@mainlayer/nextjs` or `@mainlayer/nextjs/server` |

---

## Links

- **Documentation:** [docs.mainlayer.fr](https://docs.mainlayer.fr)
- **Mainlayer:** [mainlayer.fr](https://mainlayer.fr)
- **GitHub:** [github.com/mainlayer/mainlayer-nextjs](https://github.com/mainlayer/mainlayer-nextjs)
- **Issues:** [github.com/mainlayer/mainlayer-nextjs/issues](https://github.com/mainlayer/mainlayer-nextjs/issues)

---

## License

MIT — see [LICENSE](./LICENSE).
