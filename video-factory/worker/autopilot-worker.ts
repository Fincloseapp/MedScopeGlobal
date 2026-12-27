import { handleAutopilotRequest } from "../src/autopilot/handler";
import { publishTick, type PublishEnv } from "../src/autopilot/publish";

type ScheduledController = {
  cron: string;
  scheduledTime: number;
};

export type WorkerEnv = PublishEnv & {
  AUTOPILOT_TOKEN?: string;
};

/**
 * Publishes from base loops already in R2. A cron tick does not render and does not need the PC.
 * Secrets, set with wrangler and never written here:
 *   npx wrangler secret put AUTOPILOT_TOKEN
 *   npx wrangler secret put AUTO_PUBLISH_WEBHOOK_URL
 */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleAutopilotRequest(request, env);
  },
  async scheduled(controller: ScheduledController, env: WorkerEnv): Promise<void> {
    const now = controller.scheduledTime > 0 ? new Date(controller.scheduledTime) : new Date();
    const result = await publishTick(env, now);
    if (!result.body.ok) throw new Error(result.body.error ?? "publish failed");
  },
};
