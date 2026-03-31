import { describe, it, expect, vi, beforeEach } from 'vitest';
import { checkAccess, executePayment } from '../src/server/check-access';
import { MainlayerError } from '../src/types';

describe('checkAccess', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns hasAccess: true when API returns has_access: true', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true, resource_id: 'res_1' }),
    } as Response);

    const result = await checkAccess({
      resourceId: 'res_1',
      payerWallet: '0xABC',
      apiKey: 'key',
    });

    expect(result.hasAccess).toBe(true);
    expect(result.entitlement).toBeDefined();
  });

  it('returns hasAccess: false when API returns 404', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({}),
    } as Response);

    const result = await checkAccess({
      resourceId: 'res_1',
      payerWallet: '0xABC',
      apiKey: 'key',
    });

    expect(result.hasAccess).toBe(false);
    expect(result.entitlement).toBeUndefined();
  });

  it('throws MainlayerError on 500 API response', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ message: 'Internal error' }),
    } as Response);

    await expect(
      checkAccess({ resourceId: 'res_1', payerWallet: '0xABC', apiKey: 'key' })
    ).rejects.toThrow(MainlayerError);
  });

  it('throws MainlayerError on network failure', async () => {
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('Network error'));

    await expect(
      checkAccess({ resourceId: 'res_1', payerWallet: '0xABC', apiKey: 'key' })
    ).rejects.toThrow(MainlayerError);
  });

  it('throws when resourceId is missing', async () => {
    await expect(
      checkAccess({ resourceId: '', payerWallet: '0xABC', apiKey: 'key' })
    ).rejects.toThrow(MainlayerError);
  });

  it('throws when payerWallet is missing', async () => {
    await expect(
      checkAccess({ resourceId: 'res_1', payerWallet: '', apiKey: 'key' })
    ).rejects.toThrow(MainlayerError);
  });

  it('throws when apiKey is missing', async () => {
    await expect(
      checkAccess({ resourceId: 'res_1', payerWallet: '0xABC', apiKey: '' })
    ).rejects.toThrow(MainlayerError);
  });

  it('includes Authorization header in request', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true }),
    } as Response);

    await checkAccess({
      resourceId: 'res_1',
      payerWallet: '0xABC',
      apiKey: 'my-secret-key',
    });

    const call = vi.mocked(global.fetch).mock.calls[0];
    const headers = call?.[1]?.headers as Record<string, string>;
    expect(headers['Authorization']).toBe('Bearer my-secret-key');
  });

  it('uses custom baseUrl when provided', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true }),
    } as Response);

    await checkAccess({
      resourceId: 'res_1',
      payerWallet: '0xABC',
      apiKey: 'key',
      baseUrl: 'https://staging.api.xyz',
    });

    const call = vi.mocked(global.fetch).mock.calls[0];
    expect(call?.[0]).toContain('https://staging.api.xyz');
  });
});

describe('executePayment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns success: true on 200 response', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ transaction_id: 'txn_123' }),
    } as Response);

    const result = await executePayment({
      resourceId: 'res_1',
      payerWallet: '0xABC',
      apiKey: 'key',
    });

    expect(result.success).toBe(true);
    expect(result.transactionId).toBe('txn_123');
  });

  it('returns success: false with error message on failure', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 402,
      json: async () => ({ message: 'Insufficient funds' }),
    } as Response);

    const result = await executePayment({
      resourceId: 'res_1',
      payerWallet: '0xABC',
      apiKey: 'key',
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('Insufficient funds');
  });

  it('throws on network error', async () => {
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('Network error'));

    await expect(
      executePayment({ resourceId: 'res_1', payerWallet: '0xABC', apiKey: 'key' })
    ).rejects.toThrow(MainlayerError);
  });

  it('sends correct POST body', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ id: 'txn_abc' }),
    } as Response);

    await executePayment({
      resourceId: 'res_xyz',
      payerWallet: '0xWallet',
      apiKey: 'key',
    });

    const call = vi.mocked(global.fetch).mock.calls[0];
    const body = JSON.parse(call?.[1]?.body as string);
    expect(body).toEqual({ resource_id: 'res_xyz', payer_wallet: '0xWallet' });
  });
});
