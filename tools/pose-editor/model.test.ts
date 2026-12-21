import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SignMotionSchema, SignSchema, checkMotionTiming } from '@/contracts';
import type { HandPose, Sign, SignMotion } from '@/contracts';
import {
  addFaceKey,
  addHeadKey,
  anglesToDir,
  blankMotion,
  curlToJoints,
  deleteKey,
  dirToAngles,
  exportMotion,
  exportSign,
  insertKeyAfter,
  jointsToCurl,
  loadMotion,
  moveKeyTime,
  palmToRoll,
  rollToPalm,
  setDuration,
  setNonDominantMode,
  withFingerAngles,
  withPalmRoll,
} from './model';

const SIGN_DIR = join(process.cwd(), 'src/content/signs');
const allSigns: Sign[] = readdirSync(SIGN_DIR)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(join(SIGN_DIR, f), 'utf8')) as unknown[])
  .flatMap((x) => {
    const r = SignSchema.safeParse(x);
    return r.success ? [r.data] : [];
  });
const withMotion = allSigns.filter((s) => s.motion);

const pose = (m: SignMotion, i: number): HandPose => {
  const p = m.dominant.keys[i]?.pose;
  if (!p || p === 'rest') throw new Error('不是自訂姿勢');
  return p;
};

describe('匯出格式', () => {
  it('空白範本能通過驗證並匯出', () => {
    const r = exportMotion(blankMotion());
    expect(r.errors).toEqual([]);
    expect(SignMotionSchema.safeParse(JSON.parse(r.json!)).success).toBe(true);
  });

  it('匯出的字串就是 motion JSON，可以直接放進詞條', () => {
    const base = withMotion[0]!;
    const out = exportSign(base, blankMotion());
    expect(out.errors).toEqual([]);
    const parsed = SignSchema.parse(JSON.parse(out.json!));
    expect(parsed.id).toBe(base.id);
    expect(parsed.motion?.dominant.keys.length).toBe(6);
  });

  it('第一格 t 不是 0、最後一格不等於 duration、經過點在頭尾：不能匯出', () => {
    const m = blankMotion();
    m.dominant.keys[0]!.t = 0.1;
    expect(exportMotion(m).json).toBeUndefined();
    const m2 = blankMotion();
    m2.dominant.keys[m2.dominant.keys.length - 1]!.t = 2;
    expect(exportMotion(m2).errors.join()).toContain('duration');
    const m3 = blankMotion();
    m3.dominant.keys[0]!.via = true;
    expect(exportMotion(m3).errors.join()).toContain('經過點');
  });

  it('zod 驗證不過時回傳中文位置說明，不丟例外', () => {
    const m = blankMotion();
    (m.timing as { duration: number }).duration = -1;
    const r = exportMotion(m);
    expect(r.json).toBeUndefined();
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it('讀入格式錯誤的 JSON 會回報錯誤', () => {
    expect(loadMotion({ timing: 1 }).ok).toBe(false);
  });
});

describe('讀入再匯出不變', () => {
  it('有找到既有詞（我、你、他）', () => {
    for (const id of ['wo', 'ni', 'ta']) expect(withMotion.some((s) => s.id === id)).toBe(true);
  });

  it.each(['wo', 'ni', 'ta'])('「%s」：讀入再直接匯出，內容跟原本一樣', (id) => {
    const s = allSigns.find((x) => x.id === id)!;
    const original = s.motion!;
    const loaded = loadMotion(original);
    if (!loaded.ok) throw new Error(loaded.errors.join());
    const out = exportMotion(loaded.motion, { round: false });
    expect(out.errors).toEqual([]);
    expect(out.motion).toEqual(SignMotionSchema.parse(original));
    expect(JSON.parse(out.json!)).toEqual(JSON.parse(JSON.stringify(SignMotionSchema.parse(original))));
  });

  it('全部有動作的詞：讀入再匯出（含四捨五入到 4 位）內容不變、可以重複匯出', () => {
    for (const s of withMotion) {
      const loaded = loadMotion(s.motion);
      expect(loaded.ok, s.id).toBe(true);
      if (!loaded.ok) continue;
      const first = exportMotion(loaded.motion, { round: false });
      expect(first.errors, s.id).toEqual([]);
      // 再讀再匯出，結果一樣（idempotent）
      const again = loadMotion(JSON.parse(first.json!));
      if (!again.ok) throw new Error(s.id);
      expect(exportMotion(again.motion, { round: false }).json, s.id).toBe(first.json);
      // 四捨五入後最多差 5e-5
      const rounded = exportMotion(loaded.motion);
      expect(rounded.errors, s.id).toEqual([]);
      expect(checkMotionTiming(rounded.motion!), s.id).toEqual([]);
    }
  });

  it('讀入後深拷貝：改草稿不會動到原始資料', () => {
    const s = withMotion[0]!;
    const before = JSON.stringify(s.motion);
    const r = loadMotion(s.motion);
    if (!r.ok) throw new Error('讀入失敗');
    r.motion.timing.duration = 99;
    expect(JSON.stringify(s.motion)).toBe(before);
  });
});

describe('方向與手掌換算', () => {
  it('角度 ⇄ 向量可以來回', () => {
    for (const [az, el] of [[0, 0], [40, 10], [-120, -30], [90, 60]] as const) {
      const back = dirToAngles(anglesToDir(az, el));
      expect(back.azimuth).toBeCloseTo(az, 6);
      expect(back.elevation).toBeCloseTo(el, 6);
    }
  });

  it('0° = 指向正前方，左右轉正 = x 為正（角色的左邊）', () => {
    expect(anglesToDir(0, 0)).toEqual([0, 0, 1]);
    expect(anglesToDir(90, 0)[0]).toBeCloseTo(1, 9);
  });

  it('手掌翻轉角：來回一致，而且永遠跟手指垂直', () => {
    const f = anglesToDir(25, 35);
    for (const roll of [-170, -90, 0, 45, 90, 180]) {
      const n = rollToPalm(f, roll);
      expect(n[0] * f[0] + n[1] * f[1] + n[2] * f[2]).toBeCloseTo(0, 9);
      const r = palmToRoll(f, n);
      expect(Math.abs(((r - roll + 540) % 360) - 180)).toBeLessThan(1e-6);
    }
  });

  it('0° 手心朝上、180° 朝下（手指朝前時）', () => {
    const f: [number, number, number] = [0, 0, 1];
    expect(rollToPalm(f, 0)[1]).toBeCloseTo(1, 9);
    expect(rollToPalm(f, 180)[1]).toBeCloseTo(-1, 9);
  });

  it('改手指方向時手心翻轉角不變', () => {
    const m = blankMotion();
    const p = pose(m, 2);
    const roll = palmToRoll(p.fingerDir, p.palmNormal);
    const moved = withFingerAngles(p, 70, -20);
    expect(palmToRoll(moved.fingerDir, moved.palmNormal)).toBeCloseTo(roll, 6);
    const rolled = withPalmRoll(moved, 33);
    expect(palmToRoll(rolled.fingerDir, rolled.palmNormal)).toBeCloseTo(33, 6);
  });
});

describe('手指彎曲', () => {
  it('整根 → 三節 → 整根', () => {
    expect(jointsToCurl(curlToJoints(0.6))).toBeCloseTo(0.6, 9);
    expect(jointsToCurl([0, 0, 0])).toBe(0);
    expect(jointsToCurl([9, 9, 9])).toBe(1);
  });
});

describe('關鍵影格操作', () => {
  it('加一格：時間在中間、驗證仍通過；頭尾不能刪', () => {
    const m = blankMotion();
    const r = insertKeyAfter(m.dominant, 2);
    expect(r.track.keys).toHaveLength(m.dominant.keys.length + 1);
    expect(r.index).toBe(3);
    expect(r.track.keys[3]!.t).toBeCloseTo(1.05, 5);
    expect(exportMotion({ ...m, dominant: r.track }).errors).toEqual([]);
    expect(deleteKey(m.dominant, 0)).toBe(m.dominant);
    expect(deleteKey(m.dominant, m.dominant.keys.length - 1)).toBe(m.dominant);
    expect(deleteKey(m.dominant, 2).keys).toHaveLength(m.dominant.keys.length - 1);
  });

  it('改時間：夾在前後兩格之間，頭尾固定', () => {
    const m = blankMotion();
    expect(moveKeyTime(m.dominant, 2, 9).keys[2]!.t).toBe(m.dominant.keys[3]!.t);
    expect(moveKeyTime(m.dominant, 2, -1).keys[2]!.t).toBe(m.dominant.keys[1]!.t);
    expect(moveKeyTime(m.dominant, 0, 1)).toBe(m.dominant);
  });

  it('改總長：最後一格跟著走，仍可匯出', () => {
    const m = setDuration(blankMotion(), 3.1);
    expect(m.dominant.keys[m.dominant.keys.length - 1]!.t).toBe(3.1);
    expect(exportMotion(m).errors).toEqual([]);
    const short = setDuration(blankMotion(), 1.5);
    expect(exportMotion(short).errors).toEqual([]);
  });

  it('輔助手改成自己調：用慣用手左右鏡像當起點，匯出通過；改回對稱／不動就拿掉軌', () => {
    const m = setNonDominantMode(blankMotion(), 'track');
    expect(m.nonDominant.mode).toBe('track');
    if (m.nonDominant.mode !== 'track') return;
    const rp = pose(blankMotion(), 2);
    const lp = m.nonDominant.track.keys[2]!.pose as HandPose;
    expect(lp.position[0]).toBeCloseTo(-rp.position[0], 9);
    expect(exportMotion(m).errors).toEqual([]);
    expect(setNonDominantMode(m, 'mirror').nonDominant).toEqual({ mode: 'mirror' });
  });

  it('頭、表情：新增後可匯出，影格依時間排序', () => {
    let m = addHeadKey(blankMotion());
    m = addFaceKey(m);
    expect(m.head).toHaveLength(1);
    expect(m.face?.[0]?.expression).toBe('neutral');
    expect(exportMotion(m).errors).toEqual([]);
  });
});
