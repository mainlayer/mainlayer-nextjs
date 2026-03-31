// src/client/MainlayerProvider.tsx
import { createContext, useContext, useMemo } from "react";
import { jsx } from "react/jsx-runtime";
var DEFAULT_BASE_URL = "https://api.mainlayer.fr";
var MainlayerContext = createContext({
  baseUrl: DEFAULT_BASE_URL
});
function MainlayerProvider({
  apiKey,
  baseUrl = DEFAULT_BASE_URL,
  children
}) {
  const value = useMemo(
    () => ({ apiKey, baseUrl }),
    [apiKey, baseUrl]
  );
  return /* @__PURE__ */ jsx(MainlayerContext.Provider, { value, children });
}
function useMainlayerContext() {
  return useContext(MainlayerContext);
}

// src/client/use-access.ts
import { useState, useEffect, useCallback, useRef } from "react";
var DEFAULT_BASE_URL2 = "https://api.mainlayer.fr";
function useAccess(options) {
  const ctx = useMainlayerContext();
  const {
    resourceId,
    wallet,
    baseUrl = ctx.baseUrl ?? DEFAULT_BASE_URL2,
    refreshInterval = 0
  } = options;
  const [hasAccess, setHasAccess] = useState(false);
  const [entitlement, setEntitlement] = useState();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const check = useCallback(async () => {
    if (!resourceId || !wallet) {
      setHasAccess(false);
      setEntitlement(void 0);
      setIsLoading(false);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setError(null);
    try {
      const url = new URL("/entitlements/check", baseUrl);
      url.searchParams.set("resource_id", resourceId);
      url.searchParams.set("payer_wallet", wallet);
      const res = await fetch(url.toString(), {
        signal: controller.signal,
        headers: { "Content-Type": "application/json" }
      });
      if (res.status === 404) {
        setHasAccess(false);
        setEntitlement(void 0);
        return;
      }
      if (!res.ok) {
        throw new Error(`Mainlayer API error: ${res.status}`);
      }
      const data = await res.json();
      const granted = data.has_access === true || data.hasAccess === true || data.granted === true || res.status === 200;
      setHasAccess(granted);
      setEntitlement(granted ? data : void 0);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err : new Error(String(err)));
      setHasAccess(false);
    } finally {
      setIsLoading(false);
    }
  }, [resourceId, wallet, baseUrl]);
  useEffect(() => {
    void check();
    return () => {
      abortRef.current?.abort();
    };
  }, [check]);
  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return;
    const id = setInterval(() => void check(), refreshInterval);
    return () => clearInterval(id);
  }, [check, refreshInterval]);
  return { hasAccess, entitlement, isLoading, error, refresh: check };
}

// src/client/use-payment.ts
import { useState as useState2, useCallback as useCallback2 } from "react";
var DEFAULT_BASE_URL3 = "https://api.mainlayer.fr";
function usePayment(options) {
  const ctx = useMainlayerContext();
  const {
    resourceId,
    wallet,
    baseUrl = ctx.baseUrl ?? DEFAULT_BASE_URL3,
    onSuccess,
    onError
  } = options;
  const [isPaying, setIsPaying] = useState2(false);
  const [isSuccess, setIsSuccess] = useState2(false);
  const [error, setError] = useState2(null);
  const reset = useCallback2(() => {
    setIsPaying(false);
    setIsSuccess(false);
    setError(null);
  }, []);
  const pay = useCallback2(async () => {
    if (isPaying) return;
    if (!resourceId) {
      const err = new Error("resourceId is required");
      setError(err);
      onError?.(err);
      return;
    }
    if (!wallet) {
      const err = new Error("wallet is required to make a payment");
      setError(err);
      onError?.(err);
      return;
    }
    setIsPaying(true);
    setError(null);
    setIsSuccess(false);
    try {
      const res = await fetch(`${baseUrl}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource_id: resourceId, payer_wallet: wallet })
      });
      let data = {};
      try {
        data = await res.json();
      } catch {
      }
      if (!res.ok) {
        const message = data.message || data.error || `Payment failed (${res.status})`;
        throw new Error(message);
      }
      const result = {
        success: true,
        transactionId: data.transaction_id || data.id,
        ...data
      };
      setIsSuccess(true);
      onSuccess?.(result);
    } catch (err) {
      const wrapped = err instanceof Error ? err : new Error(String(err));
      setError(wrapped);
      onError?.(wrapped);
    } finally {
      setIsPaying(false);
    }
  }, [isPaying, resourceId, wallet, baseUrl, onSuccess, onError]);
  return { pay, isPaying, isSuccess, error, reset };
}

// src/client/use-mainlayer.ts
function useMainlayer(options) {
  const {
    resourceId,
    wallet,
    baseUrl,
    refreshInterval,
    onPaySuccess,
    onPayError
  } = options;
  const access = useAccess({ resourceId, wallet, baseUrl, refreshInterval });
  const payment = usePayment({
    resourceId,
    wallet,
    baseUrl,
    onSuccess: onPaySuccess,
    onError: onPayError
  });
  return {
    // Access state
    hasAccess: access.hasAccess,
    entitlement: access.entitlement,
    isLoading: access.isLoading,
    error: access.error ?? payment.error,
    refresh: access.refresh,
    // Payment state
    pay: payment.pay,
    isPaying: payment.isPaying,
    isSuccess: payment.isSuccess,
    reset: payment.reset,
    resetPayment: payment.reset
  };
}

export {
  MainlayerProvider,
  useMainlayerContext,
  useAccess,
  usePayment,
  useMainlayer
};
//# sourceMappingURL=chunk-MAN7S55X.js.map