/**
 * 第 3 波 contracts 擴充的測試：動態載入、基礎手勢、指拼、多出處、知識課、課綱條目。
 */
import { describe, expect, it } from 'vitest';
import {
  KnowledgeArticleSchema,
  LessonIdSchema,
  LessonSchema,
  SignSchema,
  UnitSchema,
  assembleContentBundle,
  createContentRepository,
  emptyContentBundle,
  isSourcePending,
  primarySource,
  sourceKindOf,
  sourcesOf,
  spellText,
  unitOfContentFile,
} from './content';
import type { ContentBundle, SignInput } from './content';
import { CURRICULUM_CODES, BASIC_HANDSHAPE_NAMES, ZHUYIN_SYMBOLS, curriculumStageOf } from './curriculum';
import { FIXTURE_BUNDLE } from './fixtures';
import { itemLabel, knowledgeItem, parseItemId, parseKnowledgeItem } from './progress';

const baseSign = FIXTURE_BUNDLE.signs[0]!;
const basicSign = (id: string, kind: SignInput['kind'], symbol: string, lesson: string) =>
  SignSchema.parse({ ...baseSign, id, kind, symbol, gloss: symbol, lesson, confusables: [{ signId: 'wo', diff: '測試' }] });

describe('識別碼放寬', () => {
  it('課 id 可以到三位數單元、三位數課序，不能有前導 0', () => {
    for (const ok of ['0-1', '11-6', '24-12', '120-3', '999-999']) expect(LessonIdSchema.safeParse(ok).success).toBe(true);
    for (const bad of ['01-1', '1-0', '1000-1', '1-01', 'a-1']) expect(LessonIdSchema.safeParse(bad).success).toBe(false);
  });
  it('單元可以標第 4、5 階段、軌道、課綱條目', () => {
    const u = UnitSchema.parse({ id: 12, title: '比較與因果', theme: '語法', stage: 'stage-5', lessons: ['12-1'], curriculum: ['A-V-2'] });
    expect(u.track).toBe('core');
    expect(UnitSchema.safeParse({ ...u, curriculum: ['X-1'] }).success).toBe(false);
  });
});

describe('Sign 的 kind、symbol、多出處', () => {
  it('舊資料沒寫 kind 就是 word', () => {
    expect(FIXTURE_BUNDLE.signs.every((s) => s.kind === 'word')).toBe(true);
  });
  it('source 可以放中正和教育部兩個連結', () => {
    const s = SignSchema.parse({
      ...baseSign,
      source: ['https://twtsl.ccu.edu.tw/TSL/1', 'https://special.moe.gov.tw/signlanguage/x'],
      moeCategory: '人物',
    });
    expect(sourcesOf(s.source)).toHaveLength(2);
    expect(primarySource(s.source)).toContain('ccu');
    expect(sourceKindOf(sourcesOf(s.source)[1]!)).toBe('moe');
    expect(isSourcePending('待查')).toBe(true);
    expect(isSourcePending(['待查', 'https://twtsl.ccu.edu.tw/x'])).toBe(false);
    expect(SignSchema.safeParse({ ...baseSign, moeCategory: '不存在' }).success).toBe(false);
  });
});

describe('指拼', () => {
  const signs = [basicSign('zy-m', 'zhuyin', 'ㄇ', '50-1'), basicSign('zy-ao', 'zhuyin', 'ㄠ', '50-1'), basicSign('abc-t', 'letter', 'T', '51-1')];
  it('注音、字母（不分大小寫）換成一串 Sign，聲調略過', () => {
    expect(spellText('ㄇㄠ', signs)).toEqual(['zy-m', 'zy-ao']);
    expect(spellText('ㄇㄠˉ', signs)).toBeNull(); // ˉ 不是聲調符號，找不到 → null
    expect(spellText('ㄇㄠˊ', signs)).toEqual(['zy-m', 'zy-ao']);
    expect(spellText('t', signs)).toEqual(['abc-t']);
    expect(spellText('X', signs)).toBeNull();
  });
});

