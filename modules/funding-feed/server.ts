// 36Kr and PEdaily funding news (设计方案 6.6): read hourly with the rest of collection, filtered by keywords
// before anything is stored.
import { collectionEnabled } from "@aihot/backend/config";
import type { ServerModule } from "@aihot/backend/modules";
import { collectFunding } from "./backend/collect.ts";

export const fundingFeed: ServerModule = {
  name: "funding-feed",
  schedules: [{ name: "funding-feed.collect", cron: "7 * * * *", run: () => collectFunding(), when: collectionEnabled }],
};
