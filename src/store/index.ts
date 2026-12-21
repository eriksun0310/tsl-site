/**
 * 進度模組（S3 擁有；S0 先放 stub）。實作 src/contracts/progress.ts 的 ProgressModule。
 * stub 的存檔只放記憶體（重新整理就沒了）；IndexedDB 由 S3 實作。
 * 規則照 contracts 的注解寫了最基本的版本，S3 會整個換掉並補測試。
 */
import { createStore } from 'zustand/vanilla';
import type { ProgressModule, ProgressSnapshot, ProgressStorage, ProgressStoreState, MasteryLevel, MistakeEntry } from '@/contracts/progress';
import {
  createEmptySnapshot,
  MAX_MASTERY,
  MISTAKE_EXIT_STREAK,
  MISTAKE_INTERVALS_DAYS,
  ProgressSnapshotSchema,
  parseItemId,
  signItem,
} from '@/contracts/progress';
import { compareLessons } from '@/contracts/content';
import { DAY_MS, dateKey } from '@/contracts/runtime';

function createMemoryStorage(initial: ProgressSnapshot | null = null): ProgressStorage {
  let data = initial;
  return {
    load: async () => (data ? structuredClone(data) : null),
    save: async (s) => {
      data = structuredClone(s);
    },
    clear: async () => {
      data = null;
    },
  };
}

const createProgressStore: ProgressModule['createProgressStore'] = ({ clock, storage }) => {
  const store = createStore<ProgressStoreState>()((set, get) => {
    const commit = (fn: (s: ProgressSnapshot) => void) => {
      const s = structuredClone(get().snapshot);
      fn(s);
      s.updatedAt = clock.now();
      set({ snapshot: s });
      void storage.save(s);
    };
    return {
      hydrated: false,
      snapshot: createEmptySnapshot(clock.now()),
      async hydrate() {
        const s = await storage.load();
        set({ snapshot: s ?? createEmptySnapshot(clock.now()), hydrated: true });
      },
      setGoal: (route) => commit((s) => void (s.goal = route)),
      updateSettings: (patch) => commit((s) => void (s.settings = { ...s.settings, ...patch })),
      markLessonViewed: (id) =>
        commit((s) => {
          const r = s.lessons[id] ?? { viewedAt: null, bestRatio: null, passedAt: null, attempts: 0 };
          s.lessons[id] = { ...r, viewedAt: r.viewedAt ?? clock.now() };
        }),
      recordAnswer: (itemId, correct) =>
        commit((s) => {
          const now = clock.now();
          const p = s.items[itemId] ?? { mastery: 0, seen: 0, correct: 0, wrong: 0, lastAnsweredAt: null, lastCorrect: null };
          const mastery = Math.max(0, Math.min(MAX_MASTERY, p.mastery + (correct ? 1 : -1))) as MasteryLevel;
          s.items[itemId] = {
            mastery,
            seen: p.seen + 1,
            correct: p.correct + (correct ? 1 : 0),
            wrong: p.wrong + (correct ? 0 : 1),
            lastAnsweredAt: now,
            lastCorrect: correct,
          };
          const m = s.mistakes[itemId];
          if (!correct) {
            s.mistakes[itemId] = { itemId, addedAt: m?.addedAt ?? now, dueAt: now + MISTAKE_INTERVALS_DAYS[0] * DAY_MS, stage: 0, streak: 0 };
          } else if (m) {
            const streak = m.streak + 1;
            if (streak >= MISTAKE_EXIT_STREAK) delete s.mistakes[itemId];
            else {
              const stage = Math.min(2, m.stage + 1) as MistakeEntry['stage'];
              s.mistakes[itemId] = { ...m, streak, stage, dueAt: now + MISTAKE_INTERVALS_DAYS[stage] * DAY_MS };
            }
          }
          const day = dateKey(now);
          const d = s.daily[day] ?? { reviewDone: false, answered: 0 };
          s.daily[day] = { ...d, answered: d.answered + 1 };
        }),
      recordQuizAttempt: (a) =>
        commit((s) => {
          s.history.push(a);
          const ratio = a.total ? a.correct / a.total : 0;
          const req = a.request;
          const upd = <T extends { bestRatio: number | null; passedAt: number | null; attempts: number }>(r: T): T => ({
            ...r,
            attempts: r.attempts + 1,
            bestRatio: Math.max(r.bestRatio ?? 0, ratio),
            passedAt: r.passedAt ?? (a.passed ? a.finishedAt : null),
          });
          if (req.kind === 'lesson' || req.kind === 'unit-exam') {
            s.lessons[req.lessonId] = upd(s.lessons[req.lessonId] ?? { viewedAt: null, bestRatio: null, passedAt: null, attempts: 0 });
          } else if (req.kind === 'exam') {
            s.exams[req.examId] = upd(s.exams[req.examId] ?? { bestRatio: null, passedAt: null, attempts: 0 });
          }
        }),
      markDailyReviewDone: () =>
        commit((s) => {
          const day = dateKey(clock.now());
          s.daily[day] = { answered: s.daily[day]?.answered ?? 0, reviewDone: true };
        }),
      recordSpeedLadder: (id, speed) => commit((s) => void (s.speedLadder[id] = speed)),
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
        const r = ProgressSnapshotSchema.safeParse(data);
        if (!r.success) return { ok: false, error: '進度檔格式不對' };
        set({ snapshot: r.data });
        void storage.save(r.data);
        return { ok: true };
      },
      async reset() {
        await storage.clear();
        set({ snapshot: createEmptySnapshot(clock.now()) });
      },
    };
  });
  return store;
};

