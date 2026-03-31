import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { withMainlayerAuth } from '../src/middleware';

// ─── Minimal NextRequest/NextResponse shim ──────────────────────────────────

function makeNextResponse(body: unknown, init?: ResponseInit) {
  return {
    status: init?.status ?? 200,
    headers: new Headers(init?.headers),
    body,
    _isRedirect: false,
    _location: '',
  };
}

// Mock next/server before importing middleware
vi.mock('next/server', () => {
  return {
    NextResponse: {
      next: vi.fn(() => {
        const headers = new Headers();
        return {
          status: 200,
          headers,
          _isNext: true,
        };
      }),
      json: vi.fn((body: unknown, init?: ResponseInit) =>
        makeNextResponse(body, init)
      ),
      redirect: vi.fn((url: URL | string) => {
        const res = makeNextResponse(null, { status: 307 });
        res._isRedirect = true;
        res._location = url.toString();
        return res;
      }),
    },
  };
});

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeRequest(opts: {
  url?: string;
  headers?: Record<string, string>;
}): Request {
  const url = opts.url ?? 'https://example.com/api/premium/data';
  const headers = new Headers(opts.headers ?? {});
  return {
    url,
    headers,
    nextUrl: new URL(url),
  } as unknown as Request;
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('withMainlayerAuth', () => {
  const resourceId = 'res_test123';
  const apiKey = 'mk_test_abc';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 401 when no wallet is present and no authUrl configured', async () => {
    const middleware = withMainlayerAuth({ resourceId, apiKey });
    const req = makeRequest({});

    const res = await middleware(req as never);

    expect(res.status).toBe(401);
  });

  it('redirects to authUrl when no wallet and authUrl is configured', async () => {
    const middleware = withMainlayerAuth({
      resourceId,
      apiKey,
      authUrl: '/connect-wallet',
    });
    const req = makeRequest({});

    const res = await middleware(req as never);

    expect(res._isRedirect).toBe(true);
    expect(res._location).toContain('/connect-wallet');
  });

  it('allows access when entitlements API returns has_access: true', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true, resource_id: resourceId }),
    } as Response);

    const middleware = withMainlayerAuth({ resourceId, apiKey });
    const req = makeRequest({
      headers: { 'x-wallet-address': '0xABC123' },
    });

    const res = await middleware(req as never);

    expect(res.status).toBe(200);
    expect(res._isNext).toBe(true);
  });

  it('returns 402 when API returns 404 (no entitlement) and no paymentUrl', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({}),
    } as Response);

    const middleware = withMainlayerAuth({ resourceId, apiKey });
    const req = makeRequest({
      headers: { 'x-wallet-address': '0xABC123' },
    });

    const res = await middleware(req as never);

    expect(res.status).toBe(402);
  });

  it('redirects to paymentUrl when access is denied and paymentUrl is configured', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({}),
    } as Response);

    const middleware = withMainlayerAuth({
      resourceId,
      apiKey,
      paymentUrl: '/upgrade',
    });
    const req = makeRequest({
      headers: { 'x-wallet-address': '0xABC123' },
    });

    const res = await middleware(req as never);

    expect(res._isRedirect).toBe(true);
    expect(res._location).toContain('/upgrade');
    expect(res._location).toContain('resource=' + resourceId);
  });

  it('returns 503 when the Mainlayer API throws a network error', async () => {
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('Network failure'));

    const middleware = withMainlayerAuth({ resourceId, apiKey });
    const req = makeRequest({
      headers: { 'x-wallet-address': '0xABC123' },
    });

    const res = await middleware(req as never);

    expect(res.status).toBe(503);
  });

  it('uses a custom walletExtractor when provided', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true }),
    } as Response);

    const middleware = withMainlayerAuth({
      resourceId,
      apiKey,
      walletExtractor: (req) => (req as unknown as { headers: Headers }).headers.get('x-custom-wallet'),
    });

    const req = makeRequest({
      headers: { 'x-custom-wallet': '0xCustom' },
    });

    const res = await middleware(req as never);

    expect(res.status).toBe(200);

    // Verify the correct wallet was passed to the API
    const fetchCall = vi.mocked(global.fetch).mock.calls[0];
    expect(fetchCall?.[0]).toContain('payer_wallet=0xCustom');
  });

  it('calls onAccessDenied callback when payment is required', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({}),
    } as Response);

    const onAccessDenied = vi.fn();
    const middleware = withMainlayerAuth({ resourceId, apiKey, onAccessDenied });
    const req = makeRequest({
      headers: { 'x-wallet-address': '0xABC123' },
    });

    await middleware(req as never);

    expect(onAccessDenied).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'payment_required',
        resourceId,
        wallet: '0xABC123',
      })
    );
  });

  it('calls onAccessDenied with no_wallet reason when wallet is missing', async () => {
    const onAccessDenied = vi.fn();
    const middleware = withMainlayerAuth({ resourceId, apiKey, onAccessDenied });
    const req = makeRequest({});

    await middleware(req as never);

    expect(onAccessDenied).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'no_wallet', resourceId })
    );
  });

  it('sends the Authorization header to the Mainlayer API', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true }),
    } as Response);

    const middleware = withMainlayerAuth({ resourceId, apiKey });
    const req = makeRequest({ headers: { 'x-wallet-address': '0xWallet' } });

    await middleware(req as never);

    const fetchCall = vi.mocked(global.fetch).mock.calls[0];
    const headers = fetchCall?.[1]?.headers as Record<string, string>;
    expect(headers['Authorization']).toBe(`Bearer ${apiKey}`);
  });

  it('uses a custom baseUrl when provided', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ has_access: true }),
    } as Response);

    const middleware = withMainlayerAuth({
      resourceId,
      apiKey,
      baseUrl: 'https://custom.api.xyz',
    });
    const req = makeRequest({ headers: { 'x-wallet-address': '0xWallet' } });

    await middleware(req as never);

    const fetchCall = vi.mocked(global.fetch).mock.calls[0];
    expect(fetchCall?.[0]).toContain('https://custom.api.xyz');
  });
});
