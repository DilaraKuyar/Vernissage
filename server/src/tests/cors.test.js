// CORS with several CLIENT_ORIGIN addresses. Needs no database: only /api/health is called.
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { parseClientOrigins } from '../config/env.js';

describe('parseClientOrigins', () => {
  it('splits on commas and drops spaces, trailing slashes and empty parts', () => {
    expect(parseClientOrigins(' http://localhost:5173/ , http://192.168.1.36:5173,,')).toEqual([
      'http://localhost:5173',
      'http://192.168.1.36:5173',
    ]);
  });

  it('falls back to the local Vite address', () => {
    expect(parseClientOrigins(undefined)).toEqual(['http://localhost:5173']);
    expect(parseClientOrigins(' , ')).toEqual(['http://localhost:5173']);
  });
});

describe('CORS with two addresses', () => {
  let app;

  beforeAll(async () => {
    vi.stubEnv('CLIENT_ORIGIN', 'http://localhost:5173,http://192.168.1.36:5173');
    vi.resetModules(); // config/env.js reads CLIENT_ORIGIN when it is imported
    ({ default: app } = await import('../app.js'));
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('answers each listed address with that address', async () => {
    for (const origin of ['http://localhost:5173', 'http://192.168.1.36:5173']) {
      const res = await request(app).get('/api/health').set('Origin', origin);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }
  });

  it('does not allow an address that is not listed', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
