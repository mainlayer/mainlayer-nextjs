import type { CheckAccessOptions, EntitlementCheckResult } from '../types';
import { MainlayerError } from '../types';

const DEFAULT_BASE_URL = 'https://api.mainlayer.fr';

/**
 * Server-side helper that checks whether a payer wallet has access to a
 * Mainlayer resource.
 *
 * Safe to call from Route Handlers, Server Components, and Server Actions.
 * Never import this into client bundles.
 *
 * @example
 * ```ts
 * import { checkAccess } from '@mainlayer/nextjs/server';
 *
 * export async function GET(request: Request) {
 *   const wallet = request.headers.get('x-wallet-address');
 *   const { hasAccess } = await checkAccess({
 *     resourceId: process.env.MAINLAYER_RESOURCE_ID!,
 *     payerWallet: wallet!,
 *     apiKey: process.env.MAINLAYER_API_KEY!,
 *   });
 *
 *   if (!hasAccess) {
 *     return Response.json({ error: 'payment_required' }, { status: 402 });
 *   }
 *   return Response.json({ data: 'premium content' });
 * }
 * ```
 */
export async function checkAccess(
  options: CheckAccessOptions
): Promise<EntitlementCheckResult> {
  const { resourceId, payerWallet, apiKey, baseUrl = DEFAULT_BASE_URL } = options;

  if (!resourceId) throw new MainlayerError('resourceId is required', 'MISSING_RESOURCE_ID');
  if (!payerWallet) throw new MainlayerError('payerWallet is required', 'MISSING_WALLET');
  if (!apiKey) throw new MainlayerError('apiKey is required', 'MISSING_API_KEY');

  const url = new URL('/entitlements/check', baseUrl);
  url.searchParams.set('resource_id', resourceId);
  url.searchParams.set('payer_wallet', payerWallet);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      // Next.js fetch caching — do not cache access checks
      cache: 'no-store',
    });
  } catch (err) {
    throw new MainlayerError(
      'Network error while checking access',
      'NETWORK_ERROR',
      undefined,
      err
    );
  }

  if (response.status === 404) {
    // No entitlement found — not an error, just no access
    return { hasAccess: false };
  }

  if (!response.ok) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = await response.text();
    }
    throw new MainlayerError(
      `Mainlayer API error: ${response.status}`,
      'API_ERROR',
      response.status,
      body
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new MainlayerError('Failed to parse API response', 'PARSE_ERROR', response.status);
  }

  // Normalise API response shape
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    const hasAccess =
      record.has_access === true ||
      record.hasAccess === true ||
      record.granted === true ||
      response.status === 200;

    return {
      hasAccess,
      entitlement: hasAccess ? (data as EntitlementCheckResult['entitlement']) : undefined,
    };
  }

  return { hasAccess: false };
}

/**
 * Low-level helper: execute a payment for a resource.
 * Called internally by createPaymentAction and can also be used directly.
 */
export async function executePayment(options: {
  resourceId: string;
  payerWallet: string;
  apiKey: string;
  baseUrl?: string;
}): Promise<{ success: boolean; transactionId?: string; error?: string }> {
  const { resourceId, payerWallet, apiKey, baseUrl = DEFAULT_BASE_URL } = options;

  if (!resourceId) throw new MainlayerError('resourceId is required', 'MISSING_RESOURCE_ID');
  if (!payerWallet) throw new MainlayerError('payerWallet is required', 'MISSING_WALLET');
  if (!apiKey) throw new MainlayerError('apiKey is required', 'MISSING_API_KEY');

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/pay`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ resource_id: resourceId, payer_wallet: payerWallet }),
      cache: 'no-store',
    });
  } catch (err) {
    throw new MainlayerError('Network error while processing payment', 'NETWORK_ERROR', undefined, err);
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response — treat as error
  }

  if (!response.ok) {
    return {
      success: false,
      error: (data.message as string) || (data.error as string) || `Payment failed (${response.status})`,
    };
  }

  return {
    success: true,
    transactionId: (data.transaction_id as string) || (data.id as string),
  };
}
