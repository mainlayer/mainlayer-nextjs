import { useState, useEffect, useCallback, useRef } from 'react';
import type { UseAccessOptions, UseAccessResult, EntitlementRecord } from '../types';
import { useMainlayerContext } from './MainlayerProvider';

const DEFAULT_BASE_URL = 'https://api.mainlayer.fr';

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
export function useAccess(options: UseAccessOptions): UseAccessResult {
  const ctx = useMainlayerContext();
  const {
    resourceId,
    wallet,
    baseUrl = ctx.baseUrl ?? DEFAULT_BASE_URL,
    refreshInterval = 0,
  } = options;

  const [hasAccess, setHasAccess] = useState(false);
  const [entitlement, setEntitlement] = useState<EntitlementRecord | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const check = useCallback(async () => {
    if (!resourceId || !wallet) {
      setHasAccess(false);
      setEntitlement(undefined);
      setIsLoading(false);
      return;
    }

    // Cancel any in-flight request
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
        setHasAccess(false);
        setEntitlement(undefined);
        return;
      }

      if (!res.ok) {
        throw new Error(`Mainlayer API error: ${res.status}`);
      }

      const data = (await res.json()) as Record<string, unknown>;
      const granted =
        data.has_access === true ||
        data.hasAccess === true ||
        data.granted === true ||
        res.status === 200;

      setHasAccess(granted);
      setEntitlement(granted ? (data as EntitlementRecord) : undefined);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(err instanceof Error ? err : new Error(String(err)));
      setHasAccess(false);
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

  // Optional polling
  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return;
    const id = setInterval(() => void check(), refreshInterval);
    return () => clearInterval(id);
  }, [check, refreshInterval]);

  return { hasAccess, entitlement, isLoading, error, refresh: check };
}