export const progressModule: ProgressModule = {
  createProgressStore,
  // stub：還沒有 IndexedDB，先用記憶體
  createIndexedDbStorage: () => createMemoryStorage(),
  createMemoryStorage,
  queries: {
    lessonAccess(s, content, lessonId) {
      const ordered = content.lessonsInOrder();
      const i = ordered.findIndex((l) => l.id === lessonId);
      if (i < 0) return { status: 'locked', canView: false, canTakeQuiz: false };
      const done = (id: string) => s.lessons[id]?.passedAt != null;
      if (done(lessonId)) return { status: 'completed', canView: true, canTakeQuiz: true };
      const prev = ordered[i - 1];
      const prevDone = !prev || done(prev.id) || prev.kind === 'intro';
      const prev2 = ordered[i - 2];
      // 沒過可以先看下一課（只有下一課）
      const canView = prevDone || !prev2 || done(prev2.id) || prev2.kind === 'intro';
      return { status: canView ? 'available' : 'locked', canView, canTakeQuiz: prevDone };
    },
    unitStatus(s, content, unit) {
      const u = content.getUnit(unit);
      if (!u) return 'locked';
      const st = u.lessons.map((id) => this.lessonAccess(s, content, id).status);
      if (st.every((x) => x === 'completed')) return 'completed';
      return st.some((x) => x !== 'locked') ? 'available' : 'locked';
    },
    currentLesson(s, content) {
      const l = content
        .lessonsInOrder()
        .sort(compareLessons)
        .find((x) => s.lessons[x.id]?.passedAt == null);
      return l?.id ?? null;
    },
    dueMistakes: (s, now) =>
      Object.values(s.mistakes)
        .filter((m): m is MistakeEntry => !!m && m.dueAt <= now)
        .sort((a, b) => a.dueAt - b.dueAt),
    dailyReviewItems(s, now, limit) {
      const due = this.dueMistakes(s, now).map((m) => m.itemId);
      const rest = (Object.keys(s.items) as (keyof typeof s.items)[])
        .filter((k) => !due.includes(k))
        .sort((a, b) => (s.items[a]?.mastery ?? 0) - (s.items[b]?.mastery ?? 0));
      return [...due, ...rest].slice(0, limit);
    },
    isDailyReviewDone: (s, now) => s.daily[dateKey(now)]?.reviewDone ?? false,
    learnedItems(s, content) {
      const out = new Set(Object.keys(s.items) as (keyof typeof s.items)[]);
      for (const l of content.lessonsInOrder()) if (s.lessons[l.id]?.viewedAt != null) l.newSigns.forEach((id) => out.add(signItem(id)));
      return [...out].filter((x) => parseItemId(x).id);
    },
  },
};
