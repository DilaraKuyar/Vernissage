// Checks whether an email's domain can receive mail, without sending anything: it looks for MX records and,
// when there are none, for an A or AAAA record (mail servers then deliver to that host).
// Answers 'ok', 'no-mail' or 'unknown'. 'unknown' (DNS slow or failing) must not block a registration.
import dns from 'node:dns/promises';

export const DNS_TIMEOUT_MS = 3000;

// "The name or the record does not exist": a real "no", unlike timeouts and server failures
const MISSING = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

// Resolves to the records, [] when DNS says there are none, or throws for any other DNS problem
async function lookup(resolve, domain) {
  try {
    return await resolve(domain);
  } catch (err) {
    if (MISSING.has(err.code)) return [];
    throw err;
  }
}

async function checkDomain(domain, resolver) {
  const mx = await lookup((d) => resolver.resolveMx(d), domain);
  if (mx.length > 0) {
    // A "null MX" (one record with an empty exchange, RFC 7505) says the domain takes no mail
    return mx.every((record) => !record.exchange || record.exchange === '.') ? 'no-mail' : 'ok';
  }
  const [a, aaaa] = await Promise.all([
    lookup((d) => resolver.resolve4(d), domain),
    lookup((d) => resolver.resolve6(d), domain),
  ]);
  return a.length > 0 || aaaa.length > 0 ? 'ok' : 'no-mail';
}

// resolver and timeoutMs can be passed in by tests, so they never need the internet
export async function checkEmailDomain(email, { resolver = dns, timeoutMs = DNS_TIMEOUT_MS } = {}) {
  const domain = String(email).split('@').pop().trim().toLowerCase();
  if (!domain) return 'no-mail';

  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve('unknown'), timeoutMs);
  });
  try {
    return await Promise.race([checkDomain(domain, resolver), timeout]);
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(timer);
  }
}
