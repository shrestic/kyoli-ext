export function canonicalizeUrl(raw: string): string {
  const u = new URL(raw.trim());
  u.hash = '';
  u.protocol = u.protocol.toLowerCase();
  u.host = u.host.toLowerCase();
  let out = u.toString();
  if (u.pathname === '/' && !u.search) out = out.replace(/\/$/, '');
  return out;
}
