/**
 * 流利聊天路線（GOAL A11）：速度階梯、對話模擬。
 * 邏輯一律用 AppServices.routes（S3）：nextLadderSpeed、dialogue 狀態機；寫進度用 progress（S3）。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useProgress, useServices } from '@/app/services';
import { tokens } from '@/design/tokens';
import type { Dialogue, Sentence, SentenceId, Sign } from '@/contracts/content';
import { paths } from '@/contracts/paths';
import { SPEED_LABELS } from '@/contracts/player';
import type { PlaybackItem, Speed } from '@/contracts/player';
import type { SelfRating } from '@/contracts/quiz';
import { SPEED_LADDER } from '@/contracts/routes';
import type { DialogueState } from '@/contracts/routes';
import { shuffle } from '@/contracts/runtime';
import { Button, ButtonLink, Muted, SectionTitle, UnreviewedBadge } from '@/components/basics';
import { Icon } from '@/components/Icon';
import { Card, FocusPage, NavPage, Notice, PageTitle } from '@/components/layout';
import { Stage, usePlayback } from '@/components/player';
import { routeLessonIds } from './util';

/** 句子 → 播放項目（詞照 gloss 順序查內容） */
function toPlayback(services: ReturnType<typeof useServices>, sentence: Sentence): PlaybackItem {
  const signs = sentence.gloss.map((id) => services.content.getSign(id)).filter((s): s is Sign => !!s);
  return { kind: 'sentence', sentence, signs };
}

const RATINGS: { value: SelfRating; label: string }[] = [
  { value: 'good', label: '比對了' },
  { value: 'unsure', label: '不太確定' },
  { value: 'wrong', label: '比錯了' },
];

/* ================================================================
 * 速度階梯 /speed-ladder
 * ================================================================ */

