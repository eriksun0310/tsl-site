import { describe, expect, it } from 'vitest';
import { assembleContentBundle, createContentRepository, SignSchema } from './content';
import { FIXTURE_BUNDLE } from './fixtures';
import { buildSimpleSignMotion, checkMotionTiming, mirrorHandPose, HANDSHAPES, REST_POSE } from './pose-helpers';
import { checkContent } from '../../scripts/content-rules';

describe('範例內容', () => {
  it('通過跨檔案規則', () => {
    const r = checkContent(FIXTURE_BUNDLE);
    expect(r.errors).toEqual([]);
  });

  it('我、你、他有姿勢資料，時間合理', () => {
    for (const id of ['wo', 'ni', 'ta']) {
      const s = FIXTURE_BUNDLE.signs.find((x) => x.id === id);
      expect(s?.motion).toBeTruthy();
      expect(checkMotionTiming(s!.motion!)).toEqual([]);
      expect(s?.reviewed).toBe(false);
    }
  });
});

describe('assembleContentBundle', () => {
  it('依檔案位置分類並回報格式錯誤', () => {
    const wo = FIXTURE_BUNDLE.signs[0];
    const { bundle, issues } = assembleContentBundle({
      'signs/unit-01.json': [wo],
      'lessons/1-1.json': FIXTURE_BUNDLE.lessons[1],
      'sentences/bad.json': [{ id: 'x' }],
      'README.md': 'ignored',
    });
    expect(bundle.signs).toHaveLength(1);
    expect(bundle.lessons).toHaveLength(1);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0]?.file).toBe('sentences/bad.json');
  });

  it('沒有 source 的詞過不了 zod', () => {
    const r = SignSchema.safeParse({ ...FIXTURE_BUNDLE.signs[0], source: '' });
    expect(r.success).toBe(false);
  });
});

describe('createContentRepository', () => {
  const repo = createContentRepository(FIXTURE_BUNDLE);
  it('依課序算學過的詞', () => {
    expect(repo.signsLearnedThrough('1-1')).toEqual(['wo', 'ni', 'ta']);
    expect(repo.signsLearnedThrough('1-2')).toContain('women');
  });
  it('句子要等所有詞學過才可用', () => {
    expect(repo.isSentenceAvailable('s-1-4-1', '1-3')).toBe(false);
    expect(repo.isSentenceAvailable('s-1-4-1', '1-4')).toBe(true);
  });
});

describe('content-rules', () => {
  it('句子用了還沒學的詞會報錯', () => {
    const bad = structuredClone(FIXTURE_BUNDLE);
    bad.sentences.push({ id: 's-1-1-9', zh: '他是我朋友', gloss: ['ta', 'pengyou'], lesson: '1-1', type: 'statement', source: '待查', reviewed: false });
    bad.lessons.find((l) => l.id === '1-1')!.sentences.push('s-1-1-9');
    expect(checkContent(bad).errors.join('\n')).toMatch(/還沒學的詞 pengyou/);
  });
  it('每課新詞太多會報錯', () => {
    const bad = structuredClone(FIXTURE_BUNDLE);
    bad.lessons.find((l) => l.id === '1-1')!.newSigns.push('a', 'b', 'c', 'd');
    expect(checkContent(bad).errors.some((e) => e.includes('7 個新詞'))).toBe(true);
  });
  it('嚴格模式下缺單元是錯誤；出處待查的詞沒動作只列警告', () => {
    const r = checkContent(FIXTURE_BUNDLE, { strict: true });
    expect(r.errors.some((e) => e.includes('缺少單元'))).toBe(true);
    expect(r.errors.some((e) => e.includes('姿勢資料'))).toBe(false);
    expect(r.warnings.some((w) => w.includes('出處待查、沒有動作'))).toBe(true);
  });
  it('嚴格模式下有出處卻沒動作是錯誤', () => {
    const bad = structuredClone(FIXTURE_BUNDLE);
    const s = bad.signs.find((x) => x.motion === null)!;
    s.source = 'https://twtsl.ccu.edu.tw/';
    const r = checkContent(bad, { strict: true });
    expect(r.errors.some((e) => e.includes('有出處卻還沒有姿勢資料') && e.includes(s.id))).toBe(true);
  });
});

describe('pose-helpers', () => {
  it('buildSimpleSignMotion 照原型時間', () => {
    const m = buildSimpleSignMotion({ position: [-0.08, -0.06, 0.33], fingerDir: [0, 0, 1], palmNormal: [0, -1, 0], shape: HANDSHAPES.point }, -0.04);
    expect(m.dominant.keys.map((k) => k.t)).toEqual([0, 0.25, 0.45, 0.65, 0.8, 1.45, 1.7, 1.95, 2.3]);
    expect(m.timing).toEqual({ duration: 2.3, coreStart: 0.65, coreEnd: 1.45 });
    expect(m.dominant.keys.filter((k) => k.via)).toHaveLength(2);
  });
  it('鏡像兩次回到原樣', () => {
    expect(mirrorHandPose(mirrorHandPose(REST_POSE))).toEqual(REST_POSE);
    expect(mirrorHandPose(REST_POSE).position[0]).toBeCloseTo(0.168);
  });
});
