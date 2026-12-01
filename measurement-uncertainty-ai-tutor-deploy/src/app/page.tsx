import Tutor from '@/components/Tutor';
import { knowledgeUnits } from '@/lib/knowledge';
export const runtime = 'nodejs';
export default function Page() {
  return <Tutor units={knowledgeUnits().map(({ name, id }) => ({ name, id }))} />;
}
