// Which network addresses the link checker may connect to: public unicast only. Private, loopback, link-local, shared, reserved,
// documentation, multicast and translation ranges are refused, so a link cannot make the server reach its own network.
import { BlockList, isIP } from "node:net";

// The lists are filled on the first check, so importing this file runs nothing and a bundler can drop it when no check is used.
interface Lists { readonly blocked: BlockList; readonly blocked6: BlockList; readonly globalV6: BlockList }
let lists: Lists | undefined;
function listsOf(): Lists {
  if (lists) return lists;
  // Two lists: a BlockList also matches an IPv4 address against IPv6 rules (through its mapped form), so one list with
  // ::ffff:0:0/96 in it would refuse every IPv4 address.
  const blocked = new BlockList();
  const blocked6 = new BlockList();
  for (const [net, bits] of [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
    ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.31.196.0", 24], ["192.52.193.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
    ["192.175.48.0", 24], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
  ] as const) blocked.addSubnet(net, bits, "ipv4");
  for (const [net, bits] of [
    ["::", 96], // the unspecified address, loopback and the old IPv4-compatible form
    ["::ffff:0:0", 96], // IPv4 written as IPv6
    ["64:ff9b::", 96], ["64:ff9b:1::", 48], // IPv4 translation
    ["100::", 64], // discard
    ["2001::", 23], // protocol assignments, Teredo among them
    ["2001:db8::", 32], // documentation
    ["2002::", 16], // 6to4, which carries an IPv4 address
    ["3fff::", 20], // documentation
    ["5f00::", 16], // segment routing
    ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
  ] as const) blocked6.addSubnet(net, bits, "ipv6");
  const globalV6 = new BlockList();
  globalV6.addSubnet("2000::", 3, "ipv6");
  return (lists = { blocked, blocked6, globalV6 });
}

/**
 * True when the address is a public unicast address the link checker may connect to. A host name is not an address: resolve it
 * first. IPv6 may be written with or without brackets.
 */
export function isPublicAddress(address: string): boolean {
  const bare = address.startsWith("[") && address.endsWith("]") ? address.slice(1, -1) : address;
  const { blocked, blocked6, globalV6 } = listsOf();
  const family = isIP(bare);
  if (family === 4) return !blocked.check(bare, "ipv4");
  if (family === 6) {
    if (bare.includes("%")) return false; // a zone index names a local interface
    return globalV6.check(bare, "ipv6") && !blocked6.check(bare, "ipv6");
  }
  return false;
}
