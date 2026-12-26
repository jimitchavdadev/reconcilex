import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.module';
import { signJwt } from './jwt.util';
import { verifyPassword } from './password.util';

interface AttemptBucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 10;

@Injectable()
export class AuthService {
  private readonly attempts = new Map<string, AttemptBucket>();

  constructor(private readonly prisma: PrismaService) {}

  private checkRateLimit(key: string): void {
    const now = Date.now();
    const bucket = this.attempts.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
      return;
    }
    if (bucket.count >= MAX_ATTEMPTS) {
      throw new HttpException('Too many login attempts. Try again shortly.', HttpStatus.TOO_MANY_REQUESTS);
    }
    bucket.count += 1;
  }

  async login(email: string, password: string, clientIp = 'unknown') {
    const normalizedEmail = email.trim().toLowerCase();
    this.checkRateLimit(`${clientIp}:${normalizedEmail}`);

    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }

    this.attempts.delete(`${clientIp}:${normalizedEmail}`);
    const accessToken = signJwt({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true, active: true },
    });
    if (!user || !user.active) {
      throw new UnauthorizedException('User account is inactive or missing');
    }
    return user;
  }
}
