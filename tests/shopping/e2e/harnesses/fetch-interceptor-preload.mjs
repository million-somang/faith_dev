const COUPANG_ORIGIN = 'https://api-gateway.coupang.com';
const originalFetch = globalThis.fetch.bind(globalThis);

function rewriteCoupangUrl(rawUrl) {
  const gatewayBase = (process.env.MOCK_COUPANG_GATEWAY_URL || '').trim().replace(/\/+$/, '');
  if (!gatewayBase) return null;
  if (!rawUrl.startsWith(COUPANG_ORIGIN)) return null;
  const suffix = rawUrl.slice(COUPANG_ORIGIN.length);
  return `${gatewayBase}${suffix.startsWith('/') ? suffix : `/${suffix}`}`;
}

globalThis.fetch = async function patchedCoupangFetch(input, init) {
  if (typeof input === 'string') {
    const rewritten = rewriteCoupangUrl(input);
    if (rewritten) {
      return originalFetch(rewritten, init);
    }
    return originalFetch(input, init);
  }

  if (input instanceof URL) {
    const rewritten = rewriteCoupangUrl(input.href);
    if (rewritten) {
      return originalFetch(rewritten, init);
    }
    return originalFetch(input, init);
  }

  if (input && typeof input === 'object' && typeof input.url === 'string') {
    const rewritten = rewriteCoupangUrl(input.url);
    if (rewritten) {
      const cloned = new Request(rewritten, input);
      return originalFetch(cloned, init);
    }
  }

  return originalFetch(input, init);
};
