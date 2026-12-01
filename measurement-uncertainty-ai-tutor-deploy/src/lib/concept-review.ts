import type { retrieve } from './knowledge';
export function reviewConceptAnswer(question: string, answer: string, sources: ReturnType<typeof retrieve>) {
  const definitionMissing = /什么是测量不确定度|不确定度.*定义|一句话.*测量不确定度/.test(question) && !/非负/.test(answer);
  const unsupportedAttribution = /“\d{2}[^”]*”[^。\n]{0,90}(?:回归|方差分析)/.test(answer)
    && !sources.some(s => /回归|方差分析/.test(s.excerpt));
  const badDivisor = /半宽[^。\n]{0,15}(?:除以包含因子|\/包含因子)/.test(answer);
  const badSingleValue = /单值性[^。\n]{0,8}不成立/.test(answer);
  const probabilityShortcut = /一般非负|真值可能落在|真值[^。\n]{0,20}附近多大范围/.test(answer);
  const uncertaintyAsError = /不确定度是[“"]?关于这个差/.test(answer);
  if (!definitionMissing && !unsupportedAttribution && !badDivisor && !badSingleValue && !probabilityShortcut && !uncertaintyAsError) return { answer, responseOrigin: 'model' };
  const facts = /A类|B类|A\s*类|B\s*类/.test(question)
    ? 'A类和B类是标准不确定度的评定方法，不是随机/系统误差分类。A类采用观测数据的统计分析，包括适当的重复测量、最小二乘和方差分析；B类采用其他方法，可依据证书、规格、历史数据及经验等信息，这些信息也可能包含统计结果。两类所得分量按测量模型、灵敏系数与相关性条件合成。均值公式 $u_A=s/\\sqrt n$ 只用于满足相应独立重复观测条件、且评定对象为算术平均值的特例。均匀和对称三角分布的半宽换算除数分别为 $\\sqrt3$ 与 $\\sqrt6$，不能称为扩展不确定度的包含因子k。'
    : '测量不确定度是依据已有信息、表征赋予被测量量值分散性的非负参数。通俗地说，它描述现有信息下测量结果有多大分散程度，而不是告诉我们本次究竟错了多少。标准不确定度以标准差形式表示，不是一个区间，也不等同于确定的误差范围；合成标准不确定度是按测量模型传播合成的标准不确定度；扩展不确定度 $U=k u_c$ 可用于报告包含区间的半宽，但只有说明k的依据、分布、有效自由度等条件，才能讨论对应包含概率，不能无条件说k=2就是95%。';
  const quotes = sources.slice(0,2).map(s => `### ${s.name}\n\n${s.excerpt}`).join('\n\n');
  const example = /举例|例子/.test(question) ? '\n\n举例：某次测量经修正后的示值恰好等于参考值，偏差估计为零，但仪器分辨力、观测重复性与校准量值仍可能引入分散性，所以标准不确定度仍可非零；这不是声称真值一定落在某个区间。' : '';
  return { answer: `**服务端复核说明**：本次模型解释触发概念或来源检查，以下改为展示一般计量学参考说明，非模型自由生成回答，也不是教材逐字引文。\n\n${facts}${example}\n\n## 实际检索原文\n\n${quotes || '未检索到相关知识库依据。'}\n\n教材定位未经独立核实，不提供已核实页码。`, responseOrigin: 'server-reviewed-reference' };
}
