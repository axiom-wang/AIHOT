// Inspect the stored cards with the push valve off. Each test starts with no issue or deliveries.
import { editionAt, tag } from "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { installModules } from "@aihot/backend/modules";
import { dailyDelivery, pushDueDaily } from "../backend/push.ts";
import { dailyFeishu } from "../server.ts";

const TARGET = `test-daily-${tag()}`;
const DATE = "2037-06-15";
const at = (seconds = 0) => editionAt("daily", DATE, seconds);
const lead = { itemId: "lead", title: "某公司发布新一代灵巧手", sourceName: "示例", summary: "导语一段。" };
const content = {
  date: DATE,
  lead: { title: lead.title, leadParagraph: lead.summary }, leadItemId: lead.itemId,
  sections: [{ key: "x", label: "竞品动态", items: [
    lead,
    { ...lead, itemId: "order", summary: "同名的另一条报道。" },
    { title: "另一家公司拿下订单", sourceUrl: "https://example.com/a(b)", sourceName: "示例（内部备注）", summary: "订单金额约两千万元。" },
  ] }],
  flashes: [{ itemId: "flash", title: "快讯一条", sourceName: "示例", summary: "出刊时的摘要。" }],
};

before(async () => {
  installModules([dailyFeishu]);
  await sql`INSERT INTO notify_targets (key, purpose, kind, enabled, enabled_at)
    VALUES (${TARGET}, 'content', 'feishu_webhook', true, ${at(-3600)})`;
});
beforeEach(async () => {
  await sql`DELETE FROM deliveries WHERE target_key = ${TARGET}`;
  await sql`DELETE FROM reports WHERE kind = 'daily' AND key = ${DATE}`;
});
after(closeDb);

async function publish(issue = content, end = at()) {
  await sql`INSERT INTO reports (kind, key, window_start, window_end, content, generated_at)
    VALUES ('daily', ${DATE}, ${new Date(end.getTime() - 86_400_000)}, ${end}, ${sql.json(issue)}, ${end})`;
}

test("only a written, due issue is claimed, once per group, with the public summaries and links", async () => {
  assert.equal(dailyFeishu.schedules![0]!.when!(), false);
  assert.equal((await pushDueDaily(at(300))).status, "not written yet");
  await publish();
  await pushDueDaily(at(-1));
  assert.deepEqual((await pushDueDaily(at(300))).targets, [{ target: TARGET, status: "skipped" }]);
  assert.deepEqual((await pushDueDaily(at(2100))).targets, []);
  const [row] = await sql`SELECT payload, attempts FROM deliveries WHERE target_key = ${TARGET}`;
  assert.equal(row!.attempts, 0);
  const text = JSON.stringify(row!.payload);
  assert.match(text, /某公司发布新一代灵巧手/);
  assert.match(text, /\/items\/lead/);
  assert.equal(text.split(lead.summary).length - 1, 1);
  assert.match(text, /同名的另一条报道/);
  assert.match(text, /竞品动态/);
  assert.match(text, /另一家公司拿下订单[^"]*a%28b%29[^"]*订单金额约两千万元/);
  assert.doesNotMatch(text, /内部备注/);
  assert.match(text, /快讯一条[^"]*出刊时的摘要/);
  assert.match(text, new RegExp(`/daily/${DATE}`));
});

test("a schedule change does not backfill an issue published before the group was enabled", async () => {
  await publish(content, at(-7200));
  assert.deepEqual((await pushDueDaily(at(300))).targets, []);
});

test("a withdrawal removes the flash and its summary when the card is rebuilt", async () => {
  await publish({ ...content, flashes: [{ itemId: "gone", title: "撤回的报道", sourceName: "示例", summary: "旧摘要。" }, ...content.flashes] });
  await sql`INSERT INTO sources (id, name, kind, tier) VALUES (${TARGET}, '示例', 'rss', 'T1')`;
  await sql`INSERT INTO articles (id, source_id, identity_key, url, title, discovered_at, timeline_at)
    VALUES ('gone', ${TARGET}, 'gone', 'https://example.com/b', '撤回的报道', ${at()}, ${at()})`;
  await sql`INSERT INTO publications (article_id, title, source_id, channel, url, discovered_at, timeline_at, sort_at, visibility)
    VALUES ('gone', '撤回的报道', ${TARGET}, 'news', 'https://example.com/b', ${at()}, ${at()}, ${at()}, 'withdrawn')`;
  const refreshed = await dailyFeishu.delivery!.load(DATE);
  assert.ok(refreshed);
  const text = JSON.stringify(refreshed.card);
  assert.doesNotMatch(text, /撤回的报道|旧摘要|\/items\/gone/);
  assert.match(text, /快讯一条[^"]*出刊时的摘要/);
});

test("a long issue fits the bot's request limit without dropping the issue or article links", async () => {
  const long = { ...content, flashes: content.flashes.map((i) => ({ ...i, summary: "中文".repeat(4000) })) };
  await publish(long);
  const daily = await dailyDelivery(DATE);
  assert.ok(daily);
  const request = JSON.stringify({ msg_type: "interactive", card: daily.card });
  assert.ok(Buffer.byteLength(request) <= 20_000);
  assert.match(request, /\/items\/flash/);
  assert.match(request, /订单金额约两千万元/);
  assert.match(request, new RegExp(`/daily/${DATE}`));
});
