// Record identifiers are not credentials. Support both HTTP and HTTPS hosting.
export function newTransactionId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();
  if (typeof cryptoApi?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);
    return 'tx-' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }
  return 'tx-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
}
