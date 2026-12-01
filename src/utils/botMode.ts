import type { BotState } from '@/types';
import { RunModes } from '@/types';

/** What kind of money a bot is trading with — shown as a badge so a live bot is never mistaken. */
export type BotMode = 'live' | 'demo' | 'dryrun' | 'backtest' | 'unknown';

export function botModeOf(state: Partial<BotState> | undefined): BotMode {
  if (!state || !state.runmode) return 'unknown';
  if (state.runmode === RunModes.WEBSERVER) return 'backtest';
  if (state.dry_run) return 'dryrun';
  if (state.demo_trading) return 'demo';
  return 'live';
}
