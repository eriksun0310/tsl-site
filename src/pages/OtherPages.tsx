/**
 * 選目標（A1）、錯題本、設定，以及第 2 波才做的頁面的暫時版本。
 */
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProgress, useServices } from '@/app/services';
import { tokens } from '@/design/tokens';
import { ROUTE_IDS, ROUTE_LABELS } from '@/contracts/content';
import type { RouteId } from '@/contracts/content';
import { paths } from '@/contracts/paths';
import { MASTERY_LABELS, parseItemId } from '@/contracts/progress';
import type { MistakeEntry } from '@/contracts/progress';
import { dateKey } from '@/contracts/runtime';
import { Button, ButtonLink, Muted, SectionTitle } from '@/components/basics';
import { HandednessToggle, SpeedPicker } from '@/components/controls';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { Card, GlobalStyle, NavPage, Notice, PageTitle, SITE_NAME, SiteFooter } from '@/components/layout';
import { usePlayerSettings } from '@/components/player';
import { MistakesPracticeRunner } from './QuizPages';

/* ---------- 選目標 ---------- */

/** 內容還沒寫路線時的備用說明（照 docs/product-plan.md「學習目標與路線」） */
const ROUTE_FALLBACK: Record<RouteId, { endpoint: string; icon: IconName }> = {
  hobby: { endpoint: '自我介紹、問候、聊家人日常', icon: 'hand' },
  chat: { endpoint: '跟聾人朋友用正常速度聊日常', icon: 'chat' },
  'grade-c': { endpoint: '生活、臨櫃情境雙向溝通', icon: 'flag' },
  'grade-b': { endpoint: '專業場合翻譯', icon: 'target' },
  teach: { endpoint: '學校教學支援', icon: 'book' },
};

