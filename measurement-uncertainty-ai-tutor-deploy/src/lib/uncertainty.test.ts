import { describe, expect, it } from 'vitest';
import { mean, sampleStandardDeviation, typeA, typeB, combine, expanded } from './uncertainty';
import { calculate, calculationTools, executeCalculationTool } from './calculation';
describe('确定性不确定度计算', () => {
  it('四种工具各自完整声明必要字段，并执行相关合成', () => {
    expect(calculationTools).toHaveLength(4);
    for (const tool of calculationTools) expect(Object.keys(tool.function.parameters.properties).sort()).toEqual([...tool.function.parameters.required].sort());
    expect(executeCalculationTool('calculate_combine', { components: [{ u: 0.3, c: 1 }, { u: 0.4, c: 1 }], correlation: [[1, 1], [1, 1]], linearApproximation: true, unit: 'mm' })).toMatchObject({ uc: expect.closeTo(0.7, 10) });
    expect(() => executeCalculationTool('calculate_combine', { operation: 'expanded' })).toThrow();
  });
  const values = [10.1, 10.2, 10, 10.1, 10.3];
  it('核对知识库训练题1的均值、样本标准差和均值uA', () => {
    expect(mean(values)).toBeCloseTo(10.14, 10);
    expect(sampleStandardDeviation(values)).toBeCloseTo(Math.sqrt(0.052 / 4), 10);
    expect(typeA(values)).toBeCloseTo(Math.sqrt(0.052 / 20), 10);
  });
  it('同值测量与负值测量', () => {
    expect(typeA([2, 2, 2])).toBe(0);
    expect(mean([-2, -4])).toBe(-3);
  });
  it('均匀分布的半宽而非全宽', () => {
    expect(typeB(0.06)).toBeCloseTo(0.034641016151, 10);
    expect(typeB(0)).toBe(0);
  });
  it('灵敏系数与不相关分量', () => {
    expect(combine([{ u: 0.2, c: 1 }, { u: 0.3, c: 1 }], [[1, 0], [0, 1]])).toBeCloseTo(Math.sqrt(0.13), 10);
    expect(combine([{ u: 0.2, c: 2 }, { u: 0.3, c: -1 }], [[1, 0], [0, 1]])).toBeCloseTo(0.5, 10);
  });
  it('正负相关、灵敏系数符号和完全相关', () => {
    expect(combine([{ u: 2, c: 1 }, { u: 3, c: 1 }], [[1, 0.5], [0.5, 1]])).toBeCloseTo(Math.sqrt(19), 10);
    expect(combine([{ u: 2, c: 1 }, { u: 3, c: -1 }], [[1, 0.5], [0.5, 1]])).toBeCloseTo(Math.sqrt(7), 10);
    expect(combine([{ u: 2, c: 1 }, { u: 2, c: 1 }], [[1, -1], [-1, 1]])).toBe(0);
  });
  it('扩展不确定度', () => expect(expanded(0.12, 2)).toBeCloseTo(0.24, 12));
  it('拒绝缺失或非法数据', () => {
    expect(() => mean([])).toThrow();
    expect(() => typeA([1])).toThrow();
    expect(() => sampleStandardDeviation([1, NaN])).toThrow();
    expect(() => typeB(-1)).toThrow();
    expect(() => expanded(0.12, 0)).toThrow();
    expect(() => expanded(Infinity, 2)).toThrow();
    expect(() => combine([{ u: 1, c: 1 }], [])).toThrow();
  });
  it('拒绝不对称、越界与非半正定相关矩阵', () => {
    const c = [{ u: 1, c: 1 }, { u: 1, c: 1 }];
    expect(() => combine(c, [[1, 0.2], [0.3, 1]])).toThrow();
    expect(() => combine(c, [[1, 2], [2, 1]])).toThrow();
    expect(() => combine([...c, c[0]], [[1, -0.9, -0.9], [-0.9, 1, -0.9], [-0.9, -0.9, 1]])).toThrow();
  });
  it('工具必须确认独立性/分布/线性近似', () => {
    expect(() => calculate({ operation: 'typeA', values, unit: 'mm' })).toThrow();
    expect(() => calculate({ operation: 'typeB', halfWidth: 0.06, unit: 'V', distribution: 'unknown' })).toThrow();
    expect(calculate({ operation: 'typeA', values, unit: 'mm', independent: true })).toMatchObject({ mean: expect.any(Number), n: 5 });
  });
});
