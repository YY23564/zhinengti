import { z } from 'zod';
import { mean, sampleStandardDeviation, typeA, typeB, combine, expanded } from './uncertainty';
export const calculationSchema = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('typeA'), values: z.array(z.number()).min(2).max(200), unit: z.string().max(30), independent: z.literal(true) }).strict(),
  z.object({ operation: z.literal('typeB'), halfWidth: z.number().nonnegative(), unit: z.string().max(30), distribution: z.literal('uniform') }).strict(),
  z.object({ operation: z.literal('combine'), components: z.array(z.object({ u: z.number().nonnegative(), c: z.number() }).strict()).min(1).max(20), correlation: z.array(z.array(z.number()).max(20)).max(20), unit: z.string().max(30), linearApproximation: z.literal(true) }).strict(),
  z.object({ operation: z.literal('expanded'), uc: z.number().nonnegative(), k: z.number().positive(), unit: z.string().max(30) }).strict(),
]);
export function calculate(input: unknown) {
  const data = calculationSchema.parse(input);
  switch (data.operation) {
    case 'typeA': return { operation: data.operation, n: data.values.length, mean: mean(data.values), s: sampleStandardDeviation(data.values), uA: typeA(data.values), unit: data.unit, condition: '同条件、独立重复测量；评定对象为均值', formula: 'x̄=Σx/n; s=√[Σ(x−x̄)²/(n−1)]; uA=s/√n', substitution: `n=${data.values.length}；x̄=(${data.values.join('+')})/${data.values.length}=${mean(data.values).toPrecision(6)}；s=√(${data.values.reduce((s, x) => s + (x - mean(data.values)) ** 2, 0).toPrecision(6)}/${data.values.length - 1})；uA=${sampleStandardDeviation(data.values).toPrecision(6)}/√${data.values.length}` };
    case 'typeB': return { operation: data.operation, a: data.halfWidth, uB: typeB(data.halfWidth), unit: data.unit, condition: '对称界限±a；已确认均匀分布', formula: 'uB=a/√3', substitution: `uB=${data.halfWidth}/√3` };
    case 'combine': return { operation: data.operation, uc: combine(data.components, data.correlation), unit: data.unit, condition: '一阶近似适用；灵敏系数和相关矩阵已知；所有c·u必须换算到输出量单位', formula: 'uc²=ΣiΣj ci·cj·ui·uj·rij', substitution: `输出量贡献(c·u)=[${data.components.map(({ u, c }) => `${c}×${u}`).join(', ')}]；相关矩阵=${JSON.stringify(data.correlation)}` };
    case 'expanded': return { operation: data.operation, uc: data.uc, k: data.k, U: expanded(data.uc, data.k), unit: data.unit, condition: '包含因子由题目或评定依据明确给出；不自动推断覆盖概率', formula: 'U=k·uc', substitution: `U=${data.k}×${data.uc}` };
  }
}
export const calculationTool = {
  type: 'function',
  function: {
    name: 'calculate_uncertainty',
    description: '确定性不确定度计算。只有用户已明确给出数据、单位、分布、独立性/相关性及适用条件时调用；缺失条件必须先询问。单次只执行一种operation。',
    parameters: {
      type: 'object',
      properties: {
        operation: { type: 'string', enum: ['typeA', 'typeB', 'combine', 'expanded'] },
        values: { type: 'array', items: { type: 'number' }, description: 'typeA重复测量值' },
        independent: { type: 'boolean', description: 'typeA必须为true，用户确认独立' },
        halfWidth: { type: 'number' }, distribution: { type: 'string', enum: ['uniform'] },
        components: { type: 'array', items: { type: 'object', properties: { u: { type: 'number' }, c: { type: 'number' } }, required: ['u', 'c'], additionalProperties: false } },
        correlation: { type: 'array', items: { type: 'array', items: { type: 'number' } }, description: '必须完整给出相关矩阵；对角为1' },
        linearApproximation: { type: 'boolean' }, uc: { type: 'number' }, k: { type: 'number' }, unit: { type: 'string' },
      },
      required: ['operation', 'unit'], additionalProperties: false,
    },
  },
};
// Operation-specific schemas prevent irrelevant optional fields and make required conditions explicit.
const toolDefinitions = [
  { operation: 'typeA', fields: ['values', 'independent', 'unit'], description: '重复观测均值的A类评定；independent必须为true；至少2个有限测量值。' },
  { operation: 'typeB', fields: ['halfWidth', 'distribution', 'unit'], description: '均匀分布B类评定；distribution必须为uniform，halfWidth为对称区间半宽。' },
  { operation: 'combine', fields: ['components', 'correlation', 'linearApproximation', 'unit'], description: '标准不确定度合成；必须提供完整相关矩阵、u和c。若已知模型为线性加减模型，linearApproximation为true；非线性须先确认一阶近似适用。' },
  { operation: 'expanded', fields: ['uc', 'k', 'unit'], description: '扩展不确定度，k必须有题目或评定依据，不自动选择k或覆盖概率。' },
] as const;
const properties = calculationTool.function.parameters.properties;
export const calculationTools = toolDefinitions.map(({ operation, fields, description }) => ({
  type: 'function',
  function: {
    name: `calculate_${operation}`, description,
    parameters: {
      type: 'object', properties: Object.fromEntries(fields.map(field => [field, properties[field]])),
      required: [...fields], additionalProperties: false,
    },
  },
}));
export function executeCalculationTool(name: string, args: unknown) {
  if (name === 'calculate_uncertainty') return calculate(args);
  const definition = toolDefinitions.find(d => name === `calculate_${d.operation}`);
  if (!definition || !args || typeof args !== 'object' || Array.isArray(args) || 'operation' in args) throw new Error('无效的计算工具调用');
  return calculate({ ...args, operation: definition.operation });
}
