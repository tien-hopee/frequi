import { describe, it, expect } from 'vitest';
import type { Trade } from '@/types';
import { tradeFees } from '@/utils/tradeFees';

const trade = (fields: Record<string, unknown>) => fields as unknown as Trade;

describe('tradeFees', () => {
  it('estimates the exit fee of an open trade at the current rate', () => {
    const fees = tradeFees(
      trade({
        is_open: true,
        amount: 0.001,
        open_rate: 60000,
        current_rate: 61000,
        fee_open: 0.001,
        fee_open_cost: 0.06,
        fee_close: 0.001,
      }),
    );
    expect(fees.open).toBeCloseTo(0.06);
    expect(fees.close).toBeCloseTo(0.061);
    expect(fees.closeIsEstimate).toBe(true);
    expect(fees.total).toBeCloseTo(0.121);
  });

  it('uses the recorded exit fee of a closed trade', () => {
    const fees = tradeFees(
      trade({
        is_open: false,
        amount: 0.001,
        open_rate: 60000,
        close_rate: 62000,
        fee_open_cost: 0.06,
        fee_close: 0.001,
        fee_close_cost: 0.062,
      }),
    );
    expect(fees.close).toBeCloseTo(0.062);
    expect(fees.closeIsEstimate).toBe(false);
  });

  it('derives fees from the rate when the exchange charged the base coin', () => {
    const fees = tradeFees(
      trade({
        is_open: true,
        quote_currency: 'USDT',
        amount: 0.001,
        open_rate: 60000,
        current_rate: 60000,
        fee_open: 0.001,
        fee_open_cost: 0.000001,
        fee_open_currency: 'BTC',
        fee_close: 0.001,
      }),
    );
    expect(fees.open).toBeCloseTo(0.06);
  });

  it('derives the closed exit fee from the rate when charged in BNB', () => {
    const fees = tradeFees(
      trade({
        is_open: false,
        quote_currency: 'USDT',
        amount: 1,
        open_rate: 100,
        close_rate: 110,
        fee_open: 0.001,
        fee_open_cost: 0.1,
        fee_open_currency: 'USDT',
        fee_close: 0.00075,
        fee_close_cost: 0.00012,
        fee_close_currency: 'BNB',
      }),
    );
    expect(fees.close).toBeCloseTo(0.0825);
    expect(fees.closeIsEstimate).toBe(true);
  });

  it('derives the entry fee when its cost is missing', () => {
    const fees = tradeFees(
      trade({ is_open: true, amount: 2, open_rate: 10, current_rate: 10, fee_open: 0.001 }),
    );
    expect(fees.open).toBeCloseTo(0.02);
    expect(fees.close).toBeCloseTo(0.02);
  });
});
