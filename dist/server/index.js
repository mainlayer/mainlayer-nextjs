import {
  MainlayerError,
  checkAccess,
  executePayment
} from "../chunk-AW5WC4UB.js";

// src/server/actions.ts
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
    const { checkAccess: checkAccess2 } = await import("../check-access-BZ6EZFL2.js");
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
export {
  MainlayerError,
  checkAccess,
  createAccessAndPayAction,
  createPaymentAction,
  executePayment
};
//# sourceMappingURL=index.js.map