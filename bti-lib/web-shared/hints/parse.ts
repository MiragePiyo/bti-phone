/**
 * ヒントの md を画面用の形に組む（設計: docs/standards/hints_docs.md）。
 * スマホ（bti-phone）と PC（bti-eclipse）の両方がこのファイルを相対パスで読む。**純 TS。DOM に触らない。**
 *
 * md の文法は player_docs_format.md の範囲だけ読む（見出し・段落・箇条書き・表・引用・太字・リンク）。
 * 加えて画面のための書き方（hints_docs.md §3-5）: 画像 `![説明](img/…)`・囲み ```math（数式）・```flow（流れ図）・
 * 引用の頭の `[!注意]` `[!例]`（囲みの種類）。
 * 知らない書き方は段落の文字としてそのまま出す（落ちない）。
 */

export interface Place {
  name: string;
  x: number;
  y: number;
  note?: string;
}

/** 本文の中の1かたまり（画面はこれを並べるだけ） */
export type Inline =
  | { t: 'text'; s: string }
  | { t: 'strong'; s: string }
  | { t: 'num'; s: string }
  | { t: 'term'; s: string; id: string }
  | { t: 'item'; s: string; id: string }
  | { t: 'link'; s: string; doc: string }
  /** 文や表の中の画像（小さなアイコンとして出す）。src は解決済みの URL。無ければ alt を文字で出す */
  | { t: 'img'; src: string; alt: string };

/** 流れ図の1つの箱 */
export interface FlowNode {
  text: string;
  /** 箱の頭のアイコン（解決済みの URL） */
  img?: string;
}

/** 流れ図の1行（左から右へ）。edges[i] は nodes[i] → nodes[i+1] の矢印の添え字（無ければ空） */
export interface FlowRow {
  nodes: FlowNode[];
  edges: string[];
}

export type CalloutKind = 'tip' | 'warn' | 'example';

export type Block =
  | { t: 'p'; lines: Inline[][] }
  | { t: 'list'; ordered: boolean; items: Inline[][] }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { t: 'tip'; kind: CalloutKind; lines: Inline[][] }
  | { t: 'h3'; text: string }
  /** 1行に画像だけ → 大きな図 */
  | { t: 'figure'; src: string; alt: string }
  /** 画像の行のすぐ下に文 → 画像と文を横に並べる */
  | { t: 'media'; src: string; alt: string; lines: Inline[][] }
  /** ```math の中身（KaTeX の書き方）。画面が組む */
  | { t: 'math'; tex: string }
  | { t: 'flow'; rows: FlowRow[] };

export interface Section {
  /** 目次から飛ぶための ID（文書の中で一意） */
  anchor: string;
  heading: string;
  /** 見出しのうち、題と重なる頭の部分（画面で薄くする）。重ならなければ空 */
  headingLead: string;
  blocks: Block[];
}

export interface HintDoc {
  id: string;
  file: string;
  aliases: string[];
  title: string;
  /** `#` の括弧の中（別名）。無ければ空 */
  altNames: string;
  summary: string;
  category: string;
  order: number;
  icon: string;
  related: string[];
  places: Place[];
  widgets: string[];
  hidden: boolean;
  /** `#` 直下（要約の後ろに続く段落） */
  intro: Block[];
  sections: Section[];
}

export interface GlossaryTerm {
  id: string;
  names: string[];
  definition: string;
}

// ---------------------------------------------------------------------------
// front matter（YAML の小さな部分集合: key: value / [a, b] / - 箇条 / - key: value の塊）
// ---------------------------------------------------------------------------

type FmValue = string | number | boolean | FmValue[] | { [k: string]: FmValue };

