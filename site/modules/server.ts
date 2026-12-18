// The backend of the site's modules, installed by the api and the worker when they start (site/modules/index.ts).
import type { ServerModule } from "@aihot/backend/modules";
import { dailyFeishu } from "@aihot/daily-feishu/server";
import { fundingFeed } from "@aihot/funding-feed/server";
import { tenderWatch } from "@aihot/tender-watch/server";

export const SERVER_MODULES: readonly ServerModule[] = [dailyFeishu, fundingFeed, tenderWatch];
