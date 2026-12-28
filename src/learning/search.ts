import type {Entry} from '../../plugins/localSearch';

const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');

// Prepare once after loading the lazy index. Each result is one lesson. A
// question, glossary match or figure can have a more precise destination.
export function prepareSearch(entries: Entry[]) {
  return entries.map(entry => ({
    entry, title: normalize(entry.title), label: normalize(entry.label),
    category: normalize(entry.category),
    sections: entry.sections.map(s => ({
      source: s, heading: normalize(s.heading), text: normalize(s.text),
      caption: s.diagram && normalize(s.diagram.title),
    })),
  }));
}

export function search(index: ReturnType<typeof prepareSearch>, query: string) {
  const phrase = normalize(query.trim()).replace(/^圖\s*(\d+)(?= |$)/, '圖 $1');
  if (!phrase) return [];
  const figure = phrase.match(/^圖 (\d+)(?: |$)/)?.[1];
  const terms = [...new Set(phrase.split(' '))];
  return index.flatMap(({entry, title, label, category, sections}) => {
    const header = title + ' ' + label + ' ' + category;
    const candidates = figure ? sections.filter(s => s.source.diagram?.number === figure) : sections;
    if (!candidates.length) return [];
    if (!terms.every(t => header.includes(t) || candidates.some(s => s.heading.includes(t) || s.text.includes(t)))) return [];
    // Keep the subject of an FAQ search even when it is also in the page
    // title. The question heading is the useful destination for "FAQ 429".
    const isFaq = entry.id.startsWith('faq/');
    const keys = terms.filter(t => !header.includes(t) ||
      (isFaq && t !== 'faq' && candidates.some(s => s.source.anchor && s.heading.includes(t))));
    const targeted = keys.length > 0;
    const subject = targeted ? keys : terms;
    const scores = candidates.map(({source, heading, text, caption}) => {
      const diagram = caption && (figure || heading.replace(/^圖 \d+ /, '') === phrase ||
        caption === phrase || (phrase.length >= 4 && caption.startsWith(phrase + '與')));
      const relevance = subject.reduce((n, t) => n + (source.anchor && heading.includes(t) ? 8 : 0) + (text.includes(t) ? 3 : 0), 0);
      return {diagram, score: relevance + (diagram ? 64 : 0) + (heading === phrase ? 14 : 0)};
    });
    const best = scores.reduce((n, s, i) => s.score > scores[n].score ? i : n, 0);
    const {source: {heading, text, anchor, diagram}, text: normalizedText} = candidates[best];
    const target = scores[best].diagram || (targeted && scores[best].score > 0);
    const offset = Math.max(0, ...subject.map(t => normalizedText.indexOf(t)));
    const start = Math.max(0, offset - 20);
    const snippet = scores[best].diagram && diagram ? heading + ' · ' + diagram.title :
      (target && anchor ? heading + '　' : '') + (start ? '…' : '') + text.slice(start, start + 88)
      + (text.length > start + 88 ? '…' : '');
    const score = terms.reduce((n,t) => n + (title.includes(t) ? 12 : 0)
      + (label.includes(t) ? 10 : 0), scores[best].score)
      + (label === phrase ? 100 : label.includes(phrase) ? 32 : 0)
      + (title.includes(phrase) ? 18 : 0)
      + (label === '甚麼是 ' + phrase ? 50 : 0)
      - ((isFaq && !terms.includes('faq')) || (entry.id.startsWith('references/') && !targeted) ? 8 : 0);
    const path = entry.path + (target && anchor ? '#' + encodeURIComponent(anchor) : '');
    return [{id: entry.id, path, title: entry.title, label: entry.label, category: entry.category, snippet, score}];
  }).sort((a, b) => b.score - a.score).slice(0, 14);
}
