/**
 * 7 種題型（＋檢定的學科、術科）的作答元件（GOAL A7）。
 * 只照 src/contracts/quiz.ts 的 Question 型別畫；改題用 AppServices.quiz.grade（由外層 QuizRunner 呼叫）。
 * 外層負責「下一題」主要按鈕；這裡在作答前只放作答需要的按鈕（排順序的「確定」、自己比的「看答案」）。
 */
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { tokens } from '@/design/tokens';
import { useServices } from '@/app/services';
import type {
  Answer,
  AnimationRef,
  FingerspellQuestion,
  GradeResult,
  HandshapeNameQuestion,
  NameHandshapeQuestion,
  OrderQuestion,
  PracticalQuestion,
  ProduceQuestion,
  Question,
  SelfRating,
} from '@/contracts/quiz';
import type { Speed, ViewId } from '@/contracts/player';
import type { SignId } from '@/contracts/content';
import { Button, Muted, ProgressBar } from './basics';
import { Icon } from './Icon';
import { Stage, resolveAnimation, usePlayback, usePlayerSettings } from './player';

export interface Answered {
  answer: Answer;
  result: GradeResult;
}

export interface QuestionViewProps {
  question: Question;
  answered: Answered | null;
  onAnswer: (a: Answer) => void;
}

/* ---------- 共用：題目動畫 ---------- */

const NO_LOOP_VIEWS: ViewId[] = ['front'];

/** 題目的動畫：只用對方視角、播完不重播，旁邊有「重播」「慢速重播」 */
function QuestionStage({
  animation,
  views = NO_LOOP_VIEWS,
  label,
  progress,
}: {
  animation: AnimationRef;
  views?: ViewId[];
  label?: string;
  /** 舞台下方的額外內容（指拼題的進度），收得到播放狀態 */
  progress?: (playback: ReturnType<typeof usePlayback>) => ReactNode;
}) {
  const { content } = useServices();
  const settings = usePlayerSettings();
  const playback = usePlayback(true);
  const [slow, setSlow] = useState(false);
  const item = useMemo(() => resolveAnimation(content, animation), [content, animation]);
  const speed: Speed = slow ? 'very-slow' : settings.speed;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.sm }}>
      <Stage item={item} views={views} playback={playback} loop={false} label={label} speed={speed} showMineCaption={false} aspect={tokens.stage.quizAspect} />
      {progress?.(playback)}
      <div style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
        <Button
          icon="replay"
          onClick={() => {
            setSlow(false);
            playback.replay();
          }}
        >
          重播
        </Button>
        <Button
          icon="speed"
          onClick={() => {
            setSlow(true);
            playback.replay();
          }}
        >
          慢速重播
        </Button>
      </div>
    </div>
  );
}

/* ---------- 共用：文字選項 ---------- */

function choiceState(i: number, answerIndex: number, answered: Answered | null) {
  if (!answered) return { cls: '', note: '' };
  const picked = answered.answer.kind === 'choice' && answered.answer.index === i;
  if (i === answerIndex) return { cls: 'tsl-choice--correct', note: picked ? '你選的・答對' : '正確答案' };
  if (picked) return { cls: 'tsl-choice--wrong', note: '你選的・答錯' };
  return { cls: 'tsl-choice--dim', note: '' };
}

