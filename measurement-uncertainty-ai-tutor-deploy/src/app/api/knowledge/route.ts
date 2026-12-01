import { knowledgeUnits } from '@/lib/knowledge';
export const runtime = 'nodejs';
export function GET() {
  const text = knowledgeUnits().map(u => `# ${u.name}\n${u.text}`).join('\n');
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="course-knowledge.txt"', 'X-Content-Type-Options': 'nosniff' } });
}
