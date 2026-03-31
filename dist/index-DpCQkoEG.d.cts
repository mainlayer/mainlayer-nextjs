import * as react_jsx_runtime from 'react/jsx-runtime';

/**
 * Core types for @mainlayer/nextjs
 */
/** Options for configuring the Mainlayer API client. */
interface MainlayerConfig {
    /** Your Mainlayer API key (server-side only). */
    apiKey: string;
    /** Base URL override — defaults to https://api.mainlayer.xyz */
    baseUrl?: string;
}
/** Public metadata for a Mainlayer resource. */
interface MainlayerResource {
    id: string;
    name: string;
    description?: string;
    price?: number;
    currency?: string;
    [key: string]: unknown;
}
/** Result of an entitlement (access) check. */
interface EntitlementCheckResult {
    hasAccess: boolean;
    entitlement?: EntitlementRecord;
}
/** A single entitlement record returned from the API. */
interface EntitlementRecord {
    id?: string;
    resource_id: string;
    payer_wallet: string;
    granted_at?: string;
    expires_at?: string;
    [key: string]: unknown;
}
/** Options for executing a payment. */
interface PayOptions {
    resourceId: string;
    payerWallet: string;
    apiKey: string;
    baseUrl?: string;
}
/** Result of a payment execution. */
interface PayResult {
    success: boolean;
    transactionId?: string;
    error?: string;
    [key: string]: unknown;
}
/** Options for checking access server-side. */
interface CheckAccessOptions {
    resourceId: string;
    payerWallet: string;
    apiKey: string;
    baseUrl?: string;
}
/**
 * Options for withMainlayerAuth middleware.
 */
interface WithMainlayerAuthOptions {
    /** The Mainlayer resource ID to gate access to. */
    resourceId: string;
    /** Your Mainlayer API key (server-side). */
    apiKey: string;
    /**
     * Extract the payer wallet from the incoming request.
     * Defaults to reading the `x-wallet-address` header.
     */
    walletExtractor?: (req: Request) => string | null | undefined;
    /**
     * URL to redirect unauthenticated (no wallet) users.
     * If omitted, returns a 401 JSON response.
     */
    authUrl?: string;
    /**
     * URL to redirect users who have no access / haven't paid.
     * If omitted, returns a 402 JSON response.
     */
    paymentUrl?: string;
    /** Base URL override for the Mainlayer API. */
    baseUrl?: string;
    /**
     * Optional request/response logger — receives the result of each check.
     */
    onAccessDenied?: (info: AccessDeniedInfo) => void;
}
/** Information passed to onAccessDenied callbacks. */
interface AccessDeniedInfo {
    reason: 'no_wallet' | 'payment_required' | 'api_error';
    resourceId: string;
    wallet?: string;
    pathname: string;
    error?: unknown;
}
/** Options for createPaymentAction. */
interface CreatePaymentActionOptions {
    resourceId: string;
    apiKey: string;
    baseUrl?: string;
}
/** Input accepted by the generated Server Action. */
interface PaymentActionInput {
    payerWallet: string;
}
/** Result returned by the generated Server Action. */
interface PaymentActionResult {
    success: boolean;
    transactionId?: string;
    error?: string;
}
/** Options for useAccess hook. */
interface UseAccessOptions {
    resourceId: string;
    /** Payer wallet address. Access check is skipped when this is falsy. */
    wallet?: string | null;
    /** API base URL (defaults to https://api.mainlayer.xyz). */
    baseUrl?: string;
    /** Poll interval in ms. 0 = no polling. */
    refreshInterval?: number;
}
/** Return value of useAccess. */
interface UseAccessResult {
    hasAccess: boolean;
    entitlement?: EntitlementRecord;
    isLoading: boolean;
    error: Error | null;
    /** Manually re-check access. */
    refresh: () => void;
}
/** Options for usePayment hook. */
interface UsePaymentOptions {
    resourceId: string;
    wallet?: string | null;
    /** API base URL. */
    baseUrl?: string;
    /** Called on successful payment. */
    onSuccess?: (result: PayResult) => void;
    /** Called on payment failure. */
    onError?: (error: Error) => void;
}
/** Return value of usePayment. */
interface UsePaymentResult {
    pay: () => Promise<void>;
    isPaying: boolean;
    isSuccess: boolean;
    error: Error | null;
    reset: () => void;
}
/** Options for useMainlayer hook. */
interface UseMainlayerOptions {
    resourceId: string;
    wallet?: string | null;
    baseUrl?: string;
    /** Poll interval in ms for access checks. 0 = no polling. */
    refreshInterval?: number;
    onPaySuccess?: (result: PayResult) => void;
    onPayError?: (error: Error) => void;
}
/** Combined access + payment hook return value. */
interface UseMainlayerResult extends UseAccessResult, UsePaymentResult {
    /** Explicit reset for payment state. */
    resetPayment: () => void;
}
/** Props for MainlayerProvider. */
interface MainlayerProviderProps {
    /** Public API key (NEXT_PUBLIC_MAINLAYER_KEY). */
    apiKey?: string;
    /** API base URL override. */
    baseUrl?: string;
    children: React.ReactNode;
}
/** Context value exposed by MainlayerProvider. */
interface MainlayerContextValue {
    apiKey?: string;
    baseUrl: string;
}
/** Structured error thrown by Mainlayer server helpers. */
declare class MainlayerError extends Error {
    readonly code: string;
    readonly statusCode?: number | undefined;
    readonly details?: unknown | undefined;
    constructor(message: string, code: string, statusCode?: number | undefined, details?: unknown | undefined);
}

