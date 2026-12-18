import { createHash } from 'node:crypto'
import { query } from '@/lib/db'

export async function isAdminLoginRateLimited(ip: string): Promise<boolean> {
  const ipHash = createHash('sha256').update(ip).digest('hex')
  try {
    const rows = await query<{ attempts: number }>(
      `WITH purged AS (
         DELETE FROM admin_login_attempts
         WHERE window_started_at < now() - interval '24 hours'
       )
       INSERT INTO admin_login_attempts (ip_hash, window_started_at, attempts)
       VALUES ($1, now(), 1)
       ON CONFLICT (ip_hash) DO UPDATE SET
         window_started_at = CASE
           WHEN admin_login_attempts.window_started_at <= now() - interval '15 minutes' THEN now()
           ELSE admin_login_attempts.window_started_at
         END,
         attempts = CASE
           WHEN admin_login_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
           ELSE admin_login_attempts.attempts + 1
         END
       RETURNING attempts`,
      [ipHash],
    )
    return (rows[0]?.attempts ?? 6) > 5
  } catch {
    // Login attempts must not become unlimited when the persistent limiter is unavailable.
    return true
  }
}
