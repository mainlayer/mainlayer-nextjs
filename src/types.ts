/**
 * Core types for @mainlayer/nextjs
 */

// ─── Config ────────────────────────────────────────────────────────────────

/** Options for configuring the Mainlayer API client. */
export interface MainlayerConfig {
  /** Your Mainlayer API key (server-side only). */
  apiKey: string;
  /** Base URL override — defaults to https://api.mainlayer.fr */
  baseUrl?: string;
}

// ─── Resources ─────────────────────────────────────────────────────────────

/** Public metadata for a Mainlayer resource. */
export interface MainlayerResource {
  id: string;
  name: string;
  description?: string;
  price?: number;
  currency?: string;
  [key: string]: unknown;
}

// ─── Entitlements ──────────────────────────────────────────────────────────

/** Result of an entitlement (access) check. */
export interface EntitlementCheckResult {
  hasAccess: boolean;
  entitlement?: EntitlementRecord;
}

/** A single entitlement record returned from the API. */
export interface EntitlementRecord {
  id?: string;
  resource_id: string;
  payer_wallet: string;
  granted_at?: string;
  expires_at?: string;
  [key: string]: unknown;
}

// ─── Payments ──────────────────────────────────────────────────────────────

/** Options for executing a payment. */
export interface PayOptions {
  resourceId: string;
  payerWallet: string;
  apiKey: string;
  baseUrl?: string;
}

/** Result of a payment execution. */
export interface PayResult {
  success: boolean;
  transactionId?: string;
  error?: string;
  [key: string]: unknown;
}

// ─── Access Check ──────────────────────────────────────────────────────────

/** Options for checking access server-side. */
export interface CheckAccessOptions {
  resourceId: string;
  payerWallet: string;
  apiKey: string;
  baseUrl?: string;
}

// ─── Middleware ─────────────────────────────────────────────────────────────

/**
 * Options for withMainlayerAuth middleware.
 */
export interface WithMainlayerAuthOptions {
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
export interface AccessDeniedInfo {
  reason: 'no_wallet' | 'payment_required' | 'api_error';
  resourceId: string;
  wallet?: string;
  pathname: string;
  error?: unknown;
}

// ─── Server Actions ─────────────────────────────────────────────────────────

/** Options for createPaymentAction. */
export interface CreatePaymentActionOptions {
  resourceId: string;
  apiKey: string;
  baseUrl?: string;
}

/** Input accepted by the generated Server Action. */
export interface PaymentActionInput {
  payerWallet: string;
}

/** Result returned by the generated Server Action. */
export interface PaymentActionResult {
  success: boolean;
  transactionId?: string;
  error?: string;
}

// ─── Client / Hooks ─────────────────────────────────────────────────────────

/** Options for useAccess hook. */
export interface UseAccessOptions {
  resourceId: string;
  /** Payer wallet address. Access check is skipped when this is falsy. */
  wallet?: string | null;
  /** API base URL (defaults to https://api.mainlayer.fr). */
  baseUrl?: string;
  /** Poll interval in ms. 0 = no polling. */
  refreshInterval?: number;
}

/** Return value of useAccess. */
export interface UseAccessResult {
  hasAccess: boolean;
  entitlement?: EntitlementRecord;
  isLoading: boolean;
  error: Error | null;
  /** Manually re-check access. */
  refresh: () => void;
}

/** Options for usePayment hook. */
export interface UsePaymentOptions {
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
export interface UsePaymentResult {
  pay: () => Promise<void>;
  isPaying: boolean;
  isSuccess: boolean;
  error: Error | null;
  reset: () => void;
}

/** Options for useMainlayer hook. */
export interface UseMainlayerOptions {
  resourceId: string;
  wallet?: string | null;
  baseUrl?: string;
  /** Poll interval in ms for access checks. 0 = no polling. */
  refreshInterval?: number;
  onPaySuccess?: (result: PayResult) => void;
  onPayError?: (error: Error) => void;
}

/** Combined access + payment hook return value. */
export interface UseMainlayerResult extends UseAccessResult, UsePaymentResult {
  /** Explicit reset for payment state. */
  resetPayment: () => void;
}

// ─── Provider ───────────────────────────────────────────────────────────────

/** Props for MainlayerProvider. */
export interface MainlayerProviderProps {
  /** Public API key (NEXT_PUBLIC_MAINLAYER_KEY). */
  apiKey?: string;
  /** API base URL override. */
  baseUrl?: string;
  children: React.ReactNode;
}

/** Context value exposed by MainlayerProvider. */
export interface MainlayerContextValue {
  apiKey?: string;
  baseUrl: string;
}

// ─── Errors ─────────────────────────────────────────────────────────────────

/** Structured error thrown by Mainlayer server helpers. */
export class MainlayerError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'MainlayerError';
  }
}
