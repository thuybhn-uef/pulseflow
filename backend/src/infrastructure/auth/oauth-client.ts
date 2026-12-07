import type { AuthProviderConfig, OAuthProfile, OAuthProvider } from '../../domain/entities/auth.js';
import { UnauthorizedError } from '../../domain/entities/auth.js';
import type { IOAuthExchangeClient } from '../../domain/ports/auth.js';

export class OAuthHttpExchangeClient implements IOAuthExchangeClient {
  constructor(private readonly http: typeof fetch = fetch) {}
  async getProfile(provider: OAuthProvider, code: string, config: AuthProviderConfig): Promise<OAuthProfile> {
    try {
      const tokenUrl = provider === 'google' ? 'https://oauth2.googleapis.com/token' : 'https://graph.facebook.com/v21.0/oauth/access_token';
      const tokenResponse = await this.http(tokenUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: config.clientId, client_secret: config.clientSecret,
          redirect_uri: config.callbackUrl, grant_type: 'authorization_code' }).toString(), signal: AbortSignal.timeout(10_000) });
      if (!tokenResponse.ok) throw new Error('Token exchange failed');
      const token = await tokenResponse.json() as { access_token?: unknown };
      if (typeof token.access_token !== 'string' || !token.access_token) throw new Error('Access token missing');
      const profileUrl = provider === 'google' ? 'https://openidconnect.googleapis.com/v1/userinfo'
        : 'https://graph.facebook.com/me?fields=id,name,email,picture.type(large)';
      const profileResponse = await this.http(profileUrl, { headers: { authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(10_000) });
      if (!profileResponse.ok) throw new Error('Profile request failed');
      const profile = await profileResponse.json() as Record<string, unknown>;
      const id = provider === 'google' ? profile.sub : profile.id;
      if (typeof id !== 'string' || !id || typeof profile.email !== 'string' || !profile.email) throw new Error('Profile identity or email missing');
      const picture = profile.picture;
      const facebookPicture = picture as { data?: { url?: unknown } } | undefined;
      const avatar = provider === 'google' ? picture : facebookPicture?.data?.url;
      return { provider, providerUserId: id, email: profile.email, name: typeof profile.name === 'string' ? profile.name : '',
        // Facebook returns a confirmed account email through its authenticated /me endpoint.
        emailVerified: provider === 'google' ? profile.email_verified === true : true,
        avatarUrl: typeof avatar === 'string' ? avatar : null };
    } catch { throw new UnauthorizedError('OAuth authentication failed'); }
  }
}