function ChoiceList({
  labels,
  answerIndex,
  answered,
  onAnswer,
  glyph,
}: {
  labels: ReactNode[];
  answerIndex: number;
  answered: Answered | null;
  onAnswer: (a: Answer) => void;
  /** 手形題：選項用大字、兩欄排 */
  glyph?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="選項"
      className={glyph ? 'tsl-choice-grid' : undefined}
      style={glyph ? undefined : { display: 'flex', flexDirection: 'column', gap: tokens.space.sm }}
    >
      {labels.map((l, i) => {
        const st = choiceState(i, answerIndex, answered);
        const picked = answered?.answer.kind === 'choice' && answered.answer.index === i;
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={picked}
            className={`tsl-choice ${st.cls}${glyph ? ' tsl-choice--glyph' : ''}`}
            disabled={!!answered}
            onClick={() => onAnswer({ kind: 'choice', index: i })}
          >
            {glyph && typeof l === 'string' && /^.+（.+）$/.test(l) ? (
              // 「ㄇㄠ（貓）」：拼的字放大，括號裡的意思縮小放下面
              <>
                <span style={{ overflowWrap: 'anywhere' }}>{l.slice(0, l.indexOf('（'))}</span>
                <span style={{ fontSize: tokens.font.size.body, color: tokens.color.muted, fontWeight: tokens.font.weight.regular }}>{l.slice(l.indexOf('（'))}</span>
              </>
            ) : (
              <span style={glyph ? { overflowWrap: 'anywhere' } : undefined}>{l}</span>
            )}
            {st.note && (
              <span
                style={{
                  fontSize: tokens.font.size.small,
                  fontWeight: tokens.font.weight.medium,
                  color: st.cls === 'tsl-choice--wrong' ? tokens.color.dangerInk : tokens.color.accent,
                  flex: 'none',
                }}
              >
                {st.note}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- 看中文選手語、找錯：幾段動畫挑一段 ---------- */

function ClipChoice({
  clips,
  answerIndex,
  answered,
  onAnswer,
}: {
  clips: AnimationRef[];
  answerIndex: number;
  answered: Answered | null;
  onAnswer: (a: Answer) => void;
}) {
  const { content } = useServices();
  const [current, setCurrent] = useState(0);
  const playback = usePlayback(true);
  const clip = clips[current];
  const item = useMemo(() => (clip ? resolveAnimation(content, clip) : null), [content, clip]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.lg }}>
      <Stage item={item} views={NO_LOOP_VIEWS} playback={playback} loop={false} label={`第 ${current + 1} 段`} showMineCaption={false} aspect={tokens.stage.quizAspect} />
      <div role="radiogroup" aria-label="選項" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.sm }}>
        {clips.map((_, i) => {
          const st = choiceState(i, answerIndex, answered);
          const picked = answered?.answer.kind === 'choice' && answered.answer.index === i;
          return (
            <div key={i} style={{ display: 'flex', gap: tokens.space.sm, alignItems: 'stretch' }}>
              <Button
                icon="play"
                on={current === i}
                aria-label={`播第 ${i + 1} 段`}
                onClick={() => {
                  setCurrent(i);
                  playback.replay();
                }}
              >
                播
              </Button>
              <button
                type="button"
                role="radio"
                aria-checked={picked}
                className={`tsl-choice ${st.cls}`}
                disabled={!!answered}
                onClick={() => onAnswer({ kind: 'choice', index: i })}
              >
                <span>選第 {i + 1} 段</span>
                {st.note && (
                  <span style={{ fontSize: tokens.font.size.small, color: st.cls === 'tsl-choice--wrong' ? tokens.color.dangerInk : tokens.color.accent }}>
                    {st.note}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 排順序 ---------- */

function OrderView({ question, answered, onAnswer }: { question: OrderQuestion; answered: Answered | null; onAnswer: (a: Answer) => void }) {
  const { content } = useServices();
  const [placed, setPlaced] = useState<number[]>([]);
  const label = (id: SignId) => question.cards.find((c) => c.signId === id)?.label ?? content.getSign(id)?.gloss ?? id;
  const order = answered?.answer.kind === 'order' ? answered.answer.order : placed.map((i) => question.cards[i]!.signId);
  const cardStyle = { minHeight: tokens.control.tab, fontSize: tokens.font.size.tab };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.lg }}>
      <QuestionStage animation={question.stimulus} />
      <div
        aria-label="你排的順序"
        style={{
          minHeight: tokens.control.choice,
          display: 'flex',
          flexWrap: 'wrap',
          gap: tokens.space.sm,
          alignItems: 'center',
          padding: tokens.space.sm,
          border: `1px dashed ${tokens.color.lineStrong}`,
          borderRadius: tokens.radius.button,
          background: tokens.color.panel,
        }}
      >
        {order.length === 0 && <span style={{ color: tokens.color.muted, padding: `0 ${tokens.space.sm}` }}>照手語的順序點下面的詞卡</span>}
        {order.map((id, k) =>
          answered ? (
            <span key={k} className="tsl-btn tsl-btn--on" style={cardStyle}>
              {label(id)}
            </span>
          ) : (
            <Button key={k} on style={cardStyle} aria-label={`拿掉「${label(id)}」`} onClick={() => setPlaced((p) => p.filter((_, j) => j !== k))}>
              {label(id)}
            </Button>
          ),
        )}
      </div>
      {!answered && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.space.sm }}>
          {question.cards.map((c, i) => (
            <Button key={i} style={cardStyle} disabled={placed.includes(i)} onClick={() => setPlaced((p) => [...p, i])}>
              {c.label}
            </Button>
          ))}
        </div>
      )}
      {answered && !answered.result.correct && (
        <p>
          正確順序：<strong>{question.answer.map(label).join('　')}</strong>
        </p>
      )}
      {!answered && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="primary" disabled={placed.length !== question.cards.length} onClick={() => onAnswer({ kind: 'order', order })}>
            確定
          </Button>
        </div>
      )}
    </div>
  );
}

/* ---------- 自己比、術科：先自己比，再看答案自評 ---------- */

const RATINGS: { value: SelfRating; label: string }[] = [
  { value: 'good', label: '比對了' },
  { value: 'unsure', label: '不太確定' },
  { value: 'wrong', label: '比錯了' },
];

const BOTH_VIEWS: ViewId[] = ['front', 'mine'];

function SelfCheckView({
  question,
  answered,
  onAnswer,
}: {
  question: ProduceQuestion | PracticalQuestion;
  answered: Answered | null;
  onAnswer: (a: Answer) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const refs = question.type === 'produce' ? [question.reference] : question.references;
  const [refIndex, setRefIndex] = useState(0);
  const ref = refs[refIndex];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.lg }}>
      <div
        style={{
          padding: `${tokens.space.xl} ${tokens.space.xl}`,
          background: tokens.color.panel,
          border: `1px solid ${tokens.color.line}`,
          borderRadius: tokens.radius.lg,
          display: 'flex',
          alignItems: 'center',
          gap: tokens.space.lg,
        }}
      >
        <Icon name="hand" size={tokens.icon.lg} />
        <span style={{ fontSize: tokens.font.size.hero, fontWeight: tokens.font.weight.bold }}>{question.target}</span>
      </div>
      {question.type === 'practical' && question.timeLimitSec && (
        <Muted small>建議在 {question.timeLimitSec} 秒內比完。</Muted>
      )}
      {question.type === 'practical' && (
        <ul style={{ paddingLeft: tokens.space.xl, color: tokens.color.muted }}>
          {question.rubric.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {!revealed ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: tokens.space.md, flexWrap: 'wrap' }}>
          <span style={{ color: tokens.color.muted }}>先自己比一次，再看答案對照。</span>
          <Button variant="primary" icon="eye" onClick={() => setRevealed(true)}>
            比好了，看答案
          </Button>
        </div>
      ) : (
        <>
          {refs.length > 1 && (
            <div style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
              {refs.map((_, i) => (
                <Button key={i} on={i === refIndex} onClick={() => setRefIndex(i)}>
                  第 {i + 1} 段
                </Button>
              ))}
            </div>
          )}
          {ref && <QuestionStage animation={ref} views={BOTH_VIEWS} label="答案" />}
          <div role="radiogroup" aria-label="自己評分" style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
            <span style={{ alignSelf: 'center', color: tokens.color.muted }}>跟答案比，你比得：</span>
            {RATINGS.map((r) => {
              const picked = answered?.answer.kind === 'self' && answered.answer.rating === r.value;
              return (
                <Button
                  key={r.value}
                  role="radio"
                  aria-checked={picked}
                  on={picked}
                  disabled={!!answered}
                  onClick={() => onAnswer({ kind: 'self', rating: r.value })}
                >
                  {r.label}
                </Button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- 基礎手勢題（第 3 波） ---------- */

/** 看手形選名稱：播手勢，選項用大字 */
function HandshapeNameView({ question, answered, onAnswer }: { question: HandshapeNameQuestion; answered: Answered | null; onAnswer: (a: Answer) => void }) {
  return (
    <>
      <QuestionStage animation={question.stimulus} />
      <ChoiceList glyph labels={question.choices.map((c) => c.label)} answerIndex={question.answerIndex} answered={answered} onAnswer={onAnswer} />
    </>
  );
}

/** 看名稱選手形：名稱放大放在題目卡，下面幾段手勢挑一段 */
function NameHandshapeView({ question, answered, onAnswer }: { question: NameHandshapeQuestion; answered: Answered | null; onAnswer: (a: Answer) => void }) {
  return (
    <>
      <div
        style={{
          padding: `${tokens.space.xl} ${tokens.space.xl}`,
          background: tokens.color.panel,
          border: `1px solid ${tokens.color.line}`,
          borderRadius: tokens.radius.lg,
          display: 'flex',
          alignItems: 'center',
          gap: tokens.space.lg,
        }}
      >
        <Icon name="hand" size={tokens.icon.lg} />
        <span style={{ color: tokens.color.muted }}>要找的手勢</span>
        <strong data-testid="name-handshape-target" style={{ fontSize: tokens.font.size.glyph, lineHeight: tokens.font.lineHeightTight }}>
          {question.target}
        </strong>
      </div>
      <ClipChoice clips={question.choices} answerIndex={question.answerIndex} answered={answered} onAnswer={onAnswer} />
    </>
  );
}

/** 指拼進度：拼了幾個字（不顯示是哪些字，不然就是答案） */
function SpellingProgress({ total, playback, done }: { total: number; playback: ReturnType<typeof usePlayback>; done: boolean }) {
  const { time, duration, ended } = playback;
  const spelled = done || ended ? total : duration > 0 ? Math.min(total, Math.floor((time / duration) * total)) : 0;
  return (
    <div data-testid="fingerspell-progress" data-spelled={spelled} data-total={total} aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.xs }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md }}>
        <span style={{ fontSize: tokens.font.size.title, fontWeight: tokens.font.weight.bold }}>
          拼了 {spelled} / {total} 個字
        </span>
      </span>
      <ProgressBar value={total > 0 ? spelled / total : 0} label="指拼進度" />
    </div>
  );
}

/** 指拼：連續播一串注音／字母，顯示拼了幾個字，選拼的是哪個詞 */
function FingerspellView({ question, answered, onAnswer }: { question: FingerspellQuestion; answered: Answered | null; onAnswer: (a: Answer) => void }) {
  return (
    <>
      <QuestionStage
        animation={question.stimulus}
        progress={(pb) => <SpellingProgress total={question.stimulus.signIds.length} playback={pb} done={!!answered} />}
      />
      <ChoiceList glyph labels={question.choices.map((c) => c.label)} answerIndex={question.answerIndex} answered={answered} onAnswer={onAnswer} />
    </>
  );
}

/* ---------- 入口 ---------- */

export function QuestionView({ question: q, answered, onAnswer }: QuestionViewProps) {
  switch (q.type) {
    case 'handshape-name':
      return <HandshapeNameView question={q} answered={answered} onAnswer={onAnswer} />;
    case 'fingerspell':
      return <FingerspellView question={q} answered={answered} onAnswer={onAnswer} />;
    case 'name-handshape':
      return <NameHandshapeView question={q} answered={answered} onAnswer={onAnswer} />;
    case 'recognize':
    case 'direction':
    case 'sentence':
      return (
        <>
          <QuestionStage animation={q.stimulus} />
          <ChoiceList labels={q.choices.map((c) => c.label)} answerIndex={q.answerIndex} answered={answered} onAnswer={onAnswer} />
        </>
      );
    case 'written':
      return <ChoiceList labels={q.choices.map((c) => c.label)} answerIndex={q.answerIndex} answered={answered} onAnswer={onAnswer} />;
    case 'pick-sign':
      return (
        <>
          <p style={{ fontSize: tokens.font.size.title }}>
            要找的是「<strong>{q.target}</strong>」
          </p>
          <ClipChoice clips={q.choices} answerIndex={q.answerIndex} answered={answered} onAnswer={onAnswer} />
        </>
      );
    case 'spot-error':
      return <ClipChoice clips={q.choices} answerIndex={q.answerIndex} answered={answered} onAnswer={onAnswer} />;
    case 'order':
      return <OrderView question={q} answered={answered} onAnswer={onAnswer} />;
    case 'produce':
    case 'practical':
      return <SelfCheckView question={q} answered={answered} onAnswer={onAnswer} />;
  }
}
