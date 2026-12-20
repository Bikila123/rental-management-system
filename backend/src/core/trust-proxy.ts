import express from 'express';

type TrustFunction = (address: string | undefined, hop: number) => boolean;

/**
 * Express's "trust proxy" value for the TRUST_PROXY setting: a hop count, or the addresses and
 * subnets of trusted proxies. With a list, a connection over a local Unix socket (it has no address)
 * is trusted like loopback: only a server on this machine can open one, and LiteSpeed hands requests
 * to Node apps that way on cPanel. Without this, no client address would be found behind it.
 */
export function trustProxy(setting: number | string[]): number | TrustFunction {
  if (typeof setting === 'number') return setting;
  const probe = express();
  probe.set('trust proxy', setting);
  const trusts = probe.get('trust proxy fn') as TrustFunction;
  return (address, hop) => address === undefined || trusts(address, hop);
}
