import cron from 'node-cron';
import { env } from '../config/env.js';
import { recomputeAllPerformance } from '../services/performance.service.js';
import { recomputeAllEngagement } from '../services/engagement.service.js';

// SRS 4.3 / 2.5: an isolated, scheduled background job. It runs in-process here
// but is decoupled from request handling so it never blocks the web API.
export function startScheduler() {
  if (!cron.validate(env.scoringCron)) {
    console.warn(`[scheduler] invalid SCORING_CRON "${env.scoringCron}" - background scoring disabled.`);
    return;
  }
  cron.schedule(env.scoringCron, async () => {
    const started = Date.now();
    try {
      const perf = await recomputeAllPerformance();
      const eng = await recomputeAllEngagement();
      console.log(
        `[scheduler] scoring done in ${Date.now() - started}ms - performance:${perf} members, engagement newly-flagged:${eng.flaggedNew}`
      );
    } catch (err) {
      console.error('[scheduler] scoring failed:', err.message);
    }
  });
  console.log(`[scheduler] background scoring scheduled (${env.scoringCron}).`);
}
