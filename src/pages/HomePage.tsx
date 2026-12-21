/**
 * 首頁（GOAL A2）：目前的課、今日複習、錯題本、目標進度、單元地圖（鎖住／可上／完成）。
 * 主要按鈕只有一個：「繼續上課」（或「開始上課」）。
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useProgress, useServices } from '@/app/services';
import { tokens } from '@/design/tokens';
import { ROUTE_LABELS, STAGE_LABELS, UNIT_TRACK_LABELS } from '@/contracts/content';
import type { ExamSet, Lesson, LessonId, Unit, UnitId, UnitTrack } from '@/contracts/content';
import type { RoutePlan } from '@/contracts/routes';
import { paths } from '@/contracts/paths';
import type { LessonStatus, ProgressSnapshot } from '@/contracts/progress';
import { ButtonLink, Muted, ProgressBar, SectionTitle } from '@/components/basics';
import { Icon } from '@/components/Icon';
import { NavPage, PageTitle } from '@/components/layout';
import { lessonHref, lessonLabel, routeLessonIds } from './util';

function StatusDot({ status, current, order }: { status: LessonStatus; current: boolean; order: number }) {
  const size = tokens.control.sm;
  const base = {
    width: size,
    height: size,
    borderRadius: tokens.radius.round,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    fontSize: tokens.font.size.small,
  } as const;
  if (status === 'completed')
    return (
      <span style={{ ...base, background: tokens.color.accent, color: tokens.color.accentInk }}>
        <Icon name="check" size={tokens.icon.sm} />
      </span>
    );
  if (status === 'locked')
    return (
      <span style={{ ...base, border: `1px solid ${tokens.color.lineStrong}`, color: tokens.color.muted }}>
        <Icon name="lock" size={tokens.icon.sm} />
      </span>
    );
  return (
    <span
      style={{
        ...base,
        border: `${current ? 2 : 1}px solid ${current ? tokens.color.accent : tokens.color.lineStrong}`,
        color: current ? tokens.color.accent : tokens.color.ink,
      }}
    >
      {order}
    </span>
  );
}

const STATUS_TEXT: Record<LessonStatus, string> = { completed: '已完成', available: '可以上', locked: '鎖住' };

export function HomePage() {
  const services = useServices();
  const { content, progressQueries: q, clock } = services;
  const snapshot = useProgress((s) => s.snapshot);
  const now = clock.now();
  const lessonIds = routeLessonIds(services, snapshot);
  const plan = snapshot.goal ? services.routes.routePlan(snapshot.goal, snapshot, content) : null;
  const lessons = lessonIds.map((id) => content.getLesson(id)).filter((l): l is Lesson => !!l);

  const access = new Map(lessons.map((l) => [l.id, q.lessonAccess(snapshot, content, l.id)]));
  const current: Lesson | null = lessons.find((l) => access.get(l.id)?.status !== 'completed' && access.get(l.id)?.canView) ?? null;
  const currentUnit = current ? content.getUnit(current.unit) : undefined;
  const completed = lessons.filter((l) => access.get(l.id)?.status === 'completed').length;

  const reviewSize = plan?.dailyReviewSize ?? 10;
  const reviewItems = q.dailyReviewItems(snapshot, now, reviewSize);
  const reviewDone = q.isDailyReviewDone(snapshot, now);
  const mistakes = Object.values(snapshot.mistakes).filter((m) => !!m);
  const dueMistakes = q.dueMistakes(snapshot, now);

  // 依單元分組
  const units: { id: UnitId; lessons: Lesson[] }[] = [];
  for (const l of lessons) {
    const last = units[units.length - 1];
    if (last && last.id === l.unit) last.lessons.push(l);
    else units.push({ id: l.unit, lessons: [l] });
  }

  return (
    <NavPage>
      <section style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.lg }}>
        {current ? (
          <>
            <span style={{ color: tokens.color.muted }}>{snapshot.lessons[current.id]?.viewedAt ? '繼續上次的課' : '下一課'}</span>
            <PageTitle display>{lessonLabel(current)}</PageTitle>
            <Muted>
              {currentUnit ? `單元 ${currentUnit.id}　${currentUnit.title}。` : ''}
              {current.kind === 'unit-exam'
                ? '抽考整個單元，答對 80% 就過關。'
                : current.newSigns.length > 0
                  ? `這一課有 ${current.newSigns.length} 個新詞，大約 15 分鐘。`
                  : current.goal}
            </Muted>
            <div>
              <ButtonLink to={lessonHref(current)} variant="primary">
                {current.kind === 'unit-exam' ? '開始單元考' : snapshot.lessons[current.id]?.viewedAt ? '繼續上課' : '開始上課'}
              </ButtonLink>
            </div>
          </>
        ) : (
          <>
            <span style={{ color: tokens.color.muted }}>路線的課都上完了</span>
            <PageTitle display>可以考畢業考了</PageTitle>
            {plan && (
              <div>
                <ButtonLink to={paths.exam(plan.graduationExamId)} variant="primary" data-testid="home-graduation">
                  去考畢業考
                </ButtonLink>
              </div>
            )}
          </>
        )}
      </section>

      <section className="tsl-stats" aria-label="今天">
        <div className="tsl-stat">
          <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>今天的複習</span>
          {reviewDone ? (
            <>
              <span style={{ fontSize: tokens.font.size.stat, fontWeight: tokens.font.weight.bold }}>做完了</span>
              <span style={{ fontSize: tokens.font.size.small, color: tokens.color.muted }}>明天再來</span>
            </>
          ) : reviewItems.length > 0 ? (
            <>
              <span style={{ fontSize: tokens.font.size.stat, fontWeight: tokens.font.weight.bold }}>{reviewItems.length} 題</span>
              <Link to={paths.review()}>開始複習</Link>
            </>
          ) : (
            <>
              <span style={{ fontSize: tokens.font.size.stat, fontWeight: tokens.font.weight.bold }}>0 題</span>
              <span style={{ fontSize: tokens.font.size.small, color: tokens.color.muted }}>上完第一課就有複習</span>
            </>
          )}
        </div>
        <div className="tsl-stat">
          <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>錯題本</span>
          <span style={{ fontSize: tokens.font.size.stat, fontWeight: tokens.font.weight.bold }}>{mistakes.length} 個</span>
          {mistakes.length > 0 ? (
            <Link to={paths.mistakes()}>{dueMistakes.length > 0 ? `${dueMistakes.length} 個今天要再考` : '看錯題本'}</Link>
          ) : (
            <span style={{ fontSize: tokens.font.size.small, color: tokens.color.muted }}>答錯的會放這裡</span>
          )}
        </div>
        <div className="tsl-stat">
          <span data-testid="home-goal" style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>目標：{snapshot.goal ? ROUTE_LABELS[snapshot.goal] : '還沒選'}</span>
          <span style={{ fontSize: tokens.font.size.stat, fontWeight: tokens.font.weight.bold }}>
            {completed} / {lessons.length} 課
          </span>
          <ProgressBar value={lessons.length ? completed / lessons.length : 0} label="路線進度" />
          {plan && (
            <span data-testid="home-daily" style={{ fontSize: tokens.font.size.small, color: tokens.color.muted }}>
              每天 {plan.dailyMinutes} 分鐘，複習 {plan.dailyReviewSize} 題
            </span>
          )}
        </div>
      </section>

      {plan && (
        <ExamsSection
          plan={plan}
          showGraduation={!!current}
          remaining={lessons.length - completed}
          mocks={content.bundle.exams.filter((e) => e.kind === 'mock' && e.routeId === plan.route.id)}
          record={snapshot.exams}
        />
      )}

      <UnitMap
        units={units}
        currentUnit={current?.unit ?? null}
        currentLesson={current?.id ?? null}
        access={access}
        getUnit={(id) => content.getUnit(id)}
        unitStatus={(id) => q.unitStatus(snapshot, content, id)}
      />
    </NavPage>
  );
}

/** 畢業考入口（路線課沒上完時寫原因）和模擬題（A12） */
function ExamsSection({
  plan,
  showGraduation,
  remaining,
  mocks,
  record,
}: {
  plan: RoutePlan;
  showGraduation: boolean;
  remaining: number;
  mocks: ExamSet[];
  record: ProgressSnapshot['exams'];
}) {
  const grad = record[plan.graduationExamId];
  if (!showGraduation && mocks.length === 0) return null;
  return (
    <section aria-labelledby="exams-title" data-testid="home-exams" style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ paddingBottom: tokens.space.md }}>
        <SectionTitle id="exams-title">考試</SectionTitle>
      </div>
      <ul style={{ listStyle: 'none', padding: 0, borderTop: `1px solid ${tokens.color.line}` }}>
        {showGraduation && (
          <li data-testid="home-graduation-row" data-unlocked={plan.graduationUnlocked}>
            {plan.graduationUnlocked ? (
              <Link className="tsl-maprow" to={paths.exam(plan.graduationExamId)} data-testid="home-graduation">
                <Icon name="flag" size={tokens.icon.sm} />
                <span style={{ flex: 1, fontWeight: tokens.font.weight.bold }}>畢業考</span>
                <span style={{ color: tokens.color.accent, fontSize: tokens.font.size.small }}>{grad?.passedAt ? '已過關' : '可以考了'}</span>
              </Link>
            ) : (
              <div className="tsl-maprow" aria-disabled="true" style={{ color: tokens.color.muted }}>
                <Icon name="lock" size={tokens.icon.sm} />
                <span style={{ flex: 1 }}>畢業考</span>
                <span style={{ fontSize: tokens.font.size.small }} data-testid="home-graduation-reason">
                  路線的課全部完成才開，還差 {remaining} 課
                </span>
              </div>
            )}
          </li>
        )}
        {mocks.map((e) => (
          <li key={e.id} data-testid="home-mock" data-exam={e.id}>
            <Link className="tsl-maprow" to={paths.exam(e.id)}>
              <Icon name="target" size={tokens.icon.sm} />
              <span style={{ flex: 1 }}>{e.title}</span>
              <span style={{ color: record[e.id]?.passedAt ? tokens.color.accent : tokens.color.muted, fontSize: tokens.font.size.small }}>
                模擬題{record[e.id]?.passedAt ? '・已過關' : ''}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MapRow({ lesson, status, current }: { lesson: Lesson; status: LessonStatus; current: boolean }) {
  const label = lessonLabel(lesson);
  const right = current ? '上課中' : STATUS_TEXT[status];
  const inner = (
    <>
      <StatusDot status={status} current={current} order={lesson.order} />
      <span style={{ flex: 1, fontWeight: current ? tokens.font.weight.bold : undefined }}>{label}</span>
      <span style={{ color: current ? tokens.color.accent : tokens.color.muted, fontSize: tokens.font.size.small }}>{right}</span>
    </>
  );
  return (
    <li data-lesson={lesson.id as LessonId} data-status={status}>
      {status === 'locked' ? (
        <div className="tsl-maprow" aria-disabled="true" style={{ color: tokens.color.muted }}>
          {inner}
        </div>
      ) : (
        <Link className="tsl-maprow" to={lessonHref(lesson)}>
          {inner}
        </Link>
      )}
    </li>
  );
}

/* ================================================================
 * 單元地圖：依 track 分區（主線、基礎手勢、知識、詞彙擴充），可收合
 * ================================================================ */

type MapUnit = { id: UnitId; lessons: Lesson[] };

/** 地圖上的區段順序：主線、基礎手勢、知識、詞彙擴充 */
const TRACK_ORDER: readonly UnitTrack[] = ['core', 'basics', 'knowledge', 'vocab'];

/** 區段說明（一行，少字） */
const TRACK_HINT: Record<UnitTrack, string> = {
  core: '照順序從頭學',
  basics: '手形表，點一格就播放',
  knowledge: '短文＋選擇題',
  vocab: '依主題選修',
};

function UnitMap({
  units,
  currentUnit,
  currentLesson,
  access,
  getUnit,
  unitStatus,
}: {
  units: MapUnit[];
  currentUnit: UnitId | null;
  currentLesson: LessonId | null;
  access: Map<LessonId, { status: LessonStatus }>;
  getUnit: (id: UnitId) => Unit | undefined;
  unitStatus: (id: UnitId) => 'locked' | 'available' | 'completed' | string;
}) {
  const byTrack = new Map<UnitTrack, MapUnit[]>();
  for (const u of units) {
    const t = getUnit(u.id)?.track ?? 'core';
    byTrack.set(t, [...(byTrack.get(t) ?? []), u]);
  }
  const tracks = TRACK_ORDER.filter((t) => byTrack.has(t));
  // 只有一個區（沒有其他軌道）時不畫區標題，畫面跟以前一樣
  const single = tracks.length === 1 && tracks[0] === 'core';
  return (
    <>
      {tracks.map((t) => (
        <TrackGroup
          key={t}
          track={t}
          plain={single}
          units={byTrack.get(t)!}
          currentUnit={currentUnit}
          currentLesson={currentLesson}
          access={access}
          getUnit={getUnit}
          unitStatus={unitStatus}
        />
      ))}
    </>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <span style={{ display: 'flex', transform: open ? 'rotate(90deg)' : undefined, transition: `transform ${tokens.motion.fast}` }}>
      <Icon name="forward" size={tokens.icon.md} />
    </span>
  );
}

function TrackGroup({
  track,
  plain,
  units,
  currentUnit,
  currentLesson,
  access,
  getUnit,
  unitStatus,
}: {
  track: UnitTrack;
  plain: boolean;
  units: MapUnit[];
  currentUnit: UnitId | null;
  currentLesson: LessonId | null;
  access: Map<LessonId, { status: LessonStatus }>;
  getUnit: (id: UnitId) => Unit | undefined;
  unitStatus: (id: UnitId) => string;
}) {
  const hasCurrent = units.some((u) => u.id === currentUnit);
  // 主線一直展開；其他區預設收起，除非現在要上的課在裡面
  const [open, setOpen] = useState(track === 'core' || hasCurrent);
  const total = units.reduce((n, u) => n + u.lessons.length, 0);
  const done = units.reduce((n, u) => n + u.lessons.filter((l) => access.get(l.id)?.status === 'completed').length, 0);
  const list = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.xl }}>
      {units.map((u) => (
        <UnitSection
          key={u.id}
          unit={getUnit(u.id)}
          unitId={u.id}
          lessons={u.lessons}
          status={unitStatus(u.id)}
          isCurrentUnit={u.id === currentUnit}
          currentLesson={currentLesson}
          access={access}
          // 主線的單元一直展開；其他軌道單元多，各自可收合
          collapsible={track !== 'core'}
        />
      ))}
    </div>
  );
  if (plain) return list;
  return (
    <section data-testid={`unit-track-${track}`} data-open={open} aria-label={UNIT_TRACK_LABELS[track]} style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }}>
      <button
        type="button"
        className="tsl-collapse"
        aria-expanded={open}
        data-testid={`unit-track-toggle-${track}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Chevron open={open} />
        <span style={{ fontSize: tokens.font.size.title, fontWeight: tokens.font.weight.bold, lineHeight: tokens.font.lineHeightTight }}>{UNIT_TRACK_LABELS[track]}</span>
        <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small, flex: 1 }}>{TRACK_HINT[track]}</span>
        <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>
          {done} / {total} 課
        </span>
      </button>
      {open && list}
    </section>
  );
}

function UnitSection({
  unit,
  unitId,
  lessons,
  status,
  isCurrentUnit,
  currentLesson,
  access,
  collapsible,
}: {
  unit: Unit | undefined;
  unitId: UnitId;
  lessons: Lesson[];
  status: string;
  isCurrentUnit: boolean;
  currentLesson: LessonId | null;
  access: Map<LessonId, { status: LessonStatus }>;
  collapsible: boolean;
}) {
  const [open, setOpen] = useState(!collapsible || isCurrentUnit);
  const done = lessons.filter((l) => access.get(l.id)?.status === 'completed').length;
  const stage = unit && unit.stage !== 'intro' ? STAGE_LABELS[unit.stage] : null;
  const note =
    status === 'locked' ? '前面的單元過了才會開' : isCurrentUnit ? '小考答對 80% 才會開下一課' : status === 'completed' ? '已完成' : '';
  const title = (
    <>
      單元 {unitId}　{unit?.title ?? ''}
    </>
  );
  return (
    <section aria-labelledby={`unit-${unitId}`} data-testid={`unit-${unitId}`} data-open={open} style={{ display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          flexWrap: 'wrap',
          gap: tokens.space.sm,
          paddingBottom: collapsible && !open ? 0 : tokens.space.md,
        }}
      >
        {collapsible ? (
          <button type="button" className="tsl-collapse" style={{ width: 'auto', flex: '1 1 auto' }} aria-expanded={open} data-testid={`unit-toggle-${unitId}`} onClick={() => setOpen((o) => !o)}>
            <Chevron open={open} />
            <h2 id={`unit-${unitId}`} style={{ fontSize: tokens.font.size.title, fontWeight: tokens.font.weight.bold, lineHeight: tokens.font.lineHeightTight }}>
              {title}
            </h2>
          </button>
        ) : (
          <SectionTitle id={`unit-${unitId}`}>{title}</SectionTitle>
        )}
        <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>
          {stage && <span data-testid="unit-stage">{stage}　</span>}
          {collapsible && !open ? `${done} / ${lessons.length} 課` : note}
        </span>
      </div>
      {open && (
        <ol style={{ listStyle: 'none', padding: 0, borderTop: `1px solid ${tokens.color.line}` }}>
          {lessons.map((l) => (
            <MapRow key={l.id} lesson={l} status={access.get(l.id)?.status ?? 'locked'} current={l.id === currentLesson} />
          ))}
        </ol>
      )}
    </section>
  );
}
