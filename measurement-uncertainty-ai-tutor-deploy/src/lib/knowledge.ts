import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
export type KnowledgeUnit = { id: string; name: string; text: string; file: string; line: number };
export function parseKnowledge(text: string, file = 'course.txt'): KnowledgeUnit[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const units: KnowledgeUnit[] = [];
  let current: KnowledgeUnit | undefined;
  lines.forEach((line, index) => {
    const heading = /^#\s+(.+)/.exec(line);
    if (heading) {
      current = { id: `${file}:${index + 1}`, name: heading[1], text: '', file, line: index + 1 };
      units.push(current);
    } else if (current) current.text += line + '\n';
    else if (line.trim()) {
      current = { id: `${file}:1`, name: `${file} / 未分章资料`, text: line + '\n', file, line: 1 };
      units.push(current);
    }
  });
  return units;
}
let cache: KnowledgeUnit[] | undefined;
export function knowledgeUnits() {
  if (!cache) {
    const directory = join(process.cwd(), 'data');
    cache = readdirSync(directory).filter(f => f.endsWith('.txt')).sort().flatMap(file => parseKnowledge(readFileSync(join(directory, file), 'utf8'), file));
    if (!cache.length) throw new Error('知识库为空');
  }
  return cache;
}
export function knowledgeCatalog() {
  return knowledgeUnits().map(({ name, file, line, text }) => ({
    name, file, line,
    sourceNote: text.split('\n').find(value => value.startsWith('来源：')) ?? '未提供来源定位',
    sourceVerified: false,
  }));
}
export function retrieveConversation(history: { role: string; content: string }[]) {
  const current = history.at(-1)?.content ?? '';
  const latest = retrieve(current);
  const probes: string[] = [];
  if (/定义|什么是|概念|目录|知识单元|标题/.test(current)) {
    if (/A\s*类/i.test(current)) probes.push('什么是A类评定');
    if (/B\s*类/i.test(current)) probes.push('什么是B类评定');
  }
  if (/公式/.test(current)) {
    if (/A\s*类/i.test(current)) probes.push('重复测量如何评定平均值的A类标准不确定度');
    if (/B\s*类/i.test(current)) probes.push('已知对称界限如何换算标准不确定度');
  }
  const previous = history.slice(0, -1).filter(m => m.role === 'user').slice(-2).map(m => m.content).join('\n');
  const supplemental = probes.flatMap(query => retrieve(query).slice(0, 1));
  if (previous) supplemental.push(...retrieve(previous + '\n' + current).slice(0, 2));
  const seen = new Set<string>();
  return [...supplemental, ...latest].filter(source => {
    if (seen.has(source.id)) return false;
    seen.add(source.id); return true;
  }).slice(0, 6);
}
function tokenize(text: string) {
  const terms: string[] = [];
  for (const token of text.toLowerCase().match(/[a-z]+|\d+|[\u4e00-\u9fff]+/g) ?? []) {
    if (/^[\u4e00-\u9fff]/.test(token)) {
      if (token.length === 1) terms.push(token);
      for (let i = 0; i < token.length - 1; i++) terms.push(token.slice(i, i + 2));
    } else terms.push(token);
  }
  return terms;
}
export function retrieve(query: string, units = knowledgeUnits(), limit = 4) {
  // Index each Q/A separately so a broad chapter does not hide a relevant question.
  const chunks = units.flatMap(unit => unit.text.split(/\n(?=问：)/).map((body, part) => ({ ...unit, body, part })));
  const documents = chunks.map(chunk => tokenize(chunk.name + '\n' + chunk.body));
  const average = documents.reduce((s, d) => s + d.length, 0) / (documents.length || 1);
  const terms = [...new Set(tokenize(query))];
  const phrases = [...new Set(query.toLowerCase().match(/[a-z]+|[\u4e00-\u9fff]{2,}/g) ?? [])];
  return chunks.map((chunk, index) => {
    const document = documents[index];
    const tokenScore = terms.reduce((sum, term) => {
      const frequency = document.filter(t => t === term).length;
      if (!frequency) return sum;
      const count = documents.filter(d => d.includes(term)).length;
      const idf = Math.log(1 + (documents.length - count + 0.5) / (count + 0.5));
      return sum + idf * frequency * 2.2 / (frequency + 1.2 * (0.25 + 0.75 * document.length / average));
    }, 0);
    // Exact phrases distinguish shared bigrams such as 系数 from the full concepts.
    const score = tokenScore + phrases.reduce((sum, phrase) => sum + (chunk.name.toLowerCase().includes(phrase) ? 4 : 0) + (chunk.body.toLowerCase().includes(phrase) ? 3 : 0), 0);
    return { id: `${chunk.id}:${chunk.part}`, name: chunk.name, file: chunk.file, line: chunk.line, excerpt: chunk.body.trim().slice(0, 1600), score };
  }).filter(c => c.score > 1).sort((a, b) => b.score - a.score).slice(0, limit);
}
