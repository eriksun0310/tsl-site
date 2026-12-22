/**
 * 頁面外框：全站 CSS、頂部列、頁尾（辭典連結、角色授權，GOAL A16）。
 */
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useProgress, useServices } from '@/app/services';
import { tokens } from '@/design/tokens';
import { globalCss } from '@/design/globalCss';
import { paths } from '@/contracts/paths';
import { ButtonLink, ProgressBar } from './basics';
import { Icon } from './Icon';
import type { IconName } from './Icon';

export const DICTIONARY_URL = 'https://twtsl.ccu.edu.tw/TSL/';
export const ROCKETBOX_URL = 'https://github.com/microsoft/Microsoft-Rocketbox';
export const ROCKETBOX_LICENSE_URL = 'https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE';
export const TCMB_URL = 'https://tcmb.culture.tw/';
export const CC_BY_URL = 'https://creativecommons.org/licenses/by/3.0/tw/';
export const SITE_NAME = '手語練習室';

export function GlobalStyle() {
  return <style>{globalCss}</style>;
}

/** 頁尾：原型說明、辭典連結、角色授權（每頁都有） */
export function SiteFooter({ maxWidth = tokens.layout.maxWidth }: { maxWidth?: string }) {
  return (
    <footer
      data-testid="site-footer"
      style={{
        maxWidth,
        margin: '0 auto',
        padding: `${tokens.space.lg} ${tokens.space.xl} ${tokens.space.xxl}`,
        fontSize: tokens.font.size.caption,
        color: tokens.color.muted,
        display: 'flex',
        flexWrap: 'wrap',
        gap: `${tokens.space.xs} ${tokens.space.lg}`,
      }}
    >
      <span>學習用原型：比法說明會對照辭典確認，標「未審」的還沒有人審過。</span>
      <a href={DICTIONARY_URL} target="_blank" rel="noreferrer">
        台灣手語線上辭典
      </a>
      <span>
        台南手語詞彙：
        <a href={TCMB_URL} target="_blank" rel="noreferrer">
          國家文化記憶庫
        </a>
        ，李仰豪 原話、吳家瑜 演示，啟妍有限公司 建檔，
        <a href={CC_BY_URL} target="_blank" rel="noreferrer">
          CC BY 3.0 TW
        </a>
        （動作是本站依文字說明重新製作，未審）
      </span>
      <span>
        3D 角色：
        <a href={ROCKETBOX_URL} target="_blank" rel="noreferrer">
          Microsoft Rocketbox
        </a>
        （
        <a href={ROCKETBOX_LICENSE_URL} target="_blank" rel="noreferrer">
          MIT 授權
        </a>
        ）
      </span>
    </footer>
  );
}

/**
 * 有頂部列的頁面（上課、小考、複習…）。
 * left：返回或關閉按鈕；right：步驟文字和進度條。
 */
export function FocusPage({
  title,
  back,
  backLabel,
  backIcon = 'back',
  progress,
  progressText,
  width = tokens.layout.maxWidth,
  children,
}: {
  title?: ReactNode;
  back: string;
  backLabel: string;
  backIcon?: IconName;
  progress?: number;
  progressText?: string;
  width?: string;
  children: ReactNode;
}) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <GlobalStyle />
      <header style={{ borderBottom: `1px solid ${tokens.color.line}` }}>
        <div
          style={{
            maxWidth: width,
            margin: '0 auto',
            padding: `${tokens.space.md} ${tokens.space.xl}`,
            display: 'flex',
            alignItems: 'center',
            gap: `${tokens.space.sm} ${tokens.space.lg}`,
            flexWrap: 'wrap',
          }}
        >
          <ButtonLink to={back} iconOnly icon={backIcon} aria-label={backLabel} />
          {title && (
            <h1 style={{ fontSize: tokens.font.size.body, fontWeight: tokens.font.weight.bold, flex: '1 1 160px', lineHeight: tokens.font.lineHeight }}>
              {title}
            </h1>
          )}
          {progressText && (
            <span style={{ fontSize: tokens.font.size.small, color: tokens.color.muted, flex: 'none' }}>{progressText}</span>
          )}
          {progress !== undefined && (
            <span style={{ display: 'flex', flex: title ? `0 1 ${tokens.bar.width}` : '1 1 160px', minWidth: tokens.space.huge }}>
              <ProgressBar value={progress} label={progressText ?? '進度'} />
            </span>
          )}
        </div>
      </header>
      <main
        style={{
          width: '100%',
          maxWidth: width,
          margin: '0 auto',
          padding: `${tokens.space.xl} ${tokens.space.xl} ${tokens.space.xxxl}`,
          display: 'flex',
          flexDirection: 'column',
          gap: tokens.space.xl,
          flex: 1,
        }}
      >
        {children}
      </main>
      <SiteFooter maxWidth={width} />
    </div>
  );
}

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

