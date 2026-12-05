// Topic pages: which articles a topic takes, and their counts.
// Written before the code, from the ways it can go wrong:
// - a company topic takes an article about another company that only mentions it (several subjects,
//   its name nowhere in the title), or drops one about it whose title names it in English, in another
//   case, next to Chinese text, or only by a product (it is the article's only subject);
// - a Latin name matches inside another word ("Metadata" is not Meta); a headline naming a company
//   that is not a subject of the article gets in;
// - a technical-direction topic stops taking its tags;
// - withdrawn or not yet released articles appear in a list or a count;
// - an article or story page names a topic its reports do not belong to;
// - an article page cannot tell which of its tags are a topic's own, so they link to filtered lists;
// - a topic without content has no page, or an unknown slug or a page past the end has one.
import { fact, mediaSource as MEDIA, officialSource as OFFICIAL, report, story, topicTag as T } from "./topic-fixtures.ts";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { TOPICS, loadTopicPage, listTopicSummaries, topicsOfStory } from "@aihot/backend/publication/topics";
import { buildApp } from "../apps/api/src/app.ts";

const app = await buildApp();

before(async () => {
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, next_fetch_at) VALUES
    (${OFFICIAL}, 'Official', 'rss', 'T1', 'editorial', '2100-01-01'),
    (${MEDIA}, 'Media', 'rss', 'T2', 'editorial', '2100-01-01')`;
});
after(async () => {
  await app.close();
  await stopBoss();
  await closeDb();
});

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);
const ids = (items: Array<{ id: string }>) => items.map((i) => i.id);
const page = async (slug: string, p = 1) => {
  const data = await loadTopicPage(slug, p, new Date());
  assert.ok(data, `${slug} page ${p}`);
  return data;
};
/** Every article of a topic, over all its pages. */
async function members(slug: string): Promise<string[]> {
  const first = await page(slug);
  const out = ids(first.items);
  for (let p = 2; p <= first.pageCount; p++) out.push(...ids((await page(slug, p)).items));
  return out;
}

test("a company topic takes the articles about it, not the ones that only mention it", async () => {
  const about = await report({ at: hoursAgo(30), title: `Optimus 灵巧手更新 ${T}`, subjects: ["tesla"] });
  const product = await report({ at: hoursAgo(31), title: `第三代手部开始量产 ${T}`, subjects: ["tesla"] });
  const english = await report({ at: hoursAgo(32), title: `新款灵巧手发布 ${T}`, originalTitle: `Tesla launches a hand ${T}`, subjects: ["tesla", "sharpa"] });
  const probe = await report({ at: hoursAgo(33), title: `监管部门调查 Sharpa 的出口许可 ${T}`, subjects: ["sharpa", "tesla", "galbot"] });
  const lowerCase = await report({ at: hoursAgo(34), title: `sharpa 公布新的触觉方案 ${T}`, subjects: ["sharpa", "tesla"] });
  const pact = await report({ at: hoursAgo(35), title: `二十余家机器人公司签署安全协议 ${T}`, subjects: ["sharpa", "tesla", "unitree"] });
  const configure = await report({ at: hoursAgo(36), title: `Configure 标准发布，Sharpa 参与 ${T}`, subjects: ["figure-ai", "sharpa"] });
  const adjacent = await report({ at: hoursAgo(37), title: `发布Figure的新机器人 ${T}`, subjects: ["figure-ai", "sharpa"] });
  const headline = await report({ at: hoursAgo(38), title: `Tesla 被一篇盘点提到 ${T}`, subjects: ["unitree"] });
  const tactile = await report({ at: hoursAgo(39), title: `触觉方案发布 ${T}`, tags: ["触觉感知"] });

  const tesla = await members("tesla");
  for (const id of [about, product, english]) assert.ok(tesla.includes(id), "about Tesla");
  for (const id of [probe, lowerCase, pact, headline]) assert.ok(!tesla.includes(id), "only mentions Tesla");
  const sharpa = await members("sharpa");
  for (const id of [probe, lowerCase, configure]) assert.ok(sharpa.includes(id), "about Sharpa");
  for (const id of [english, pact]) assert.ok(!sharpa.includes(id), "only mentions Sharpa");
  const figure = await members("figure-ai");
  assert.ok(figure.includes(adjacent), "Figure next to Chinese text");
  assert.ok(!figure.includes(configure), "Configure is not Figure");
  assert.ok((await members("tactile")).includes(tactile), "a technical direction takes its tag");

  // The article page names the topics it belongs to.
  const topicsOf = async (id: string) => {
    const res = await app.inject({ method: "GET", url: `/api/site/items/${id}` });
    return (JSON.parse(res.body) as { topics: Array<{ slug: string }> }).topics.map((t) => t.slug);
  };
  assert.deepEqual(await topicsOf(about), ["tesla", "product-launches"]);
  assert.deepEqual(await topicsOf(probe), ["sharpa", "product-launches"]);
  assert.deepEqual(await topicsOf(pact), ["product-launches"]);
  assert.deepEqual(await topicsOf(tactile), ["tactile", "product-launches"]);
});

test("an article page says which of its tags are a topic's own", async () => {
  // A direction's or a form's tags, and the tag cards show for a company (its subject tag is never shown).
  const id = await report({ at: hoursAgo(3), title: `Tesla 开源触觉方案 ${T}`, subjects: ["tesla", "sharpa"], tags: ["触觉感知", "开源", "Tesla Optimus", "Sharpa", "框架"] });
  const res = await app.inject({ method: "GET", url: `/api/site/items/${id}` });
  const body = JSON.parse(res.body) as { tags: string[]; tagTopics: Record<string, string>; topics: Array<{ slug: string }> };
  assert.deepEqual(body.tags, ["产品发布", "触觉感知", "开源", "Tesla Optimus", "Sharpa", "框架"]);
  assert.deepEqual(body.tagTopics, { "产品发布": "product-launches", "触觉感知": "tactile", "开源": "papers", "Tesla Optimus": "tesla", Sharpa: "sharpa" });
  // The company its title does not name is a topic of the tag, not of the article.
  assert.deepEqual(body.topics.map((t) => t.slug), ["tesla", "tactile", "product-launches", "papers"]);
});

test("renaming a company topic keeps its old full name usable for search", async () => {
  const id = await report({at: hoursAgo(2), title: `智元新机器人上线 ${T}`, subjects: ['agibot'], selected: false});
  for (const query of ['智元机器人', 'AGIBOT']) {
    const res = await app.inject({method: 'GET', url: `/api/site/pool?q=${encodeURIComponent(query)}`});
    assert.equal(res.statusCode, 200);
    assert.ok(ids(JSON.parse(res.body).items).includes(id), 'full company names must still find subject-tagged reports');
  }
});

test("a story page names the topics of its reports", async () => {
  const launch = await story(`触觉方案 V2 发布 ${T}`);
  await report({ source: OFFICIAL, at: hoursAgo(26), title: `触觉方案 V2 发布 ${T}`, tags: ["触觉感知"], fact: await fact(launch.id, "发布 V2") });
  assert.deepEqual(await topicsOfStory(launch.id), [{ slug: "tactile", name: "触觉感知" }, { slug: "product-launches", name: "新品发布" }]);
});

test("withdrawn articles stay out of lists and counts", async () => {
  const kept = await report({ at: hoursAgo(5), title: `智元发布新机器人 ${T}`, subjects: ["agibot"] });
  const withdrawn = await report({ at: hoursAgo(4), title: `智元撤回的消息 ${T}`, subjects: ["agibot"] });
  await sql`UPDATE publications SET visibility = 'withdrawn' WHERE article_id = ${withdrawn}`;

  const data = await page("agibot");
  assert.deepEqual(ids(data.items), [kept]);
  assert.equal(data.topic.total, 1);
  const summary = (await listTopicSummaries()).topics.find((t) => t.slug === "agibot")!;
  assert.equal(summary.latest?.title, `智元发布新机器人 ${T}`, "the index shows the newest public article");
});

test("every topic has a page; unknown topics and pages past the end have none", async () => {
  const empty = await page("limx-dynamics");
  assert.equal(empty.topic.indexable, false, "a topic without content is not indexed");
  assert.deepEqual(empty.items, []);
  assert.equal(await loadTopicPage("not-a-topic", 1, new Date()), null);
  assert.equal(await loadTopicPage("limx-dynamics", 2, new Date()), null);
  const index = await app.inject({ method: "GET", url: "/api/site/topics" });
  const body = JSON.parse(index.body) as { groups: Array<{ key: string }>; topics: Array<{ slug: string }> };
  assert.deepEqual(body.groups.map((g) => g.key), ["company", "field", "genre"]);
  assert.deepEqual(body.topics.map((t) => t.slug).sort(), TOPICS.map((t) => t.slug).sort(), "the index lists every topic");
});
