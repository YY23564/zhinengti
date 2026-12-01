function convertText(text: string) {
  return text.replace(/(`+)([\s\S]*?)\1(?!`)|\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g,
    (match, code, _body, inline, display, dollars) => {
      if (code) return match;
      return inline !== undefined ? `$${inline}$` : `\n\n$$\n${display ?? dollars}\n$$\n\n`;
    });
}
export function normalizeMathDelimiters(markdown: string) {
  const lines = markdown.split('\n');
  let fence: { char: string; length: number } | null = null;
  let buffer: string[] = [];
  const output: string[] = [];
  const flush = () => { if (buffer.length) { output.push(convertText(buffer.join('\n'))); buffer = []; } };
  for (const line of lines) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      output.push(line);
      if (marker && marker[1][0] === fence.char && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
    } else if (marker) {
      flush(); fence = { char: marker[1][0], length: marker[1].length }; output.push(line);
    } else if (/^(?: {4}|\t)/.test(line)) { flush(); output.push(line); }
    else buffer.push(line);
  }
  flush();
  return output.join('\n');
}
