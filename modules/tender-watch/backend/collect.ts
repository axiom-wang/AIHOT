// Hourly: search each platform for every lead word, keep the leads, and hand them to the same writer as
// POST /api/ingest/items, so deduplication, selection and grouping are those of every other source. The
// same project on both platforms, or its tender and its award, are separate notices; grouping joins what
// is one event; a project gets two notices at most, its tender and its result (newProjectNotices). Only
// public lists are read, one request at a time (设计方案 7.4).
import { sql } from "@aihot/backend/db";
import { IngestError, ingestItems, MAX_ITEMS } from "@aihot/backend/ingest/items";
import { guardedFetch, requireOk } from "@aihot/backend/lib/http-fetch";
import { isLead, LEAD_WORDS, newProjectNotices, type ProjectNotice } from "./match.ts";
import { type Notice, parseGgzy, parseGgzyPage, parseOitccas, titleKey } from "./parse.ts";

/** Between two requests to one platform. */
const PAUSE_MS = 1_500;
/** A word's results past this many pages wait for the next run (20 a page; the busiest word lists about 10 a day). */
const GGZY_MAX_PAGES = 5;
/** Older notices are history: a lead still open is newer, and the platforms' searches reach back years. */
const MAX_AGE_DAYS = 30;
/** A project's result or contract comes weeks after its tender: stored notices this recent can be its others. */
const STORED_PROJECT_DAYS = 90;

type Fetch = (url: string, init: { method?: string; body?: string; headers?: Record<string, string> }) => Promise<string>;

const fetchText: Fetch = async (url, init) =>
  requireOk(await guardedFetch(url, { ...init, timeoutMs: 25_000, maxBytes: 8 * 1024 * 1024 }), url).text();

interface Platform {
  sourceId: string;
  sourceName: string;
  /** `firstRun`: the platform's source is new, and the search reaches further back. */
  search: (word: string, opts: { firstRun: boolean; fetch: Fetch; pause: () => Promise<void> }) => Promise<Notice[]>;
  /** A new lead's text from its own page, when the list does not carry it; null when no copy has any. */
  readPage?: (notice: Notice, fetch: Fetch, pause: () => Promise<void>) => Promise<Notice | null>;
}

export const PLATFORMS: Platform[] = [
  {
    sourceId: "ggzy-tender",
    sourceName: "全国公共资源交易平台：招采线索",
    async search(word, { firstRun, fetch, pause }) {
      const out: Notice[] = [];
      // DEAL_TIME 02 is the last three days, 03 the last ten.
      for (let page = 1; page <= GGZY_MAX_PAGES; page++) {
        if (page > 1) await pause();
        const url = `https://www.ggzy.gov.cn/information/pubTradingInfo/getTradList?FINDTXT=${encodeURIComponent(word)}&DEAL_TIME=${firstRun ? "03" : "02"}&PAGENUMBER=${page}`;
        const { notices, pages } = parseGgzy(await fetch(url, { method: "POST", body: "{}", headers: { "content-type": "application/json" } }));
        out.push(...notices);
        if (page >= pages || !notices.length) break;
      }
      return out;
    },
    async readPage(notice, fetch, pause) {
      for (const [i, url] of [notice.url, ...notice.also ?? []].entries()) {
        if (i > 0) await pause();
        const page = parseGgzyPage(await fetch(url, {}));
        if (page.body) return { ...notice, url, body: page.body, publishedAt: page.publishedAt ?? notice.publishedAt };
      }
      return null;
    },
  },
  {
    sourceId: "oitccas-tender",
    sourceName: "东方招标：招采线索",
    async search(word, { fetch }) {
      // Newest first; a word gets a few projects a month here, so one page is the recent ones.
      const url = `https://www.oitccas.com/WLH/WorkFlow/Services/BIDHandler.ashx?method=TenderProjectPagedList&searchType=AdvancedSearch&page=1&start=0&limit=20&bidkwd=${encodeURIComponent(word)}`;
      return parseOitccas(await fetch(url, {}));
    },
  },
];

/** ggzy's contract notices are a buyer, a supplier, an amount (often 0元) and a time: what was bought, from
 * which brand and at what price is in the result notice. */
const WITHOUT_CONTENT = new Set(["采购合同"]);

/** The recent leads among what the searches found, each notice once with its other addresses, each project's
 * tender and result once. */
