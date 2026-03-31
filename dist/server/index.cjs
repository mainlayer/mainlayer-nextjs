"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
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

// src/types.ts
var MainlayerError;
var init_types = __esm({
  "src/types.ts"() {
    "use strict";
    MainlayerError = class extends Error {
      constructor(message, code, statusCode, details) {
        super(message);
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
        this.name = "MainlayerError";
      }
    };
  }
});

// src/server/check-access.ts
var check_access_exports = {};
__export(check_access_exports, {
  checkAccess: () => checkAccess,
  executePayment: () => executePayment
});
async function checkAccess(options) {
  const { resourceId, payerWallet, apiKey, baseUrl = DEFAULT_BASE_URL } = options;
  if (!resourceId) throw new MainlayerError("resourceId is required", "MISSING_RESOURCE_ID");
  if (!payerWallet) throw new MainlayerError("payerWallet is required", "MISSING_WALLET");
  if (!apiKey) throw new MainlayerError("apiKey is required", "MISSING_API_KEY");
  const url = new URL("/entitlements/check", baseUrl);
  url.searchParams.set("resource_id", resourceId);
  url.searchParams.set("payer_wallet", payerWallet);
  let response;
  try {
    response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      // Next.js fetch caching — do not cache access checks
      cache: "no-store"
    });
  } catch (err) {
    throw new MainlayerError(
      "Network error while checking access",
      "NETWORK_ERROR",
      void 0,
      err
    );
  }
  if (response.status === 404) {
    return { hasAccess: false };
  }
  if (!response.ok) {
    let body;
    try {
      body = await response.json();
    } catch {
      body = await response.text();
    }
    throw new MainlayerError(
      `Mainlayer API error: ${response.status}`,
      "API_ERROR",
      response.status,
      body
    );
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new MainlayerError("Failed to parse API response", "PARSE_ERROR", response.status);
  }
  if (data && typeof data === "object") {
    const record = data;
    const hasAccess = record.has_access === true || record.hasAccess === true || record.granted === true || response.status === 200;
    return {
      hasAccess,
      entitlement: hasAccess ? data : void 0
    };
  }
  return { hasAccess: false };
}
async function executePayment(options) {
  const { resourceId, payerWallet, apiKey, baseUrl = DEFAULT_BASE_URL } = options;
  if (!resourceId) throw new MainlayerError("resourceId is required", "MISSING_RESOURCE_ID");
  if (!payerWallet) throw new MainlayerError("payerWallet is required", "MISSING_WALLET");
  if (!apiKey) throw new MainlayerError("apiKey is required", "MISSING_API_KEY");
  let response;
  try {
    response = await fetch(`${baseUrl}/pay`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ resource_id: resourceId, payer_wallet: payerWallet }),
      cache: "no-store"
    });
  } catch (err) {
    throw new MainlayerError("Network error while processing payment", "NETWORK_ERROR", void 0, err);
  }
  let data = {};
  try {
    data = await response.json();
  } catch {
  }
  if (!response.ok) {
    return {
      success: false,
      error: data.message || data.error || `Payment failed (${response.status})`
    };
  }
  return {
    success: true,
    transactionId: data.transaction_id || data.id
  };
}
var DEFAULT_BASE_URL;
var init_check_access = __esm({
  "src/server/check-access.ts"() {
    "use strict";
    init_types();
    DEFAULT_BASE_URL = "https://api.mainlayer.xyz";
  }
});

// src/server/index.ts
var server_exports = {};
__export(server_exports, {
  MainlayerError: () => MainlayerError,
  checkAccess: () => checkAccess,
  createAccessAndPayAction: () => createAccessAndPayAction,
  createPaymentAction: () => createPaymentAction,
  executePayment: () => executePayment
});
module.exports = __toCommonJS(server_exports);
init_check_access();

// src/server/actions.ts
init_check_access();
function createPaymentAction(opts) {
  const { resourceId, apiKey, baseUrl } = opts;
  return async function paymentAction(input) {
    const { payerWallet } = input;
    if (!payerWallet) {
      return { success: false, error: "payerWallet is required" };
    }
    try {
      const result = await executePayment({ resourceId, payerWallet, apiKey, baseUrl });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      return { success: false, error: message };
    }
  };
}
function createAccessAndPayAction(opts) {
  const { resourceId, apiKey, baseUrl } = opts;
  return async function accessAndPayAction(input) {
    const { payerWallet } = input;
    if (!payerWallet) {
      return { hadAccess: false, error: "payerWallet is required" };
    }
    const { checkAccess: checkAccess2 } = await Promise.resolve().then(() => (init_check_access(), check_access_exports));
    try {
      const { hasAccess } = await checkAccess2({ resourceId, payerWallet, apiKey, baseUrl });
      if (hasAccess) {
        return { hadAccess: true };
      }
      const paymentResult = await executePayment({ resourceId, payerWallet, apiKey, baseUrl });
      return { hadAccess: false, paymentResult };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      return { hadAccess: false, error: message };
    }
  };
}

// src/server/index.ts
init_types();
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  MainlayerError,
  checkAccess,
  createAccessAndPayAction,
  createPaymentAction,
  executePayment
});
//# sourceMappingURL=index.cjs.map