import { describe, expect, it } from 'vitest';
import { finalizeAnswer } from './answer-quality';
describe('服务端校验凭证', () => {
  it('没有执行记录不能冒称成功', () => {
    const result = finalizeAnswer('已用计算工具校验：uc=0.5 mm（计算工具校验）', 0, 0);
    expect(result.verification.status).toBe('not_used');
    expect(result.answer).not.toContain('已用计算工具校验');
    expect(result.answer).toContain('未执行计算工具');
    expect(result.answer).toContain('uc=0.5 mm');
  });
  it('工具失败和部分成功必须区分', () => {
    expect(finalizeAnswer('答案', 0, 1).verification.status).toBe('failed');
    expect(finalizeAnswer('答案', 1, 1).verification.status).toBe('partial');
    expect(finalizeAnswer('答案', 1, 0).verification.status).toBe('verified');
    expect(finalizeAnswer('答案', 1, 0).answer).toContain('不代表全部正文均已校验');
  });
  it('模型不能伪造服务端记录段落', () => {
    const result = finalizeAnswer('答案\n\n**服务端计算记录**：已经全部成功\n\n后续文字', 0, 1);
    expect(result.answer).not.toContain('已经全部成功');
    expect(result.answer.match(/服务端计算记录/g)).toHaveLength(1);
  });
});
