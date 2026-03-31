"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var src_exports = {};
__export(src_exports, {
  MainlayerError: () => MainlayerError,
  MainlayerProvider: () => MainlayerProvider,
  composeMainlayerAuth: () => composeMainlayerAuth,
  useAccess: () => useAccess,
  useMainlayer: () => useMainlayer,
  useMainlayerContext: () => useMainlayerContext,
  usePayment: () => usePayment,
  withMainlayerAuth: () => withMainlayerAuth
});
module.exports = __toCommonJS(src_exports);

// src/middleware.ts
var import_server = require("next/server");
var DEFAULT_BASE_URL = "https://api.mainlayer.xyz";
function withMainlayerAuth(options) {
  const {
    resourceId,
    apiKey,
    walletExtractor,
    authUrl,
    paymentUrl,
    baseUrl = DEFAULT_BASE_URL,
    onAccessDenied
  } = options;
  return async function mainlayerMiddleware(request) {
    const pathname = request.nextUrl.pathname;
    const wallet = walletExtractor ? walletExtractor(request) : request.headers.get("x-wallet-address");
    if (!wallet) {
      onAccessDenied?.({ reason: "no_wallet", resourceId, pathname });
      if (authUrl) {
        const redirectUrl = new URL(authUrl, request.url);
        redirectUrl.searchParams.set("next", pathname);
        return import_server.NextResponse.redirect(redirectUrl);
      }
      return import_server.NextResponse.json(
        { error: "authentication_required", message: "Wallet address is required." },
        { status: 401 }
      );
    }
    let hasAccess = false;
    try {
      const checkUrl = new URL("/entitlements/check", baseUrl);
      checkUrl.searchParams.set("resource_id", resourceId);
      checkUrl.searchParams.set("payer_wallet", wallet);
      const res = await fetch(checkUrl.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        }
      });
      if (res.ok) {
        const data = await res.json();
        hasAccess = data.has_access === true || data.hasAccess === true || data.granted === true || res.status === 200;
      } else if (res.status === 404) {
        hasAccess = false;
      } else {
        onAccessDenied?.({ reason: "api_error", resourceId, wallet, pathname });
        return import_server.NextResponse.json(
          { error: "service_unavailable", message: "Unable to verify access at this time." },
          { status: 503 }
        );
      }
    } catch (err) {
      onAccessDenied?.({ reason: "api_error", resourceId, wallet, pathname, error: err });
      return import_server.NextResponse.json(
        { error: "service_unavailable", message: "Unable to verify access at this time." },
        { status: 503 }
      );
    }
    if (hasAccess) {
      const response = import_server.NextResponse.next();
      response.headers.set("x-mainlayer-wallet", wallet);
      response.headers.set("x-mainlayer-resource", resourceId);
      return response;
    }
    onAccessDenied?.({ reason: "payment_required", resourceId, wallet, pathname });
    if (paymentUrl) {
      const redirectUrl = new URL(paymentUrl, request.url);
      redirectUrl.searchParams.set("resource", resourceId);
      redirectUrl.searchParams.set("next", pathname);
      return import_server.NextResponse.redirect(redirectUrl);
    }
    return import_server.NextResponse.json(
      {
        error: "payment_required",
        message: "Access to this resource requires a Mainlayer payment.",
        resource_id: resourceId
      },
      { status: 402 }
    );
  };
}
function composeMainlayerAuth(...middlewares) {
  return async function composed(request) {
    for (const mw of middlewares) {
      const result = await mw(request);
      if (result.status !== 200 || !result.headers.get("x-mainlayer-wallet")) {
        if (result.status !== 200) return result;
      }
    }
    return import_server.NextResponse.next();
  };
}

// src/client/MainlayerProvider.tsx
var import_react = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
var DEFAULT_BASE_URL2 = "https://api.mainlayer.xyz";
var MainlayerContext = (0, import_react.createContext)({
  baseUrl: DEFAULT_BASE_URL2
});
function MainlayerProvider({
  apiKey,
  baseUrl = DEFAULT_BASE_URL2,
  children
}) {
  const value = (0, import_react.useMemo)(
    () => ({ apiKey, baseUrl }),
    [apiKey, baseUrl]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MainlayerContext.Provider, { value, children });
}
function useMainlayerContext() {
  return (0, import_react.useContext)(MainlayerContext);
}

// src/client/use-access.ts
var import_react2 = require("react");
var DEFAULT_BASE_URL3 = "https://api.mainlayer.xyz";
function useAccess(options) {
  const ctx = useMainlayerContext();
  const {
    resourceId,
    wallet,
    baseUrl = ctx.baseUrl ?? DEFAULT_BASE_URL3,
    refreshInterval = 0
  } = options;
  const [hasAccess, setHasAccess] = (0, import_react2.useState)(false);
  const [entitlement, setEntitlement] = (0, import_react2.useState)();
  const [isLoading, setIsLoading] = (0, import_react2.useState)(false);
  const [error, setError] = (0, import_react2.useState)(null);
  const abortRef = (0, import_react2.useRef)(null);
  const check = (0, import_react2.useCallback)(async () => {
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
  (0, import_react2.useEffect)(() => {
    void check();
    return () => {
      abortRef.current?.abort();
    };
  }, [check]);
  (0, import_react2.useEffect)(() => {
    if (!refreshInterval || refreshInterval <= 0) return;
    const id = setInterval(() => void check(), refreshInterval);
    return () => clearInterval(id);
  }, [check, refreshInterval]);
  return { hasAccess, entitlement, isLoading, error, refresh: check };
}

// src/client/use-payment.ts
var import_react3 = require("react");
var DEFAULT_BASE_URL4 = "https://api.mainlayer.xyz";
function usePayment(options) {
  const ctx = useMainlayerContext();
  const {
    resourceId,
    wallet,
    baseUrl = ctx.baseUrl ?? DEFAULT_BASE_URL4,
    onSuccess,
    onError
  } = options;
  const [isPaying, setIsPaying] = (0, import_react3.useState)(false);
  const [isSuccess, setIsSuccess] = (0, import_react3.useState)(false);
  const [error, setError] = (0, import_react3.useState)(null);
  const reset = (0, import_react3.useCallback)(() => {
    setIsPaying(false);
    setIsSuccess(false);
    setError(null);
  }, []);
  const pay = (0, import_react3.useCallback)(async () => {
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

// src/types.ts
var MainlayerError = class extends Error {
  constructor(message, code, statusCode, details) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.name = "MainlayerError";
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  MainlayerError,
  MainlayerProvider,
  composeMainlayerAuth,
  useAccess,
  useMainlayer,
  useMainlayerContext,
  usePayment,
  withMainlayerAuth
});
//# sourceMappingURL=index.cjs.map