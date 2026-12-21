/**
 * 設計 tokens（S2 擁有；S0 先放最小版本讓骨架能跑，S2 擴充）。
 * 值取自 reference/ui/Calm*.dc.html 與 docs/dev-plan.md「原型基準」。
 * 規則：元件的顏色、字級、間距只能用這裡的值。
 * 為了不弄壞其他人，已經存在的 key 請只加不改名。
 */
export const tokens = {
  color: {
    bg: '#F4F5F2',
    panel: '#FFFFFF',
    ink: '#1F2A27',
    muted: '#55635E',
    line: '#DCE1DD',
    soft: '#E3ECE8',
    accent: '#2E6B5B',
    accentInk: '#FFFFFF',
    /** 右手：一定同時寫「右手」 */
    right: '#E98A3F',
    /** 左手：一定同時寫「左手」 */
    left: '#7FA8E6',
    /** 3D 舞台背景（中） */
    stage: '#66736D',
    /** 位置圈、指向箭頭 */
    marker: '#E0A100',
    /* ---- S2 新增 ---- */
    /** 主色滑過 */
    accentHover: '#1F4D41',
    /** 進度條底 */
    track: '#E3E7E4',
    /** 較深的框線（未開始的圈） */
    lineStrong: '#B9C2BD',
    /** 答錯 */
    danger: '#B5473A',
    dangerSoft: '#F7E9E6',
    dangerInk: '#8E3328',
    /** 「未審」提示 */
    warnSoft: '#FBF1DC',
    warnInk: '#7A5A00',
    warnLine: '#E7CF97',
  },
  font: {
    family: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif',
    size: {
      small: '15px',
      body: '17px',
      large: '19px',
      title: '22px',
      hero: '28px',
      /* ---- S2 新增 ---- */
      /** 標籤、角落小字 */
      caption: '14px',
      /** 詞的切換按鈕 */
      tab: '18px',
      /** 首頁數字 */
      stat: '26px',
      /** 首頁大標 */
      display: '34px',
      /** 品牌名 */
      brand: '20px',
      /** 手形表格子、手形題選項的大字（注音、字母、數字） */
      glyph: '40px',
    },
    weight: { regular: 400, medium: 500, bold: 700 },
    lineHeight: 1.7,
    /* ---- S2 新增 ---- */
    lineHeightTight: 1.35,
  },
  space: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
    xxl: '32px',
    /* ---- S2 新增 ---- */
    xxxl: '40px',
    huge: '56px',
  },
  radius: {
    sm: '6px',
    md: '8px',
    lg: '12px',
    round: '50%',
    /* ---- S2 新增 ---- */
    /** 主要按鈕、選項 */
    button: '10px',
    bar: '3px',
  },
  layout: {
    maxWidth: '1120px',
    mobileBreakpoint: 768,
    /* ---- S2 新增 ---- */
    /** 小考頁內容寬 */
    narrowWidth: '860px',
    /** 首頁左側選單寬 */
    sidebarWidth: '240px',
    /** 首頁內容寬 */
    homeWidth: '1020px',
  },
  /* ---- S2 新增 ---- */
  /** 可點元件的高度（觸控至少 44px） */
  control: { sm: '40px', md: '44px', tab: '48px', lg: '52px', choice: '60px', /** 手形表一格的最小寬 */ cell: '88px', /** 手形題大字選項的高 */ glyphChoice: '88px' },
  /** 單線條圖示 */
  icon: { sm: 16, md: 20, lg: 24, stroke: 1.8 },
  /** 進度條高 */
  bar: { height: '6px', width: '160px' },
  /** 播放器畫面比例（寬／高）：上課頁照播放器預設，題目用寬一點、矮一點 */
  stage: { quizAspect: 16 / 9 },
  /** 動畫 */
  motion: { fast: '120ms' },
} as const;

export type Tokens = typeof tokens;
