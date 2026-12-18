// The day's daily as one card to the content groups (设计方案 8): checked a few minutes after each
// compose run, sent once per issue through the engine's deliveries (dedupe, safety valve, recovery).
import { config } from "@aihot/backend/config";
import type { ServerModule } from "@aihot/backend/modules";
import { dailyDelivery, pushDueDaily } from "./backend/push.ts";

export const dailyFeishu: ServerModule = {
  name: "daily-feishu",
  delivery: { subjectKind: "daily", load: dailyDelivery },
  schedules: [{ name: "daily-feishu.push", cron: "5,35 * * * *", missed: "once", run: () => pushDueDaily(), when: () => config.feishuContentPushEnabled }],
};
