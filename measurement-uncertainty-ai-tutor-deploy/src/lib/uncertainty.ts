function finite(value: number, name: string) {
  if (!Number.isFinite(value)) throw new Error(`${name}必须是有限数值`);
  return value;
}
function nonnegative(value: number, name: string) {
  finite(value, name);
  if (value < 0) throw new Error(`${name}不能为负数`);
  return value;
}
function samples(values: number[], minimum: number) {
  if (values.length < minimum) throw new Error(`至少需要${minimum}个测量值`);
  values.forEach(v => finite(v, '测量值'));
}
export function mean(values: number[]) {
  samples(values, 1);
  // Divide first to avoid overflowing the sum for large measurements.
  return finite(values.reduce((sum, v) => sum + v / values.length, 0), '平均值');
}
export function sampleStandardDeviation(values: number[]) {
  samples(values, 2);
  const average = mean(values);
  return finite(Math.sqrt(values.reduce((sum, v) => sum + (v - average) ** 2, 0) / (values.length - 1)), '样本标准差');
}
export function typeA(values: number[]) {
  return sampleStandardDeviation(values) / Math.sqrt(values.length);
}
export function typeB(halfWidth: number) {
  return nonnegative(halfWidth, '均匀分布半宽a') / Math.sqrt(3);
}
export function expanded(uc: number, k: number) {
  nonnegative(uc, '合成标准不确定度');
  if (finite(k, '包含因子k') <= 0) throw new Error('包含因子k必须大于0');
  return finite(uc * k, '扩展不确定度');
}
export type Component = { u: number; c: number };
export function combine(components: Component[], correlation: number[][]) {
  const n = components.length;
  if (n < 1 || n > 20 || correlation.length !== n || correlation.some(row => row.length !== n)) {
    throw new Error('分量数和相关矩阵维度必须一致（1至20个分量）');
  }
  components.forEach(({ u, c }) => { nonnegative(u, '标准不确定度'); finite(c, '灵敏系数'); });
  correlation.forEach((row, i) => row.forEach((r, j) => {
    finite(r, '相关系数');
    if (Math.abs(r) > 1 || (i === j && r !== 1) || Math.abs(r - correlation[j][i]) > 1e-10) {
      throw new Error('相关矩阵必须对称、对角为1，且相关系数在[-1,1]内');
    }
  }));
  // LDL decomposition also accepts positive semidefinite, singular matrices.
  const lower = Array.from({ length: n }, () => Array(n).fill(0) as number[]);
  const diagonal: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      const residual = correlation[i][j] - lower[i].slice(0, j).reduce((s, l, k) => s + l * lower[j][k] * diagonal[k], 0);
      if (Math.abs(diagonal[j]) < 1e-10) {
        if (Math.abs(residual) > 1e-8) throw new Error('相关矩阵不是半正定矩阵');
        lower[i][j] = 0;
      } else lower[i][j] = residual / diagonal[j];
    }
    diagonal[i] = 1 - lower[i].slice(0, i).reduce((s, l, k) => s + l * l * diagonal[k], 0);
    if (diagonal[i] < -1e-8) throw new Error('相关矩阵不是半正定矩阵');
    lower[i][i] = 1;
  }
  const contributions = components.map(({ u, c }) => finite(u * c, '输出量贡献'));
  const variance = contributions.reduce((sum, a, i) => sum + contributions.reduce((s, b, j) => s + a * b * correlation[i][j], 0), 0);
  return finite(Math.sqrt(Math.max(0, variance)), '合成标准不确定度');
}
