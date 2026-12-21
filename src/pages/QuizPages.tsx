/**
 * 考試類頁面：課後小考、單元考、每日複習、錯題本練習、畢業考共用 QuizRunner。
 * 出題、改題、統計一律用 AppServices.quiz（S3）；寫進度用 AppServices.progress（S3）。
 * 版面照 reference/ui/CalmQuiz：頂部關閉＋進度條＋「第 4 題，共 10 題」，題目、選項、說明、「下一題」。
 */
import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProgress, useServices } from '@/app/services';
import { tokens } from '@/design/tokens';
import type { ExamSection, Lesson } from '@/contracts/content';
import { paths } from '@/contracts/paths';
import type { Answer, Question, Quiz, QuizRequest, QuizResponse, QuizSummary } from '@/contracts/quiz';
import { parseItemId } from '@/contracts/progress';
import { Button, ButtonLink, Muted, SectionTitle, UnreviewedBadge } from '@/components/basics';
import { Card, FocusPage, Notice, PageTitle } from '@/components/layout';
import { Icon } from '@/components/Icon';
import { QuestionView } from '@/components/questions';
import type { Answered } from '@/components/questions';
import { lessonLabel, nextLesson } from './util';

export interface QuizRunnerProps {
  request: QuizRequest;
  /** 關閉按鈕去哪 */
  back: string;
  backLabel: string;
  /** 考完、及格時主要按鈕去哪（沒給就回 back） */
  next?: { to: string; label: string };
  /** 考完呼叫（例：每日複習要標記完成） */
  onFinish?: (summary: QuizSummary) => void;
}

/** 答錯時的一句說明：優先用「怎麼分」 */
function explain(services: ReturnType<typeof useServices>, q: Question, a: Answer, correct: boolean): { title: string; body?: string } {
  if (correct) return { title: '答對了' };
  const { content } = services;
  if (q.itemId) {
    const { kind, id } = parseItemId(q.itemId);
    if (kind === 'sign') {
      const sign = content.getSign(id);
      // 選了易混淆詞的話，講那個詞的差別
      const pickedId =
        a.kind === 'choice' && (q.type === 'recognize' || q.type === 'sentence') ? q.choices[a.index]?.signId : undefined;
      const c = sign?.confusables.find((x) => x.signId === pickedId) ?? sign?.confusables[0];
      if (c) return { title: `差在哪：「${sign?.gloss}」和「${content.getSign(c.signId)?.gloss ?? c.signId}」`, body: c.diff };
    }
  }
  return { title: '差一點' };
}

