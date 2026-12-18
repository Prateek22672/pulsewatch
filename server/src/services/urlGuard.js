// Protection against SSRF (server-side request forgery). Users choose the URL that
// THIS server requests, so it must never reach private or internal addresses.
import dns from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const blocked = new BlockList();

// Node also applies the IPv4 rules to IPv4-mapped IPv6 addresses (::ffff:127.0.0.1).
[
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // includes the cloud metadata address 169.254.169.254
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
].forEach(([network, prefix]) => blocked.addSubnet(network, prefix, 'ipv4'));

[
  ['::', 96], // unspecified, loopback and old IPv4-compatible addresses
  ['64:ff9b::', 96],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
].forEach(([network, prefix]) => blocked.addSubnet(network, prefix, 'ipv6'));

export class UnsafeUrlError extends AppError {
  constructor(message) {
    super(400, message);
  }
}

export function isBlockedAddress(address) {
  const family = isIP(address);
  if (!family) return true;
  return blocked.check(address, family === 6 ? 'ipv6' : 'ipv4');
}

export function parseHttpUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new UnsafeUrlError('Enter a full URL, such as https://example.com');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UnsafeUrlError('Only http and https URLs are allowed');
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError('URLs with a username or password are not allowed');
  }
  return url;
}

// Resolves the host and returns the exact address to connect to.
export async function resolveSafeTarget(value, lookup = dns.lookup) {
  const url = parseHttpUrl(value);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const family = isIP(host);
  const addresses = family ? [{ address: host, family }] : await lookup(host, { all: true });

  // Unset by default, so nothing is exempt unless demo mode asks for it.
  const isDemoTarget = url.host === env.demoTarget;

  if (addresses.length === 0 || (!isDemoTarget && addresses.some(({ address }) => isBlockedAddress(address)))) {
    throw new UnsafeUrlError('This URL points to a private or reserved network address');
  }
  return { url, address: addresses[0].address, family: addresses[0].family };
}

// Used when a monitor is saved. A host that does not resolve right now is accepted,
// because monitoring a domain that is currently broken is a valid thing to do.
export async function assertAllowedUrl(value) {
  try {
    await resolveSafeTarget(value);
  } catch (error) {
    if (error instanceof UnsafeUrlError) {
      throw new AppError(400, 'Validation failed', { url: error.message });
    }
  }
}
