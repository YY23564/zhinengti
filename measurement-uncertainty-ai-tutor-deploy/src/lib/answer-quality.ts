export type Verification = {
  status: 'verified' | 'not_used' | 'failed' | 'partial';
  succeeded: number;
  failed: number;
  note: string;
};
export function finalizeAnswer(answer: string, succeeded: number, failed: number) {
  // Tool execution, not model prose, is the authority for verification labels.
  const content = answer
    .replace(/\n*(?:\*\*服务端计算记录\*\*|#{1,6}\s+服务端计算记录)[：:]?[^\n]*(?:\n(?!\n)[^\n]+)*/g, '')
    .replace(/(?:已用|已经使用|已使用|已通过|已调用|通过|经过)?(?:独立的?|确定性)?计算工具(?:进行)?(?:校验|验证|核对)(?:通过)?/g, '工具执行状态见下方服务端记录');
  const status = succeeded ? (failed ? 'partial' : 'verified') : (failed ? 'failed' : 'not_used');
  const note = succeeded
    ? `成功执行${succeeded}项计算${failed ? `，另有${failed}项未成功` : ''}。仅核对下列工具记录中的数值，不代表全部正文均已校验。`
    : failed ? '计算工具未成功执行，正文数值尚未获得工具校验，请核对必要条件。'
      : '本轮未执行计算工具，正文数值尚未获得工具校验。';
  return { answer: `${content}\n\n---\n**服务端计算记录**：${note}`, verification: { status, succeeded, failed, note } as Verification };
}
