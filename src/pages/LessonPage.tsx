/**
 * 上課頁（GOAL A3）。完全照 docs/dev-plan.md「上課頁結構」由上到下 8 個區塊：
 * 1 頂部：返回、課名、「步驟 2 / 3 照著比」進度條
 * 2 詞的切換按鈕
 * 3 兩個視角（S1 的 SignPlayerView；手機上下排）
 * 4 播放列：播放／暫停、進度條、速度
 * 5 慣用手切換
 * 6 左欄「怎麼比」（五要素＋出處），右欄「怎麼分」
 * 7 主要按鈕「我比好了，去小考」（還有沒看的詞時是「下一個詞」）
 * 8 最底一行小字：原型說明、辭典連結、角色授權（FocusPage 的頁尾）
 */
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useProgress, useServices } from '@/app/services';
import { tokens } from '@/design/tokens';
import { spellText } from '@/contracts/content';
import type { Lesson, Sentence, Sign } from '@/contracts/content';
import { paths } from '@/contracts/paths';
import type { PlaybackItem } from '@/contracts/player';
import { Button, ButtonLink, CollapsedNotes, Muted, SectionTitle, SourceLink, UnreviewedBadge } from '@/components/basics';
import { HandednessToggle, PlaybackBar, WordTabs } from '@/components/controls';
import { FocusPage, Notice } from '@/components/layout';
import { HandshapeGrid, SpellingList, isBasicSign } from '@/components/handshapes';
import { Stage, resolveAnimation, usePlayback, usePlayerSettings } from '@/components/player';
import { KnowledgeLesson } from './KnowledgePage';
import { lessonLabel, nextLesson } from './util';

type Entry = { key: string; kind: 'sign'; sign: Sign } | { key: string; kind: 'sentence'; sentence: Sentence; signs: Sign[] };

