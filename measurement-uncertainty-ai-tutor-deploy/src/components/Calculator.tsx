'use client';
import { useState } from 'react';
import { calculate } from '@/lib/calculation';
import { Calculator as CalculatorIcon } from 'lucide-react';
type Mode = 'typeA' | 'typeB' | 'combine' | 'expanded';
export default function Calculator() {
  const [mode, setMode] = useState<Mode>('typeA');
  const [values, setValues] = useState('10.1, 10.2, 10.0, 10.1, 10.3');
  const [unit, setUnit] = useState('mm');
  const [confirmed, setConfirmed] = useState(false);
  const [numbers, setNumbers] = useState({ a: '0.06', u1: '0.2', c1: '1', u2: '0.3', c2: '1', r: '0', uc: '0.12', k: '2' });
  const [result, setResult] = useState<ReturnType<typeof calculate> | null>(null);
  const [error, setError] = useState('');
  function numeric(key: keyof typeof numbers) {
    if (!numbers[key].trim()) throw new Error('请填写全部必要数值');
    const n = Number(numbers[key]);
    if (!Number.isFinite(n)) throw new Error('请输入有限数值');
    return n;
  }
  function run() {
    setError(''); setResult(null);
    try {
      if (!unit.trim()) throw new Error('请填写单位；无量纲请写“1”');
      if (!confirmed && mode !== 'expanded') throw new Error('请先确认公式适用条件');
      let input: unknown;
      if (mode === 'typeA') {
        const tokens = values.trim().split(/[\s,，;；]+/);
        if (!values.trim() || tokens.some(t => !Number.isFinite(Number(t)))) throw new Error('请填写至少两个有效测量值');
        input = { operation: mode, values: tokens.map(Number), independent: true, unit };
      } else if (mode === 'typeB') input = { operation: mode, halfWidth: numeric('a'), distribution: 'uniform', unit };
      else if (mode === 'combine') input = { operation: mode, components: [{ u: numeric('u1'), c: numeric('c1') }, { u: numeric('u2'), c: numeric('c2') }], correlation: [[1, numeric('r')], [numeric('r'), 1]], linearApproximation: true, unit };
      else input = { operation: mode, uc: numeric('uc'), k: numeric('k'), unit };
      setResult(calculate(input));
    } catch (cause) { setError(cause instanceof Error && cause.name !== 'ZodError' ? cause.message : '数据无效，请检查分量、分布和数值范围'); }
  }
  function field(key: keyof typeof numbers, label: string) {
    return <label className="field" key={key}>{label}<input inputMode="decimal" value={numbers[key]} onChange={e => { setNumbers({ ...numbers, [key]: e.target.value }); setResult(null); }} /></label>;
  }
  return <section className="calculator">
    <div className="section-title"><CalculatorIcon size={19} /><h2>不确定度计算</h2><span className="local-badge">本地计算</span></div>
    <div className="mode-tabs">{([['typeA', 'A 类'], ['typeB', 'B 类'], ['combine', '合成'], ['expanded', '扩展']] as [Mode, string][]).map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => { setMode(value); setConfirmed(false); setResult(null); setError(''); }}>{label}</button>)}</div>
    {mode === 'typeA' && <label className="field">重复测量值<textarea rows={3} value={values} onChange={e => { setValues(e.target.value); setResult(null); }} /></label>}
    <div className="fields">{mode === 'typeB' && field('a', '对称界限半宽 a')}{mode === 'combine' && <>{field('u1', '标准不确定度 u₁')}{field('c1', '灵敏系数 c₁')}{field('u2', '标准不确定度 u₂')}{field('c2', '灵敏系数 c₂')}{field('r', '相关系数 r₁₂')}</>}{mode === 'expanded' && <>{field('uc', '合成标准不确定度 uc')}{field('k', '包含因子 k')}</>}<label className="field">{mode === 'combine' ? '输出量单位' : '单位'}<input value={unit} maxLength={30} onChange={e => { setUnit(e.target.value); setResult(null); }} /></label></div>
    {mode !== 'expanded' && <label className="condition"><input type="checkbox" checked={confirmed} onChange={e => { setConfirmed(e.target.checked); setResult(null); }} />{mode === 'typeA' ? '同条件独立重复测量，评定均值' : mode === 'typeB' ? '已确认在 [−a, a] 内均匀分布' : '一阶近似适用，相关性已知，c·u已换算到同一输出单位'}</label>}
    <button className="calculate-button" onClick={run}><CalculatorIcon size={16} />计算</button>
    {error && <p role="alert" className="error small">{error}</p>}
    {result && <div className="calculation-result" aria-live="polite"><p className="formula">{result.formula}</p><p className="formula">{result.substitution}</p>{Object.entries(result).filter(([key, value]) => typeof value === 'number' && key !== 'n').map(([key, value]) => <div className="result-row" key={key}><span>{{ mean: '平均值', s: '样本标准差', uA: 'A类标准不确定度', uB: 'B类标准不确定度', uc: '合成标准不确定度', U: '扩展不确定度', a: '半宽', k: '包含因子' }[key] ?? key}</span><strong>{Number(value).toPrecision(6)} {key === 'k' ? '' : result.unit}</strong></div>)}<p className="small muted">{result.condition}</p></div>}
  </section>;
}
