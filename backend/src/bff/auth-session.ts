import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { AuthSession } from '../domain/entities/auth.js';
import type { ISessionSigner } from '../domain/ports/auth.js';
import { userIdSchema } from './schemas/requests.js';
import { parseCookies, setCookie } from './cookies.js';

declare module 'fastify' { interface FastifyRequest { authSession: AuthSession } }

export function registerAuthSession(app: FastifyInstance, signer: ISessionSigner, secure: boolean, sameSite: 'Lax' | 'None' = 'Lax', memberExists?: (id: string) => boolean): void {
  app.decorateRequest('authSession');
  app.addHook('onRequest', async (request, reply) => {
    if (!request.url.split('?')[0]?.startsWith('/bff/v1/')) return;
    const bearer = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const bearerSession = bearer ? signer.verifySession(bearer) : null;
    if (bearerSession && (bearerSession.isGuest || !memberExists || memberExists(bearerSession.userId))) {
      request.authSession = bearerSession;
      return;
    }
    const cookie = parseCookies(request.headers.cookie).pf_session;
    const session = cookie ? signer.verifySession(cookie) : null;
    if (session && (session.isGuest || !memberExists || memberExists(session.userId))) { request.authSession = session; return; }
    const header = request.headers['x-user-id'];
    if (header !== undefined && process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_USER_HEADER !== 'false') {
      const userId = userIdSchema.parse(header);
      request.authSession = { userId, isGuest: userId.startsWith('guest_') };
      return;
    }
    request.authSession = { userId: `guest_${randomUUID()}`, isGuest: true };
    setCookie(reply, 'pf_session', signer.signSession(request.authSession), 2_592_000, secure, sameSite);
  });
}
