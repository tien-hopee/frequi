import type { MaybeRefOrGetter, Ref } from 'vue';
import type {
  CandlestickData,
  HistogramData,
  IChartApi,
  ISeriesApi,
  ISeriesMarkersPluginApi,
  LineData,
  SeriesMarker,
  Time,
  UTCTimestamp,
} from 'lightweight-charts';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
} from 'lightweight-charts';
import type { MarketCandle, MarketInterval } from '@/utils/binanceMarket';
import type { TradeMarker } from '@/utils/charts/marketChartOptions';
import {
  MA_COLORS,
  candleIndexAt,
  formatCandleTime,
  movingAverages,
} from '@/utils/charts/marketChartOptions';

export interface MarketChartTheme {
  background: string;
  text: string;
  grid: string;
  border: string;
  up: string;
  down: string;
}

const toTime = (ms: number) => Math.floor(ms / 1000) as UTCTimestamp;
const VOLUME_OPACITY = '80'; // hex alpha appended to the up/down colour
const INTERVAL_MS: Record<MarketInterval, number> = {
  '1s': 1_000,
  '1m': 60_000,
  '15m': 900_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
  '1w': 604_800_000,
};
const intervalMs = (interval: MarketInterval) => INTERVAL_MS[interval];

/**
 * Exchange-style candle chart (TradingView Lightweight Charts) bound to reactive candles.
 * Live ticks update only the last bar; a new pair or interval reloads the whole series.
 */
