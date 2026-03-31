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

// src/server/check-access.ts
var DEFAULT_BASE_URL = "https://api.mainlayer.fr";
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

export {
  MainlayerError,
  checkAccess,
  executePayment
};
//# sourceMappingURL=chunk-AW5WC4UB.js.map