export function GoalPage() {
  const { content } = useServices();
  const goal = useProgress((s) => s.snapshot.goal);
  const setGoal = useProgress((s) => s.setGoal);
  const nav = useNavigate();
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <GlobalStyle />
      <main
        style={{
          width: '100%',
          maxWidth: tokens.layout.narrowWidth,
          margin: '0 auto',
          padding: `${tokens.space.huge} ${tokens.space.xl} ${tokens.space.xxxl}`,
          display: 'flex',
          flexDirection: 'column',
          gap: tokens.space.xl,
          flex: 1,
        }}
      >
        <span style={{ color: tokens.color.muted }}>{SITE_NAME}</span>
        <PageTitle display>選目標</PageTitle>
        <Muted>目標決定每天練多久、要上哪些單元和畢業考。之後可以在設定改。</Muted>
        <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.sm }}>
          {ROUTE_IDS.map((r) => {
            const route = content.getRoute(r);
            const fb = ROUTE_FALLBACK[r];
            const selected = goal === r;
            return (
              <div role="listitem" key={r}>
                <button
                  type="button"
                  aria-pressed={selected}
                  data-testid={`goal-option-${r}`}
                  className={`tsl-choice${selected ? ' tsl-choice--picked' : ''}`}
                  onClick={() => {
                    setGoal(r);
                    nav(paths.home());
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: tokens.space.lg }}>
                    <span style={{ color: tokens.color.accent, display: 'flex' }}>
                      <Icon name={fb.icon} size={tokens.icon.lg} />
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', paddingBlock: tokens.space.sm }}>
                      <strong style={{ fontSize: tokens.font.size.large }}>{ROUTE_LABELS[r]}</strong>
                      <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>
                        {route?.endpoint ?? fb.endpoint}
                        {route ? `・每天 ${route.dailyMinutes} 分鐘` : ''}
                      </span>
                    </span>
                  </span>
                  {selected ? (
                    <span style={{ color: tokens.color.accent, fontSize: tokens.font.size.small }}>目前的目標</span>
                  ) : (
                    <span style={{ color: tokens.color.muted, display: 'flex' }}>
                      <Icon name="forward" />
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </main>
      <SiteFooter maxWidth={tokens.layout.narrowWidth} />
    </div>
  );
}

/* ---------- 錯題本 ---------- */

export function MistakesPage() {
  const { content, progressQueries, clock } = useServices();
  const snapshot = useProgress((s) => s.snapshot);
  const [practicing, setPracticing] = useState(false);
  if (practicing) return <MistakesPracticeRunner />;
  const now = clock.now();
  const all = Object.values(snapshot.mistakes)
    .filter((m): m is MistakeEntry => !!m)
    .sort((a, b) => a.dueAt - b.dueAt);
  const due = progressQueries.dueMistakes(snapshot, now);
  const label = (m: MistakeEntry) => {
    const p = parseItemId(m.itemId);
    return p.kind === 'sign' ? (content.getSign(p.id)?.gloss ?? p.id) : (content.getSentence(p.id)?.zh ?? p.id);
  };
  return (
    <NavPage>
      <PageTitle>錯題本</PageTitle>
      <Muted>答錯的詞會隔 1、3、7 天再考，連續答對 3 次就離開錯題本。</Muted>
      {all.length === 0 ? (
        <Notice>目前沒有錯題。</Notice>
      ) : (
        <ol style={{ listStyle: 'none', padding: 0, borderTop: `1px solid ${tokens.color.line}` }}>
          {all.map((m) => {
            const isDue = m.dueAt <= now;
            const mastery = snapshot.items[m.itemId]?.mastery ?? 0;
            return (
              <li key={m.itemId} className="tsl-maprow">
                <span style={{ flex: 1, fontWeight: tokens.font.weight.medium }}>{label(m)}</span>
                <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>{MASTERY_LABELS[mastery]}・連對 {m.streak} / 3</span>
                <span style={{ color: isDue ? tokens.color.accent : tokens.color.muted, fontSize: tokens.font.size.small }}>
                  {isDue ? '今天要考' : `${dateKey(m.dueAt)} 再考`}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <div>
        <Button variant="primary" disabled={due.length === 0} onClick={() => setPracticing(true)}>
          {due.length > 0 ? `練習今天的 ${due.length} 題` : '今天沒有要練的'}
        </Button>
      </div>
    </NavPage>
  );
}

/* ---------- 設定 ---------- */

export function SettingsPage() {
  const goal = useProgress((s) => s.snapshot.goal);
  const exportProgress = useProgress((s) => s.exportProgress);
  const importProgress = useProgress((s) => s.importProgress);
  const settings = usePlayerSettings();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);

  const download = () => {
    const blob = new Blob([exportProgress()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tsl-progress.json';
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ tone: 'info', text: '已匯出進度檔。' });
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    const r = importProgress(await f.text());
    setMessage(r.ok ? { tone: 'info', text: '已匯入進度。' } : { tone: 'warn', text: `匯入失敗：${r.error}` });
  };

  return (
    <NavPage>
      <PageTitle>設定</PageTitle>
      <Card>
        <SectionTitle>目標</SectionTitle>
        <p data-testid="settings-goal">{goal ? ROUTE_LABELS[goal] : '還沒選'}</p>
        <div>
          <ButtonLink to={paths.goal()} data-testid="settings-change-goal">
            換目標
          </ButtonLink>
        </div>
      </Card>
      <Card>
        <SectionTitle>播放</SectionTitle>
        <HandednessToggle value={settings.dominantHand} onChange={settings.setDominantHand} />
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, flexWrap: 'wrap' }}>
          <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>上課速度</span>
          <SpeedPicker value={settings.speed === 'natural' ? 'normal' : settings.speed} onChange={settings.setSpeed} />
        </div>
      </Card>
      <Card>
        <SectionTitle>進度檔</SectionTitle>
        <Muted small>進度存在這台電腦的瀏覽器。換電腦時先匯出，再到新電腦匯入。</Muted>
        <div style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
          <Button variant="primary" data-testid="settings-export" onClick={download}>
            匯出進度
          </Button>
          <Button data-testid="settings-import" onClick={() => fileRef.current?.click()}>
            匯入進度
          </Button>
          <input ref={fileRef} data-testid="settings-import-file" type="file" accept="application/json,.json" aria-label="選進度檔" hidden onChange={(e) => {
              const input = e.target;
              void upload(input.files?.[0]).then(() => {
                input.value = '';
              });
            }} />
        </div>
        {message && (
          <div data-testid="settings-message" data-tone={message.tone}>
            <Notice tone={message.tone}>{message.text}</Notice>
          </div>
        )}
      </Card>
    </NavPage>
  );
}

/* ---------- 第 2 波才做的頁面 ---------- */

export function makeComingSoon(title: string) {
  const Page = () => (
    <NavPage>
      <PageTitle>{title}</PageTitle>
      <Notice>這一頁還在做，先回課程繼續上課。</Notice>
      <div>
        <ButtonLink to={paths.home()} variant="primary">
          回課程
        </ButtonLink>
      </div>
    </NavPage>
  );
  Page.displayName = title;
  return Page;
}
