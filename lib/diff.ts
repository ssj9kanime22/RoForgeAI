export interface DiffLine {
  type: 'same' | 'add' | 'del';
  text: string;
  left?: number;
  right?: number;
}

/** Line-level LCS diff used by the version viewer and AI change review. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.replace(/\r\n/g, '\n').split('\n');
  const b = after.replace(/\r\n/g, '\n').split('\n');
  const table: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i], left: i + 1, right: j + 1 });
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      out.push({ type: 'del', text: a[i], left: i + 1 });
      i += 1;
    } else {
      out.push({ type: 'add', text: b[j], right: j + 1 });
      j += 1;
    }
  }
  while (i < a.length) {
    out.push({ type: 'del', text: a[i], left: i + 1 });
    i += 1;
  }
  while (j < b.length) {
    out.push({ type: 'add', text: b[j], right: j + 1 });
    j += 1;
  }
  return out;
}

export function diffStats(lines: DiffLine[]): { added: number; removed: number } {
  return {
    added: lines.filter((line) => line.type === 'add').length,
    removed: lines.filter((line) => line.type === 'del').length,
  };
}
