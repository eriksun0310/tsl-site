import { describe, expect, it, vi } from 'vitest';
import { openDB } from 'idb';
import { PROGRESS_DB, createEmptySnapshot } from '@/contracts/progress';
import type { ProgressStorage } from '@/contracts/progress';
import { createFakeClock } from '@/contracts/runtime';
import { progressModule } from './index';
import { CORRUPT_BACKUP_KEY } from './storage';

const T0 = Date.UTC(2026, 11, 21, 1, 0, 0);

function setup(storage: ProgressStorage = progressModule.createMemoryStorage()) {
  const clock = createFakeClock(T0);
  const store = progressModule.createProgressStore({ clock, storage });
  return { clock, store, storage, st: () => store.getState() };
}

async function clearIdb() {
  await progressModule.createIndexedDbStorage().clear();
}

describe('progress store', () => {
  it('hydrate：從存檔載入；沒有存檔就建空白並存起來', async () => {
    const { st, storage } = setup();
    expect(st().hydrated).toBe(false);
    await st().hydrate();
    expect(st().hydrated).toBe(true);
    expect(st().snapshot.createdAt).toBe(T0);
    expect(await storage.load()).not.toBeNull();
  });

  it('hydrate 只跑一次', async () => {
    const storage = progressModule.createMemoryStorage();
    const load = vi.spyOn(storage, 'load');
    const { st } = setup(storage);
    await Promise.all([st().hydrate(), st().hydrate()]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('載入完成前就呼叫的動作，會疊在載入的存檔上，不會蓋掉舊進度', async () => {
    const old = createEmptySnapshot(T0 - 1000);
    old.goal = 'chat';
    old.items['sign:wo'] = { mastery: 3, seen: 3, correct: 3, wrong: 0, lastAnsweredAt: T0 - 1000, lastCorrect: true };
    const { st, storage } = setup(progressModule.createMemoryStorage(old));
    st().markLessonViewed('1-2');
    await st().hydrate();
    expect(st().snapshot.goal).toBe('chat');
    expect(st().snapshot.items['sign:wo']?.mastery).toBe(3);
    expect(st().snapshot.lessons['1-2']?.viewedAt).toBe(T0);
    await vi.waitFor(async () => expect((await storage.load())?.lessons['1-2']?.viewedAt).toBe(T0));
  });

  it('設定目標、設定、看課、答題、考試、每日複習、速度階梯、對話，每次都存檔', async () => {
    const { st, storage, clock } = setup();
    await st().hydrate();
    st().setGoal('hobby');
    st().updateSettings({ speed: 'normal' });
    st().markLessonViewed('1-1');
    clock.advance(1000);
    st().markLessonViewed('1-1'); // 第一次打開的時間不變
    st().recordAnswer('sign:wo', false);
    st().recordQuizAttempt({
      id: 'a1',
      request: { kind: 'lesson', lessonId: '1-1' },
      startedAt: T0,
      finishedAt: T0 + 1000,
      correct: 9,
      total: 10,
      passed: true,
    });
    st().markDailyReviewDone();
    st().recordSpeedLadder('s-1-4-1', 'slow');
    st().recordDialogue('d1', false);
    st().recordDialogue('d1', true);
    const s = st().snapshot;
    expect(s.goal).toBe('hobby');
    expect(s.settings).toMatchObject({ speed: 'normal', dominantHand: 'right' });
    expect(s.lessons['1-1']).toMatchObject({ viewedAt: T0, passedAt: T0 + 1000, bestRatio: 0.9 });
    expect(s.mistakes['sign:wo']).toBeTruthy();
    expect(s.daily['2026-12-21']).toEqual({ reviewDone: true, answered: 1 });
    expect(s.speedLadder['s-1-4-1']).toBe('slow');
    expect(s.dialogues['d1']).toEqual({ attempts: 2, completedAt: T0 + 1000 });
    expect(s.updatedAt).toBe(T0 + 1000);
    await vi.waitFor(async () => expect(await storage.load()).toEqual(s));
  });

  it('錯題本：用注入的時鐘走 1／3／7 天，連對 3 次離開', async () => {
    const { st, clock } = setup();
    await st().hydrate();
    st().recordAnswer('sign:ta', false);
    const m = () => st().snapshot.mistakes['sign:ta'];
    // 當天再答對：還沒到期，不算
    st().recordAnswer('sign:ta', true);
    expect(m()).toMatchObject({ stage: 0, streak: 0 });
    clock.advanceDays(1);
    st().recordAnswer('sign:ta', true);
    expect(m()).toMatchObject({ stage: 1, streak: 1 });
    clock.advanceDays(2);
    st().recordAnswer('sign:ta', true); // 才過 2 天，不算
    expect(m()).toMatchObject({ stage: 1, streak: 1 });
    clock.advanceDays(1);
    st().recordAnswer('sign:ta', true);
    expect(m()).toMatchObject({ stage: 2, streak: 2 });
    clock.advanceDays(7);
    st().recordAnswer('sign:ta', true);
    expect(m()).toBeUndefined();
    expect(st().snapshot.items['sign:ta']?.mastery).toBe(4);
  });

  it('匯出再匯入：一模一樣', async () => {
    const a = setup();
    await a.st().hydrate();
    a.st().setGoal('teach');
    a.st().recordAnswer('sign:ni', true);
    const json = a.st().exportProgress();
    const b = setup();
    await b.st().hydrate();
    expect(b.st().importProgress(json)).toEqual({ ok: true });
    expect(b.st().snapshot).toEqual(a.st().snapshot);
    await vi.waitFor(async () => expect(await b.storage.load()).toEqual(a.st().snapshot));
  });

  it('匯入錯的檔：回傳錯誤、不改現在的進度', async () => {
    const { st } = setup();
    await st().hydrate();
    st().setGoal('hobby');
    const before = st().snapshot;
    const bad = [
      ['不是 json', '檔案不是 JSON'],
      [JSON.stringify({ ...before, version: 99 }), '版本不符'],
      [JSON.stringify({ ...before, goal: 'xx' }), '格式不對'],
      [JSON.stringify({ hello: 1 }), '格式不對'],
    ] as const;
    for (const [json, msg] of bad) {
      const r = st().importProgress(json);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain(msg);
      expect(st().snapshot).toBe(before);
    }
  });

  it('清空進度', async () => {
    const { st, storage, clock } = setup();
    await st().hydrate();
    st().setGoal('hobby');
    clock.advance(5000);
    await st().reset();
    expect(st().snapshot.goal).toBeNull();
    expect(st().snapshot.createdAt).toBe(T0 + 5000);
    expect(await storage.load()).toBeNull();
  });

  it('存檔失敗不會讓 store 壞掉', async () => {
    const storage = progressModule.createMemoryStorage();
    storage.save = async () => {
      throw new Error('disk full');
    };
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { st } = setup(storage);
    await st().hydrate();
    st().setGoal('chat');
    expect(st().snapshot.goal).toBe('chat');
    await vi.waitFor(() => expect(err).toHaveBeenCalled());
    err.mockRestore();
  });
});

describe('IndexedDB 存檔（A13：重新整理、關掉再開都在）', () => {
  it('另一個 store（模擬重新整理）讀得到進度', async () => {
    await clearIdb();
    const a = setup(progressModule.createIndexedDbStorage());
    await a.st().hydrate();
    a.st().setGoal('grade-c');
    a.st().recordAnswer('sign:wo', true);
    a.st().recordQuizAttempt({
      id: 'x',
      request: { kind: 'lesson', lessonId: '1-1' },
      startedAt: T0,
      finishedAt: T0,
      correct: 10,
      total: 10,
      passed: true,
    });
    const reload = progressModule.createIndexedDbStorage();
    await vi.waitFor(async () => expect((await reload.load())?.lessons['1-1']?.passedAt).toBe(T0));

    const b = setup(progressModule.createIndexedDbStorage());
    await b.st().hydrate();
    expect(b.st().snapshot.goal).toBe('grade-c');
    expect(b.st().snapshot.items['sign:wo']?.correct).toBe(1);
    expect(b.st().snapshot.lessons['1-1']?.passedAt).toBe(T0);
  });

  it('用固定的資料庫名稱 PROGRESS_DB', async () => {
    await clearIdb();
    const s = progressModule.createIndexedDbStorage();
    const snap = createEmptySnapshot(T0);
    snap.goal = 'hobby';
    await s.save(snap);
    const db = await openDB(PROGRESS_DB.name);
    expect((await db.get(PROGRESS_DB.store, PROGRESS_DB.key)).goal).toBe('hobby');
    db.close();
  });

  it('存檔格式壞掉：當成沒有存檔，並把壞的留底', async () => {
    await clearIdb();
    const db = await openDB(PROGRESS_DB.name);
    await db.put(PROGRESS_DB.store, { version: 1, garbage: true }, PROGRESS_DB.key);
    db.close();
    const s = progressModule.createIndexedDbStorage();
    expect(await s.load()).toBeNull();
    const db2 = await openDB(PROGRESS_DB.name);
    expect(await db2.get(PROGRESS_DB.store, CORRUPT_BACKUP_KEY)).toEqual({ version: 1, garbage: true });
    db2.close();
  });

  it('clear 之後讀不到', async () => {
    const s = progressModule.createIndexedDbStorage();
    await s.save(createEmptySnapshot(T0));
    await s.clear();
    expect(await s.load()).toBeNull();
  });
});
