/**
 * 進度 store（Zustand vanilla）。規則在 rules.ts；這裡只管狀態、存檔順序、匯出入。
 *
 * - 所有時間從注入的 clock 拿。
 * - 存檔排隊依序寫，不會舊的蓋掉新的。
 * - hydrate() 完成前就呼叫的動作：先改記憶體，等載入完成後疊到讀出來的存檔上再存，
 *   避免頁面太早呼叫（例如 markLessonViewed）把 IndexedDB 裡的舊進度蓋掉。
 */
import { createStore } from 'zustand/vanilla';
import type { ProgressModule, ProgressSnapshot, ProgressStoreState } from '@/contracts/progress';
import { PROGRESS_VERSION, ProgressSnapshotSchema, createEmptySnapshot } from '@/contracts/progress';
import { dateKey } from '@/contracts/runtime';
import { applyAnswer, applyQuizAttempt, applySpeedLadder, emptyLessonRecord } from './rules';

type Mutation = (s: ProgressSnapshot) => void;

export const createProgressStore: ProgressModule['createProgressStore'] = ({ clock, storage }) => {
  let saving: Promise<void> = Promise.resolve();
  let hydrating: Promise<void> | null = null;
  const early: Mutation[] = [];
  /** 匯入、清空時加一，讓還沒完成的 hydrate 知道不要蓋掉 */
  let gen = 0;

  const persist = (s: ProgressSnapshot) => {
    const copy = structuredClone(s);
    saving = saving.then(() => storage.save(copy)).catch((e: unknown) => console.error('進度存檔失敗', e));
    return saving;
  };

  return createStore<ProgressStoreState>()((set, get) => {
    const commit = (fn: Mutation) => {
      const s = structuredClone(get().snapshot);
      fn(s);
      s.updatedAt = clock.now();
      set({ snapshot: s });
      if (get().hydrated) void persist(s);
      else early.push(fn);
    };

    return {
      hydrated: false,
      snapshot: createEmptySnapshot(clock.now()),

      hydrate() {
        hydrating ??= (async () => {
          const startGen = gen;
          let base: ProgressSnapshot | null = null;
          try {
            base = await storage.load();
          } catch (e) {
            console.error('讀取進度失敗，從空白開始', e);
          }
          // 載入期間被匯入或清空了：以那個為準
          if (gen !== startGen) return;
          const s = base ?? createEmptySnapshot(clock.now());
          const hadEarly = early.length > 0;
          for (const fn of early.splice(0)) fn(s);
          if (hadEarly) s.updatedAt = clock.now();
          set({ snapshot: s, hydrated: true });
          if (!base || hadEarly) await persist(s);
        })();
        return hydrating;
      },

      setGoal: (route) => commit((s) => void (s.goal = route)),
      updateSettings: (patch) => commit((s) => void (s.settings = { ...s.settings, ...patch })),
      markLessonViewed: (id) =>
        commit((s) => {
          const r = s.lessons[id] ?? emptyLessonRecord();
          s.lessons[id] = { ...r, viewedAt: r.viewedAt ?? clock.now() };
        }),
      recordAnswer: (itemId, correct) => commit((s) => applyAnswer(s, itemId, correct, clock.now())),
      recordQuizAttempt: (a) => commit((s) => applyQuizAttempt(s, a)),
      markDailyReviewDone: () =>
        commit((s) => {
          const day = dateKey(clock.now());
          s.daily[day] = { answered: s.daily[day]?.answered ?? 0, reviewDone: true };
        }),
      recordSpeedLadder: (id, speed) => commit((s) => applySpeedLadder(s, id, speed)),
      recordDialogue: (id, completed) =>
        commit((s) => {
          const r = s.dialogues[id] ?? { completedAt: null, attempts: 0 };
          s.dialogues[id] = { attempts: r.attempts + 1, completedAt: r.completedAt ?? (completed ? clock.now() : null) };
        }),

      exportProgress: () => JSON.stringify(get().snapshot, null, 2),

      importProgress(json) {
        let data: unknown;
        try {
          data = JSON.parse(json);
        } catch {
          return { ok: false, error: '檔案不是 JSON' };
        }
        if (typeof data === 'object' && data !== null && 'version' in data && data.version !== PROGRESS_VERSION) {
          return { ok: false, error: `進度檔版本不符（檔案是 ${String(data.version)}，網站是 ${PROGRESS_VERSION}）` };
        }
        const r = ProgressSnapshotSchema.safeParse(data);
        if (!r.success) {
          const first = r.error.issues[0];
          const where = first ? first.path.map(String).join('.') : '';
          return { ok: false, error: `進度檔格式不對${where ? `（${where}）` : ''}` };
        }
        early.length = 0;
        gen++;
        set({ snapshot: r.data, hydrated: true });
        void persist(r.data);
        return { ok: true };
      },

      async reset() {
        early.length = 0;
        gen++;
        const fresh = createEmptySnapshot(clock.now());
        set({ snapshot: fresh, hydrated: true });
        await saving;
        await storage.clear();
      },
    };
  });
};