/** 考試裡有對話模擬區塊：考完接著去練（A12、流利聊天畢業考） */
function DialogueFollowUp({ ids }: { ids?: string[] }) {
  const { content } = useServices();
  if (!ids || ids.length === 0) return null;
  return (
    <Card gap={tokens.space.sm}>
      <SectionTitle>接著做對話模擬</SectionTitle>
      <ul data-testid="exam-dialogues" style={{ listStyle: 'none', padding: 0 }}>
        {ids.map((id) => (
          <li key={id}>
            <Link className="tsl-maprow" to={paths.dialogue(id)}>
              <span style={{ flex: 1 }}>{content.getDialogue(id)?.title ?? id}</span>
              <Icon name="forward" size={tokens.icon.sm} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function QuizRunner(props: QuizRunnerProps) {
  const [round, setRound] = useState(0);
  return <QuizRound key={round} {...props} onRetry={() => setRound((r) => r + 1)} />;
}

function QuizRound({ request, back, backLabel, next, onFinish, onRetry }: QuizRunnerProps & { onRetry: () => void }) {
  const services = useServices();
  const { quiz: quizModule, content, clock, player, progress } = services;
  const goal = useProgress((s) => s.snapshot.goal);
  const recordAnswer = useProgress((s) => s.recordAnswer);
  const recordAttempt = useProgress((s) => s.recordQuizAttempt);

  const [quiz] = useState<Quiz>(() =>
    quizModule.generateQuiz(request, {
      content,
      progress: progress.getState().snapshot,
      now: clock.now(),
      rng: services.createRng(),
      routeId: goal,
      availableErrorVariants: player.availableErrorVariants,
    }),
  );
  const startedAt = useRef(clock.now());
  const [index, setIndex] = useState(0);
  const [responses, setResponses] = useState<QuizResponse[]>([]);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [summary, setSummary] = useState<QuizSummary | null>(null);

  const q = quiz.questions[index];
  const total = quiz.questions.length;

  const onAnswer = (answer: Answer) => {
    if (!q || answered) return;
    const result = quizModule.grade(q, answer);
    setAnswered({ answer, result });
    if (q.itemId) recordAnswer(q.itemId, result.correct);
    setResponses((r) => [...r, { questionId: q.id, answer, correct: result.correct, answeredAt: clock.now() }]);
  };

  const onNext = () => {
    if (index + 1 < total) {
      setIndex(index + 1);
      setAnswered(null);
      return;
    }
    const s = quizModule.summarize(quiz, responses);
    recordAttempt({
      id: `${quiz.id}@${startedAt.current}`,
      request,
      startedAt: startedAt.current,
      finishedAt: clock.now(),
      correct: s.correct,
      total: s.total,
      passed: s.passed,
    });
    onFinish?.(s);
    setSummary(s);
  };

  if (total === 0) {
    return (
      <FocusPage back={back} backLabel={backLabel} backIcon="close" width={tokens.layout.narrowWidth}>
        <PageTitle>現在沒有題目</PageTitle>
        <Muted>{quiz.shortfall ?? '先去上課，學過的詞才會出題。'}</Muted>
        <DialogueFollowUp ids={quiz.dialogueIds} />
        <div>
          <ButtonLink to={back} variant="primary">
            回去
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }

  if (summary) {
    const pct = Math.round(summary.ratio * 100);
    const wrongItems = Object.entries(summary.byItem)
      .filter(([, v]) => v.wrong > 0)
      .map(([id]) => {
        const p = parseItemId(id as Parameters<typeof parseItemId>[0]);
        return p.kind === 'sign' ? content.getSign(p.id)?.gloss : content.getSentence(p.id)?.zh;
      })
      .filter(Boolean);
    return (
      <FocusPage back={back} backLabel={backLabel} backIcon="close" progress={1} progressText="考完了" width={tokens.layout.narrowWidth}>
        <PageTitle>
          答對 {summary.correct} 題，共 {summary.total} 題
        </PageTitle>
        <Card>
          <div data-testid="quiz-result" data-passed={summary.passed} style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, color: summary.passed ? tokens.color.accent : tokens.color.dangerInk }}>
            <Icon name={summary.passed ? 'check' : 'replay'} size={tokens.icon.lg} />
            <SectionTitle>{summary.passed ? `${pct}%，過關了` : `${pct}%，還差一點`}</SectionTitle>
          </div>
          <p>{summary.passed ? (request.kind === 'lesson' || request.kind === 'unit-exam' ? '下一課已經打開。' : '做得很好。') : `答對 ${Math.round(quiz.passRatio * 100)}% 才會過關，可以回去再看一次。`}</p>
          {wrongItems.length > 0 && <Muted small>答錯的「{wrongItems.join('」「')}」放進錯題本了，明天會再考。</Muted>}
        </Card>
        <DialogueFollowUp ids={quiz.dialogueIds} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.space.md, flexWrap: 'wrap' }}>
          {summary.passed ? (
            <>
              <ButtonLink to={back} variant="quiet">
                {backLabel}
              </ButtonLink>
              <ButtonLink to={next?.to ?? back} variant="primary">
                {next?.label ?? '完成'}
              </ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink to={back} variant="quiet">
                {backLabel}
              </ButtonLink>
              <Button variant="primary" icon="replay" onClick={onRetry}>
                再考一次
              </Button>
            </>
          )}
        </div>
      </FocusPage>
    );
  }

  const exp = answered ? explain(services, q!, answered.answer, answered.result.correct) : null;
  return (
    <FocusPage
      back={back}
      backLabel={backLabel}
      backIcon="close"
      progress={(index + (answered ? 1 : 0)) / total}
      progressText={`第 ${index + 1} 題，共 ${total} 題`}
      width={tokens.layout.narrowWidth}
    >
      <PageTitle>{q!.prompt}</PageTitle>
      {/* 題目湊不滿（內容或姿勢資料不夠）時說明原因 */}
      {quiz.shortfall && (
        <Muted small>
          <span data-testid="quiz-shortfall">{quiz.shortfall}</span>
        </Muted>
      )}
      <QuestionView key={q!.id} question={q!} answered={answered} onAnswer={onAnswer} />
      {answered && exp && (
        <Card gap={tokens.space.sm}>
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: tokens.space.sm,
              color: answered.result.correct ? tokens.color.accent : tokens.color.dangerInk,
            }}
          >
            <Icon name={answered.result.correct ? 'check' : 'info'} />
            <SectionTitle>{exp.title}</SectionTitle>
          </div>
          {exp.body && <p>{exp.body}</p>}
          {!answered.result.correct && <Muted small>{answered.result.feedback}</Muted>}
          {!answered.result.correct && q!.itemId && <Muted small>這題放進錯題本了，明天會再考一次。</Muted>}
        </Card>
      )}
      {answered && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="primary" onClick={onNext} autoFocus>
            {index + 1 < total ? '下一題' : '看成績'}
          </Button>
        </div>
      )}
    </FocusPage>
  );
}

