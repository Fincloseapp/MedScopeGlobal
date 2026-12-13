import { ensureDailyPlan, handleAutopilotRequest, type AutopilotEnv } from "../src/autopilot/handler";

type ScheduledController = {
  cron: string;
  scheduledTime: number;
};

/**
 * Schedules the daily render pair. The PC renders; this worker never receives video bytes.
 * Set AUTOPILOT_TOKEN with `wrangler secret put AUTOPILOT_TOKEN`. Do not write it into the repo.
 */
export default {
  async fetch(request: Request, env: AutopilotEnv): Promise<Response> {
    return handleAutopilotRequest(request, env);
  },
  async scheduled(_controller: ScheduledController, env: AutopilotEnv): Promise<void> {
    await ensureDailyPlan(env, new Date());
  },
};
