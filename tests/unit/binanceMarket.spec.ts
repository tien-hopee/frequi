import { describe, it, expect } from 'vitest';
import {
  mergeCandle,
  parseKline,
  simpleMovingAverage,
  supportedIntervals,
  toBinanceSymbol,
} from '@/utils/binanceMarket';
import type { MarketCandle } from '@/utils/binanceMarket';

const candle = (time: number, close: number): MarketCandle => ({
  time,
  open: close,
  high: close,
  low: close,
  close,
  volume: 1,
});

describe('toBinanceSymbol', () => {
  it('maps spot pairs', () => {
    expect(toBinanceSymbol('BTC/USDT')).toEqual({ symbol: 'BTCUSDT', market: 'spot' });
  });
  it('maps futures pairs', () => {
    expect(toBinanceSymbol('1000PEPE/USDT:USDT')).toEqual({
      symbol: '1000PEPEUSDT',
      market: 'futures',
    });
  });
});

describe('supportedIntervals', () => {
  it('offers 1s on spot only', () => {
    expect(supportedIntervals('spot')).toContain('1s');
    expect(supportedIntervals('futures')).not.toContain('1s');
  });
});

describe('parseKline', () => {
  it('reads numeric fields from a REST row', () => {
    expect(parseKline([1000, '1.5', '2', '1', '1.8', '10.25', 1999])).toEqual({
      time: 1000,
      open: 1.5,
      high: 2,
      low: 1,
      close: 1.8,
      volume: 10.25,
    });
  });
});

describe('mergeCandle', () => {
  const base = [candle(1, 10), candle(2, 11)];

  it('replaces the last candle of the same period', () => {
    expect(mergeCandle(base, candle(2, 12)).map((c) => c.close)).toEqual([10, 12]);
  });
  it('appends a new period', () => {
    expect(mergeCandle(base, candle(3, 13)).map((c) => c.time)).toEqual([1, 2, 3]);
  });
  it('ignores older candles', () => {
    expect(mergeCandle(base, candle(1, 99))).toEqual(base);
  });
  it('trims to the max length', () => {
    expect(mergeCandle(base, candle(3, 13), 2).map((c) => c.time)).toEqual([2, 3]);
  });
  it('does not mutate the input', () => {
    mergeCandle(base, candle(3, 13));
    expect(base).toHaveLength(2);
  });
});

describe('simpleMovingAverage', () => {
  it('returns null until the period is filled', () => {
    expect(simpleMovingAverage([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3]);
  });
  it('rejects a non-positive period', () => {
    expect(() => simpleMovingAverage([1], 0)).toThrow();
  });
});

describe('candleIndexAt', () => {
  it('finds the candle containing a timestamp', async () => {
    const { candleIndexAt } = await import('@/utils/charts/marketChartOptions');
    const list = [candle(100, 1), candle(200, 1), candle(300, 1)];
    expect(candleIndexAt(list, 250)).toBe(1);
    expect(candleIndexAt(list, 300)).toBe(2);
    expect(candleIndexAt(list, 999)).toBe(2);
    expect(candleIndexAt(list, 50)).toBe(-1);
    expect(candleIndexAt([], 50)).toBe(-1);
  });
});

describe('priceDecimalsFor', () => {
  it('scales decimals with price magnitude', async () => {
    const { priceDecimalsFor } = await import('@/utils/binanceMarket');
    expect(priceDecimalsFor(60577.58)).toBe(2);
    expect(priceDecimalsFor(73.54)).toBe(4);
    expect(priceDecimalsFor(0.05926)).toBe(5);
    expect(priceDecimalsFor(0.00001234)).toBe(8);
  });
});
