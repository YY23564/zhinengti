'use client';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from './AnswerMarkdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { BookOpen, Plus, Trash2, Send, LoaderCircle, ArrowUpRight, Sparkles, FileText, CircleHelp, GraduationCap, MessageSquare, X } from 'lucide-react';
import Calculator from './Calculator';
type Source = { id: string; name: string; file: string; line: number; excerpt: string };
type Message = { role: 'user' | 'assistant'; content: string; sources?: Source[]; calculations?: unknown[]; truncated?: boolean };
const quick = [
  { title: '概念辨析', question: '用一句话概括测量误差与测量不确定度的区别。' },
  { title: 'A 类评定', question: '详细讲解平均值的A类标准不确定度，说明公式的适用条件。' },
  { title: 'B 类评定', question: '举例说明均匀分布下的B类标准不确定度，为什么不能默认分布？' },
  { title: '传播与合成', question: '如何利用灵敏系数和相关系数合成标准不确定度？' },
  { title: '扩展与报告', question: '解释扩展不确定度、包含因子及测量结果规范表达。' },
  { title: '分步计算', question: '同条件独立重复测量为10.1、10.2、10.0、10.1、10.3 mm，评定均值。请分步计算均值、样本标准差和均值的A类标准不确定度。' },
];
export default function Tutor({ units }: { units: { id: string; name: string }[] }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<{ configured: boolean; accessRequired: boolean } | null>(null);
  const [access, setAccess] = useState('');
  const [tab, setTab] = useState<'chat' | 'calculator' | 'sources'>('chat');
  const [confirmClear, setConfirmClear] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    let pending = false;
    async function refreshStatus() {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        const response = await fetch('/api/status', { cache: 'no-store', signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]) });
        if (!response.ok) throw new Error('status');
        const next = await response.json();
        if (typeof next.configured !== 'boolean' || typeof next.accessRequired !== 'boolean') throw new Error('status');
        if (!abort.signal.aborted) {
          setStatus(next);
          setError(previous => previous.startsWith('无法获取AI服务状态') || (next.configured && previous.startsWith('AI 服务尚未配置')) ? '' : previous);
        }
      } catch {
        if (!abort.signal.aborted) setError('无法获取AI服务状态，请检查本地服务是否运行');
      } finally { pending = false; }
    }
    void refreshStatus();
    const interval = window.setInterval(() => { void refreshStatus(); }, 15000);
    const refresh = () => { void refreshStatus(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      abort.abort(); controller.current?.abort(); window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  useEffect(() => { if (messages.length || loading) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, loading]);
  function reset() { controller.current?.abort(); controller.current = null; setLoading(false); setMessages([]); setInput(''); setError(''); setConfirmClear(false); setTab('chat'); }
  async function send(question = input) {
    const content = question.trim();
    if (!content || loading) return;
    if (content.length > 2000) { setError('单次提问最多2000字'); return; }
    if (!status?.configured) { setError(status ? 'AI 服务尚未配置。请按 README 在服务器配置环境变量并重启。' : '正在检查AI服务状态，请稍后再试'); return; }
    if (status.accessRequired && !access.trim()) { setError('请填写课程访问口令'); return; }
    const history: Message[] = [...messages, { role: 'user', content }];
    setMessages(history); setInput(''); setError(''); setLoading(true); setTab('chat');
    const abort = new AbortController(); controller.current = abort;
    try {
      const outgoing = history.slice(-9).map(({ role, content }) => ({ role, content: content.slice(0, 2000) }));
      while (outgoing.length > 1 && outgoing.reduce((sum, m) => sum + m.content.length, 0) > 12000) outgoing.shift();
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(access ? { 'x-chat-access-token': access } : {}) }, body: JSON.stringify({ messages: outgoing }), signal: abort.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '请求失败，请重试');
      if (controller.current === abort) setMessages([...history, { role: 'assistant', content: data.answer, sources: data.sources, calculations: data.calculations, truncated: data.truncated }]);
    } catch (cause) {
      if (!abort.signal.aborted) { setError(cause instanceof Error ? cause.message : '网络连接异常'); setInput(content); setMessages(history.slice(0, -1)); }
    } finally { if (controller.current === abort) { setLoading(false); controller.current = null; } }
  }
  return <div className="app-shell">
    <header className="topbar"><div className="brand"><span className="brand-icon"><GraduationCap size={25} /></span><div><strong>不确定度 · 学习空间</strong><span>误差理论与数据处理</span></div></div><span className="course-label">大学课程知识智能体</span></header>
    <main className="workspace">
      <aside className="sidebar"><div className="sidebar-heading">课程工作台</div><button className="new-chat" onClick={reset}><Plus size={18} />新对话</button><nav aria-label="工作台导航">{([['chat', MessageSquare, '智能问答'], ['calculator', CircleHelp, '确定性计算'], ['sources', BookOpen, '课程知识库']] as const).map(([value, Icon, label]) => <button key={value} className={tab === value ? 'nav-item active' : 'nav-item'} onClick={() => setTab(value)}><Icon size={18} />{label}{value === 'sources' && <span>{units.length}</span>}</button>)}</nav><div className="sidebar-heading topics-heading">知识单元</div><ol className="unit-list">{units.map(unit => <li key={unit.id}><button onClick={() => { setTab('chat'); setInput(`请详细讲解“${unit.name.replace(/^\d+\s*/, '')}”，并标明知识库依据。`); }}>{unit.name}</button></li>)}</ol><div className="sidebar-footer"><FileText size={16} /><span>本地 TXT 知识库<br /><small>独立 AI 后端 · 未连接 Coze</small></span></div></aside>
      <section className="main-panel"><div className="page-heading"><div><p className="eyebrow">MEASUREMENT UNCERTAINTY AI TUTOR</p><h1>测量不确定度智能学习助手</h1><p className="subtitle">从概念理解到评定计算，学习《误差理论与数据处理》的不确定度评定。</p></div><div className={`service-status ${status?.configured ? 'ready' : ''}`}><span />{status === null ? '检查服务中' : status.configured ? 'AI 服务已配置' : 'AI 服务尚未配置'}</div></div>
      <div className="mobile-tabs">{(['chat', 'calculator', 'sources'] as const).map(value => <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>{{ chat: '智能问答', calculator: '计算', sources: '知识库' }[value]}</button>)}</div>
      {tab === 'calculator' ? <div className="tool-page"><Calculator /></div> : tab === 'sources' ? <div className="source-page"><h2>课程知识库</h2><p>来自你提供的 Coze 课程知识库 TXT，按原有章节标题和问答分段检索。以下为可核对的知识单元名称。</p><ol>{units.map(unit => <li key={unit.id}>{unit.name}</li>)}</ol><p>资料为学习性归纳，并非教材逐字原文。资料中标注的教材章节与书页尚未独立核实；当前没有教材扫描件可供核对。</p><p>聊天回答会区分知识库依据与模型补充解释，并展示检索原文。数值结果需结合实际测量条件核对。</p><a href="/api/knowledge" download="course-knowledge.txt"><FileText size={16} />查看原始知识库副本</a></div> : <>
        <div className="conversation-bar"><span><MessageSquare size={16} />课程问答</span><div className="chat-actions"><button title="新对话" aria-label="新对话" onClick={reset}><Plus size={17} /></button><button title="清除对话" aria-label="清除对话" disabled={messages.length === 0 && !loading} onClick={() => setConfirmClear(true)}><Trash2 size={17} /></button></div></div>
        <div className="chat-scroll" aria-label="聊天记录" aria-live="polite">
          {messages.length === 0 ? <div className="welcome"><span className="welcome-icon"><Sparkles size={27} /></span><h2>今天想弄清哪个知识点？</h2><p>概念辨析、公式推导，或一道具体的计算题。</p><div className="quick-grid">{quick.map(item => <button key={item.title} onClick={() => { setInput(item.question); setError(''); }}><span>{item.title}</span><ArrowUpRight size={16} /><small>{item.question}</small></button>)}</div><div className="knowledge-note"><BookOpen size={17} /><span>{units.length} 个知识单元 · 回答附检索依据</span></div></div> : messages.map((message, index) => <article key={index} className={`message ${message.role}`}><div className="message-label">{message.role === 'user' ? '你' : <><Sparkles size={15} />学习助手</>}</div><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>, img: () => <span>[外部图片未加载]</span> }}>{message.content}</ReactMarkdown></div>{message.sources && <div className="answer-sources"><span>检索依据（命中不等于全部已引用）</span>{message.sources.length === 0 ? <p>未检索到相关知识库依据</p> : message.sources.map(source => <details key={source.id}><summary>{source.name}</summary><p className="source-location">{source.file} · 单元起始行 {source.line} · 教材定位未核实</p><pre>{source.excerpt}</pre></details>)}</div>}{!!message.calculations?.length && <details className="verified"><summary>查看确定性计算校验结果</summary><pre>{JSON.stringify(message.calculations, null, 2)}</pre></details>}{message.truncated && <p className="error small">回答达到长度上限，请缩小问题范围后继续提问。</p>}</article>)}
          {loading && <div className="loading"><LoaderCircle className="spin" size={18} />正在检索知识库并生成回答…</div>}<div ref={end} />
        </div>
        <div className="composer-area">{!status?.configured && status !== null && <div className="config-notice"><CircleHelp size={16} /><span>AI 服务尚未配置。配置后可进行智能问答，确定性计算可直接使用。</span></div>}{error && <div className="error" role="alert">{error}<button aria-label="关闭错误提示" title="关闭" onClick={() => setError('')}><X size={15} /></button></div>}{status?.accessRequired && <label className="access-field">课程访问口令<input type="password" autoComplete="off" value={access} onChange={e => setAccess(e.target.value)} /></label>}<form className="composer" onSubmit={e => { e.preventDefault(); void send(); }}><textarea aria-label="问题输入框" placeholder="输入你的问题，或提供测量数据与评定条件…" value={input} maxLength={2000} rows={3} onChange={e => setInput(e.target.value)} /><div className="composer-bottom"><span>{input.length}/2000</span>{loading ? <button type="button" className="send-button" onClick={() => { controller.current?.abort(); controller.current = null; setLoading(false); setInput(messages.at(-1)?.content ?? ''); setMessages(messages.slice(0, -1)); }}><X size={17} />停止</button> : <button className="send-button" type="submit" disabled={!input.trim()}><Send size={17} />发送</button>}</div></form><p className="privacy-note">AI 解释供学习参考 · 对话仅保留在当前页面 · 请勿输入个人隐私信息</p></div>
      </>}
      </section>
      <aside className="right-panel"><Calculator /><div className="source-note"><BookOpen size={18} /><h3>知识库来源</h3><p>《误差理论与数据处理》（第2版）课程学习归纳 TXT。</p><p>原资料的教材定位尚未独立核实，不作为精确原文引用。</p><button onClick={() => setTab('sources')}>查看知识单元<ArrowUpRight size={15} /></button></div></aside>
    </main>{confirmClear && <div className="modal-backdrop"><div role="dialog" aria-modal="true" aria-labelledby="clear-title" className="modal"><h2 id="clear-title">清除当前对话？</h2><p>当前页面的全部消息将被移除。</p><div><button onClick={() => setConfirmClear(false)}>取消</button><button className="send-button" onClick={reset}>清除对话</button></div></div></div>}
  </div>;
}