/* ---------- 各頁 ---------- */

export function LessonQuizPage() {
  const { lessonId = '' } = useParams();
  const { content, progressQueries } = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const lesson = content.getLesson(lessonId);
  if (!lesson) {
    return (
      <FocusPage back={paths.home()} backLabel="回首頁" backIcon="close" width={tokens.layout.narrowWidth}>
        <PageTitle>找不到這一課</PageTitle>
      </FocusPage>
    );
  }
  const access = progressQueries.lessonAccess(snapshot, content, lesson.id);
  if (!access.canTakeQuiz) {
    return (
      <FocusPage back={paths.lesson(lesson.id)} backLabel="回到上課" backIcon="close" width={tokens.layout.narrowWidth}>
        <PageTitle>這一課的小考還沒開</PageTitle>
        <Muted>上一課的小考過了，才能考這一課。</Muted>
        <div>
          <ButtonLink to={paths.home()} variant="primary">
            回首頁
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }
  return <LessonQuiz lesson={lesson} />;
}

function LessonQuiz({ lesson }: { lesson: Lesson }) {
  const { content } = useServices();
  const request = useMemo<QuizRequest>(() => ({ kind: 'lesson', lessonId: lesson.id }), [lesson.id]);
  const after = nextLesson(content, lesson.id);
  return (
    <QuizRunner
      request={request}
      back={paths.lesson(lesson.id)}
      backLabel="回到上課"
      next={after ? { to: after.kind === 'unit-exam' ? paths.unitExam(after.unit) : paths.lesson(after.id), label: `下一課：${lessonLabel(after)}` } : { to: paths.home(), label: '回首頁' }}
    />
  );
}

export function UnitExamPage() {
  const { unitId = '' } = useParams();
  const { content, progressQueries } = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const unit = content.getUnit(Number(unitId));
  const examLesson = unit?.lessons.map((id) => content.getLesson(id)).find((l) => l?.kind === 'unit-exam');
  const request = useMemo<QuizRequest | null>(
    () => (unit && examLesson ? { kind: 'unit-exam', unit: unit.id, lessonId: examLesson.id } : null),
    [unit, examLesson],
  );
  if (!unit || !examLesson || !request) {
    return (
      <FocusPage back={paths.home()} backLabel="回首頁" backIcon="close" width={tokens.layout.narrowWidth}>
        <PageTitle>這個單元沒有單元考</PageTitle>
      </FocusPage>
    );
  }
  if (!progressQueries.lessonAccess(snapshot, content, examLesson.id).canTakeQuiz) {
    return (
      <FocusPage back={paths.home()} backLabel="回首頁" backIcon="close" width={tokens.layout.narrowWidth}>
        <PageTitle>單元 {unit.id} 考試還沒開</PageTitle>
        <Muted>這個單元的課都過了才能考。</Muted>
        <div>
          <ButtonLink to={paths.home()} variant="primary">
            回首頁
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }
  const after = nextLesson(content, examLesson.id);
  return (
    <QuizRunner
      request={request}
      back={paths.home()}
      backLabel="回首頁"
      next={after ? { to: paths.lesson(after.id), label: `下一課：${lessonLabel(after)}` } : { to: paths.home(), label: '回首頁' }}
    />
  );
}

const MISTAKES: QuizRequest = { kind: 'mistakes' };

export function ReviewPage() {
  const markDone = useProgress((s) => s.markDailyReviewDone);
  const { routes, content, progress } = useServices();
  // 題數照路線計畫（10–20 題）；開頁時算一次就好
  const [request] = useState<QuizRequest>(() => {
    const snap = progress.getState().snapshot;
    const plan = snap.goal ? routes.routePlan(snap.goal, snap, content) : null;
    return { kind: 'daily-review', size: plan?.dailyReviewSize };
  });
  return <QuizRunner request={request} back={paths.home()} backLabel="回首頁" next={{ to: paths.home(), label: '回首頁' }} onFinish={() => markDone()} />;
}

export function MistakesPracticeRunner() {
  return <QuizRunner request={MISTAKES} back={paths.mistakes()} backLabel="回錯題本" next={{ to: paths.mistakes(), label: '回錯題本' }} />;
}

const SECTION_LABELS: Record<ExamSection['kind'], string> = { generated: '出題器自動出題', written: '學科（選擇題）', practical: '術科（自己比）', dialogue: '對話模擬' };

function sectionSummary(sec: ExamSection): string {
  switch (sec.kind) {
    case 'generated':
      return `${sec.count} 題`;
    case 'written':
      return `${sec.items.length} 題`;
    case 'practical': {
      const limit = sec.items.find((i) => i.timeLimitSec)?.timeLimitSec;
      return `${sec.items.length} 題${limit ? `，每題建議 ${limit} 秒` : ''}`;
    }
    case 'dialogue':
      return `${sec.dialogueIds.length} 段`;
  }
}

/** 畢業考、模擬題（A12）：先看說明，按「開始考試」才出題 */
export function ExamPage() {
  const { examId = '' } = useParams();
  const { content, routes, progress, progressQueries } = useServices();
  const record = useProgress((s) => s.snapshot.exams[examId]);
  const [started, setStarted] = useState(false);
  const exam = content.getExam(examId);
  const request = useMemo<QuizRequest>(() => ({ kind: 'exam', examId }), [examId]);
  if (!exam) {
    return (
      <FocusPage back={paths.home()} backLabel="回首頁" backIcon="close" width={tokens.layout.narrowWidth}>
        <PageTitle>找不到這份考試</PageTitle>
        <div>
          <ButtonLink to={paths.home()} variant="primary">
            回首頁
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }
  if (started) {
    return <QuizRunner request={request} back={paths.home()} backLabel="回首頁" next={{ to: paths.home(), label: '回首頁' }} />;
  }
  const isGrad = exam.kind === 'graduation';
  const plan = routes.routePlan(exam.routeId, progress.getState().snapshot, content);
  const notReady = isGrad && plan && !plan.graduationUnlocked;
  return (
    <FocusPage back={paths.home()} backLabel="回首頁" backIcon="close" width={tokens.layout.narrowWidth}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.xs }}>
        <span style={{ color: tokens.color.muted }}>{isGrad ? '畢業考' : '模擬題'}</span>
        <PageTitle>
          {exam.title} {!exam.reviewed && <UnreviewedBadge title="題目還沒有人審過" />}
        </PageTitle>
      </div>
      <Muted>
        答對 {Math.round(exam.passRatio * 100)}% 才算過。
        {exam.timeLimitSec ? `建議在 ${Math.round(exam.timeLimitSec / 60)} 分鐘內完成（不會強制結束）。` : ''}
        題目{exam.source === '自編' ? '是自己出的，不是檢定題庫原文。' : `出處：${exam.source}。`}
      </Muted>
      {notReady && (
        <Notice tone="warn">
          <span data-testid="exam-not-ready">路線的課還沒全部完成（還差 {plan.lessons.length - plan.lessons.filter((id) => progressQueries.lessonAccess(progress.getState().snapshot, content, id).status === 'completed').length} 課）。現在考會比較吃力，建議先上完。</span>
        </Notice>
      )}
      <Card gap={tokens.space.sm}>
        <SectionTitle>考試內容</SectionTitle>
        <ol data-testid="exam-sections" style={{ listStyle: 'none', padding: 0 }}>
          {exam.sections.map((sec, i) => (
            <li key={i} className="tsl-maprow" data-kind={sec.kind}>
              <span style={{ flex: 1 }}>
                <strong>{sec.title}</strong>
                <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>　{SECTION_LABELS[sec.kind]}</span>
              </span>
              <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>{sectionSummary(sec)}</span>
            </li>
          ))}
        </ol>
        {exam.sections.some((x) => x.kind === 'practical') && <Muted small>術科：先自己比，再看答案對照，依評分項目自評。</Muted>}
      </Card>
      {record && (
        <Muted small>
          考過 {record.attempts} 次，最高 {record.bestRatio !== null ? Math.round(record.bestRatio * 100) : 0}%{record.passedAt ? '，已過關' : ''}。
        </Muted>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="primary" data-testid="exam-start" onClick={() => setStarted(true)}>
          開始考試
        </Button>
      </div>
    </FocusPage>
  );
}