function scalar(raw: string): FmValue {
  const v = raw.replace(/\s+#.*$/, '').trim();
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v.startsWith('[') && v.endsWith(']')) {
    return v
      .slice(1, -1)
      .split(',')
      .map((s) => s.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
  }
  return v.replace(/^["']|["']$/g, '');
}

export function parseFrontMatter(text: string): { data: Record<string, FmValue>; body: string } {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: text };
  const data: Record<string, FmValue> = {};
  const lines = m[1].split(/\r?\n/);
  let key: string | null = null;
  let list: FmValue[] | null = null;
  let obj: Record<string, FmValue> | null = null;
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const top = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (top) {
      key = top[1];
      obj = null;
      if (top[2].replace(/\s+#.*$/, '').trim() === '') {
        list = [];
        data[key] = list;
      } else {
        list = null;
        data[key] = scalar(top[2]);
      }
      continue;
    }
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && list) {
      const kv = item[1].match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
      if (kv) {
        obj = { [kv[1]]: scalar(kv[2]) };
        list.push(obj);
      } else {
        obj = null;
        list.push(scalar(item[1]));
      }
      continue;
    }
    const cont = line.match(/^\s+([A-Za-z_][\w-]*):\s*(.*)$/);
    if (cont && obj) obj[cont[1]] = scalar(cont[2]);
  }
  return { data, body: text.slice(m[0].length) };
}

// ---------------------------------------------------------------------------
// 自動の印（用語・アイテム・数値）
// ---------------------------------------------------------------------------

export interface Lexicon {
  /** 名前 → 用語 ID */
  terms: Map<string, string>;
  /** 名前 → アイテム ID */
  items: Map<string, string>;
  pattern: RegExp | null;
  /** `img/…`（docs/player からの相対）→ ビルド後の URL */
  images: Record<string, string>;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildLexicon(
  glossary: GlossaryTerm[],
  items: { id: string; name: string }[],
  images: Record<string, string> = {},
): Lexicon {
  const terms = new Map<string, string>();
  for (const g of glossary) for (const n of g.names) if (n.length >= 2) terms.set(n, g.id);
  const itemMap = new Map<string, string>();
  for (const it of items) if (it.name.length >= 2 && !terms.has(it.name)) itemMap.set(it.name, it.id);
  const names = [...terms.keys(), ...itemMap.keys()].sort((a, b) => b.length - a.length);
  return { terms, items: itemMap, pattern: names.length ? new RegExp(names.map(escapeRe).join('|'), 'g') : null, images };
}

/** 単位つきの数値・$ の金額（単位の無い裸の数は印を付けない） */
const NUM_RE = /\$\s?[0-9][0-9,]*(?:\.[0-9]+)?(?:万|億)?|[0-9][0-9,]*(?:\.[0-9]+)?\s?(?:万|億)?(?:ドル|%|％|秒|分|時間|日|週間|個|本|回|台|枚|件|人|km|キロ|メートル|倍|段)/g;

/** 節ごとに1回だけ印を付けるための記録 */
type Seen = Set<string>;

function markText(s: string, lex: Lexicon, seen: Seen): Inline[] {
  // 先に用語・アイテムで割り、残りの文字を数値で割る
  const out: Inline[] = [];
  const pushNums = (text: string) => {
    let last = 0;
    for (const m of text.matchAll(NUM_RE)) {
      if (m.index! > last) out.push({ t: 'text', s: text.slice(last, m.index) });
      out.push({ t: 'num', s: m[0] });
      last = m.index! + m[0].length;
    }
    if (last < text.length) out.push({ t: 'text', s: text.slice(last) });
  };
  if (!lex.pattern) {
    pushNums(s);
    return out;
  }
  let last = 0;
  lex.pattern.lastIndex = 0;
  for (const m of s.matchAll(lex.pattern)) {
    const name = m[0];
    const termId = lex.terms.get(name);
    const itemId = termId ? undefined : lex.items.get(name);
    const key = termId ? `t:${termId}` : `i:${itemId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (m.index! > last) pushNums(s.slice(last, m.index));
    out.push(termId ? { t: 'term', s: name, id: termId } : { t: 'item', s: name, id: itemId! });
    last = m.index! + name.length;
  }
  if (last < s.length) pushNums(s.slice(last));
  return out;
}

/** `img/…` を URL に。見つからなければ空（画面は alt を文字で出す） */
export function resolveImage(src: string, lex: Lexicon): string {
  const key = src.trim().replace(/^\.\//, '');
  return lex.images[key] ?? '';
}

const IMG_ONLY_RE = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;

/** 1行の md を Inline に（**太字**・[文字](file.md)・![説明](img/…)・自動の印） */
export function parseInline(line: string, lex: Lexicon, seen: Seen): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  for (const m of line.matchAll(re)) {
    if (m.index! > last) out.push(...markText(line.slice(last, m.index), lex, seen));
    if (m[1] !== undefined) out.push({ t: 'strong', s: m[1] });
    else if (m[3] !== undefined) out.push({ t: 'img', src: resolveImage(m[3], lex), alt: m[2] });
    else out.push({ t: 'link', s: m[4], doc: m[5].replace(/^.*\//, '').replace(/\.md(#.*)?$/, '') });
    last = m.index! + m[0].length;
  }
  if (last < line.length) out.push(...markText(line.slice(last), lex, seen));
  return out;
}

// ---------------------------------------------------------------------------
// 本文（ブロック）
// ---------------------------------------------------------------------------

function splitRow(line: string): string[] {
  return line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
}

/** 段落を切る行の頭（見出し・引用・囲み・表・箇条書き） */
const BLOCK_START_RE = /^(#{1,6}\s|>|```|\s*\||\s*([-*]|\d+[.)])\s)/;

/**
 * ```flow の中身。1行が左から右への1本の流れ。
 *   主天使 -> 権天使 -(盗んだ車)-> 中継倉庫
 *   ![](img/angels/dominions.webp) 主天使 -> …   ← 箱の頭にアイコン
 */
function parseFlow(body: string[], lex: Lexicon): FlowRow[] {
  const rows: FlowRow[] = [];
  for (const raw of body) {
    if (!raw.trim()) continue;
    const parts = raw.split(/\s*-(?:\(([^)]*)\)-)?>\s*/);
    // split はキャプチャを挟んで返す: [箱, 添え字, 箱, 添え字, 箱 …]
    const nodes: FlowNode[] = [];
    const edges: string[] = [];
    for (let k = 0; k < parts.length; k++) {
      if (k % 2 === 1) {
        edges.push((parts[k] ?? '').trim());
        continue;
      }
      const t = (parts[k] ?? '').trim();
      const m = t.match(/^!\[[^\]]*\]\(([^)\s]+)\)\s*(.*)$/);
      nodes.push(m ? { text: m[2].trim(), img: resolveImage(m[1], lex) || undefined } : { text: t });
    }
    if (nodes.length) rows.push({ nodes, edges });
  }
  return rows;
}

