import type { FastifyReply } from 'fastify';

export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const item of (header ?? '').split(';')) {
    const index = item.indexOf('=');
    if (index < 1) continue;
    const name = item.slice(0, index).trim();
    if (Object.hasOwn(cookies, name)) continue;
    try { cookies[name] = decodeURIComponent(item.slice(index + 1).trim()); } catch { /* Ignore malformed cookies. */ }
  }
  return cookies;
}

export function serializeCookie(name: string, value: string, maxAge: number, secure: boolean, sameSite: 'Lax' | 'None' = 'Lax'): string {
  if (!/^[\w-]+$/.test(name)) throw new Error('Invalid cookie name');
  const effectiveSameSite = sameSite === 'None' && secure ? 'None' : 'Lax';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=${effectiveSameSite}; Path=/; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function setCookie(reply: FastifyReply, name: string, value: string, maxAge: number, secure: boolean, sameSite: 'Lax' | 'None' = 'Lax'): void {
  const previous = reply.getHeader('set-cookie');
  const cookies = previous === undefined ? [] : Array.isArray(previous) ? previous.map(String) : [String(previous)];
  // A register/login/logout response replaces any guest cookie minted by the request hook.
  reply.removeHeader('set-cookie');
  reply.header('set-cookie', [...cookies.filter(cookie => !cookie.startsWith(`${name}=`)), serializeCookie(name, value, maxAge, secure, sameSite)]);
}