describe('知識課', () => {
  const article = {
    id: 'deaf-culture-1',
    title: '聾人與聾文化',
    topic: 'deaf-culture',
    summary: '認識聾人的語言與文化認同',
    curriculum: ['Ba-V-3'],
    sections: [{ heading: '稱呼', paragraphs: ['…'], source: '國教院課綱 Ba-V-3' }],
    questions: [1, 2, 3].map((n) => ({ id: `q${n}`, prompt: `題 ${n}`, choices: ['甲', '乙'], answer: 0, source: '國教院課綱 Ba-V-3' })),
    reviewed: false,
  };
  it('格式：每段要有 source、至少 3 題', () => {
    expect(KnowledgeArticleSchema.safeParse(article).success).toBe(true);
    const noSource = { ...article, sections: [{ heading: 'x', paragraphs: ['y'] }] };
    expect(KnowledgeArticleSchema.safeParse(noSource).success).toBe(false);
    expect(KnowledgeArticleSchema.safeParse({ ...article, questions: article.questions.slice(0, 2) }).success).toBe(false);
  });
  it('知識課的課和檔名規則', () => {
    expect(LessonSchema.parse({ id: '60-1', unit: 60, order: 1, kind: 'knowledge', title: '聾文化', goal: '…', knowledgeId: 'deaf-culture-1' }).kind).toBe(
      'knowledge',
    );
    const { bundle, issues } = assembleContentBundle({ 'knowledge/wrong-name.json': article });
    expect(bundle.knowledge).toHaveLength(1);
    expect(issues.some((i) => i.message.includes('檔名要等於 id'))).toBe(true);
  });
  it('知識題的 ItemId', () => {
    const id = knowledgeItem('deaf-culture-1', 'q2');
    expect(parseItemId(id)).toEqual({ kind: 'knowledge', id: 'deaf-culture-1/q2' });
    expect(parseKnowledgeItem('deaf-culture-1/q2')).toEqual({ articleId: 'deaf-culture-1', questionId: 'q2' });
    const repo = createContentRepository({ ...emptyContentBundle(), knowledge: [KnowledgeArticleSchema.parse(article)] });
    expect(itemLabel(repo, id)).toBe('題 2');
  });
});

describe('依單元分檔', () => {
  it('檔名 → 單元', () => {
    expect(unitOfContentFile('signs/unit-01.json')).toBe(1);
    expect(unitOfContentFile('signs/unit-0.json')).toBe(0);
    expect(unitOfContentFile('sentences/unit-120-b.json')).toBe(120);
    expect(unitOfContentFile('signs/basics.json')).toBeNull();
  });
  it('詞放錯單元的檔案會報錯', () => {
    const { issues } = assembleContentBundle({ 'signs/unit-02.json': [{ ...baseSign }] });
    expect(issues.some((i) => i.path === '[0].lesson')).toBe(true);
  });
});

describe('動態載入的 ContentRepository', () => {
  /** 目錄＝範例內容去掉詞句；單元 1 的詞句由 loader 給 */
  function lazyRepo() {
    const catalog: ContentBundle = { ...FIXTURE_BUNDLE, signs: [], sentences: [], knowledge: [] };
    let calls = 0;
    const repo = createContentRepository(catalog, {
      units: {
        1: async () => {
          calls++;
          return { 'signs/unit-01.json': FIXTURE_BUNDLE.signs, 'sentences/unit-01.json': FIXTURE_BUNDLE.sentences };
        },
      },
      knowledge: {},
    });
    return { repo, calls: () => calls };
  }

  it('沒載入前查不到詞，目錄照常可用', () => {
    const { repo } = lazyRepo();
    expect(repo.getSign('wo')).toBeUndefined();
    expect(repo.lessonsInOrder().length).toBeGreaterThan(0);
    expect(repo.signsLearnedThrough('1-1')).toContain('wo');
    expect(repo.unitOfSign('wo')).toBe(1);
    expect(repo.isUnitLoaded(1)).toBe(false);
    expect(repo.isUnitLoaded(0)).toBe(true); // 沒有詞句檔的單元算已載入
  });

  it('ensureSigns 載入對應單元、同時呼叫只載一次、通知訂閱者', async () => {
    const { repo, calls } = lazyRepo();
    let notified = 0;
    repo.subscribe(() => notified++);
    await Promise.all([repo.ensureSigns(['wo']), repo.loadThrough('1-1'), repo.loadUnits([1])]);
    expect(calls()).toBe(1);
    expect(repo.getSign('wo')?.gloss).toBe('我');
    expect(repo.bundle.signs.length).toBe(FIXTURE_BUNDLE.signs.length);
    expect(notified).toBe(1);
    expect(repo.version).toBe(1);
    await repo.loadAll();
    expect(calls()).toBe(1);
  });

  it('ensureSentences 依句子 id 找單元，可以連詞一起載', async () => {
    const { repo } = lazyRepo();
    const sid = FIXTURE_BUNDLE.sentences[0]!.id;
    expect(repo.unitOfSentence(sid)).toBe(1);
    await repo.ensureSentences([sid], { withSigns: true });
    expect(repo.getSentence(sid)).toBeDefined();
    expect(repo.isSentenceAvailable(sid, '1-4')).toBe(true);
  });

  it('不給 loaders = 全部已載入（舊行為）', async () => {
    const repo = createContentRepository(FIXTURE_BUNDLE);
    expect(repo.isUnitLoaded(1)).toBe(true);
    expect(repo.getSign('wo')).toBeDefined();
    await repo.loadAll();
  });
});

describe('範圍清單', () => {
  it('課綱 74 條、基礎手勢名單數量', () => {
    expect(CURRICULUM_CODES).toHaveLength(74);
    expect(curriculumStageOf('Bc-IV-2')).toBe(4);
    expect(BASIC_HANDSHAPE_NAMES).toHaveLength(60);
    expect(ZHUYIN_SYMBOLS).toHaveLength(37);
  });
});
