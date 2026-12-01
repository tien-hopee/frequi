import { describe, it, expect } from 'vitest';
import type { BotState } from '@/types';
import { botModeOf } from '@/utils/botMode';

const state = (fields: Record<string, unknown>) => fields as Partial<BotState>;

describe('botModeOf', () => {
  it('detects the webserver (backtest) bot', () => {
    expect(botModeOf(state({ runmode: 'webserver', dry_run: true }))).toBe('backtest');
  });
  it('detects dry-run before demo', () => {
    expect(botModeOf(state({ runmode: 'dry_run', dry_run: true, demo_trading: true }))).toBe(
      'dryrun',
    );
  });
  it('detects exchange demo trading', () => {
    expect(botModeOf(state({ runmode: 'live', dry_run: false, demo_trading: true }))).toBe('demo');
  });
  it('treats a non dry-run, non demo bot as live', () => {
    expect(botModeOf(state({ runmode: 'live', dry_run: false }))).toBe('live');
  });
  it('is unknown before the bot state loads', () => {
    expect(botModeOf(undefined)).toBe('unknown');
    expect(botModeOf(state({}))).toBe('unknown');
  });
});