export function useLightweightMarketChart(params: {
  container: Ref<HTMLElement | null>;
  candles: Ref<MarketCandle[]>;
  interval: MaybeRefOrGetter<MarketInterval>;
  markers: MaybeRefOrGetter<TradeMarker[]>;
  theme: MaybeRefOrGetter<MarketChartTheme>;
  priceDecimals: MaybeRefOrGetter<number>;
  labels: MaybeRefOrGetter<{ entry: string; exit: string }>;
}) {
  const hoverIndex = ref<number>();

  let chart: IChartApi | undefined;
  let candleSeries: ISeriesApi<'Candlestick'> | undefined;
  let volumeSeries: ISeriesApi<'Histogram'> | undefined;
  let maSeries: { period: number; series: ISeriesApi<'Line'> }[] = [];
  // Jump to the newest candle only after a pair or interval change, not on every reload.
  let scrollOnReload = true;
  let markerPlugin: ISeriesMarkersPluginApi<Time> | undefined;
  // Identity of the data currently drawn, to tell a live tick from a full reload.
  let drawnLastTime: number | undefined;
  let drawnLength = 0;

  function themeOptions(theme: MarketChartTheme) {
    return {
      layout: {
        background: { type: ColorType.Solid, color: theme.background },
        textColor: theme.text,
        fontFamily: getComputedStyle(document.documentElement).fontFamily,
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: theme.grid },
        horzLines: { color: theme.grid },
      },
      rightPriceScale: { borderColor: theme.border },
      timeScale: { borderColor: theme.border },
    };
  }

  function seriesColors(theme: MarketChartTheme) {
    return {
      upColor: theme.up,
      downColor: theme.down,
      borderUpColor: theme.up,
      borderDownColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
    };
  }

  function priceFormat(decimals: number) {
    return { type: 'price' as const, precision: decimals, minMove: 1 / 10 ** decimals };
  }

  function volumeBar(candle: MarketCandle, theme: MarketChartTheme): HistogramData<Time> {
    const color = candle.close >= candle.open ? theme.up : theme.down;
    return { time: toTime(candle.time), value: candle.volume, color: `${color}${VOLUME_OPACITY}` };
  }

  function candleBar(candle: MarketCandle): CandlestickData<Time> {
    return {
      time: toTime(candle.time),
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    };
  }

  function drawMovingAverages(candles: readonly MarketCandle[]) {
    const averages = movingAverages(candles);
    maSeries.forEach(({ period, series }) => {
      const values = averages.find((a) => a.period === period)?.values ?? [];
      const points: LineData<Time>[] = [];
      values.forEach((value, i) => {
        const candle = candles[i];
        if (value !== null && value !== undefined && candle) {
          points.push({ time: toTime(candle.time), value });
        }
      });
      series.setData(points);
    });
  }

  function drawMarkers() {
    const candles = params.candles.value;
    const labels = toValue(params.labels);
    const theme = toValue(params.theme);
    const markers: SeriesMarker<Time>[] = toValue(params.markers)
      .map((m) => ({ m, index: candleIndexAt(candles, m.time) }))
      .filter(({ index }) => index >= 0)
      .map(({ m, index }) => ({
        time: toTime(candles[index]!.time),
        position: m.kind === 'entry' ? ('belowBar' as const) : ('aboveBar' as const),
        shape: m.kind === 'entry' ? ('arrowUp' as const) : ('arrowDown' as const),
        color: m.kind === 'entry' ? theme.up : theme.down,
        text: m.kind === 'entry' ? labels.entry : labels.exit,
      }))
      .sort((a, b) => (a.time as number) - (b.time as number));
    markerPlugin?.setMarkers(markers);
  }

  function draw() {
    const candles = params.candles.value;
    if (!chart || !candleSeries || !volumeSeries) return;
    const theme = toValue(params.theme);
    const last = candles[candles.length - 1];
    // Live tick: same series, last candle not older than the one drawn. Trimming at the candle cap
    // shifts the first candle, so the first candle is deliberately not compared.
    const isLiveTick =
      last !== undefined &&
      drawnLength > 0 &&
      drawnLastTime !== undefined &&
      last.time >= drawnLastTime &&
      last.time - drawnLastTime <= intervalMs(toValue(params.interval));

    if (isLiveTick && last) {
      candleSeries.update(candleBar(last));
      volumeSeries.update(volumeBar(last, theme));
    } else {
      candleSeries.setData(candles.map(candleBar));
      volumeSeries.setData(candles.map((c) => volumeBar(c, theme)));
      if (scrollOnReload) chart.timeScale().scrollToRealTime();
      scrollOnReload = false;
    }
    drawMovingAverages(candles);
    drawnLastTime = last?.time;
    drawnLength = candles.length;
    if (!isLiveTick) drawMarkers();
  }

  function build(el: HTMLElement) {
    const theme = toValue(params.theme);
    chart = createChart(el, {
      autoSize: true,
      ...themeOptions(theme),
      crosshair: { mode: CrosshairMode.Normal },
      localization: {
        timeFormatter: (time: Time) =>
          formatCandleTime((time as number) * 1000, toValue(params.interval)),
      },
      timeScale: {
        ...themeOptions(theme).timeScale,
        timeVisible: true,
        secondsVisible: toValue(params.interval) === '1s',
        rightOffset: 6,
        tickMarkFormatter: (time: Time) =>
          formatCandleTime((time as number) * 1000, toValue(params.interval)),
      },
    });
    candleSeries = chart.addSeries(CandlestickSeries, {
      ...seriesColors(theme),
      priceFormat: priceFormat(toValue(params.priceDecimals)),
      priceLineStyle: LineStyle.Dashed,
    });
    volumeSeries = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceFormat: { type: 'volume' },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    candleSeries.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.25 } });
    maSeries = Object.entries(MA_COLORS).map(([period, color]) => ({
      period: Number(period),
      series: chart!.addSeries(LineSeries, {
        color,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      }),
    }));
    markerPlugin = createSeriesMarkers(candleSeries, []);
    chart.subscribeCrosshairMove((param) => {
      hoverIndex.value =
        param.time === undefined
          ? undefined
          : candleIndexAt(params.candles.value, (param.time as number) * 1000);
    });
    drawnLength = 0;
    draw();
  }

  function destroy() {
    chart?.remove();
    chart = undefined;
    candleSeries = undefined;
    volumeSeries = undefined;
    maSeries = [];
    markerPlugin = undefined;
    drawnLength = 0;
  }

  watch(
    params.container,
    (el) => {
      destroy();
      if (el) build(el);
    },
    { immediate: true },
  );
  watch(params.candles, (candles) => {
    if (candles.length === 0) scrollOnReload = true;
    draw();
  });
  watch(
    () => toValue(params.interval),
    () => {
      scrollOnReload = true;
    },
  );
  watch(() => toValue(params.markers), drawMarkers);
  watch(
    () => toValue(params.theme),
    (theme) => {
      chart?.applyOptions(themeOptions(theme));
      candleSeries?.applyOptions(seriesColors(theme));
      drawnLength = 0;
      draw();
    },
  );
  watch(
    () => toValue(params.priceDecimals),
    (decimals) => candleSeries?.applyOptions({ priceFormat: priceFormat(decimals) }),
  );
  watch(
    () => toValue(params.interval),
    (interval) => chart?.applyOptions({ timeScale: { secondsVisible: interval === '1s' } }),
  );
  onScopeDispose(destroy);

  return { hoverIndex };
}