/** 左側選單。速度階梯、對話練習只在路線開了這個功能時出現（A11） */
function useNavItems(): NavItem[] {
  const { content } = useServices();
  const goal = useProgress((s) => s.snapshot.goal);
  const features = (goal ? content.getRoute(goal)?.features : undefined) ?? [];
  return [
    { to: paths.home(), label: '課程', icon: 'home', end: true },
    { to: paths.review(), label: '複習', icon: 'review' },
    { to: paths.mistakes(), label: '錯題本', icon: 'book' },
    ...(features.includes('speed-ladder') ? [{ to: paths.speedLadder(), label: '速度階梯', icon: 'speed' as const }] : []),
    ...(features.includes('dialogue') ? [{ to: paths.dialogue(), label: '對話練習', icon: 'chat' as const }] : []),
    { to: paths.settings(), label: '設定', icon: 'settings' },
  ];
}

/** 有左側選單的頁面（首頁、錯題本、設定） */
export function NavPage({ children }: { children: ReactNode }) {
  const items = useNavItems();
  return (
    <div>
      <GlobalStyle />
      <div className="tsl-home">
        <nav aria-label="主選單" className="tsl-sidebar">
          <span className="tsl-brand" style={{ fontSize: tokens.font.size.brand, fontWeight: tokens.font.weight.bold, padding: `0 ${tokens.space.md} ${tokens.space.lg}` }}>
            {SITE_NAME}
          </span>
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="tsl-navlink">
              <Icon name={n.icon} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div style={{ flex: '999 1 560px', minWidth: 0 }}>
          <main className="tsl-home-main">{children}</main>
          <SiteFooter maxWidth={tokens.layout.homeWidth} />
        </div>
      </div>
    </div>
  );
}

export function PageTitle({ children, display }: { children: ReactNode; display?: boolean }) {
  return (
    <h1
      className={display ? 'tsl-display' : undefined}
      style={{
        fontSize: display ? tokens.font.size.display : tokens.font.size.hero,
        lineHeight: tokens.font.lineHeightTight,
        fontWeight: tokens.font.weight.bold,
      }}
    >
      {children}
    </h1>
  );
}

/** 通知框（說明、警告） */
export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  const warn = tone === 'warn';
  return (
    <div
      role={warn ? 'alert' : 'status'}
      style={{
        display: 'flex',
        gap: tokens.space.md,
        alignItems: 'flex-start',
        padding: `${tokens.space.md} ${tokens.space.lg}`,
        borderRadius: tokens.radius.lg,
        border: `1px solid ${warn ? tokens.color.warnLine : tokens.color.line}`,
        background: warn ? tokens.color.warnSoft : tokens.color.panel,
        color: warn ? tokens.color.warnInk : tokens.color.ink,
      }}
    >
      <span style={{ paddingTop: tokens.space.xs, display: 'flex' }}>
        <Icon name={warn ? 'alert' : 'info'} />
      </span>
      <div>{children}</div>
    </div>
  );
}

/** 白底卡片 */
export function Card({ children, gap = tokens.space.md }: { children: ReactNode; gap?: string }) {
  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap,
        padding: `${tokens.space.xl} ${tokens.space.xl}`,
        background: tokens.color.panel,
        border: `1px solid ${tokens.color.line}`,
        borderRadius: tokens.radius.lg,
      }}
    >
      {children}
    </section>
  );
}
