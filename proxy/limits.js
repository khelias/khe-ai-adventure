// Who a request comes from.

function expandIpv6(address) {
  const halves = address.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const hextets = [...head, ...Array(missing).fill('0'), ...tail];
  if (!hextets.every((h) => /^[0-9a-f]{1,4}$/i.test(h))) return null;
  return hextets.map((h) => Number.parseInt(h, 16).toString(16));
}

// One IPv6 subscriber usually holds a whole /64, so keying on the full
// address would let a single visitor rotate through endless fresh budgets.
function normalizeClientAddress(raw, hextetsKept) {
  let address = String(raw).trim();
  if (address.startsWith('[') && address.includes(']')) {
    address = address.slice(1, address.indexOf(']'));
  }
  if (!address.includes(':')) return address;
  address = address.split('%')[0];
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(address);
  if (mapped) return mapped[1];
  const hextets = expandIpv6(address);
  return hextets ? `${hextets.slice(0, hextetsKept).join(':')}::/${hextetsKept * 16}` : address;
}

function clientKey(req, hextetsKept) {
  const cfIp = req.get('cf-connecting-ip');
  if (cfIp) return `cf:${normalizeClientAddress(cfIp, hextetsKept)}`;
  const forwarded = (req.get('x-forwarded-for') || '').split(',')[0].trim();
  if (forwarded) return `xff:${normalizeClientAddress(forwarded, hextetsKept)}`;
  const realIp = req.get('x-real-ip');
  if (realIp) return `real:${normalizeClientAddress(realIp, hextetsKept)}`;
  const socketIp = req.ip || req.socket?.remoteAddress;
  return `socket:${socketIp ? normalizeClientAddress(socketIp, hextetsKept) : 'unknown'}`;
}

const clientUsageKey = (req) => clientKey(req, 4);

// One customer may hold a whole /48, whose 65,536 /64s are enough to try every room code.
const clientNetworkKey = (req) => clientKey(req, 3);

module.exports = { clientUsageKey, clientNetworkKey };
