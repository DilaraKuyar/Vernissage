// Unit tests for the email domain check, with a fake DNS resolver (no internet needed).
import { describe, expect, it } from 'vitest';
import { checkEmailDomain } from '../services/emailDomain.js';

const missing = (code = 'ENOTFOUND') => Object.assign(new Error(code), { code });

// records: { mx, a, aaaa } per domain; a domain that is not listed does not exist
function fakeResolver(records) {
  const answer = (type) => async (domain) => {
    const found = records[domain];
    if (!found) throw missing('ENOTFOUND');
    if (!found[type]?.length) throw missing('ENODATA');
    return found[type];
  };
  return { resolveMx: answer('mx'), resolve4: answer('a'), resolve6: answer('aaaa') };
}

describe('checkEmailDomain', () => {
  const resolver = fakeResolver({
    'mail.example': { mx: [{ exchange: 'mx.mail.example', priority: 10 }] },
    'host-only.example': { a: ['203.0.113.5'] },
    'v6-only.example': { aaaa: ['2001:db8::1'] },
    'null-mx.example': { mx: [{ exchange: '', priority: 0 }], a: ['203.0.113.6'] },
    'nothing.example': {},
  });

  it('accepts a domain with an MX record', async () => {
    expect(await checkEmailDomain('a@mail.example', { resolver })).toBe('ok');
  });

  it('falls back to an A or AAAA record when there is no MX', async () => {
    expect(await checkEmailDomain('a@host-only.example', { resolver })).toBe('ok');
    expect(await checkEmailDomain('a@v6-only.example', { resolver })).toBe('ok');
  });

  it('rejects a domain that does not exist or has no records', async () => {
    expect(await checkEmailDomain('a@no-such-domain.example', { resolver })).toBe('no-mail');
    expect(await checkEmailDomain('a@nothing.example', { resolver })).toBe('no-mail');
  });

  it('rejects a domain with a null MX (it says it takes no mail)', async () => {
    expect(await checkEmailDomain('a@null-mx.example', { resolver })).toBe('no-mail');
  });

  it('answers unknown (does not block) when DNS is too slow', async () => {
    const slow = { resolveMx: () => new Promise(() => {}), resolve4: () => [], resolve6: () => [] };
    expect(await checkEmailDomain('a@mail.example', { resolver: slow, timeoutMs: 20 })).toBe(
      'unknown'
    );
  });

  it('answers unknown (does not block) when the DNS server fails', async () => {
    const failing = {
      resolveMx: async () => {
        throw missing('ESERVFAIL');
      },
      resolve4: async () => [],
      resolve6: async () => [],
    };
    expect(await checkEmailDomain('a@mail.example', { resolver: failing })).toBe('unknown');
  });
});
