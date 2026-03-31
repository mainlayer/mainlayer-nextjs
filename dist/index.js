import {
  MainlayerProvider,
  useAccess,
  useMainlayer,
  useMainlayerContext,
  usePayment
} from "./chunk-MAN7S55X.js";

// src/middleware.ts
import { NextResponse } from "next/server";
var DEFAULT_BASE_URL = "https://api.mainlayer.fr";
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
        return NextResponse.redirect(redirectUrl);
      }
      return NextResponse.json(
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
        return NextResponse.json(
          { error: "service_unavailable", message: "Unable to verify access at this time." },
          { status: 503 }
        );
      }
    } catch (err) {
      onAccessDenied?.({ reason: "api_error", resourceId, wallet, pathname, error: err });
      return NextResponse.json(
        { error: "service_unavailable", message: "Unable to verify access at this time." },
        { status: 503 }
      );
    }
    if (hasAccess) {
      const response = NextResponse.next();
      response.headers.set("x-mainlayer-wallet", wallet);
      response.headers.set("x-mainlayer-resource", resourceId);
      return response;
    }
    onAccessDenied?.({ reason: "payment_required", resourceId, wallet, pathname });
    if (paymentUrl) {
      const redirectUrl = new URL(paymentUrl, request.url);
      redirectUrl.searchParams.set("resource", resourceId);
      redirectUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(redirectUrl);
    }
    return NextResponse.json(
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
    return NextResponse.next();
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
export {
  MainlayerError,
  MainlayerProvider,
  composeMainlayerAuth,
  useAccess,
  useMainlayer,
  useMainlayerContext,
  usePayment,
  withMainlayerAuth
};
//# sourceMappingURL=index.js.map