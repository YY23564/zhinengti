import { z } from 'zod';
export function allowedOrigin(origin: string | null, requestUrl: string) {
  if (!origin) return true;
  try {
    const source = new URL(origin);
    const target = new URL(requestUrl);
    if (source.origin !== origin) return false;
    if (source.origin === target.origin) return true;
    const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
    return loopback.has(source.hostname) && loopback.has(target.hostname)
      && source.protocol === target.protocol && source.port === target.port;
  } catch { return false; }
}
export const chatSchema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(2000) }).strict()).min(1).max(10),
}).strict().refine(data => data.messages.at(-1)?.role === 'user', '最后一条消息必须来自用户')
  .refine(data => data.messages.reduce((s, m) => s + m.content.length, 0) <= 12000, '对话历史过长');
export class RateLimiter {
  private entries = new Map<string, { count: number; expires: number }>();
  constructor(private limit = 10, private interval = 60000) {}
  allow(key: string, now = Date.now()) {
    for (const [id, entry] of this.entries) if (entry.expires <= now) this.entries.delete(id);
    const entry = this.entries.get(key);
    if (!entry) {
      if (this.entries.size >= 10000) return false;
      this.entries.set(key, { count: 1, expires: now + this.interval });
      return true;
    }
    if (entry.count >= this.limit) return false;
    entry.count++;
    return true;
  }
}
export const perClientLimiter = new RateLimiter();
export const globalLimiter = new RateLimiter(60);
