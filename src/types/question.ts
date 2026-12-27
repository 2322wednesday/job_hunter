// Question content model. One `Question` = one multiple-choice item of an aptitude test, self-contained
// except for a passage or table it shares with its neighbours (`group`).
// The same shapes are used by the pack builder (scripts/pack), so keep this file free of imports.

/**
 * Inline text markup, used by every `string` that is shown to the learner:
 *   **bold**   __underline__   ~~struck out~~   $latex$   "\n" = line break
 * The LaTeX subset is what src/lib/latex.ts can parse; the pack builder rejects anything else.
 */
export type Rich = string;

/** A table cell: plain text, or text with spans. `h` = header look (shaded, bold). */
export type Cell = Rich | { t: Rich; cs?: number; rs?: number; h?: boolean; a?: 'l' | 'c' | 'r' };

export type Block =
  /** one paragraph */
  | { k: 'p'; t: Rich; a?: 'l' | 'c' | 'r' }
  /** framed box: <보기>, <조건>, a reading passage. `title` is printed on the frame, without brackets */
  | { k: 'box'; title?: Rich; b: Block[] }
  /** list with the markers as printed ("ㄱ.", "•", "1)", "(가)"); `m` absent = bullet */
  | { k: 'list'; items: { m?: string; t: Rich }[] }
  | TableOf<'table'>
  /** centred cells without lines: 도식추리 flow charts ("K3M5" "→" "◎" "→" "L4N6"), number arrangements */
  | { k: 'grid'; rows: Rich[][] }
  /**
   * picture cut from the page: charts, diagrams, figure puzzles. `id` = key in Pack.assets.
   * `data` = the values printed in a chart, as a table ("표로 보기": chart labels are tiny on a phone)
   */
  | { k: 'img'; id: string; alt: string; title?: Rich; data?: Omit<TableOf<'table'>, 'k'> }
  | ChartOf;

/** A chart that the app draws: the picture of the book cannot show other numbers (docs/TWINS.md). */
export interface ChartOf {
  k: 'chart';
  /** `points`: a value to the right and one upwards for every name in `x`; `stack`: parts of a bar, the first one on top */
  kind: 'line' | 'bar' | 'pie' | 'points' | 'stack';
  /** the bars lie */
  flat?: boolean;
  title?: Rich;
  unit?: Rich;
  note?: Rich;
  /** names of the columns, slices or points */
  x: string[];
  /** values as they are printed; `line`: drawn as a line above the bars, on its own scale. Of a pie: one pie each */
  series: { name: string; v: string[]; line?: boolean }[];
}

/** Two values and their mean on a line, the picture of 가중평균법: the two parts are the two distances turned round. */
export interface Lever {
  k: 'lever';
  ends: [NamedValue, NamedValue];
  mid: NamedValue;
  gaps: [string, string];
  parts: [string, string];
  /** where the mean lies between the ends, in percent */
  at: number;
}
/** `n` may be empty */
export interface NamedValue {
  n: Rich;
  v: Rich;
}

/** The quick way to the answer (속산 풀이), written for this app; it comes with the number-changed questions. */
export interface Quick {
  /** names out of src/content/methods.json, the main method first */
  ways: string[];
  /** which choices are possible at all, seen before calculating */
  sift?: Rich;
  steps: (Rich | Lever | Block)[];
  /** of a question about statements: how to test each of them, the cheap ones first */
  tests?: QuickTest[];
  tip?: Rich;
}
export interface QuickTest {
  /** the mark it stands under, "②" or "ㄴ" */
  m: string;
  t: Rich;
  /** the statement is true */
  ok: boolean;
  /** it is (one of) what the question asks for */
  hit?: boolean;
  /** choices that this excludes, "①, ③" */
  gone?: string;
  /** now the answer is known */
  end?: boolean;
}

export interface TableOf<K> {
  k: K;
  title?: Rich;
  unit?: Rich;
  head?: Cell[][];
  rows: Cell[][];
  note?: Rich;
}

/** `chart`: only in versions with other numbers, where the book has a picture of a chart */
export type Choice = { t: Rich } | { img: string; alt: string } | { chart: ChartOf; alt: string };

export interface QuestionSource {
  /** printed section, e.g. "실전모의고사 1회 수리" */
  section: string;
  /** printed question number, e.g. "07" */
  no: string;
  /** printed page number */
  page?: number;
}

export interface Question {
  /** stable for ever: the learner's records are keyed by it. "<bookKey>-<unit>-<no>" */
  id: string;
  /** TypeInfo.id */
  type: string;
  /** finer label, one of TypeInfo.subs, e.g. "농도", "줄 세우기" */
  sub?: string;
  src: QuestionSource;
  /** 1 easy … 3 hard, when the book prints it */
  level?: 1 | 2 | 3;
  /** Pack.groups key of a passage or table shared by consecutive questions */
  group?: string;
  /** the question sentence */
  stem: Rich;
  /** a slip of the book that must be known before solving, in our words; shown under the question sentence */
  fix?: Rich;
  /** everything between the question sentence and the choices */
  body?: Block[];
  choices: Choice[];
  /** 1-based index into `choices` */
  answer: number;
  /** the book's solution */
  sol: Block[];
  /** shortcut / tip boxes printed with the solution */
  tip?: Block[];
  /** a slip of the book that could confuse the learner, in our words; shown under the solution */
  note?: Rich;
  /** page cut-outs of the original question and solution ("원본 보기") */
  scan?: string[];
  solScan?: string[];
}

export interface TypeInfo {
  id: string;
  name: string;
  /** one line: what is asked */
  desc?: string;
  /** finer labels in use (Question.sub), in display order */
  subs?: string[];
}

export interface AreaInfo {
  id: string;
  exam: string;
  name: string;
  /** target seconds per question in the real test */
  sec: number;
  /** "20문항 · 30분" */
  format?: string;
  types: TypeInfo[];
}

export interface AssetInfo {
  /** byte offset and length inside the pack's binary part */
  o: number;
  l: number;
  /** size to show it at (CSS px); the picture itself may have more pixels */
  w: number;
  h: number;
  m: string;
}

/** A printed mock test: all questions of one area with its time limit. */
export interface ExamInfo {
  id: string;
  title: string;
  /** AreaInfo.id */
  area: string;
  minutes: number;
  qids: string[];
}

/** The JSON part of a .jhpack file (see src/pack/format.ts for the container). */
export interface Pack {
  format: 'jobhunter.pack.v1';
  /** book key: also the first part of every question id */
  id: string;
  /** goes up by one whenever a build changes the pack: the app offers it as an update */
  version: number;
  title: string;
  short: string;
  areas: AreaInfo[];
  groups: Record<string, Block[]>;
  questions: Question[];
  exams?: ExamInfo[];
  assets: Record<string, AssetInfo>;
}
