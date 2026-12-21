/**
 * A11 流利聊天的畫面輔助（S3 第 2 波）：給 S2 的 /speed-ladder、/dialogue 頁用的純函式。
 * 契約的 RouteLogicModule 只有 nextLadderSpeed 和狀態機；畫面還需要「練哪些句子」「這段對話能不能開」「進度條」，
 * 這些放在這裡（從 '@/routes-logic' 匯出），不動 contracts。
 */
import type { ContentRepository, Dialogue, SentenceId } from '@/contracts/content';
import type { Speed } from '@/contracts/player';
import type { ProgressSnapshot } from '@/contracts/progress';
import type { DialogueState } from '@/contracts/routes';
import { SPEED_LADDER } from '@/contracts/routes';
import { isLessonCompleted } from '@/store/queries';

/* ---------- 速度階梯 ---------- */

/** 某句下一階要練的速度；全部過了 = null（跟 RouteLogicModule.nextLadderSpeed 同一條規則） */
export function nextSpeedFor(reached: Speed | undefined): Speed | null {
  const i = reached ? SPEED_LADDER.indexOf(reached) : -1;
  return SPEED_LADDER[i + 1] ?? null;
}

export interface LadderEntry {
  sentenceId: SentenceId;
  zh: string;
  /** 已經過的最高一階；還沒練過 = null */
  reached: Speed | null;
  /** 下一階要練的速度；全部過了 = null */
  next: Speed | null;
  /** 0–1，已過幾階 */
  ratio: number;
}

/**
 * 速度階梯要練的句子：學過的課（打開過或考過、或已過階梯）裡、每個詞都有動作的句子。
 * 排序：還有下一階的在前（已練階數少的先）、全部過了的放最後；同階照課的順序。
 */
export function ladderEntries(s: ProgressSnapshot, content: ContentRepository): LadderEntry[] {
  const out: LadderEntry[] = [];
  const seen = new Set<SentenceId>();
  for (const l of content.lessonsInOrder()) {
    const r = s.lessons[l.id];
    const opened = r?.viewedAt != null || (r?.attempts ?? 0) > 0;
    for (const id of l.sentences) {
      if (seen.has(id)) continue;
      const sen = content.getSentence(id);
      if (!sen || !(opened || s.speedLadder[id])) continue;
      // 沒有動作的句子播不出來，不放進階梯
      if (!sen.gloss.every((g) => !!content.getSign(g)?.motion)) continue;
      seen.add(id);
      const reached = s.speedLadder[id] ?? null;
      const next = nextSpeedFor(reached ?? undefined);
      out.push({ sentenceId: id, zh: sen.zh, reached, next, ratio: (reached ? SPEED_LADDER.indexOf(reached) + 1 : 0) / SPEED_LADDER.length });
    }
  }
  const stage = (e: LadderEntry) => (e.next === null ? SPEED_LADDER.length : SPEED_LADDER.indexOf(e.next));
  return out.map((e, i) => ({ e, i })).sort((a, b) => stage(a.e) - stage(b.e) || a.i - b.i).map((x) => x.e);
}

/**
 * 在這一階答完之後該記什麼：答對且就是「下一階」才往上記（回傳要記的速度）；
 * 答錯、重練已過的階、或跳階都不記（null）。`nextAfter` 是記完之後的下一階（全部過了 = null）。
 */
export function ladderOutcome(
  s: ProgressSnapshot,
  sentenceId: SentenceId,
  practicedSpeed: Speed,
  correct: boolean,
): { record: Speed | null; nextAfter: Speed | null } {
  const current = nextSpeedFor(s.speedLadder[sentenceId]);
  if (!correct || current !== practicedSpeed) return { record: null, nextAfter: current };
  return { record: practicedSpeed, nextAfter: nextSpeedFor(practicedSpeed) };
}

/* ---------- 對話模擬 ---------- */

export type DialogueLock = 'unit-not-done' | 'missing-sentence' | 'no-motion';

export interface DialogueAvailability {
  completed: boolean;
  /** 這段對話的單元（含）以前的課都完成了嗎 */
  unlocked: boolean;
  /** 句子都找得到、每個詞都有動作（播得出來） */
  playable: boolean;
  /** 不能開的原因（可以開 = null）；missing/no-motion 優先於還沒上完 */
  lock: DialogueLock | null;
  /** 給畫面直接顯示的原因 */
  reason: string | null;
}

/** 這段對話現在能不能練。「單元」要求 dialogue.unit 那個單元的每一課都完成（含單元考） */
export function dialogueAvailability(s: ProgressSnapshot, d: Dialogue, content: ContentRepository): DialogueAvailability {
  const completed = s.dialogues[d.id]?.completedAt != null;
  const lessons = content.lessonsInOrder().filter((l) => l.unit === d.unit);
  const unlocked = lessons.length > 0 && lessons.every((l) => isLessonCompleted(s, l));
  let lock: DialogueLock | null = null;
  const sentences = d.turns.map((t) => content.getSentence(t.sentenceId));
  if (sentences.some((x) => !x)) lock = 'missing-sentence';
  else if (sentences.some((x) => x?.gloss.some((g) => !content.getSign(g)?.motion))) lock = 'no-motion';
  const playable = lock === null;
  if (!lock && !unlocked) lock = 'unit-not-done';
  const reason =
    lock === 'missing-sentence' ? '句子資料不完整' : lock === 'no-motion' ? '動作製作中' : lock === 'unit-not-done' ? `先完成單元 ${d.unit}` : null;
  return { completed, unlocked, playable, lock, reason };
}

export interface DialogueProgress {
  /** 第幾輪（1 起算；done = 總輪數） */
  turn: number;
  turns: number;
  /** 我這方已完成幾輪／共幾輪 */
  myDone: number;
  myTotal: number;
}

export function dialogueProgress(st: DialogueState, d: Dialogue): DialogueProgress {
  const turns = d.turns.length;
  return {
    turn: Math.min(st.turnIndex + 1, turns),
    turns,
    myDone: st.ratings.length,
    myTotal: d.turns.filter((t) => t.speaker === 'me').length,
  };
}

export interface DialogueSummary {
  good: number;
  unsure: number;
  wrong: number;
  total: number;
  passed: boolean;
  /** 沒通過時，建議回頭練的句子（自評不是 good 的那幾輪） */
  retrySentenceIds: SentenceId[];
}

/** 完成後的成績。ratings 照「我」那幾輪的順序對應 */
export function dialogueSummary(st: DialogueState, d: Dialogue): DialogueSummary {
  const mine = d.turns.filter((t) => t.speaker === 'me');
  const count = (r: string) => st.ratings.filter((x) => x === r).length;
  const done = st.phase === 'done';
  return {
    good: count('good'),
    unsure: count('unsure'),
    wrong: count('wrong'),
    total: mine.length,
    passed: done && st.ratings.every((r) => r === 'good'),
    retrySentenceIds: mine.filter((_, i) => st.ratings[i] !== undefined && st.ratings[i] !== 'good').map((t) => t.sentenceId),
  };
}
