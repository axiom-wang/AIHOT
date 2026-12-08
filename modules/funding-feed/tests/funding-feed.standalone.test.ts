// Failure cases: a robot-vacuum or chatbot round is taken for embodied-robotics funding; 轮式/轮足 or a
// product launch (新品上市) counts as a financing; an embodied round written "Pre-A+轮" or "B 轮" is missed;
// 36Kr's ?f=rss makes the same article a second address; a PEdaily December flash read in January gets
// the new year; the newsflash link wins over the full report it points to.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isFundingNews, namesFinancing, namesIndustry } from "../backend/match.ts";
import { krTime, parseKrFeed, parsePedailyFlashes } from "../backend/parse.ts";

test("industry words: other robots do not count, a real mention beside them does", () => {
  assert.equal(namesIndustry("某扫地机器人品牌完成融资"), false);
  assert.equal(namesIndustry("聊天机器人公司获投"), false);
  assert.equal(namesIndustry("扫地机器人厂商推出人形机器人"), true);
  assert.equal(namesIndustry("扫地机器人之外，公司也做工业机器人"), true);
  assert.equal(namesIndustry("灵巧手公司完成融资"), true);
  assert.equal(namesIndustry("具身智能平台上线"), true);
});

test("financing words: rounds with their letter or name, listing only with its context", () => {
  for (const t of ["完成数亿元Pre-A+轮", "完成 B 轮", "获天使轮投资", "A+轮由某资本领投", "估值超百亿", "完成新一轮融资"]) assert.equal(namesFinancing(t), true, t);
  for (const t of ["轮式底盘量产", "轮足机器人亮相", "新品上市", "下一轮测试"]) assert.equal(namesFinancing(t), false, t);
  assert.equal(namesFinancing("拟在港交所上市，已递表"), true);
  assert.equal(namesFinancing("某人形机器人公司计划 IPO 上市"), true);
});

test("both groups across title and summary", () => {
  assert.equal(isFundingNews("乐享科技完成数亿元Pre-A+轮融资", "专注具身智能领域"), true);
  assert.equal(isFundingNews("共进微完成 2 亿元 B 轮融资", "专注传感器封测领域"), false);
  assert.equal(isFundingNews("人形机器人新品上市", "首批交付"), false);
});

test("36Kr feed: Beijing times with offset, ?f=rss dropped, summary trimmed", () => {
  assert.equal(krTime("2026-12-07 09:00:00  +0800"), "2026-12-07T09:00:00+08:00");
  assert.equal(krTime("not a date"), null);
  const body = `<?xml version="1.0"?><rss><channel><title>36氪</title>
    <item><title>某灵巧手公司完成A轮融资</title><link><![CDATA[https://36kr.com/newsflashes/1?f=rss]]></link>
      <pubDate>2026-12-07 11:53:15  +0800</pubDate><description><![CDATA[<p>${"长".repeat(400)}</p>]]></description></item>
    <item><title>另一条</title><link><![CDATA[https://36kr.com/p/2?f=rss&x=1]]></link><pubDate>bad</pubDate><description>短</description></item>
  </channel></rss>`;
  const [a, b] = parseKrFeed(body);
  assert.deepEqual({ ...a!, summary: a!.summary.length }, { title: "某灵巧手公司完成A轮融资", url: "https://36kr.com/newsflashes/1", publishedAt: "2026-12-07T11:53:15+08:00", summary: 300 });
  assert.equal(b!.url, "https://36kr.com/p/2?x=1");
  assert.equal(b!.publishedAt, null);
});

function pedailyPage(day: string) {
  return `<div class="list-time hot-online" id="firstnews-list">
    <div class="hot-online-date"><span class="md">${day}</span></div><ul>
      <li><span class="HHmm">15:02</span><span class="firsttype t76">投融资</span>
        <span class="title"><a href="https://www.pedaily.cn/first/198505.shtml">乐享科技完成数亿元Pre-A+轮融资</a></span>
        <div class="desc">该公司专注具身智能。（投资界讯）<a href="https://news.pedaily.cn/202612/572820.shtml" class="more">原文链接</a></div></li>
      <li><span class="HHmm">09:10</span><span class="title"><a href="https://www.pedaily.cn/first/198400.shtml">只有快讯</a></span><div class="desc">摘要</div></li>
    </ul></div>`;
}

test("PEdaily flashes: the full report's address, Beijing time, the year from the reading date", () => {
  const [a, b] = parsePedailyFlashes(pedailyPage("12-04"), new Date("2026-12-07T04:00:00Z"));
  assert.deepEqual(a, { title: "乐享科技完成数亿元Pre-A+轮融资", url: "https://news.pedaily.cn/202612/572820.shtml", publishedAt: "2026-12-04T15:02:00+08:00", summary: "该公司专注具身智能。（投资界讯）" });
  assert.equal(b!.url, "https://www.pedaily.cn/first/198400.shtml");
  const [january] = parsePedailyFlashes(pedailyPage("12-31"), new Date("2027-01-02T02:00:00Z"));
  assert.equal(january!.publishedAt, "2026-12-31T15:02:00+08:00");
});