/**
 * Provides Mainlayer configuration to all child components via React context.
 *
 * Place this at the root of your application (e.g. `app/layout.tsx`) to
 * configure the base URL and public API key once.
 *
 * @example
 * ```tsx
 * // app/layout.tsx
 * import { MainlayerProvider } from '@mainlayer/nextjs'
 *
 * export default function RootLayout({ children }: { children: React.ReactNode }) {
 *   return (
 *     <html>
 *       <body>
 *         <MainlayerProvider apiKey={process.env.NEXT_PUBLIC_MAINLAYER_KEY}>
 *           {children}
 *         </MainlayerProvider>
 *       </body>
 *     </html>
 *   )
 * }
 * ```
 */
declare function MainlayerProvider({ apiKey, baseUrl, children, }: MainlayerProviderProps): react_jsx_runtime.JSX.Element;
/**
 * Returns the nearest MainlayerProvider context value.
 * Throws if used outside a MainlayerProvider.
 */
declare function useMainlayerContext(): MainlayerContextValue;

/**
 * React hook that checks whether the current user's wallet has access to a
 * Mainlayer resource.
 *
 * Access checks are performed client-side against the public entitlements
 * endpoint. For sensitive gates, always verify server-side with `checkAccess`.
 *
 * @example
 * ```tsx
 * 'use client'
 * import { useAccess } from '@mainlayer/nextjs'
 *
 * function PremiumBadge({ resourceId, wallet }) {
 *   const { hasAccess, isLoading } = useAccess({ resourceId, wallet })
 *
 *   if (isLoading) return <Spinner />
 *   if (!hasAccess) return <LockIcon />
 *   return <CheckIcon />
 * }
 * ```
 */
declare function useAccess(options: UseAccessOptions): UseAccessResult;

/**
 * React hook for processing Mainlayer payments from a Client Component.
 *
 * The payment is executed via a POST to `/pay`. For production applications,
 * consider routing through a Server Action or Route Handler instead of calling
 * the Mainlayer API directly from the browser, so your API key stays private.
 *
 * @example
 * ```tsx
 * 'use client'
 * import { usePayment } from '@mainlayer/nextjs'
 *
 * function BuyButton({ resourceId, wallet }) {
 *   const { pay, isPaying, isSuccess, error } = usePayment({
 *     resourceId,
 *     wallet,
 *     onSuccess: () => router.refresh(),
 *   })
 *
 *   return (
 *     <button onClick={pay} disabled={isPaying || isSuccess}>
 *       {isPaying ? 'Processing…' : isSuccess ? 'Purchased!' : 'Buy now'}
 *     </button>
 *   )
 * }
 * ```
 */
declare function usePayment(options: UsePaymentOptions): UsePaymentResult;

/**
 * Combined hook that unifies access checking and payment in a single call.
 *
 * Use this when a component needs both to show the current access state and
 * provide a pay button without managing two separate hooks.
 *
 * @example
 * ```tsx
 * 'use client'
 * import { useMainlayer } from '@mainlayer/nextjs'
 *
 * function PremiumGate({ resourceId, wallet, children }) {
 *   const { hasAccess, isLoading, pay, isPaying, error } = useMainlayer({
 *     resourceId,
 *     wallet,
 *     onPaySuccess: () => window.location.reload(),
 *   })
 *
 *   if (isLoading) return <div>Checking access…</div>
 *   if (hasAccess) return <>{children}</>
 *
 *   return (
 *     <div>
 *       <p>Purchase required</p>
 *       {error && <p className="error">{error.message}</p>}
 *       <button onClick={pay} disabled={isPaying}>
 *         {isPaying ? 'Processing…' : 'Pay with Mainlayer'}
 *       </button>
 *     </div>
 *   )
 * }
 * ```
 */
declare function useMainlayer(options: UseMainlayerOptions): UseMainlayerResult;

export { type AccessDeniedInfo as A, type CheckAccessOptions as C, type EntitlementCheckResult as E, type MainlayerConfig as M, type PayOptions as P, type UseAccessOptions as U, type WithMainlayerAuthOptions as W, type CreatePaymentActionOptions as a, type EntitlementRecord as b, type MainlayerContextValue as c, MainlayerError as d, MainlayerProvider as e, type MainlayerProviderProps as f, type MainlayerResource as g, type PayResult as h, type PaymentActionInput as i, type PaymentActionResult as j, type UseAccessResult as k, type UseMainlayerOptions as l, type UseMainlayerResult as m, type UsePaymentOptions as n, type UsePaymentResult as o, useMainlayer as p, useMainlayerContext as q, usePayment as r, useAccess as u };
