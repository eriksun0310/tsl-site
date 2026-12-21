/**
 * 設計 tokens（S2 擁有；S0 先放最小版本讓骨架能跑，S2 可以擴充）。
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
  },
  font: {
    family: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif',
    size: { small: '15px', body: '17px', large: '19px', title: '22px', hero: '28px' },
    weight: { regular: 400, medium: 500, bold: 700 },
    lineHeight: 1.7,
  },
  space: { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '24px', xxl: '32px' },
  radius: { sm: '6px', md: '8px', lg: '12px', round: '50%' },
  layout: { maxWidth: '1120px', mobileBreakpoint: 768 },
} as const;

export type Tokens = typeof tokens;
