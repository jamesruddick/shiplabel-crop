import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { errorCode, postJson, request } from './helpers';

describe('Worker API Routes', () => {
  it('GET /api/health returns ok with a valid ISO timestamp', async () => {
    const response = await request('/api/health');
    expect(response.status).toBe(200);
    const data = await response.json<{ status: string; timestamp: string }>();
    expect(data.status).toBe('ok');
    expect(new Date(data.timestamp).toISOString()).toBe(data.timestamp);
  });

  it('answers an unknown API path with the JSON 404 envelope, not the document shell', async () => {
    const response = await request('/api/no-such-route');
    expect(response.status).toBe(404);
    expect(await errorCode(response)).toBe('not_found');
  });

  it('answers a non-GET to an unknown path with the same 404', async () => {
    const response = await request('/no-such-thing', { method: 'DELETE' });
    expect(response.status).toBe(404);
    expect(await errorCode(response)).toBe('not_found');
  });
});

describe('Request guards', () => {
  it('refuses a cross-site POST', async () => {
    const response = await request('/api/health', { method: 'POST', headers: { 'Sec-Fetch-Site': 'cross-site' } });
    expect(response.status).toBe(403);
    expect(await errorCode(response)).toBe('cross_origin');
  });

  it('refuses a POST from a foreign Origin when Sec-Fetch-Site is absent', async () => {
    const response = await request('/api/health', { method: 'POST', headers: { Origin: 'https://evil.example' } });
    expect(response.status).toBe(403);
  });

  it('lets a same-origin POST through to routing', async () => {
    const response = await request('/api/health', { method: 'POST', headers: { 'Sec-Fetch-Site': 'same-origin' } });
    expect(response.status).toBe(404);
  });

  it('rejects an oversized body before any handler parses it', async () => {
    const response = await postJson('/api/health', { padding: 'x'.repeat(70 * 1024) });
    expect(response.status).toBe(413);
    expect(await errorCode(response)).toBe('payload_too_large');
  });
});

describe('Security Headers', () => {
  it('locks API responses down to default-src none, with no nonce', async () => {
    const response = await request('/api/health');
    const csp = response.headers.get('Content-Security-Policy');
    expect(csp).toContain("default-src 'none'");
    expect(csp).not.toContain("script-src 'self'");
    expect(csp).not.toContain('nonce-');
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('keeps the API out of the index, where no meta tag can reach', async () => {
    const response = await request('/api/health');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  it('sets Strict-Transport-Security with preload over https', async () => {
    const response = await request('/api/health');
    const hsts = response.headers.get('Strict-Transport-Security');
    expect(hsts).toContain('max-age=31536000');
    expect(hsts).toContain('includeSubDomains');
    expect(hsts).toContain('preload');
  });

  it('omits Strict-Transport-Security over plain http', async () => {
    const response = await SELF.fetch('http://localhost/api/health');
    expect(response.headers.get('Strict-Transport-Security')).toBeNull();
  });

  it('defaults API responses to no-store', async () => {
    const response = await request('/api/health');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('sets the hardening headers', async () => {
    const response = await request('/api/health');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });

  it('sets Permissions-Policy restricting sensitive features', async () => {
    const policy = (await request('/api/health')).headers.get('Permissions-Policy') ?? '';
    for (const feature of ['camera', 'microphone', 'geolocation', 'payment', 'usb']) {
      expect(policy).toContain(`${feature}=()`);
    }
  });

  it('puts a fresh 16-byte script nonce on every document', async () => {
    const nonceOf = async (path: string) => {
      const csp = (await request(path)).headers.get('Content-Security-Policy') ?? '';
      return /script-src [^;]*'nonce-([A-Za-z0-9+/=]+)'/.exec(csp)?.[1];
    };
    const first = await nonceOf('/');
    expect(first).toBeDefined();
    expect(atob(first ?? '')).toHaveLength(16);
    expect(await nonceOf('/')).not.toBe(first);
  });

  it('keeps the asset CSP in step with the document CSP', async () => {
    const documentCsp = (await request('/')).headers.get('Content-Security-Policy') ?? '';
    const assetCsp = /^\s*Content-Security-Policy:\s*(.+)$/m.exec(env.TEST_ASSET_HEADERS)?.[1]?.trim();

    expect(assetCsp).toBeDefined();
    expect(documentCsp.replace(/'nonce-[^']+' ?/, '')).toBe(assetCsp);
  });
});
