// Hourly: read the lists, keep the funding news, and hand it to the same writer as POST /api/ingest/items,
// so deduplication, selection and grouping are those of every other source. Several outlets reporting one
// round are merged by grouping, not here.
import { sql } from "@aihot/backend/db";
import { IngestError, ingestItems, MAX_ITEMS } from "@aihot/backend/ingest/items";
import { guardedFetch, requireOk } from "@aihot/backend/lib/http-fetch";
import { isFundingNews } from "./match.ts";
import { parseKrFeed, parsePedailyFlashes, type Report } from "./parse.ts";

interface Feed {
  sourceId: string;
  sourceName: string;
  lists: Array<{ url: string; read: (body: string, now: Date) => Report[] }>;
}

export const FEEDS: Feed[] = [
  {
    sourceId: "36kr-funding",
    sourceName: "36氪：具身融资",
    lists: [
      { url: "https://www.36kr.com/feed", read: parseKrFeed },
      { url: "https://www.36kr.com/feed-newsflash", read: parseKrFeed },
    ],
  },
  {
    sourceId: "pedaily-funding",
    sourceName: "投资界：具身融资",
    lists: [{ url: "https://www.pedaily.cn/first/t76/", read: parsePedailyFlashes }],
  },
];

async function readFeed(feed: Feed, now: Date) {
  const reports: Report[] = [];
  for (const list of feed.lists) {
    const res = requireOk(await guardedFetch(list.url, { timeoutMs: 25_000, maxBytes: 4 * 1024 * 1024 }), list.url);
    reports.push(...list.read(res.text(), now));
  }
  const kept = reports.filter((r) => isFundingNews(r.title, r.summary));
  // The first run meets the lists' history: it is recorded as backfill, never as today's news.
  const [known] = await sql<{ id: string }[]>`SELECT id FROM sources WHERE id = ${feed.sourceId}`;
  const backfill = !known;
  let created = 0;
  for (let i = 0; i < kept.length; i += MAX_ITEMS) {
    const items = kept.slice(i, i + MAX_ITEMS).map((r) => ({
      title: r.title, url: r.url, publishedAt: r.publishedAt ?? undefined, ...(backfill ? { raw: { _aihot: { backfill: true } } } : {}),
    }));
    created += (await ingestItems({ sourceId: feed.sourceId, sourceName: feed.sourceName, items })).created;
  }
  return { read: reports.length, kept: kept.length, created, backfill };
}

export async function collectFunding(now = new Date()) {
  const results: Record<string, unknown> = {};
  let failed = 0;
  for (const feed of FEEDS) {
    try {
      results[feed.sourceId] = await readFeed(feed, now);
    } catch (error) {
      // A paused source takes no reports; that is the operator's choice, not a failure.
      if (error instanceof IngestError && error.status === 409) { results[feed.sourceId] = { paused: true }; continue; }
      failed += 1;
      results[feed.sourceId] = { error: String((error as Error).message ?? error).slice(0, 300) };
    }
  }
  if (failed === FEEDS.length) throw new Error(`funding feeds failed: ${JSON.stringify(results)}`);
  return results;
}
