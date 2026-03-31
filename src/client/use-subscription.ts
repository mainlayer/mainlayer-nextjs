import { useState, useEffect, useCallback, useRef } from 'react';
import type { EntitlementRecord } from '../types';
import { useMainlayerContext } from './MainlayerProvider';

const DEFAULT_BASE_URL = 'https://api.mainlayer.fr';

/** Options for useSubscription hook. */
export interface UseSubscriptionOptions {
  /** The Mainlayer resource ID to check subscription status for. */
  resourceId: string;
  /** Payer wallet address. Hook is inactive when falsy. */
  wallet?: string | null;
  /** API base URL override. */
  baseUrl?: string;
  /**
   * How often to re-check subscription status in milliseconds.
   * Defaults to 60 000ms (1 minute). Set to 0 to disable polling.
   */
  refreshInterval?: number;
}

/** Return value of useSubscription. */
export interface UseSubscriptionResult {
  /** True when the wallet holds an active subscription. */
  isSubscribed: boolean;
  /** The underlying entitlement record when subscribed. */
  subscription?: EntitlementRecord;
  /** True while the initial check is in-flight. */
  isLoading: boolean;
  /** Set when a check fails. Never throws — always surfaces via this field. */
  error: Error | null;
  /** Manually trigger a re-check. */
  refresh: () => void;
}

/**
 * React hook that tracks whether the current user has an active Mainlayer
 * subscription (entitlement) for a resource.
 *
 * Unlike {@link useAccess} (which is a one-shot check), `useSubscription`
 * defaults to polling every 60 seconds so the UI stays in sync with the
 * server-side entitlement state.
 *
 * @example
 * ```tsx
 * 'use client'
 * import { useSubscription } from '@mainlayer/nextjs'
 *
 * function SubscriptionBadge({ resourceId, wallet }) {
 *   const { isSubscribed, isLoading, subscription } = useSubscription({
 *     resourceId,
 *     wallet,
 *   })
 *
 *   if (isLoading) return <span>Checking...</span>
 *   if (isSubscribed) return <span>Active until {subscription?.expires_at}</span>
 *   return <span>No active subscription</span>
 * }
 * ```
 *
 * @example Disable polling and check once:
 * ```tsx
 * const { isSubscribed } = useSubscription({
 *   resourceId: 'res_abc',
 *   wallet,
 *   refreshInterval: 0,
 * })
 * ```
 */
export function useSubscription(options: UseSubscriptionOptions): UseSubscriptionResult {
  const ctx = useMainlayerContext();
  const {
    resourceId,
    wallet,
    baseUrl = ctx.baseUrl ?? DEFAULT_BASE_URL,
    refreshInterval = 60_000,
  } = options;

  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscription, setSubscription] = useState<EntitlementRecord | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const check = useCallback(async () => {
    if (!resourceId || !wallet) {
      setIsSubscribed(false);
      setSubscription(undefined);
      setIsLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const url = new URL('/entitlements/check', baseUrl);
      url.searchParams.set('resource_id', resourceId);
      url.searchParams.set('payer_wallet', wallet);

      const res = await fetch(url.toString(), {
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
      });

      if (res.status === 404) {
        setIsSubscribed(false);
        setSubscription(undefined);
        return;
      }

      if (!res.ok) {
        throw new Error(`Mainlayer API error: ${res.status}`);
      }

      const data = (await res.json()) as Record<string, unknown>;
      const granted =
        data.has_access === true ||
        data.hasAccess === true ||
        data.granted === true;

      setIsSubscribed(granted);
      setSubscription(granted ? (data as EntitlementRecord) : undefined);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(err instanceof Error ? err : new Error(String(err)));
      setIsSubscribed(false);
    } finally {
      setIsLoading(false);
    }
  }, [resourceId, wallet, baseUrl]);

  // Initial check + re-check when deps change
  useEffect(() => {
    void check();
    return () => {
      abortRef.current?.abort();
    };
  }, [check]);

  // Polling
  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return;
    const id = setInterval(() => void check(), refreshInterval);
    return () => clearInterval(id);
  }, [check, refreshInterval]);

  return { isSubscribed, subscription, isLoading, error, refresh: check };
}
