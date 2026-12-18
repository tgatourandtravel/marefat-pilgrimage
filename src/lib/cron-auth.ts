import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Verify a Vercel Cron request: `Authorization: Bearer <CRON_SECRET>`.
 * Fails closed when CRON_SECRET is not configured and compares in constant time.
 */
export function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return false;
  }

  const provided = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;

  // Hash both sides so the comparison is constant-time and length-independent.
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}
