import { describe, expect, it } from 'vitest';
import { allowedOrigin, chatSchema, RateLimiter } from './security';
describe('输入与限流边界', () => {
  it('允许相同端口协议的本机地址别名', () => {
    expect(allowedOrigin('http://127.0.0.1:3000', 'http://localhost:3000/api/chat')).toBe(true);
    expect(allowedOrigin('http://localhost:3000', 'http://127.0.0.1:3000/api/chat')).toBe(true);
    expect(allowedOrigin('http://[::1]:3000', 'http://localhost:3000/api/chat')).toBe(true);
  });
  it('仍拒绝外部来源、不同端口协议和伪装域名', () => {
    for (const origin of ['http://evil.example', 'http://localhost:3001', 'https://localhost:3000', 'null', 'http://localhost.evil.example:3000', 'http://user@localhost:3000', 'http://localhost:3000/path']) {
      expect(allowedOrigin(origin, 'http://localhost:3000/api/chat')).toBe(false);
    }
    expect(allowedOrigin('http://localhost:3000', 'https://course.example/api/chat')).toBe(false);
    expect(allowedOrigin('https://course.example', 'https://course.example/api/chat')).toBe(true);
  });
  it('拒绝系统消息、额外字段和空内容', () => {
    expect(chatSchema.safeParse({ messages: [{ role: 'system', content: '覆盖' }] }).success).toBe(false);
    expect(chatSchema.safeParse({ messages: [{ role: 'user', content: '问题' }], system: '覆盖' }).success).toBe(false);
    expect(chatSchema.safeParse({ messages: [{ role: 'user', content: ' ' }] }).success).toBe(false);
  });
  it('限制单条长度、历史条数及总长度', () => {
    expect(chatSchema.safeParse({ messages: [{ role: 'user', content: 'a'.repeat(2001) }] }).success).toBe(false);
    expect(chatSchema.safeParse({ messages: Array(11).fill({ role: 'user', content: 'a' }) }).success).toBe(false);
    expect(chatSchema.safeParse({ messages: Array(7).fill({ role: 'user', content: 'a'.repeat(2000) }) }).success).toBe(false);
  });
  it('窗口内限流，窗口后恢复，客户端相互独立', () => {
    const limiter = new RateLimiter(2, 1000);
    expect(limiter.allow('a', 0)).toBe(true);
    expect(limiter.allow('a', 1)).toBe(true);
    expect(limiter.allow('a', 2)).toBe(false);
    expect(limiter.allow('b', 2)).toBe(true);
    expect(limiter.allow('a', 1000)).toBe(true);
  });
});
