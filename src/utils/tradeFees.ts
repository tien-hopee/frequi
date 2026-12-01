import type { Trade } from '@/types';

export interface TradeFees {
  /** Entry fee in the quote currency. */
  open: number;
  /** Exit fee in the quote currency: actual once closed, estimated at the current rate while open. */
  close: number;
  closeIsEstimate: boolean;
  total: number;
}

/**
 * Fees of a trade in its quote currency. fee_*_cost is only used when the fee was charged in the
 * quote currency; when the exchange charged another asset (base coin, BNB) the cost is derived
 * from the fee rate, so totals never mix units.
 */
export function tradeFees(trade: Trade): TradeFees {
  const quote = trade.quote_currency;
  const inQuote = (currency: string | null | undefined) =>
    !currency || !quote || currency === quote;
  const open =
    trade.fee_open_cost != null && inQuote(trade.fee_open_currency)
      ? trade.fee_open_cost
      : trade.amount * trade.open_rate * (trade.fee_open ?? 0);
  const closed =
    !trade.is_open && trade.fee_close_cost != null && inQuote(trade.fee_close_currency);
  const exitRate = trade.is_open
    ? (trade.current_rate ?? trade.open_rate)
    : (trade.close_rate ?? trade.open_rate);
  const close = closed
    ? (trade.fee_close_cost ?? 0)
    : trade.amount * exitRate * (trade.fee_close ?? trade.fee_open ?? 0);
  return { open, close, closeIsEstimate: !closed, total: open + close };
}
