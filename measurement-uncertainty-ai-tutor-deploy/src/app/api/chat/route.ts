import { NextResponse } from 'next/server';
import { allowedOrigin, chatSchema, globalLimiter, perClientLimiter } from '@/lib/security';
import { configured, askAI } from '@/lib/ai';
import { retrieveConversation } from '@/lib/knowledge';
export const runtime = 'nodejs';
export const maxDuration = 60;
function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) } });
}
export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!allowedOrigin(origin, request.url)) return error('请求来源不受支持', 403);
  if (process.env.CHAT_ACCESS_TOKEN && request.headers.get('x-chat-access-token') !== process.env.CHAT_ACCESS_TOKEN) return error('请输入正确的课程访问口令', 401);
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim().slice(0, 100) ?? 'shared';
  if (!perClientLimiter.allow(ip) || !globalLimiter.allow('all')) return error('提问过于频繁，请一分钟后重试', 429);
  if (!request.headers.get('content-type')?.includes('application/json')) return error('请发送JSON格式的请求', 415);
  // Bound the actual body, even when Content-Length is absent or inaccurate.
  const reader = request.body?.getReader();
  if (!reader) return error('请求内容为空', 400);
  let bytes = 0;
  const decoder = new TextDecoder();
  let text = '';
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 64000) { await reader.cancel(); return error('请求过长，请缩短对话', 413); }
      text += decoder.decode(part.value, { stream: true });
    }
    text += decoder.decode();
  } catch { return error('无法读取请求', 400); }
  let payload;
  try { payload = chatSchema.parse(JSON.parse(text)); }
  catch { return error('请求无效：每条最多2000字，最多10条历史，总计最多12000字', 400); }
  if (!configured()) return error('AI 服务尚未配置。请在服务器的 .env.local 中设置 AI_API_KEY、AI_BASE_URL 和 AI_MODEL。', 503);
  try {
    const sources = retrieveConversation(payload.messages);
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(50000)]);
    const result = await askAI(payload.messages, sources, signal);
    return NextResponse.json({ ...result, sources }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : '';
    if (reason === 'upstream-rate') return error('模型服务暂时繁忙，请稍后重试', 429);
    if (reason === 'configuration') return error('AI 服务地址配置无效，请管理员检查 HTTPS 接口地址', 503);
    return error('AI 服务暂时无法完成回答，请稍后重试或联系管理员检查模型配置', 502);
  }
}
