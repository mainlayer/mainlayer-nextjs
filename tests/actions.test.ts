import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPaymentAction, createAccessAndPayAction } from '../src/server/actions';

describe('createPaymentAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a function', () => {
    const action = createPaymentAction({
      resourceId: 'res_1',
      apiKey: 'key',
    });
    expect(typeof action).toBe('function');
  });

  it('returns success: false when payerWallet is missing', async () => {
    const action = createPaymentAction({ resourceId: 'res_1', apiKey: 'key' });
    const result = await action({ payerWallet: '' });
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('returns success: true when payment succeeds', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ transaction_id: 'txn_789' }),
    } as Response);

    const action = createPaymentAction({ resourceId: 'res_1', apiKey: 'key' });
    const result = await action({ payerWallet: '0xABC' });

    expect(result.success).toBe(true);
    expect(result.transactionId).toBe('txn_789');
  });

  it('returns success: false with error when payment fails', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 402,
      json: async () => ({ message: 'Payment declined' }),
    } as Response);

    const action = createPaymentAction({ resourceId: 'res_1', apiKey: 'key' });
    const result = await action({ payerWallet: '0xABC' });

    expect(result.success).toBe(false);
    expect(result.error).toBe('Payment declined');
  });

  it('handles network errors gracefully', async () => {
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('Network failure'));

    const action = createPaymentAction({ resourceId: 'res_1', apiKey: 'key' });
    const result = await action({ payerWallet: '0xABC' });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});

describe('createAccessAndPayAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns hadAccess: true when user already has access', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true }),
    } as Response);

    const action = createAccessAndPayAction({ resourceId: 'res_1', apiKey: 'key' });
    const result = await action({ payerWallet: '0xABC' });

    expect(result.hadAccess).toBe(true);
    expect(result.paymentResult).toBeUndefined();
  });

  it('attempts payment when user does not have access', async () => {
    // First call: access check returns 404
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({}),
      } as Response)
      // Second call: payment succeeds
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ transaction_id: 'txn_new' }),
      } as Response);

    const action = createAccessAndPayAction({ resourceId: 'res_1', apiKey: 'key' });
    const result = await action({ payerWallet: '0xABC' });

    expect(result.hadAccess).toBe(false);
    expect(result.paymentResult?.success).toBe(true);
    expect(result.paymentResult?.transactionId).toBe('txn_new');
  });

  it('returns error when payerWallet is missing', async () => {
    const action = createAccessAndPayAction({ resourceId: 'res_1', apiKey: 'key' });
    const result = await action({ payerWallet: '' });

    expect(result.hadAccess).toBe(false);
    expect(result.error).toBeDefined();
  });
});
