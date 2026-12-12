/**
 * docs/player/*.md をビルド時に取り込み、ヒントの文書一覧を作る（設計: docs/standards/hints_docs.md）。
 * **md を足したら、使う側（bti-phone・bti-eclipse）を pnpm build し直す。**
 */
import { ITEMS } from './items';
import { buildLexicon, parseDoc, parseGlossary, type GlossaryTerm, type HintDoc } from './parse';

export type { Block, CalloutKind, FlowNode, FlowRow, GlossaryTerm, HintDoc, Inline, Place, Section } from './parse';
export { ITEMS, type ItemInfo } from './items';

const files = import.meta.glob('../../../docs/player/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/**
 * 本文の画像（`![説明](img/angels/noelle.webp)`）。置き場所は docs/player/img/。
 * キーは docs/player からの相対（`img/…`）。
 */
const imageFiles = import.meta.glob('../../../docs/player/img/**/*.{webp,png,jpg,jpeg,svg}', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries(imageFiles).map(([p, url]) => [p.replace(/^.*\/docs\/player\//, ''), url]),
);

const GLOSSARY_FILE = 'glossary';

function baseName(path: string): string {
  return path.replace(/^.*\//, '').replace(/\.md$/, '');
}

const glossaryText = Object.entries(files).find(([p]) => baseName(p) === GLOSSARY_FILE)?.[1] ?? '';
export const GLOSSARY: GlossaryTerm[] = parseGlossary(glossaryText);
export const GLOSSARY_BY_ID: Record<string, GlossaryTerm> = Object.fromEntries(GLOSSARY.map((g) => [g.id, g]));

const lexicon = buildLexicon(
  GLOSSARY,
  Object.values(ITEMS).map((i) => ({ id: i.id, name: i.name })),
  IMAGES,
);

/** 分類の並び（hints_docs.md §3-1） */
export const CATEGORIES = ['はじめに', '仕事', 'お店', '経済', '強盗', '娯楽', 'その他'] as const;

export const DOCS: HintDoc[] = Object.entries(files)
  .filter(([p]) => baseName(p) !== GLOSSARY_FILE)
  .map(([p, text]) => parseDoc(baseName(p), text, lexicon))
  .sort((a, b) => {
    const ca = CATEGORIES.indexOf(a.category as (typeof CATEGORIES)[number]);
    const cb = CATEGORIES.indexOf(b.category as (typeof CATEGORIES)[number]);
    return (ca < 0 ? 99 : ca) - (cb < 0 ? 99 : cb) || a.order - b.order || a.title.localeCompare(b.title, 'ja');
  });

const byKey = new Map<string, HintDoc>();
for (const d of DOCS) {
  byKey.set(d.id, d);
  byKey.set(d.file, d);
  for (const a of d.aliases) if (!byKey.has(a)) byKey.set(a, d);
}

/** ID・ファイル名・旧ページ ID のどれでも引ける */
export function findDoc(key: string | null | undefined): HintDoc | undefined {
  return key ? byKey.get(key) : undefined;
}

/** 一覧に出す文書を分類ごとに（hidden は出さない） */
export function groupedDocs(): { category: string; docs: HintDoc[] }[] {
  const groups = new Map<string, HintDoc[]>();
  for (const d of DOCS) {
    if (d.hidden) continue;
    const list = groups.get(d.category) ?? [];
    list.push(d);
    groups.set(d.category, list);
  }
  return [...groups.entries()].map(([category, docs]) => ({ category, docs }));
}

/** ひらがな・カタカナ・大小文字を寄せる */
function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export interface SearchHit {
  doc: HintDoc;
  /** 見出しで当たったときの節（押すとそこへ） */
  anchor?: string;
  where: string;
}

/** 題・別名・要約・節の見出しを引く（hints_docs.md §8: 最大30件） */
export function searchDocs(query: string, limit = 30): SearchHit[] {
  const q = fold(query.trim());
  if (!q) return [];
  const hits: SearchHit[] = [];
  for (const d of DOCS) {
    if (d.hidden) continue;
    if (fold(d.title + d.altNames).includes(q)) {
      hits.push({ doc: d, where: d.summary });
      continue;
    }
    const sec = d.sections.find((s) => fold(s.heading).includes(q));
    if (sec) {
      hits.push({ doc: d, anchor: sec.anchor, where: sec.heading });
      continue;
    }
    if (fold(d.summary).includes(q)) hits.push({ doc: d, where: d.summary });
  }
  return hits.slice(0, limit);
}