export function LessonPage() {
  const { lessonId = '' } = useParams();
  const { content } = useServices();
  const lesson = content.getLesson(lessonId);
  if (!lesson) {
    return (
      <FocusPage back={paths.home()} backLabel="回首頁" title="找不到這一課">
        <SectionTitle>找不到這一課</SectionTitle>
        <div>
          <ButtonLink to={paths.home()} variant="primary">
            回首頁
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }
  if (lesson.kind === 'unit-exam') return <Navigate to={paths.unitExam(lesson.unit)} replace />;
  if (lesson.kind === 'knowledge') return <KnowledgeLesson key={lesson.id} lesson={lesson} />;
  return <LessonView key={lesson.id} lesson={lesson} />;
}

function LessonView({ lesson }: { lesson: Lesson }) {
  const { content, progressQueries } = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const markViewed = useProgress((s) => s.markLessonViewed);
  const access = progressQueries.lessonAccess(snapshot, content, lesson.id);
  const nav = useNavigate();

  const entries = useMemo<Entry[]>(() => {
    const signIds = lesson.newSigns.length > 0 ? lesson.newSigns : (lesson.demoSigns ?? []);
    const signs = signIds.map((id) => content.getSign(id)).filter((s): s is Sign => !!s);
    const sentences = lesson.sentences
      .map((id) => content.getSentence(id))
      .filter((s): s is Sentence => !!s)
      // 單詞句（只有一個詞、而且那個詞已經在上面）和單詞的動作一模一樣，學習畫面不重複列出；小考照舊用得到
      .filter((s) => !(s.gloss.length === 1 && signs.some((x) => x.id === s.gloss[0])))
      .map((s) => ({
        key: `s:${s.id}`,
        kind: 'sentence' as const,
        sentence: s,
        signs: s.gloss.map((g) => content.getSign(g)).filter((x): x is Sign => !!x),
      }));
    return [...signs.map((s) => ({ key: `w:${s.id}`, kind: 'sign' as const, sign: s })), ...sentences];
  }, [content, lesson]);

  const [currentKey, setCurrentKey] = useState(entries[0]?.key ?? '');
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set(entries[0] ? [entries[0].key] : []));
  const [compareId, setCompareId] = useState<string | null>(null);
  // 指拼練習：目前在播的練習詞（基礎手勢課）
  const [spelling, setSpelling] = useState<string | null>(null);
  const playback = usePlayback(true);
  const settings = usePlayerSettings();

  useEffect(() => {
    if (access.canView) markViewed(lesson.id);
  }, [access.canView, lesson.id, markViewed]);

  const index = Math.max(0, entries.findIndex((e) => e.key === currentKey));
  const entry = entries[index];
  const compareSign = compareId ? content.getSign(compareId) : undefined;

  // 基礎手勢課（注音、字母、數字、六十基本手勢）：用手形表版面
  const signEntries = entries.filter((e): e is Extract<Entry, { kind: 'sign' }> => e.kind === 'sign');
  const basicsMode = signEntries.length > 0 && signEntries.every((e) => isBasicSign(e.sign));
  const sentenceEntries = entries.filter((e) => e.kind === 'sentence');
  const spellPool = useMemo(
    () => [...content.signsLearnedThrough(lesson.id)].map((id) => content.getSign(id)).filter((x): x is Sign => !!x),
    [content, lesson.id],
  );
  const spellIds = (text: string) => spellText(text, spellPool);

  const item = useMemo<PlaybackItem | null>(() => {
    if (spelling) {
      const ids = spellText(spelling, spellPool);
      if (ids) return resolveAnimation(content, { kind: 'spelling', signIds: ids, text: spelling });
    }
    if (compareSign) return { kind: 'sign', sign: compareSign };
    if (!entry) return null;
    return entry.kind === 'sign' ? { kind: 'sign', sign: entry.sign } : { kind: 'sentence', sentence: entry.sentence, signs: entry.signs };
  }, [entry, compareSign, spelling, spellPool, content]);

  const go = (key: string) => {
    setCurrentKey(key);
    setVisited((v) => new Set([...v, key]));
    setCompareId(null);
    setSpelling(null);
    playback.reset(true);
  };
  const playSpelling = (text: string) => {
    setSpelling(text);
    setCompareId(null);
    playback.reset(true);
  };

  if (!access.canView) {
    return (
      <FocusPage back={paths.home()} backLabel="回首頁" title={lessonLabel(lesson)}>
        <SectionTitle>這一課還鎖著</SectionTitle>
        <Muted>前面的課小考過了才會開。</Muted>
        <div>
          <ButtonLink to={paths.home()} variant="primary">
            回首頁
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }

  const allVisited = entries.every((e) => visited.has(e.key));
  const step = allVisited ? 2 : 1;
  const progress = entries.length ? (visited.size / entries.length) * (2 / 3) : 2 / 3;
  const isLast = index >= entries.length - 1;
  const nextUnvisited = entries.find((e, i) => i > index && !visited.has(e.key)) ?? entries.find((e) => !visited.has(e.key));
  const prev = index > 0 ? entries[index - 1] : undefined;
  const after = nextLesson(content, lesson.id);

  // 7：主要按鈕（每頁一個）
  let primary: { label: string; onClick: () => void };
  if (nextUnvisited || !isLast) {
    const target = !isLast ? entries[index + 1]! : nextUnvisited!;
    primary = { label: '我比好了，下一個', onClick: () => go(target.key) };
  } else if (lesson.kind === 'intro') {
    primary = { label: '看完了，去下一課', onClick: () => nav(after ? paths.lesson(after.id) : paths.home()) };
  } else if (access.canTakeQuiz) {
    primary = { label: '我比好了，去小考', onClick: () => nav(paths.lessonQuiz(lesson.id)) };
  } else {
    primary = { label: '回首頁', onClick: () => nav(paths.home()) };
  }

  return (
    <FocusPage
      back={paths.home()}
      backLabel="回首頁"
      title={lessonLabel(lesson)}
      progress={progress}
      progressText={`步驟 ${step} / 3　${step === 1 ? '看懂' : '照著比'}`}
    >
      {lesson.points && lesson.points.length > 0 && (
        <Notice>
          <ul style={{ paddingLeft: tokens.space.lg }}>
            {lesson.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Notice>
      )}

      {/* 2 詞的切換 */}
      {basicsMode ? (
        <>
          <HandshapeGrid
            signs={signEntries.map((e) => e.sign)}
            value={spelling || compareSign ? null : entry?.kind === 'sign' ? entry.sign.id : null}
            visited={new Set(signEntries.filter((e) => visited.has(e.key)).map((e) => e.sign.id))}
            onSelect={(id) => go(`w:${id}`)}
          />
          {sentenceEntries.length > 0 && (
            <WordTabs
              words={sentenceEntries.map((e) => (e.kind === 'sentence' ? { id: e.key, label: e.sentence.zh, reviewed: e.sentence.reviewed } : { id: e.key, label: '', reviewed: true }))}
              value={entry?.key ?? ''}
              onChange={go}
            />
          )}
        </>
      ) : entries.length > 0 ? (
        <WordTabs
          words={entries.map((e) =>
            e.kind === 'sign'
              ? { id: e.key, label: e.sign.gloss, reviewed: e.sign.reviewed }
              : { id: e.key, label: e.sentence.zh, reviewed: e.sentence.reviewed },
          )}
          value={entry?.key ?? ''}
          onChange={go}
        />
      ) : (
        <Muted>這一課還沒有詞。</Muted>
      )}

      {/* 3 兩個視角 */}
      <Stage item={item} playback={playback} label={spelling ?? (entry?.kind === 'sign' ? entry.sign.gloss : entry?.sentence.zh)} />
      {spelling && (
        <Notice>
          正在播指拼「{spelling}」。
          <Button variant="quiet" onClick={() => setSpelling(null)}>
            回到手形表
          </Button>
        </Notice>
      )}
      {compareSign && entry?.kind === 'sign' && (
        <Notice>
          正在播「{compareSign.gloss}」。
          <Button variant="quiet" onClick={() => go(entry.key)}>
            回到「{entry.sign.gloss}」
          </Button>
        </Notice>
      )}

      {/* 4 播放列 */}
      <PlaybackBar
        playing={playback.playing}
        onTogglePlay={playback.toggle}
        time={playback.time}
        duration={playback.duration}
        onSeek={playback.seek}
        speed={settings.speed === 'natural' ? 'normal' : settings.speed}
        onSpeedChange={settings.setSpeed}
        extra={
          <Button icon="replay" onClick={playback.replay}>
            重播
          </Button>
        }
      />

      {/* 5 慣用手 */}
      <HandednessToggle value={settings.dominantHand} onChange={settings.setDominantHand} />

      {basicsMode && lesson.fingerspell && lesson.fingerspell.length > 0 && (
        <SpellingList items={lesson.fingerspell} value={spelling} playable={(t) => !!spellIds(t)} onSelect={playSpelling} />
      )}

      {/* 6 怎麼比／怎麼分 */}
      {entry && (
        <div className="tsl-two-col" style={{ paddingTop: tokens.space.sm }}>
          {entry.kind === 'sign' ? <HowToSign sign={entry.sign} /> : <HowToSentence sentence={entry.sentence} signs={entry.signs} />}
          {entry.kind === 'sign' ? (
            <HowToTell sign={entry.sign} comparing={!!compareSign} onCompare={(id) => setCompareId(id)} />
          ) : (
            <section style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }}>
              <SectionTitle>這句的意思</SectionTitle>
              <p>{entry.sentence.literal ?? entry.sentence.zh}</p>
              <CollapsedNotes notes={entry.sentence.notes} />
            </section>
          )}
        </div>
      )}

      {/* 7 主要按鈕 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: tokens.space.md,
          flexWrap: 'wrap',
          paddingTop: tokens.space.md,
          borderTop: `1px solid ${tokens.color.line}`,
        }}
      >
        {!access.canTakeQuiz && isLast && !nextUnvisited && lesson.kind !== 'intro' && (
          <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small, flex: '1 1 240px' }}>上一課的小考過了，才能考這一課。</span>
        )}
        {prev && (
          <Button variant="quiet" icon="back" onClick={() => go(prev.key)}>
            上一個
          </Button>
        )}
        <Button variant="primary" onClick={primary.onClick}>
          {primary.label}
        </Button>
      </div>
    </FocusPage>
  );
}

const ELEMENT_ROWS: { key: keyof Sign['elements']; label: string }[] = [
  { key: 'handshape', label: '手形' },
  { key: 'location', label: '位置' },
  { key: 'movement', label: '動作' },
  { key: 'orientation', label: '朝向' },
  { key: 'face', label: '表情' },
];

function HowToSign({ sign }: { sign: Sign }) {
  return (
    <section aria-labelledby="how-to" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, flexWrap: 'wrap' }}>
        <SectionTitle id="how-to">怎麼比「{sign.gloss}」</SectionTitle>
        {!sign.reviewed && <UnreviewedBadge />}
      </div>
      <dl
        style={{
          display: 'grid',
          gridTemplateColumns: `${tokens.space.huge} minmax(0, 1fr)`,
          rowGap: tokens.space.sm,
          columnGap: tokens.space.lg,
        }}
      >
        {ELEMENT_ROWS.map((r) => (
          <div key={r.key} style={{ display: 'contents' }}>
            <dt style={{ color: tokens.color.muted }}>{r.label}</dt>
            <dd>{sign.elements[r.key]}</dd>
          </div>
        ))}
      </dl>
      <SourceLink source={sign.source} label={sign.sourceLabel} />
      <CollapsedNotes notes={sign.notes} />
    </section>
  );
}

function HowToSentence({ sentence, signs }: { sentence: Sentence; signs: Sign[] }) {
  return (
    <section aria-labelledby="how-to" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, flexWrap: 'wrap' }}>
        <SectionTitle id="how-to">「{sentence.zh}」的詞序</SectionTitle>
        {!sentence.reviewed && <UnreviewedBadge title="詞序還沒有人審過，請對照出處" />}
      </div>
      <ol style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap', listStyle: 'none', padding: 0 }}>
        {signs.map((s, i) => (
          <li key={`${s.id}-${i}`} className="tsl-btn" style={{ cursor: 'default' }}>
            {s.gloss}
          </li>
        ))}
      </ol>
      <SourceLink source={sentence.source} label={sentence.sourceLabel} prefix="詞序出處" />
    </section>
  );
}

function HowToTell({ sign, comparing, onCompare }: { sign: Sign; comparing: boolean; onCompare: (id: string) => void }) {
  const { content } = useServices();
  const c = sign.confusables[0];
  if (!c) return null;
  const other = content.getSign(c.signId);
  const otherName = other?.gloss ?? c.signId;
  return (
    <section aria-labelledby="how-to-tell" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }}>
      <SectionTitle id="how-to-tell">跟「{otherName}」差在哪</SectionTitle>
      <p>{c.diff}</p>
      {other && !comparing && (
        <div>
          <Button variant="quiet" icon="swap" onClick={() => onCompare(other.id)} style={{ paddingLeft: 0, color: tokens.color.accent }}>
            播「{otherName}」對照
          </Button>
        </div>
      )}
      {sign.confusables.slice(1).map((x) => (
        <Muted key={x.signId} small>
          跟「{content.getSign(x.signId)?.gloss ?? x.signId}」：{x.diff}
        </Muted>
      ))}
    </section>
  );
}
