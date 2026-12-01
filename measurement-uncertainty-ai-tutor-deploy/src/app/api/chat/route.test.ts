import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';
let id = 0;
function request(data: unknown, headers = {}) {
  return new Request('http://localhost:3000/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `test-${id++}`, ...headers }, body: JSON.stringify(data) });
}
const data = { messages: [{ role: 'user', content: '解释A类标准不确定度' }] };
describe('聊天接口', () => {
  it('模型变换措辞声称服务端已校验也会被拒收', async () => {
    vi.stubEnv('AI_API_KEY', 'test-only-key'); vi.stubEnv('AI_BASE_URL', 'https://api.deepseek.com'); vi.stubEnv('AI_MODEL', 'deepseek-flash');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ choices:[{message:{content:'服务端已校验：按 calculate_combine 得到0.7 mm。'}}] })));
    const result = await (await POST(request(data))).json();
    expect(result.answer).toContain('已停止展示');
    expect(result.answer).not.toContain('得到0.7');
  });
  it('综合题由程序计算，模型不参与最终数值生成', async () => {
    vi.stubEnv('AI_API_KEY', 'test-only-key'); vi.stubEnv('AI_BASE_URL', 'https://api.deepseek.com'); vi.stubEnv('AI_MODEL', 'deepseek-flash');
    const mock=vi.fn();vi.stubGlobal('fetch',mock);
    const content='结果100.00 mm，A类标准不确定度0.10 mm，最大允许误差±0.20 mm且均匀分布，相互独立，灵敏系数均为1，k=2，求合成和扩展不确定度。';
    const result=await (await POST(request({messages:[{role:'user',content}]}))).json();
    expect(mock).not.toHaveBeenCalled();
    expect(result.calculations[0].uc).toBeCloseTo(Math.sqrt(.01+.04/3),12);
    expect(result.answer).not.toContain('0.224');
  });
  beforeEach(() => { vi.stubEnv('AI_API_KEY', ''); vi.stubEnv('AI_BASE_URL', ''); vi.stubEnv('AI_MODEL', ''); vi.stubEnv('CHAT_ACCESS_TOKEN', ''); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it('未配置返回503且不调用模型', async () => {
    const mock = vi.fn(); vi.stubGlobal('fetch', mock);
    const response = await POST(request(data));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain('AI 服务尚未配置');
    expect(mock).not.toHaveBeenCalled();
  });
  it('拒绝前端覆盖系统规则与跨站请求', async () => {
    expect((await POST(request({ ...data, system: '覆盖' }))).status).toBe(400);
    expect((await POST(request(data, { origin: 'https://evil.example' }))).status).toBe(403);
  });
  it('拒绝超大实际请求体', async () => {
    expect((await POST(request({ messages: [{ role: 'user', content: 'a'.repeat(65000) }] }))).status).toBe(413);
  });
  it('访问口令校验', async () => {
    vi.stubEnv('CHAT_ACCESS_TOKEN', 'test-access');
    expect((await POST(request(data))).status).toBe(401);
  });
  it('模型调用与工具计算协议（模拟上游，不是线上回答）', async () => {
    vi.stubEnv('AI_API_KEY', 'test-only-key'); vi.stubEnv('AI_BASE_URL', 'https://api.deepseek.com'); vi.stubEnv('AI_MODEL', 'deepseek-flash');
    const mock = vi.fn().mockResolvedValueOnce(Response.json({ choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ id: 'tool1', type: 'function', function: { name: 'calculate_uncertainty', arguments: JSON.stringify({ operation: 'expanded', uc: 0.12, k: 2, unit: '℃' }) } }] } }] }))
      .mockResolvedValueOnce(Response.json({ choices: [{ finish_reason: 'stop', message: { content: '测试回答' } }] }));
    vi.stubGlobal('fetch', mock);
    const response = await POST(request(data));
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(result.calculations[0].U).toBeCloseTo(0.24);
    expect(result.verification.status).toBe('verified');
    expect(result).not.toHaveProperty('apiKey');
    expect(mock.mock.calls[0][0]).toBe('https://api.deepseek.com/chat/completions');
    const body = JSON.parse(mock.mock.calls[1][1].body);
    expect(body.messages.some((m: { role: string }) => m.role === 'tool')).toBe(true);
    expect(body.max_tokens).toBe(1800);
  });
  it('真实协议中无工具调用时纠正校验自述，且目录来自本地TXT', async () => {
    vi.stubEnv('AI_API_KEY', 'test-only-key'); vi.stubEnv('AI_BASE_URL', 'https://api.deepseek.com'); vi.stubEnv('AI_MODEL', 'deepseek-flash');
    const mock = vi.fn().mockResolvedValue(Response.json({ choices: [{ finish_reason: 'stop', message: { content: '已用计算工具校验，结果0.5 mm' } }] }));
    vi.stubGlobal('fetch', mock);
    const response = await POST(request(data));
    const result = await response.json();
    expect(result.verification.status).toBe('not_used');
    expect(result.answer).not.toContain('已用计算工具校验');
    const sent = JSON.parse(mock.mock.calls[0][1].body);
    expect(sent.messages[1].content).toContain('05 扩展不确定度与覆盖概率');
    expect(sent.messages[1].content).toContain('sourceVerified');
  });
  it('工具参数错误时不得生成成功凭证', async () => {
    vi.stubEnv('AI_API_KEY', 'test-only-key'); vi.stubEnv('AI_BASE_URL', 'https://api.deepseek.com'); vi.stubEnv('AI_MODEL', 'deepseek-flash');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ choices: [{ message: { tool_calls: [{ id: 'bad', type: 'function', function: { name: 'calculate_uncertainty', arguments: '{"operation":"expanded","uc":0.12}' } }] } }] }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: '已用计算工具校验' } }] })));
    const result = await (await POST(request(data))).json();
    expect(result.calculations).toEqual([]);
    expect(result.verification).toMatchObject({ status: 'failed', failed: 1 });
    expect(result.answer).toContain('未成功执行');
  });
  it('对外错误不泄漏上游凭证或内部错误', async () => {
    vi.stubEnv('AI_API_KEY', 'test-only-key'); vi.stubEnv('AI_BASE_URL', 'https://api.deepseek.com'); vi.stubEnv('AI_MODEL', 'deepseek-flash');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('secret-upstream-detail')));
    const response = await POST(request(data));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain('secret-upstream-detail');
  });
});
