// Tender leads from public procurement platforms (设计方案 7): searched hourly with the rest of
// collection, filtered by the 采购监控 words before anything is stored.
import { collectionEnabled } from "@aihot/backend/config";
import type { ServerModule } from "@aihot/backend/modules";
import { collectTenders } from "./backend/collect.ts";

export const tenderWatch: ServerModule = {
  name: "tender-watch",
  schedules: [{ name: "tender-watch.collect", cron: "17 * * * *", run: () => collectTenders(), when: collectionEnabled }],
};
