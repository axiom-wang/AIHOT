// One public issue per content group. Reprints keep the issue's delivery key.
import { deliverContent } from "@aihot/backend/notify/deliver";
import { dailyWithNotes, type V1DailyFlash, type V1DailyItem } from "@aihot/backend/publication/reports";
import { publicSourceName } from "@aihot/backend/publication/rules";
import { dueDaily } from "@aihot/backend/reports/compose";
import { monthDay } from "@aihot/contracts/time";
import { SITE } from "@aihot/site";

type Daily = NonNullable<Awaited<ReturnType<typeof dailyWithNotes>>>;

const literal = (text: string) => text.replace(/[&<>*_~`[\]\\]/g, (c) => `&#${c.charCodeAt(0)};`);

function linkedTitle(item: V1DailyItem | V1DailyFlash) {
  const title = literal(item.title);
  const url = URL.parse(item.links.aihot ?? item.links.original);
  if (!url || !["http:", "https:"].includes(url.protocol)) return title;
  return `[${title}](${url.href.replaceAll("(", "%28").replaceAll(")", "%29")})`;
}

function dailyCard({ body: { report }, leadItemId, flashSummaries }: Daily) {
  const entry = (item: V1DailyItem | V1DailyFlash, summary?: string) => {
    const source = publicSourceName(item.source.name);
    return {
      tag: "markdown",
      content: [`**${linkedTitle(item)}**`, summary && literal(summary), source && `<font color='grey'>${literal(source)}</font>`]
        .filter(Boolean).join("\n"),
    };
  };
  const heading = (label: string) => [
    { tag: "hr" },
    { tag: "markdown", text_size: "heading", content: `**${literal(label)}**` },
  ];
  const lead = report.lead;
  const button = { tag: "button", text: { tag: "plain_text", content: "查看完整日报" }, type: "primary",
    behaviors: [{ type: "open_url", default_url: report.links.aihot }] };
  const header = { template: "blue", title: { tag: "plain_text", content: `${SITE.name} 日报 · ${monthDay(report.date)}` } };

  // Feishu custom bots limit the whole JSON request to 20 KB. Keep the links and lead ahead of summaries.
  for (const summaries of ["all", "main", "none"]) {
    const elements = [
      ...(lead?.title ? [{ tag: "markdown", text_size: "title", content: `**${literal(lead.title)}**` }] : []),
      ...(lead?.leadParagraph ? [{ tag: "markdown", content: literal(lead.leadParagraph) }] : []),
      ...report.sections.filter((s) => s.items.length).flatMap((s) => [
        ...heading(s.label),
        ...s.items.map((i) => {
          const isLead = leadItemId ? i.id === leadItemId : i.title === lead?.title;
          const repeated = isLead && i.summary === lead?.leadParagraph;
          return entry(i, summaries !== "none" && !repeated ? i.summary : undefined);
        }),
      ]),
      ...(report.flashes.length ? [
        ...heading(`快讯（${report.flashes.length} 条）`),
        ...report.flashes.map((i, n) => entry(i, summaries === "all" ? flashSummaries[n] : undefined)),
      ] : []),
      button,
    ];
    const card = {
      schema: "2.0", header,
      config: { style: { text_size: { title: { default: "heading-3", pc: "heading-3", mobile: "heading-4" } } } },
      body: { elements },
    };
    if (Buffer.byteLength(JSON.stringify({ msg_type: "interactive", card })) <= 20_000) return card;
  }
  return { schema: "2.0", header, body: { elements: [button] } };
}

export async function dailyDelivery(date: string) {
  const daily = await dailyWithNotes(date);
  if (!daily) return null;
  // A schedule change must not move an already published issue past a group's enabled_at.
  return { contentAt: new Date(daily.body.report.windowEnd), card: dailyCard(daily) };
}

export async function pushDueDaily(now = new Date()) {
  const date = dueDaily(now);
  const daily = await dailyDelivery(date);
  if (!daily) return { date, status: "not written yet" };
  const targets = await deliverContent({ subjectKind: "daily", subjectId: date, dedupeKey: `daily:${date}`, ...daily });
  return { date, targets };
}
