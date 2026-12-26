import { createHmac, timingSafeEqual } from 'crypto';

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: 'ANALYST' | 'CONTROLLER' | 'ADMIN';
  iat: number;
  exp: number;
}

const DEFAULT_DEV_SECRET = 'reconcilex-dev-jwt-secret-change-in-prod';

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured with >= 16 chars in production');
  }
  return DEFAULT_DEV_SECRET;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

export function signJwt(
  claims: Omit<JwtPayload, 'iat' | 'exp'>,
  ttlSeconds = 8 * 60 * 60,
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: JwtPayload = { ...claims, iat: now, exp: now + ttlSeconds };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = base64UrlEncode(createHmac('sha256', getSecret()).update(data).digest());
  return `${data}.${sig}`;
}

export function verifyJwt(token: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  const expectedSig = base64UrlEncode(createHmac('sha256', getSecret()).update(data).digest());
  const actualBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64)) as JwtPayload;
    if (!payload.sub || !payload.email || !payload.role || typeof payload.exp !== 'number') {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