function parseBlocks(lines: string[], lex: Lexicon, seen: Seen): Block[] {
  const blocks: Block[] = [];
  let i = 0;
  const inl = (s: string) => parseInline(s, lex, seen);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = line.match(/^```\s*(\w*)/);
    if (fence) {
      const kind = fence[1];
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]);
      i++;
      if (kind === 'math') blocks.push({ t: 'math', tex: body.join('\n').trim() });
      else if (kind === 'flow') blocks.push({ t: 'flow', rows: parseFlow(body, lex) });
      // ほかの囲みは画面に出さない（RAG 向けの例示など）
      continue;
    }
    const img = line.match(IMG_ONLY_RE);
    if (img) {
      i++;
      const src = resolveImage(img[2], lex);
      const text: Inline[][] = [];
      while (i < lines.length && lines[i].trim() && !BLOCK_START_RE.test(lines[i]) && !IMG_ONLY_RE.test(lines[i])) {
        text.push(inl(lines[i++].trim()));
      }
      blocks.push(text.length ? { t: 'media', src, alt: img[1], lines: text } : { t: 'figure', src, alt: img[1] });
      continue;
    }
    const h = line.match(/^#{3,6}\s+(.*)$/);
    if (h) {
      blocks.push({ t: 'h3', text: h[1].trim() });
      i++;
      continue;
    }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = splitRow(line).map(inl);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]).map(inl));
      blocks.push({ t: 'table', head, rows });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const raw: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) raw.push(lines[i++].replace(/^>\s?/, ''));
      let kind: CalloutKind = 'tip';
      const head = raw[0]?.match(/^\[!(注意|例|コツ)\]\s*(.*)$/);
      if (head) {
        kind = head[1] === '注意' ? 'warn' : head[1] === '例' ? 'example' : 'tip';
        raw[0] = head[2];
      }
      blocks.push({ t: 'tip', kind, lines: raw.filter((l) => l.trim()).map(inl) });
      continue;
    }
    const li = line.match(/^\s*([-*]|\d+[.)])\s+(.*)$/);
    if (li) {
      const ordered = /\d/.test(li[1]);
      const items: Inline[][] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\s*([-*]|\d+[.)])\s+(.*)$/);
        if (!m) break;
        items.push(inl(m[2]));
        i++;
      }
      blocks.push({ t: 'list', ordered, items });
      continue;
    }
    // 段落: 空行・別の書き方までの行を1つに（改行は保つ）
    const para: Inline[][] = [];
    while (i < lines.length && lines[i].trim() && !BLOCK_START_RE.test(lines[i]) && !IMG_ONLY_RE.test(lines[i])) {
      para.push(inl(lines[i].trim()));
      i++;
    }
    if (para.length) blocks.push({ t: 'p', lines: para });
    else i++;
  }
  return blocks;
}

/** 見出しの頭が題と重なる部分（「ぶどう農家の出荷」→「ぶどう農家」） */
function leadOf(heading: string, title: string, alt: string): string {
  for (const cand of [title, ...alt.split(/[・、,]/)].map((s) => s.trim()).filter((s) => s.length >= 2)) {
    // 残りが助詞か括弧で始まるときだけ（「コンビニやお酒屋さん」の「コンビニ」は名詞の一部なので削らない）
    if (heading.startsWith(cand) && /^[のでとにはを（(・]/.test(heading.slice(cand.length))) return cand;
  }
  return '';
}

function splitTitle(raw: string): { title: string; alt: string } {
  const m = raw.match(/^(.*?)[（(]([^）)]*)[）)]\s*$/);
  return m ? { title: m[1].trim(), alt: m[2].trim() } : { title: raw.trim(), alt: '' };
}

function str(v: FmValue | undefined, d = ''): string {
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d;
}
function strList(v: FmValue | undefined): string[] {
  if (Array.isArray(v)) return v.map((x) => str(x as FmValue)).filter(Boolean);
  if (typeof v === 'string' && v) return [v];
  return [];
}

export function parseDoc(file: string, text: string, lex: Lexicon): HintDoc {
  const { data, body } = parseFrontMatter(text);
  const lines = body.split(/\r?\n/);
  const baseId = file.replace(/^.*\//, '').replace(/\.md$/, '');

  let title = baseId;
  let alt = '';
  const introLines: string[] = [];
  const raw: { heading: string; lines: string[] }[] = [];
  let cur: string[] = introLines;
  for (const line of lines) {
    const h1 = line.match(/^#\s+(.*)$/);
    if (h1) {
      ({ title, alt } = splitTitle(h1[1]));
      continue;
    }
    const h2 = line.match(/^##\s+(.*)$/);
    if (h2) {
      raw.push({ heading: h2[1].trim(), lines: [] });
      cur = raw[raw.length - 1].lines;
      continue;
    }
    cur.push(line);
  }

  // 要約 = # 直下の最初の段落（印は付けない）
  const firstBreak = introLines.findIndex((l, idx) => !l.trim() && introLines.slice(0, idx).some((x) => x.trim()));
  const summaryLines = (firstBreak < 0 ? introLines : introLines.slice(0, firstBreak)).filter((l) => l.trim());
  const rest = firstBreak < 0 ? [] : introLines.slice(firstBreak);
  const summary = str(data.summary) || summaryLines.join('');

  const used = new Set<string>();
  const sections: Section[] = raw.map((r, idx) => {
    const seen: Seen = new Set();
    let anchor = `s${idx + 1}`;
    if (used.has(anchor)) anchor += `-${idx}`;
    used.add(anchor);
    return { anchor, heading: r.heading, headingLead: leadOf(r.heading, title, alt), blocks: parseBlocks(r.lines, lex, seen) };
  });

  const places: Place[] = Array.isArray(data.places)
    ? (data.places as FmValue[])
        .filter((p): p is Record<string, FmValue> => typeof p === 'object' && p !== null && !Array.isArray(p))
        .map((p) => ({ name: str(p.name), x: Number(p.x), y: Number(p.y), note: str(p.note) || undefined }))
        .filter((p) => p.name && Number.isFinite(p.x) && Number.isFinite(p.y))
    : [];

  return {
    id: str(data.id) || baseId,
    file: baseId,
    aliases: strList(data.aliases),
    title,
    altNames: alt,
    summary,
    category: str(data.category, 'その他'),
    order: typeof data.order === 'number' ? data.order : 999,
    icon: str(data.icon, 'book'),
    related: strList(data.related),
    places,
    widgets: strList(data.widgets),
    hidden: data.hidden === true,
    intro: parseBlocks(rest, lex, new Set()),
    sections,
  };
}

/** glossary.md: 1節1語。見出しの括弧は別名、1文目が定義 */
export function parseGlossary(text: string): GlossaryTerm[] {
  const { body } = parseFrontMatter(text);
  const out: GlossaryTerm[] = [];
  let cur: GlossaryTerm | null = null;
  let buf: string[] = [];
  const flush = () => {
    if (!cur) return;
    const joined = buf.join('').trim();
    const first = joined.match(/^.*?。/);
    cur.definition = first ? first[0] : joined;
    out.push(cur);
  };
  for (const line of body.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.*)$/);
    if (h) {
      flush();
      const { title, alt } = splitTitle(h[1]);
      const names = [title, ...alt.split(/[・、,]/).map((s) => s.trim())].filter(Boolean);
      cur = { id: title, names, definition: '' };
      buf = [];
      continue;
    }
    if (cur && line.trim()) buf.push(line.trim());
  }
  flush();
  return out;
}
