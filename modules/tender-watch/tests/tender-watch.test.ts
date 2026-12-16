// Failure cases: the first run's history counts as today's news; a notice listed again under a new id in
// a later run is stored twice, or a stored project's correction is stored, or its result is not; a notice's text is lost and the pipeline fetches a page it cannot read (a
// ggzy page sent as text/plain, an oitccas page drawn by scripts); the copy of a notice whose text block is
// empty is stored while another copy has the text; a notice whose page fails or is empty everywhere is
// stored without its text; a paused platform is still asked, or counts as a failure.
import "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { collectTenders } from "../backend/collect.ts";

after(async () => {
  await stopBoss();
  await closeDb();
});

/** Today in Beijing: a notice of an older day is history whatever run finds it. */
const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
const ggzyRecord = (id: string, title: string, publishTime = today) => ({
  id, title, publishTime, provinceText: "北京", informationTypeText: "公告信息", businessTypeText: "政府采购",
  url: `/information/deal/html/a/110000/0201/${publishTime.replace(/-/g, "")}/${id}.html`,
});

const noticePage = (title: string, day: string) => `<html><body><div class="detail"><h4 class="h4_o">${title}</h4>
  <p class="p_o"><span>发布时间：${day} ${day === today ? "00:00" : "15:42"}</span></p><div id="mycontent"><p>预算金额：40 万元</p></div></div></body></html>`;

/** The platforms' answers: every word finds the same notices, as overlapping words do. */
function platforms(ggzy: Array<{ id: string; title: string; publishTime: string }>, pages: { broken?: string[]; empty?: string[] } = {}) {
  const asked: string[] = [];
  const fetch = async (url: string) => {
    asked.push(url);
    if (url.includes("/html/b/")) {
      const notice = ggzy.find((r) => url.endsWith(`/${r.id}.html`));
      if (!notice || pages.broken?.includes(notice.id)) throw new Error(`404 ${url}`);
      if (pages.empty?.includes(notice.id)) return '<div class="p_o"></div><div id="mycontent"><div class="detail_content"></div></div>';
      return noticePage(notice.title, notice.publishTime);
    }
    if (url.includes("ggzy.gov.cn")) return JSON.stringify({ code: 200, data: { records: ggzy, pages: 1 } });
    return JSON.stringify({ success: true, data: { children: [{
      ProjectName: "中国科学院某研究所国产机器人+灵巧手采购项目", FormNo: "ZBLX1", Purchaser: "中国科学院某研究所", ReleaseTime: "2026-12-09",
      Status: "进行中", TenderContent: "<p>采购需求：灵巧手 2 套</p>",
    }] } });
  };
  return { asked, fetch };
}

test("first run is backfill; later runs skip notices already stored under another address", async () => {
  const first = platforms([
    ggzyRecord("a0", "某大学具身智能机器人实验平台公开招标公告", "2026-12-10"), ggzyRecord("a1", "某大学具身智能机器人实验平台公开招标公告", "2026-12-10"),
    ggzyRecord("a2", "某医院手术机器人采购公告"),
  ], { empty: ["a0"] });
  const r1 = await collectTenders({ fetch: first.fetch, pauseMs: 0 });
  assert.deepEqual(r1["ggzy-tender"], { found: 39, leads: 1, created: 1, backfill: true });
  assert.deepEqual(r1["oitccas-tender"], { found: 13, leads: 1, created: 1, backfill: true });
  assert.ok(first.asked.filter((u) => u.includes("getTradList")).every((u) => u.includes("DEAL_TIME=03")));

  const [ggzy] = await sql<{ url: string; backfill: boolean; body_status: string; body_text: string; published_at_claim: Date; raw: { tender: Record<string, string> } }[]>`
    SELECT url, backfill, body_status, body_text, published_at_claim, raw FROM articles WHERE source_id = 'ggzy-tender'`;
  assert.equal(ggzy!.url, "https://www.ggzy.gov.cn/information/deal/html/b/110000/0201/20261210/a1.html");
  assert.equal(ggzy!.backfill, true);
  assert.deepEqual([ggzy!.body_status, ggzy!.body_text], ["ok", "预算金额：40 万元"]);
  assert.equal(ggzy!.published_at_claim.toISOString(), "2026-12-10T07:42:00.000Z");
  assert.equal(ggzy!.raw.tender.region, "北京");

  const [oitccas] = await sql<{ body_status: string; body_text: string }[]>`SELECT body_status, body_text FROM articles WHERE source_id = 'oitccas-tender'`;
  assert.equal(oitccas!.body_status, "ok");
  assert.match(oitccas!.body_text, /采购人：中国科学院某研究所\n采购需求：灵巧手 2 套$/);

  const later = platforms([
    ggzyRecord("b1", "某大学具身智能机器人实验平台公开招标公告"), ggzyRecord("b2", "某学院人形机器人采购中标公告"), ggzyRecord("b3", "某中心灵巧手采购公告"),
    ggzyRecord("b4", "某学院双臂机器人采购公告"),
    // The stored tender's project: its result is news, its correction is not.
    ggzyRecord("b5", "某招标有限公司关于某大学具身智能机器人实验平台中标结果公告"), ggzyRecord("b6", "某大学具身智能机器人实验平台更正公告"),
  ], { broken: ["b3"], empty: ["b4"] });
  const r2 = await collectTenders({ fetch: later.fetch, pauseMs: 0 });
  assert.deepEqual(r2["ggzy-tender"], { found: 78, leads: 5, created: 2, backfill: false, pageErrors: 1, emptyPages: 1 });
  assert.ok(!later.asked.some((u) => u.endsWith("/b1.html") || u.endsWith("/b6.html")), "a stored project's tender is not read again");
  assert.ok(later.asked.filter((u) => u.includes("getTradList")).every((u) => u.includes("DEAL_TIME=02")));
  const rows = await sql<{ title: string; backfill: boolean }[]>`SELECT title, backfill FROM articles WHERE source_id = 'ggzy-tender' ORDER BY title`;
  assert.deepEqual(rows.map((r) => [r.title, r.backfill]), [
    ["某大学具身智能机器人实验平台公开招标公告", true], ["某学院人形机器人采购中标公告", false], ["某招标有限公司关于某大学具身智能机器人实验平台中标结果公告", false],
  ]);

  await sql`UPDATE sources SET enabled = false WHERE id = 'oitccas-tender'`;
  const paused = platforms([]);
  const r3 = await collectTenders({ fetch: paused.fetch, pauseMs: 0 });
  assert.deepEqual(r3["oitccas-tender"], { paused: true });
  assert.ok(!paused.asked.some((u) => u.includes("oitccas")));
});
