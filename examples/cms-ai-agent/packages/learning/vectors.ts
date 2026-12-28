// The fixture is one versioned Markdown file, with a single paragraph per H2.
// Keep its source and line alongside each chunk, independently of the ranking.
export type Chunk = {id: string; label: string; text: string; line: number};
export function parseGuide(markdown: string): Chunk[] {
  const lines = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  if (lines[0]?.trim() !== '# 編輯指南 v3') throw Error('版本不符');
  const headers = lines.flatMap((s, i) => s.startsWith('## ') ? [i] : []);
  const seen = new Set<string>();
  if (!headers.length || headers.length > 32) throw Error('缺少章節或章節過多');
  return headers.map((start, i) => {
    const label = lines[start].slice(3).trim();
    const text = lines.slice(start + 1, headers[i + 1]).join('\n').trim();
    if (!label || !text || seen.has(label) || Array.from(text).length > 500) {
      throw Error('缺少標題、內容、重複章節或片段過長');
    }
    seen.add(label);
    return {id: 'guide-v3/' + label, label, text, line: start + 1};
  });
}

// An explicit bilingual feature map, not a pretrained language model.
// The weights are fixed teaching parameters for this small corpus.
const features: [RegExp, number][] = [
  [/頁面|建頁|草稿|\b(?:pages?|drafts?)\b/i, 2],
  [/語言|英文版|英文頁|翻譯|multilingual|language|translation/i, 4],
  [/圖片|媒體|media|image|圖片庫/i, 4],
  [/權限|閱讀權|角色|成員|permission|role|member/i, 4],
  [/新增|建立|create|add/i, 1],
  [/格式|png|jpeg|format/i, 1],
  [/上傳|upload/i, 1],
  [/站點|site/i, 0.5],
];
export function embed(text: string) {
  const value = text.normalize('NFKC');
  return features.map(([pattern, weight]) => pattern.test(value) ? weight : 0);
}
function unit(v: number[]) {
  if (!v.length || v.length > 8192 || !v.every(Number.isFinite)) throw Error('無效向量');
  const norm = Math.hypot(...v);
  if (!Number.isFinite(norm)) throw Error('無效長度');
  return v.map(x => norm ? x / norm : 0);
}

// In-memory vector database for one already-authorised edition of one manual.
// Exact scan keeps the example inspectable. Rebuild after changing the encoder.
export function indexGuide(chunks: Chunk[], vectors: number[][]) {
  const dimensions = vectors[0]?.length;
  if (!chunks.length || chunks.length !== vectors.length ||
      new Set(chunks.map(c => c.id)).size !== chunks.length ||
      vectors.some(v => v.length !== dimensions)) throw Error('索引資料不一致');
  const rows = chunks.map((chunk, i) => ({chunk: {...chunk}, vector: unit(vectors[i])}));
  return {
    dimensions,
    search(query: number[], canRead: boolean, k = 2) {
      if (!canRead) return [];
      if (query.length !== dimensions || !Number.isInteger(k) || k < 1) throw Error('查詢不符');
      const q = unit(query);
      return rows.map(({chunk, vector}) => ({
        ...chunk, score: vector.reduce((sum, n, i) => sum + n * q[i], 0),
      })).filter(row => row.score > 0)
        .sort((a, b) => b.score - a.score || a.line - b.line).slice(0, k);
    },
  };
}
export type GuideIndex = ReturnType<typeof indexGuide>;
export function embedChunk(c: Chunk) {
  // A mention in running text is weaker evidence than the heading itself.
  const heading = embed(c.label);
  return embed(c.text).map((x, i) => x + 2 * heading[i]);
}
export const localIndex = (chunks: Chunk[]) => indexGuide(chunks, chunks.map(embedChunk));