/** 路線裡已完成的課的句子（練階梯的範圍） */
function useLadderSentences(): Sentence[] {
  const services = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const { content, progressQueries: q } = services;
  return useMemo(() => {
    const seen = new Set<SentenceId>();
    const out: Sentence[] = [];
    for (const id of routeLessonIds(services, snapshot)) {
      if (q.lessonAccess(snapshot, content, id).status !== 'completed') continue;
      for (const sid of content.getLesson(id)?.sentences ?? []) {
        const s = content.getSentence(sid);
        if (s && !seen.has(sid)) {
          seen.add(sid);
          out.push(s);
        }
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.lessons, snapshot.goal, content]);
}

/** 一回練幾句（句子很多時不要一次練完） */
const LADDER_ROUND = 10;

export function SpeedLadderPage() {
  const { routes } = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const sentences = useLadderSentences();
  // 練習中＝「按開始時的那一筆瀏覽紀錄」。按上方「離開練習」（連到同一個網址）會換一筆紀錄，
  // 就自動回到清單；只用 true/false 的話網址沒變、元件沒重掛，會一直停在練習畫面（S6 合併 2 修）
  const location = useLocation();
  const [practiceKey, setPracticeKey] = useState<string | null>(null);
  const practicing = practiceKey === location.key;
  const setPracticing = (on: boolean) => setPracticeKey(on ? location.key : null);
  const pending = sentences.filter((s) => routes.nextLadderSpeed(snapshot, s.id) !== null);
  const shown = pending.slice(0, LADDER_ROUND);

  if (practicing) return <LadderPractice sentences={sentences} onExit={() => setPracticing(false)} />;

  return (
    <NavPage>
      <PageTitle>速度階梯</PageTitle>
      <Muted>同一句從慢到自然，每一階看懂了才往上，最後是真人聊天的速度。</Muted>
      <ol aria-label="階梯" style={{ display: 'flex', gap: tokens.space.sm, listStyle: 'none', padding: 0, flexWrap: 'wrap', alignItems: 'center' }}>
        {SPEED_LADDER.map((sp, i) => (
          <li key={sp} style={{ display: 'flex', alignItems: 'center', gap: tokens.space.sm }}>
            {i > 0 && <Icon name="forward" size={tokens.icon.sm} />}
            <span className="tsl-btn" style={{ cursor: 'default' }}>
              {i + 1}　{SPEED_LABELS[sp]}
            </span>
          </li>
        ))}
      </ol>

      {sentences.length === 0 ? (
        <Notice>上完有句子的課之後，這裡才會有句子可以練。先回去上課。</Notice>
      ) : (
        <ul data-testid="ladder-list" style={{ listStyle: 'none', padding: 0, borderTop: `1px solid ${tokens.color.line}` }}>
          {shown.map((s) => {
            const next = routes.nextLadderSpeed(snapshot, s.id);
            const reached = SPEED_LADDER.indexOf(snapshot.speedLadder[s.id] ?? ('' as Speed));
            return (
              <li key={s.id} className="tsl-maprow" data-sentence={s.id} data-next={next ?? 'done'}>
                <span style={{ flex: 1 }}>
                  {s.zh} {!s.reviewed && <UnreviewedBadge title="詞序還沒有人審過，請對照出處" />}
                </span>
                <span style={{ display: 'flex', gap: tokens.space.xs, alignItems: 'center', color: tokens.color.muted, fontSize: tokens.font.size.small }}>
                  {SPEED_LADDER.map((sp, i) => (
                    <span key={sp} style={{ color: i <= reached ? tokens.color.accent : tokens.color.muted }}>
                      {i <= reached ? <Icon name="check" size={tokens.icon.sm} label={`${SPEED_LABELS[sp]}過了`} /> : <span>{SPEED_LABELS[sp]}</span>}
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {sentences.length > 0 && (
        <Muted small>
          學過的句子共 {sentences.length} 句，{sentences.length - pending.length} 句已經練到自然速度。一回練 {LADDER_ROUND} 句。
        </Muted>
      )}
      <div>
        {sentences.length === 0 ? (
          <ButtonLink to={paths.home()} variant="primary">
            回課程
          </ButtonLink>
        ) : (
          <Button variant="primary" disabled={pending.length === 0} onClick={() => setPracticing(true)}>
            {pending.length > 0 ? `開始練習（${shown.length} 句）` : '每一句都練到自然速度了'}
          </Button>
        )}
      </div>
    </NavPage>
  );
}

function LadderPractice({ sentences, onExit }: { sentences: Sentence[]; onExit: () => void }) {
  const services = useServices();
  const { routes } = services;
  const snapshot = useProgress((s) => s.snapshot);
  const [handled, setHandled] = useState<SentenceId[]>([]);
  const queue = useMemo(
    () =>
      sentences
        .filter((s) => routes.nextLadderSpeed(snapshot, s.id) !== null)
        .slice(0, LADDER_ROUND)
        .map((s) => s.id),
    // 只在開始時決定這回要練哪些
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const currentId = queue.find((id) => !handled.includes(id));
  const sentence = sentences.find((s) => s.id === currentId);
  const speed = sentence ? (routes.nextLadderSpeed(snapshot, sentence.id) ?? 'natural') : null;
  const done = !sentence || !speed;

  return (
    <FocusPage
      back={paths.speedLadder()}
      backLabel="離開練習"
      backIcon="close"
      progress={queue.length ? handled.length / queue.length : 1}
      progressText={done ? '練完了' : `第 ${handled.length + 1} 句，共 ${queue.length} 句`}
      width={tokens.layout.narrowWidth}
    >
      {done ? (
        <>
          <PageTitle>這一輪練完了</PageTitle>
          <Muted>過了的階梯會記下來，沒過的下次再練。</Muted>
          <div>
            <Button variant="primary" onClick={onExit}>
              回速度階梯
            </Button>
          </div>
        </>
      ) : (
        <LadderQuestion
          key={sentence.id}
          sentence={sentence}
          speed={speed}
          others={sentences.filter((s) => s.id !== sentence.id)}
          onNext={() => setHandled((h) => [...h, sentence.id])}
        />
      )}
    </FocusPage>
  );
}

function LadderQuestion({
  sentence,
  speed: startSpeed,
  others,
  onNext,
}: {
  sentence: Sentence;
  speed: Speed;
  others: Sentence[];
  onNext: () => void;
}) {
  const services = useServices();
  // 這題問的速度在開始時定下來；答對記錄後下一階不能讓這題重來
  const [speed] = useState<Speed>(startSpeed);
  const recordSpeedLadder = useProgress((s) => s.recordSpeedLadder);
  const playback = usePlayback(true);
  const item = useMemo(() => toPlayback(services, sentence), [services, sentence]);
  // 選項：正確的意思＋最多 3 個別句的意思；別句不夠就改成自評
  const options = useMemo(() => {
    const rng = services.createRng();
    const wrong = shuffle(rng, others).slice(0, 3);
    return wrong.length === 0 ? [] : shuffle(rng, [sentence, ...wrong]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentence.id]);
  const [result, setResult] = useState<'good' | 'wrong' | null>(null);
  const [picked, setPicked] = useState<SentenceId | null>(null);

  const finish = (ok: boolean) => {
    setResult(ok ? 'good' : 'wrong');
    if (ok) recordSpeedLadder(sentence.id, speed);
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, flexWrap: 'wrap' }}>
        <span className="tsl-btn" style={{ cursor: 'default' }} data-testid="ladder-speed">
          <Icon name="speed" />
          {SPEED_LABELS[speed]}
        </span>
        <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>
          {SPEED_LADDER.indexOf(speed) + 1} / {SPEED_LADDER.length} 階
        </span>
      </div>
      <PageTitle>這句在說什麼？</PageTitle>
      <Stage item={item} playback={playback} loop={false} speed={speed} views={['front']} showMineCaption={false} aspect={tokens.stage.quizAspect} label="對方" />
      <div>
        <Button icon="replay" onClick={playback.replay}>
          重播
        </Button>
      </div>

      {options.length > 0 ? (
        <div role="radiogroup" aria-label="選意思" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.sm }}>
          {options.map((o) => {
            const isAnswer = o.id === sentence.id;
            const cls = !result ? '' : isAnswer ? 'tsl-choice--correct' : picked === o.id ? 'tsl-choice--wrong' : 'tsl-choice--dim';
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={picked === o.id}
                className={`tsl-choice ${cls}`}
                disabled={!!result}
                onClick={() => {
                  setPicked(o.id);
                  finish(isAnswer);
                }}
              >
                <span>{o.zh}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div role="radiogroup" aria-label="自評" style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
          <Button disabled={!!result} onClick={() => finish(true)}>
            看懂了
          </Button>
          <Button disabled={!!result} onClick={() => finish(false)}>
            沒看懂
          </Button>
        </div>
      )}

      {result && (
        <Card gap={tokens.space.sm}>
          <div role="status" style={{ display: 'flex', alignItems: 'center', gap: tokens.space.sm, color: result === 'good' ? tokens.color.accent : tokens.color.dangerInk }}>
            <Icon name={result === 'good' ? 'check' : 'info'} />
            <SectionTitle>{result === 'good' ? `${SPEED_LABELS[speed]}過了` : '差一點'}</SectionTitle>
          </div>
          <p>「{sentence.zh}」</p>
          {result === 'wrong' && <Muted small>這一階下次再練。</Muted>}
        </Card>
      )}
      {result && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="primary" onClick={onNext} autoFocus>
            下一句
          </Button>
        </div>
      )}
    </>
  );
}

/* ================================================================
 * 對話模擬 /dialogue、/dialogue/:id
 * ================================================================ */

export function DialoguePage() {
  const { dialogueId } = useParams();
  return dialogueId ? <DialogueRun dialogueId={dialogueId} /> : <DialogueList />;
}

function DialogueList() {
  const { content, progressQueries: q } = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const dialogues = content.bundle.dialogues;
  return (
    <NavPage>
      <PageTitle>對話練習</PageTitle>
      <Muted>對方比一句，你看中文提示自己比一句。整段比完，每一輪都自評「比對了」才算過。</Muted>
      {dialogues.length === 0 ? (
        <Notice>還沒有對話可以練。</Notice>
      ) : (
        <ul data-testid="dialogue-list" style={{ listStyle: 'none', padding: 0, borderTop: `1px solid ${tokens.color.line}` }}>
          {dialogues.map((d) => {
            const rec = snapshot.dialogues[d.id];
            const unlocked = q.unitStatus(snapshot, content, d.unit) === 'completed' || !!rec;
            const inner = (
              <>
                <span style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingBlock: tokens.space.sm }}>
                  <strong>
                    {d.title} {!d.reviewed && <UnreviewedBadge title="對話還沒有人審過，請對照出處" />}
                  </strong>
                  <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>{d.situation}</span>
                </span>
                <span style={{ color: rec?.completedAt ? tokens.color.accent : tokens.color.muted, fontSize: tokens.font.size.small }}>
                  {rec?.completedAt ? '過了' : unlocked ? (rec ? `練過 ${rec.attempts} 次` : '可以練') : `單元 ${d.unit} 完成後開放`}
                </span>
              </>
            );
            return (
              <li key={d.id} data-dialogue={d.id} data-open={unlocked}>
                {unlocked ? (
                  <ButtonLinkRow to={paths.dialogue(d.id)}>{inner}</ButtonLinkRow>
                ) : (
                  <div className="tsl-maprow" aria-disabled="true" style={{ color: tokens.color.muted }}>
                    <Icon name="lock" size={tokens.icon.sm} />
                    {inner}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </NavPage>
  );
}

function ButtonLinkRow({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="tsl-maprow" to={to}>
      {children}
    </Link>
  );
}

function DialogueRun({ dialogueId }: { dialogueId: string }) {
  const { content } = useServices();
  const dialogue = content.getDialogue(dialogueId);
  if (!dialogue) {
    return (
      <FocusPage back={paths.dialogue()} backLabel="回對話列表" backIcon="close" width={tokens.layout.narrowWidth}>
        <PageTitle>找不到這段對話</PageTitle>
        <div>
          <ButtonLink to={paths.dialogue()} variant="primary">
            回對話列表
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }
  return <DialogueSession dialogue={dialogue} />;
}

function DialogueSession({ dialogue }: { dialogue: Dialogue }) {
  const services = useServices();
  const { routes, content, progressQueries: q } = services;
  const snapshot = useProgress((s) => s.snapshot);
  const recordDialogue = useProgress((s) => s.recordDialogue);
  const machine = routes.dialogue;
  const [round, setRound] = useState(0);
  const [state, setState] = useState<DialogueState>(() => machine.start(dialogue));
  const recorded = useRef(false);

  const sentence = state.sentenceId ? content.getSentence(state.sentenceId) : undefined;
  const turn = dialogue.turns[state.turnIndex];
  const total = dialogue.turns.length;
  const done = state.phase === 'done';
  const passed = done && machine.isPassed(state);
  const unitReady = q.unitStatus(snapshot, content, dialogue.unit) === 'completed';

  // 整段結束：記一次紀錄
  useEffect(() => {
    if (done && !recorded.current) {
      recorded.current = true;
      recordDialogue(dialogue.id, passed);
    }
  }, [done, passed, dialogue.id, recordDialogue]);

  const restart = () => {
    recorded.current = false;
    setState(machine.start(dialogue));
    setRound((r) => r + 1);
  };
  const rate = (r: SelfRating) => setState(machine.rate(state, dialogue, r));

  const back = { back: paths.dialogue(), backLabel: '離開對話', backIcon: 'close' as const };

  if (done) {
    const good = state.ratings.filter((r) => r === 'good').length;
    return (
      <FocusPage {...back} progress={1} progressText="比完了" width={tokens.layout.narrowWidth}>
        <PageTitle>{passed ? '這段對話過了' : '再練一次會更順'}</PageTitle>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, color: passed ? tokens.color.accent : tokens.color.dangerInk }}>
            <Icon name={passed ? 'check' : 'replay'} size={tokens.icon.lg} />
            <SectionTitle>
              你的 {state.ratings.length} 輪裡，{good} 輪比對了
            </SectionTitle>
          </div>
          <p>{dialogue.title}：{dialogue.situation}</p>
          {!passed && <Muted small>每一輪都自評「比對了」才算過。</Muted>}
        </Card>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.space.md, flexWrap: 'wrap' }}>
          <ButtonLink to={paths.dialogue()} variant="quiet">
            回對話列表
          </ButtonLink>
          {passed ? (
            <ButtonLink to={paths.dialogue()} variant="primary">
              完成
            </ButtonLink>
          ) : (
            <Button variant="primary" icon="replay" onClick={restart}>
              再練一次
            </Button>
          )}
        </div>
      </FocusPage>
    );
  }

  const partner = state.phase === 'partner';
  const prompt = state.phase === 'me-prompt';
  return (
    <FocusPage {...back} progress={state.turnIndex / total} progressText={`第 ${state.turnIndex + 1} 輪，共 ${total} 輪`} width={tokens.layout.narrowWidth}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.xs }}>
        <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>
          {dialogue.title}：{dialogue.situation}
        </span>
        <PageTitle>{partner ? '對方比了什麼？' : prompt ? '輪到你，用手語回答' : '跟答案比一比'}</PageTitle>
      </div>
      {!unitReady && <Notice>單元 {dialogue.unit} 還沒完成，有些詞可能還沒學過。</Notice>}
      {sentence && !sentence.reviewed && (
        <div>
          <UnreviewedBadge title="這句的詞序還沒有人審過，請對照出處" />
        </div>
      )}

      {sentence && (
        <TurnBody
          key={`${round}-${state.turnIndex}-${state.phase}`}
          sentence={sentence}
          phase={state.phase}
          hint={turn?.hint}
          onAdvance={() => setState(machine.advance(state, dialogue))}
          onRate={rate}
        />
      )}
    </FocusPage>
  );
}

/** 一輪的內容。每輪（換 key）重新掛上，播放和「看中文」都從頭開始 */
function TurnBody({
  sentence,
  phase,
  hint,
  onAdvance,
  onRate,
}: {
  sentence: Sentence;
  phase: DialogueState['phase'];
  hint?: string;
  onAdvance: () => void;
  onRate: (r: SelfRating) => void;
}) {
  const services = useServices();
  const playback = usePlayback(true);
  const [showZh, setShowZh] = useState(false);
  const item = useMemo(() => toPlayback(services, sentence), [services, sentence]);
  const partner = phase === 'partner';
  const prompt = phase === 'me-prompt';
  const reveal = phase === 'me-reveal';
  return (
    <>
      {partner && (
        <>
          <Stage item={item} playback={playback} loop={false} views={['front']} showMineCaption={false} aspect={tokens.stage.quizAspect} label="對方" />
          <div style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
            <Button icon="replay" onClick={playback.replay}>
              重播
            </Button>
            <Button icon="eye" onClick={() => setShowZh(true)} disabled={showZh}>
              看中文
            </Button>
          </div>
          {showZh && <Notice>{sentence.zh}</Notice>}
        </>
      )}

      {prompt && (
        <Card>
          <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>請比出這句</span>
          <p style={{ fontSize: tokens.font.size.hero, fontWeight: tokens.font.weight.bold }}>{sentence.zh}</p>
          {hint && <Muted>{hint}</Muted>}
        </Card>
      )}

      {reveal && (
        <>
          <Stage item={item} playback={playback} loop={false} showMineCaption={false} aspect={tokens.stage.quizAspect} label="答案" />
          <div>
            <Button icon="replay" onClick={playback.replay}>
              重播
            </Button>
          </div>
          <Muted>「{sentence.zh}」。跟答案比，你比得：</Muted>
        </>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.space.sm, flexWrap: 'wrap' }}>
        {partner && (
          <Button variant="primary" onClick={onAdvance} autoFocus>
            看懂了
          </Button>
        )}
        {prompt && (
          <Button variant="primary" onClick={onAdvance} autoFocus>
            比好了
          </Button>
        )}
        {reveal &&
          RATINGS.map((r) => (
            <Button key={r.value} variant={r.value === 'good' ? 'primary' : 'secondary'} onClick={() => onRate(r.value)}>
              {r.label}
            </Button>
          ))}
      </div>
    </>
  );
}
