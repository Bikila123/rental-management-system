import { describe, expect, it } from 'vitest';
import { trustProxy } from '../src/core/trust-proxy.js';

describe('trustProxy', () => {
  it('passes hop counts through to Express', () => {
    expect(trustProxy(1)).toBe(1);
    expect(trustProxy(0)).toBe(0);
  });

  it('trusts only the listed proxies, plus local Unix socket connections', () => {
    const trust = trustProxy(['loopback', '203.0.113.10']);
    if (typeof trust === 'number') throw new Error('expected a function');
    expect(trust('127.0.0.1', 0)).toBe(true);
    expect(trust('::1', 0)).toBe(true);
    expect(trust('203.0.113.10', 1)).toBe(true);
    expect(trust(undefined, 0)).toBe(true);
    expect(trust('198.51.100.7', 0)).toBe(false);
    expect(trust('198.51.100.7', 2)).toBe(false);
  });
});