export function selectLeads(found: Notice[], now = new Date()): Notice[] {
  const leads = new Map<string, Notice>();
  const oldest = now.getTime() - (MAX_AGE_DAYS + 1) * 86_400_000;
  for (const n of found) {
    if (!isLead(n.title) || WITHOUT_CONTENT.has(n.fields.noticeType ?? "") || (n.publishedAt && Date.parse(n.publishedAt) < oldest)) continue;
    const key = titleKey(n.title);
    const first = leads.get(key);
    if (!first) leads.set(key, { ...n });
    else if (n.url !== first.url && !first.also?.includes(n.url)) first.also = [...first.also ?? [], n.url];
  }
  return newProjectNotices([...leads.values()]);
}

async function collectPlatform(platform: Platform, fetch: Fetch, pauseMs: number) {
  const [known] = await sql<{ enabled: boolean }[]>`SELECT enabled FROM sources WHERE id = ${platform.sourceId}`;
  // Paused by the operator: the platform is not asked either.
  if (known && !known.enabled) return { paused: true };
  // The first run meets the platform's recent history: it is recorded as backfill, never as today's news.
  const firstRun = !known;
  const pause = () => new Promise<void>((resolve) => setTimeout(resolve, pauseMs));
  const found: Notice[] = [];
  for (const [i, word] of LEAD_WORDS.entries()) {
    if (i > 0) await pause();
    found.push(...await platform.search(word, { firstRun, fetch, pause }));
  }
  const leads = selectLeads(found);
  // A notice listed again under another id comes back with a new address but the same title; a project's
  // result, contract or correction comes after its first notice is stored.
  const stored = leads.length ? await sql<ProjectNotice[]>`
    SELECT title, raw->'tender' AS fields FROM articles
    WHERE source_id = ${platform.sourceId} AND discovered_at > now() - make_interval(days => ${STORED_PROJECT_DAYS})` : [];
  const fresh: Notice[] = [];
  const unstored = newProjectNotices(leads, stored);
  let pageErrors = 0;
  let emptyPages = 0;
  let lastError: unknown;
  for (const n of unstored) {
    if (!platform.readPage) { fresh.push(n); continue; }
    await pause();
    // A notice whose page cannot be read now, or has no text yet, waits for a later run: the searches
    // find it for days. Stored without its text it would never be read again.
    try {
      const read = await platform.readPage(n, fetch, pause);
      if (read) fresh.push(read);
      else emptyPages += 1;
    } catch (error) { pageErrors += 1; lastError = error; }
  }
  // Not one page read: the pages changed or are refused, which the operator has to see.
  if (pageErrors && pageErrors === unstored.length) throw new Error(`no notice page readable (${pageErrors}): ${String((lastError as Error)?.message ?? lastError)}`);
  let created = 0;
  for (let i = 0; i < fresh.length; i += MAX_ITEMS) {
    const items = fresh.slice(i, i + MAX_ITEMS).map((n) => ({
      title: n.title, url: n.url, publishedAt: n.publishedAt ?? undefined, ...(n.body ? { body: n.body } : {}),
      raw: { tender: n.fields, ...(firstRun ? { _aihot: { backfill: true } } : {}) },
    }));
    created += (await ingestItems({ sourceId: platform.sourceId, sourceName: platform.sourceName, items })).created;
  }
  return { found: found.length, leads: leads.length, created, backfill: firstRun, ...(pageErrors ? { pageErrors } : {}), ...(emptyPages ? { emptyPages } : {}) };
}

export async function collectTenders(opts: { fetch?: Fetch; pauseMs?: number } = {}) {
  const results: Record<string, unknown> = {};
  let failed = 0;
  for (const platform of PLATFORMS) {
    try {
      results[platform.sourceId] = await collectPlatform(platform, opts.fetch ?? fetchText, opts.pauseMs ?? PAUSE_MS);
    } catch (error) {
      // Paused between our check and the report: the operator's choice, not a failure.
      if (error instanceof IngestError && error.status === 409) { results[platform.sourceId] = { paused: true }; continue; }
      failed += 1;
      results[platform.sourceId] = { error: String((error as Error).message ?? error).slice(0, 300) };
    }
  }
  if (failed === PLATFORMS.length) throw new Error(`tender platforms failed: ${JSON.stringify(results)}`);
  return results;
}
