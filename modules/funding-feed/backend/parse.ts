// Reading the two sites' public lists into candidate reports: 36Kr's RSS feeds and PEdaily's funding
// newsflash page. Times on both are Beijing time.
import * as cheerio from "cheerio";
import { XMLParser } from "fast-xml-parser";
import { collapseWhitespace, stripTags } from "@aihot/backend/lib/text";
import { beijingDate, beijingIsoAt } from "@aihot/contracts/time";

export interface Report {
  title: string;
  url: string;
  /** ISO 8601 with its offset, or null when the list gives no usable time. */
  publishedAt: string | null;
  summary: string;
}

/** The part of a summary matched against the keywords: a whole article body would match almost anything. */
export const SUMMARY_CHARS = 300;

const xml = new XMLParser({ processEntities: true, htmlEntities: true, trimValues: true });

const asText = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

/** "2026-12-07 09:00:00  +0800" → "2026-12-07T09:00:00+08:00". */
export function krTime(value: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)\s*([+-])(\d{2}):?(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const time = m[2]!.length === 5 ? `${m[2]}:00` : m[2]!;
  return `${m[1]}T${time}${m[3]}${m[4]}:${m[5]}`;
}

/** 36Kr marks its feed links with ?f=rss; the article's address is the same without it. */
function krUrl(link: string): string {
  const url = URL.parse(link.trim());
  if (!url) return link.trim();
  url.searchParams.delete("f");
  return url.toString();
}

export function parseKrFeed(body: string): Report[] {
  const doc = xml.parse(body) as { rss?: { channel?: { item?: unknown } } };
  const items = doc.rss?.channel?.item;
  const list = (Array.isArray(items) ? items : items ? [items] : []) as Array<Record<string, unknown>>;
  return list.flatMap((it) => {
    const title = collapseWhitespace(stripTags(asText(it.title)));
    const link = asText(it.link);
    if (!title || !link) return [];
    return [{
      title,
      url: krUrl(link),
      publishedAt: krTime(asText(it.pubDate)),
      summary: collapseWhitespace(stripTags(asText(it.description))).slice(0, SUMMARY_CHARS),
    }];
  });
}

/**
 * PEdaily's newsflash list: day headings ("12-04") followed by entries with only a time ("16:19"). The year
 * is the current one in Beijing, or the one before when that date would lie ahead (a December list read in
 * January).
 */
export function parsePedailyFlashes(html: string, now: Date): Report[] {
  const $ = cheerio.load(html);
  const year = Number(beijingDate(now).slice(0, 4));
  const out: Report[] = [];
  $("#firstnews-list .hot-online-date").each((_, heading) => {
    const day = /(\d{2})-(\d{2})/.exec($(heading).text());
    $(heading).next("ul").children("li").each((_, li) => {
      const entry = $(li);
      const anchor = entry.find(".title a").first();
      const title = collapseWhitespace(anchor.text());
      const flash = anchor.attr("href") ?? "";
      if (!title || !flash) return;
      const desc = entry.find(".desc").first();
      // The newsflash links to the full report when there is one; that address is the one other sources share.
      const original = desc.find("a.more").attr("href") ?? "";
      desc.find("a.more").remove();
      const time = /(\d{2}):(\d{2})/.exec(entry.find(".HHmm").text());
      let publishedAt: string | null = null;
      if (day && time) {
        publishedAt = beijingIsoAt(`${year}-${day[0]}`, time[0]);
        if (Date.parse(publishedAt) > now.getTime() + 86_400_000) publishedAt = beijingIsoAt(`${year - 1}-${day[0]}`, time[0]);
      }
      out.push({ title, url: original || flash, publishedAt, summary: collapseWhitespace(desc.text()).slice(0, SUMMARY_CHARS) });
    });
  });
  return out;
}
