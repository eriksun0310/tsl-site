/**
 * 單線條 SVG 圖示組。全部 24×24 視框、線寬來自 tokens、顏色跟著文字（currentColor）。
 * 畫面不用 emoji，一律用這裡的圖示。
 */
import { tokens } from '@/design/tokens';

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  play: 'M8 5.5v13l11-6.5z',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  replay: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4.2h4.2',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z',
  home: 'M4 11l8-6.5 8 6.5M6.5 9.5V20h11V9.5',
  review: 'M12 7v5l3 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
  book: 'M4.5 5.5c2.5-1 5-1 7.5.5v13c-2.5-1.5-5-1.5-7.5-.5zM19.5 5.5c-2.5-1-5-1-7.5.5v13c2.5-1.5 5-1.5 7.5-.5z',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8',
  chat: 'M4.5 6.5h15v9h-8l-4 3.5v-3.5h-3z',
  hand: 'M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11.5V5a1.5 1.5 0 0 1 3 0v6.5M14 11.5V6.5a1.5 1.5 0 0 1 3 0V14c0 3.5-2.5 6.5-6 6.5-2.5 0-4-1.2-5.2-3L4 14.5a1.4 1.4 0 0 1 2.3-1.6L8 14.5',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5.5M12 7.5v.5',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.5v.3',
  external: 'M14 4.5h5.5V10M19.5 4.5L11 13M17.5 14v5.5h-13v-13H10',
  target: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.5v1',
  speed: 'M4.5 16a7.5 7.5 0 1 1 15 0M12 16l3.5-4.5',
  swap: 'M7 8h12l-3.5-3.5M17 16H5l3.5 3.5',
  flag: 'M6 20.5V4.5M6 5h11l-2.5 4 2.5 4H6',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = tokens.icon.md, label }: { name: IconName; size?: number; label?: string }) {
  const filled = name === 'play';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={{ flex: 'none' }}
    >
      <path
        d={PATHS[name]}
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={tokens.icon.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
