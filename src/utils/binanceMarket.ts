/**
 * Public Binance market data (no API key). Used for exchange-style views:
 * live prices in the pair list, 24h stats, order book and the market chart.
 * Spot pairs ("BTC/USDT") use api.binance.com; futures pairs ("BTC/USDT:USDT") use fapi.binance.com.
 */
import { ofetch } from 'ofetch';

export type BinanceMarket = 'spot' | 'futures';

export interface BinanceSymbol {
  symbol: string;
  market: BinanceMarket;
}

export interface MarketCandle {
  /** Candle open time, ms */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketTicker {
  symbol: string;
  lastPrice: number;
  changePercent: number;
  highPrice: number;
  lowPrice: number;
  /** Base asset volume over 24h */
  volume: number;
  /** Quote asset volume over 24h (e.g. USDT) */
  quoteVolume: number;
}

export interface OrderBookLevel {
  price: number;
  amount: number;
}

export interface OrderBook {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
}

export const MARKET_INTERVALS = ['1s', '1m', '15m', '1h', '4h', '1d', '1w'] as const;
export type MarketInterval = (typeof MARKET_INTERVALS)[number];

const REST_BASE: Record<BinanceMarket, string> = {
  spot: 'https://api.binance.com/api/v3',
  futures: 'https://fapi.binance.com/fapi/v1',
};

const WS_BASE: Record<BinanceMarket, string> = {
  spot: 'wss://stream.binance.com:9443/ws',
  futures: 'wss://fstream.binance.com/ws',
};

/** "BTC/USDT" -> spot BTCUSDT, "BTC/USDT:USDT" -> futures BTCUSDT. */
export function toBinanceSymbol(pair: string): BinanceSymbol {
  const [base = '', quoteWithSettle = ''] = pair.split('/');
  const [quote = '', settle] = quoteWithSettle.split(':');
  return {
    symbol: `${base}${quote}`.toUpperCase(),
    market: settle ? 'futures' : 'spot',
  };
}

/** Binance has no 1s klines for futures. */
export function supportedIntervals(market: BinanceMarket): MarketInterval[] {
  return market === 'futures' ? MARKET_INTERVALS.filter((i) => i !== '1s') : [...MARKET_INTERVALS];
}

/** A REST kline row: [openTime, open, high, low, close, volume, ...]. */
export function parseKline(row: (string | number)[]): MarketCandle {
  return {
    time: Number(row[0]),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5]),
  };
}

/** Websocket kline payload ("k" object of a kline event). */
export function parseWsKline(k: {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
  v: string;
}): MarketCandle {
  return {
    time: k.t,
    open: Number(k.o),
    high: Number(k.h),
    low: Number(k.l),
    close: Number(k.c),
    volume: Number(k.v),
  };
}

/**
 * Returns a new candle list with a live candle applied: replaces the last candle when it is
 * the same period, appends when it is a new one, ignores out-of-order (older) candles.
 * Keeps at most `maxLength` candles.
 */
export function mergeCandle(
  candles: readonly MarketCandle[],
  candle: MarketCandle,
  maxLength = 1000,
): MarketCandle[] {
  const last = candles[candles.length - 1];
  if (last && candle.time < last.time) return [...candles];
  const merged =
    last && candle.time === last.time ? [...candles.slice(0, -1), candle] : [...candles, candle];
  return merged.length > maxLength ? merged.slice(merged.length - maxLength) : merged;
}

/** Simple moving average; null until `period` values are available. */
export function simpleMovingAverage(values: readonly number[], period: number): (number | null)[] {
  if (period <= 0) throw new Error(`Moving average period must be positive, got ${period}`);
  const result: (number | null)[] = [];
  let sum = 0;
  values.forEach((value, index) => {
    sum += value;
    if (index >= period) sum -= values[index - period] ?? 0;
    result.push(index >= period - 1 ? sum / period : null);
  });
  return result;
}

export function klineStreamUrl(target: BinanceSymbol, interval: MarketInterval): string {
  return `${WS_BASE[target.market]}/${target.symbol.toLowerCase()}@kline_${interval}`;
}

export async function fetchKlines(
  target: BinanceSymbol,
  interval: MarketInterval,
  limit = 500,
): Promise<MarketCandle[]> {
  const rows = await ofetch<(string | number)[][]>(`${REST_BASE[target.market]}/klines`, {
    query: { symbol: target.symbol, interval, limit },
  });
  return rows.map(parseKline);
}

interface RawTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
}

function parseTicker(raw: RawTicker): MarketTicker {
  return {
    symbol: raw.symbol,
    lastPrice: Number(raw.lastPrice),
    changePercent: Number(raw.priceChangePercent),
    highPrice: Number(raw.highPrice),
    lowPrice: Number(raw.lowPrice),
    volume: Number(raw.volume),
    quoteVolume: Number(raw.quoteVolume),
  };
}

/** 24h tickers for many pairs, keyed by Binance symbol. One request per market. */
export async function fetch24hTickers(
  pairs: readonly string[],
): Promise<Map<string, MarketTicker>> {
  const targets = pairs.map(toBinanceSymbol);
  const result = new Map<string, MarketTicker>();
  const spot = targets.filter((t) => t.market === 'spot').map((t) => t.symbol);
  const futures = new Set(targets.filter((t) => t.market === 'futures').map((t) => t.symbol));

  if (spot.length > 0) {
    const rows = await ofetch<RawTicker[]>(`${REST_BASE.spot}/ticker/24hr`, {
      query: { symbols: JSON.stringify(spot) },
    });
    rows.forEach((row) => result.set(row.symbol, parseTicker(row)));
  }
  if (futures.size > 0) {
    // The futures endpoint has no multi-symbol filter: fetch all and keep ours.
    const rows = await ofetch<RawTicker[]>(`${REST_BASE.futures}/ticker/24hr`);
    rows
      .filter((row) => futures.has(row.symbol))
      .forEach((row) => result.set(row.symbol, parseTicker(row)));
  }
  return result;
}

export async function fetchOrderBook(target: BinanceSymbol, limit = 10): Promise<OrderBook> {
  const raw = await ofetch<{ bids: [string, string][]; asks: [string, string][] }>(
    `${REST_BASE[target.market]}/depth`,
    { query: { symbol: target.symbol, limit } },
  );
  const toLevel = ([price, amount]: [string, string]) => ({
    price: Number(price),
    amount: Number(amount),
  });
  return { bids: raw.bids.map(toLevel), asks: raw.asks.map(toLevel) };
}

/** Fixed decimals for a price so live updates keep a stable width (2 for BTC, 6 for sub-cent coins). */
export function priceDecimalsFor(price: number): number {
  if (price >= 1000) return 2;
  if (price >= 1) return 4;
  if (price >= 0.01) return 5;
  return 8;
}
