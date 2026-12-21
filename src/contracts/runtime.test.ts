import { describe, expect, it } from 'vitest';
import { DAY_MS, createFakeClock, createManualFrameClock, createSeededRng, dateKey, shuffle } from './runtime';

describe('runtime', () => {
  it('假時鐘可以撥時間', () => {
    const c = createFakeClock(1000);
    expect(c.now()).toBe(1000);
    c.advance(500);
    c.advanceDays(1);
    expect(c.now()).toBe(1500 + DAY_MS);
  });

  it('dateKey 用台灣時間切日', () => {
    // UTC 12/21 16:30 = 台灣 12/22 00:30
    expect(dateKey(Date.UTC(2026, 11, 21, 16, 30))).toBe('2026-12-22');
    expect(dateKey(Date.UTC(2026, 11, 21, 15, 59))).toBe('2026-12-21');
  });

  it('同一個 seed 出一樣的亂數', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    const xs = Array.from({ length: 5 }, () => a.next());
    expect(xs).toEqual(Array.from({ length: 5 }, () => b.next()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(shuffle(createSeededRng(1), [1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('手動影格時鐘', () => {
    const fc = createManualFrameClock();
    let t = 0;
    const off = fc.onFrame((dt) => (t += dt));
    fc.tick(0.5);
    off();
    fc.tick(0.5);
    expect(t).toBe(0.5);
  });
});
