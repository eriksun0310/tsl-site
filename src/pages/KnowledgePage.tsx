/**
 * 知識課的文章頁（第 3 波）：lesson.kind === 'knowledge' 時，上課頁換成這個版面。
 * 小標、短段落、每段出處（SourceLink，支援多出處）、示範句可播；最後一個主要按鈕「做題」。
 * 文章由 ContentGate 先載好（content.getKnowledge）；沒載到就顯示提示，不丟錯。
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProgress, useServices } from '@/app/services';
import { tokens } from '@/design/tokens';
import type { KnowledgeArticle, KnowledgeSection, Lesson, Sentence, Sign } from '@/contracts/content';
import { KNOWLEDGE_TOPIC_LABELS } from '@/contracts/content';
import { paths } from '@/contracts/paths';
import { Button, ButtonLink, CollapsedNotes, Muted, SectionTitle, SourceLink, UnreviewedBadge } from '@/components/basics';
import { FocusPage, Notice } from '@/components/layout';
import { Stage, usePlayback } from '@/components/player';
import type { PlaybackItem } from '@/contracts/player';
import { lessonLabel } from './util';

type Example = { key: string; label: string; item: PlaybackItem };

/** 這一段的示範句、示範詞（只放已載入的；還沒載入的略過） */
function useExamples(section: KnowledgeSection): Example[] {
  const { content } = useServices();
  const out: Example[] = [];
  for (const id of section.exampleSentences ?? []) {
    const sentence: Sentence | undefined = content.getSentence(id);
    if (!sentence) continue;
    const signs = sentence.gloss.map((g) => content.getSign(g)).filter((x): x is Sign => !!x);
    out.push({ key: `s:${id}`, label: sentence.zh, item: { kind: 'sentence', sentence, signs } });
  }
  for (const id of section.exampleSigns ?? []) {
    const sign = content.getSign(id);
    if (sign) out.push({ key: `w:${id}`, label: sign.gloss, item: { kind: 'sign', sign } });
  }
  return out;
}

function ExamplePlayer({ examples }: { examples: Example[] }) {
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const playback = usePlayback(true);
  const current = examples.find((e) => e.key === currentKey) ?? null;
  if (examples.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }} data-testid="knowledge-examples">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.space.sm, alignItems: 'center' }}>
        <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>示範</span>
        {examples.map((e) => (
          <Button
            key={e.key}
            icon="play"
            on={e.key === currentKey}
            onClick={() => {
              setCurrentKey(e.key);
              playback.reset(true);
            }}
          >
            {e.label}
          </Button>
        ))}
      </div>
      {current && <Stage item={current.item} playback={playback} label={current.label} />}
    </div>
  );
}

function ArticleSection({ section }: { section: KnowledgeSection }) {
  const examples = useExamples(section);
  return (
    <section data-testid="knowledge-section" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }}>
      <SectionTitle>{section.heading}</SectionTitle>
      {section.paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <ExamplePlayer examples={examples} />
      <SourceLink source={section.source} label={section.sourceLabel} prefix="出處" />
    </section>
  );
}

export function KnowledgeLesson({ lesson }: { lesson: Lesson }) {
  const { content, progressQueries } = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const markViewed = useProgress((s) => s.markLessonViewed);
  const nav = useNavigate();
  const access = progressQueries.lessonAccess(snapshot, content, lesson.id);
  const article: KnowledgeArticle | undefined = lesson.knowledgeId ? content.getKnowledge(lesson.knowledgeId) : undefined;

  useEffect(() => {
    if (access.canView) markViewed(lesson.id);
  }, [access.canView, lesson.id, markViewed]);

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

  if (!article) {
    return (
      <FocusPage back={paths.home()} backLabel="回首頁" title={lessonLabel(lesson)}>
        <Notice tone="warn">這一課的文章還沒有放進來。</Notice>
        <div>
          <ButtonLink to={paths.home()} variant="primary">
            回首頁
          </ButtonLink>
        </div>
      </FocusPage>
    );
  }

  return (
    <FocusPage
      back={paths.home()}
      backLabel="回首頁"
      title={lessonLabel(lesson)}
      progress={0.5}
      progressText="步驟 1 / 2　讀文章"
      width={tokens.layout.narrowWidth}
    >
      <article data-testid="knowledge-article" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.xxl }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, flexWrap: 'wrap' }}>
            <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>{KNOWLEDGE_TOPIC_LABELS[article.topic]}</span>
            {!article.reviewed && <UnreviewedBadge title="這篇內容還沒有人審過，請對照每段的出處" />}
          </div>
          <h2 style={{ fontSize: tokens.font.size.hero, fontWeight: tokens.font.weight.bold, lineHeight: tokens.font.lineHeightTight }}>{article.title}</h2>
          <Muted>{article.summary}</Muted>
        </header>
        {article.sections.map((sec, i) => (
          <ArticleSection key={i} section={sec} />
        ))}
        <CollapsedNotes notes={article.notes} title="查證備註" />
      </article>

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
        {!access.canTakeQuiz && (
          <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small, flex: '1 1 240px' }}>上一課的小考過了，才能做這一課的題目。</span>
        )}
        <Button
          variant="primary"
          data-testid="knowledge-quiz"
          onClick={() => nav(access.canTakeQuiz ? paths.lessonQuiz(lesson.id) : paths.home())}
        >
          {access.canTakeQuiz ? '做題' : '回首頁'}
        </Button>
      </div>
    </FocusPage>
  );
}
