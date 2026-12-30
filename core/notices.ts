/** Reads THIRD-PARTY-NOTICES.md for the Credits screen: one table and the paragraphs around it. */
export interface Notices {
  /** The table without its header row. */
  rows: string[][];
  paragraphs: string[];
}

export function readNotices(markdown: string): Notices {
  const rows: string[][] = [];
  const paragraphs: string[] = [];
  for (const block of markdown.replace(/\r/g, '').replace(/`/g, '').split(/\n{2,}/)) {
    const text = block.trim();
    // The screen has its own title.
    if (!text || text.startsWith('#')) continue;
    if (text.startsWith('|'))
      rows.push(
        ...text
          .split('\n')
          .slice(2)
          .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim())),
      );
    else paragraphs.push(text.replace(/\n/g, ' '));
  }
  return { rows, paragraphs };
}
