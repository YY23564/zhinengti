import Markdown from 'react-markdown';
import type { ComponentProps } from 'react';
import { normalizeMathDelimiters } from '@/lib/markdown';
export default function AnswerMarkdown({ children, ...props }: ComponentProps<typeof Markdown>) {
  return <Markdown {...props}>{typeof children === 'string' ? normalizeMathDelimiters(children) : children}</Markdown>;
}
