import type { MarketCandle, MarketInterval } from '@/utils/binanceMarket';
import { simpleMovingAverage } from '@/utils/binanceMarket';
import { timestampWithPattern } from '@/utils/formatters/timeformat';

export const MA_PERIODS = [7, 25, 99] as const;
export const MA_COLORS: Record<(typeof MA_PERIODS)[number], string> = {
  7: '#F0B90B',
  25: '#E040A0',
  99: '#9C7CF4',
};

export interface TradeMarker {
  time: number;
  price: number;
  kind: 'entry' | 'exit';
}

const AXIS_PATTERN: Record<MarketInterval, string> = {
  '1s': 'HH:mm:ss',
  '1m': 'HH:mm',
  '15m': 'MM-dd HH:mm',
  '1h': 'MM-dd HH:mm',
  '4h': 'MM-dd HH:mm',
  '1d': 'yyyy-MM-dd',
  '1w': 'yyyy-MM-dd',
};

export function formatCandleTime(time: number, interval: MarketInterval): string {
  return timestampWithPattern(time, AXIS_PATTERN[interval]);
}

/** Index of the candle that contains `time` (last candle opening at or before it), or -1. */
export function candleIndexAt(candles: readonly MarketCandle[], time: number): number {
  let low = 0;
  let high = candles.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if ((candles[mid]?.time ?? Infinity) <= time) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

export function movingAverages(candles: readonly MarketCandle[]) {
  const closes = candles.map((c) => c.close);
  return MA_PERIODS.map((period) => ({ period, values: simpleMovingAverage(closes, period) }));
}
