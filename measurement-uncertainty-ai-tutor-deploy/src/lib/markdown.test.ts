import { describe, expect, it } from 'vitest';
import { normalizeMathDelimiters as normalize } from './markdown';
describe('LaTeX分隔符兼容', () => {
  it('单行双美元公式转换为独立块，保持平方和根号内容', () => {
    const formula = String.raw`$$u_c=\sqrt{u_1^2+4u_2^2}$$`;
    expect(normalize(formula)).toBe('\n\n$$\n' + String.raw`u_c=\sqrt{u_1^2+4u_2^2}` + '\n$$\n\n');
    expect(normalize('`$$x^2$$`')).toBe('`$$x^2$$`');
  });
  it('支持圆括号、跨行方括号和原美元分隔符', () => {
    expect(normalize(String.raw`结果\(u_c=\sqrt{0.37}\)；$U=ku_c$`)).toBe(String.raw`结果$u_c=\sqrt{0.37}$；$U=ku_c$`);
    expect(normalize('\\[\nU=k u_c\n\\]')).toContain('$$\n\nU=k u_c\n\n$$');
  });
  it('保留代码围栏、内联代码和缩进代码的反斜杠', () => {
    for (const code of ['```tex\n\\(u\\)\n```', '~~~text\n\\[u\\]\n~~~', '`\\(u\\)`', '    \\(u\\)']) expect(normalize(code)).toBe(code);
  });
  it('长围栏不会被短围栏误关闭，数学内的换行命令不变', () => {
    const code = '````tex\n```\n\\(u\\)\n````';
    expect(normalize(code)).toBe(code);
    expect(normalize(String.raw`\[\begin{matrix}1\\2\end{matrix}\]`)).toContain(String.raw`\begin{matrix}1\\2\end{matrix}`);
  });
});
