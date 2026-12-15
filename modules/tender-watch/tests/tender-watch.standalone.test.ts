// Failure cases: an industrial 机械手 tender is taken for a hand lead; an embodied-intelligence centre's
// construction, supervision, survey or design tender is taken for a lead; a purchase run by an agency
// named 工程勘察 or 工程咨询 is taken for construction; an equipment, platform or
// training-room tender that also says 施工 or 设计 is dropped; a notice listed twice (公告信息 and 中标公告)
// becomes two leads; the frame page (/html/a/), whose text is in an iframe, is stored instead of the
// notice; the markup of a notice page (sent as text/plain) is taken for its text; a project from years ago
// enters as a lead; a project's changing status makes its text a new revision; an error answer reads as no
// notices.
import assert from "node:assert/strict";
import { test } from "node:test";
import { selectLeads } from "../backend/collect.ts";
import { isLead, leadWords } from "../backend/match.ts";
import { parseGgzy, parseGgzyPage, parseOitccas } from "../backend/parse.ts";

test("lead words: no bare 机械手; a building project's construction parts are not leads", () => {
  // Kept: real titles of a month on both platforms, enterprise purchases among them.
  for (const t of [
    "中国人民大学附属中学具身智能机器人实验平台建设项目公开招标公告",
    "中国科学院天津工业生物技术研究所国产机器人+灵巧手及人字形底盘滚轮+双臂+灵巧手采购项目",
    "具身智能大脑综合训练系统（人形版）采购项目开标记录",
    "磁钢上料及包装回收人形机器人采购项目",
    "天翼视联2026年具身智能设备购置建设项目（第二次）成交候选人公示",
    "东洲具身智能创新中心招标公告",
    // The procurement agency's name says 勘察 or 工程咨询; the project does not.
    "黑龙江省交投工程勘察设计咨询有限公司具身智能机器人多模态感知头盔及配套识别算法合作研发采购项目成交结果公告",
    "华诚工程咨询集团有限公司关于具身智能数据应用服务中心（龙游）中标(成交)结果公告",
    // The same words as construction, but naming equipment, a platform or a training room.
    "五河县职业技术学校轨道交通与具身智能实训室设备采购及安装项目合同备案",
    "某学院具身智能实训室建设项目（设计、施工及设备一体化）招标公告",
    "某大学人形机器人运动控制系统项目设计与开发服务采购",
  ]) assert.equal(isLead(t), true, t);
  // Dropped: real titles of that month.
  for (const t of [
    "中石化华东石油工程有限公司华东石油工程公司2026年电动机械手框架协议电动机械手/50kg R=1100mm PLC 自由度2 7.5kW招标结果公告",
    "中国科学院高能物理研究所国产化动力机械手采购项目",
    "茂名市具身智能应用创新中心项目施工中标候选人公示",
    "东洲具身智能创新中心全过程工程咨询招标公告",
    "广元具身智能数据采集中心项目监理服务采购成交结果公告",
    "松山湖具身智能机器人建设项目勘察结果公告",
    "松山湖具身智能机器人建设项目设计中标候选人公示",
    "天台县迴龙山产业基础设施数字化转型工程项目（具身智能）（设计）招标公告",
    "上虞人形机器人制造产业园及配套基础设施项目—曹娥街道曹新路南延工程监理招标公告",
    "上虞人形机器人制造产业园及配套基础设施项目—曹娥街道曹新路南延工程招标公告",
    "某区智能巡检机器人系统建设项目公开招标公告",
  ]) assert.equal(isLead(t), false, t);
  assert.equal(isLead("某研究所多指机械手采购项目"), true);
  assert.deepEqual(leadWords("双臂机器人遥操作数据采集平台"), ["遥操作", "双臂机器人"]);
});

const ggzyAnswer = (records: unknown[], pages = 1) => JSON.stringify({ code: 200, message: "success", data: { records, pages, total: records.length } });
const ggzyRecord = (id: string, title: string, informationTypeText = "公告信息") => ({
  id, title, publishTime: "2026-12-10", provinceText: "北京", informationTypeText, businessTypeText: "政府采购", transactionSourcesPlatformText: "",
  url: `/information/deal/html/a/110000/0201/20261210/${id}.html`,
});

test("ggzy: the notice page under /html/b/, the day as printed, the list's facts", () => {
  const { notices, pages } = parseGgzy(ggzyAnswer([ggzyRecord("abc", "中国人民大学附属中学具身智能机器人实验平台建设项目公开招标公告")], 2));
  assert.equal(pages, 2);
  assert.deepEqual(notices, [{
    title: "中国人民大学附属中学具身智能机器人实验平台建设项目公开招标公告",
    url: "https://www.ggzy.gov.cn/information/deal/html/b/110000/0201/20261210/abc.html",
    publishedAt: "2026-12-10",
    body: null,
    fields: { platform: "全国公共资源交易平台", region: "北京", noticeType: "公告信息", business: "政府采购" },
  }]);
  assert.throws(() => parseGgzy(JSON.stringify({ code: 500, message: "系统繁忙" })), /系统繁忙/);
});

test("ggzy notice page: the text without markup, the minute it was published", () => {
  const page = `<!doctype html><html><body><div class="detail"><h4 class="h4_o">某大学具身智能平台公开招标公告</h4>
    <p class="p_o"><span>发布时间：2026-12-10 15:42</span><span>信息来源：<label id="platformName"></label></span></p>
    <div id="mycontent"><div class="detail_content"><p><strong>一、项目基本情况</strong></p><p>预算金额：40.000000 万元（人民币）</p>
    <table><tr><td>具身智能机器人实验平台</td><td>1套</td></tr></table></div></div></div>
    <script>var mysid = 'x';</script></body></html>`;
  assert.deepEqual(parseGgzyPage(page), {
    body: "一、项目基本情况\n预算金额：40.000000 万元（人民币）\n具身智能机器人实验平台 1套",
    publishedAt: "2026-12-10T15:42:00+08:00",
  });
  assert.equal(parseGgzyPage('<div class="p_o"></div><div id="mycontent"><div class="detail_content"> </div></div>').body, "");
  assert.throws(() => parseGgzyPage("<html><body>页面不存在</body></html>"), /without its text block/);
});

test("the same notice under two ids is one lead, its other address kept; non-leads are dropped", () => {
  const { notices } = parseGgzy(ggzyAnswer([
    ggzyRecord("a1", "工程训练通用具身智能机器人结果公告"),
    ggzyRecord("a2", "工程训练通用具身智能机器人结果公告", "中标公告"),
    ggzyRecord("a3", "（林荫校区）具身智能实验室设备采购项目(二次)"),
    ggzyRecord("a4", "(林荫校区)具身智能实验室设备采购项目（二次）", "采购合同"),
    ggzyRecord("a5", "某区智能巡检机器人系统建设项目公开招标公告"),
  ]));
  const leads = selectLeads(notices, new Date("2026-12-15T02:00:00Z"));
  assert.deepEqual(leads.map((n) => [n.url.split("/").at(-1), n.also?.map((u) => u.split("/").at(-1))]), [["a1.html", ["a2.html"]], ["a3.html", ["a4.html"]]]);
});

test("a lead more than 30 days old is history; an undated one is kept", () => {
  const lead = (publishedAt: string | null) => ({ title: `某研究所灵巧手采购项目${publishedAt}`, url: "https://example.org/", publishedAt, body: null, fields: {} });
  const now = new Date("2026-12-15T02:00:00Z");
  assert.deepEqual(selectLeads([lead("2026-11-15"), lead("2026-11-13"), lead("2024-09-29"), lead(null)], now).map((n) => n.publishedAt), ["2026-11-15", null]);
});

test("oitccas: the project's facts and announcement as the text, without its status", () => {
  const project = (Status: string) => ({
    ProjectName: "北京大学先进制造与机器人学院足式机器人平台训练系统采购项目", FormNo: "ZBLX26120134", Purchaser: "北京大学", ProjectSubType: "公开招标",
    ProjectNo: "OITC-G260313634", ProjectProperty: "货物", TenderOpeningDate: "2026-12-28", ReleaseTime: "2026-12-08", CreateDate: "2026-12-08", Status,
    TenderContent: "<p>一、项目基本情况</p><p>预算金额：&nbsp;<span>300</span>万元</p>",
  });
  const answer = (Status: string) => JSON.stringify({ success: true, data: { totalRows: 1, children: [project(Status)] } });
  const [open] = parseOitccas(answer("进行中"));
  assert.equal(open!.url, "https://www.oitccas.com/pages/tender_online_info.html?FormNo=ZBLX26120134");
  assert.equal(open!.publishedAt, "2026-12-08");
  assert.equal(open!.body, [
    "项目名称：北京大学先进制造与机器人学院足式机器人平台训练系统采购项目", "采购人：北京大学", "采购方式：公开招标", "项目编号：OITC-G260313634",
    "采购类别：货物", "开标日期：2026-12-28", "一、项目基本情况", "预算金额： 300 万元",
  ].join("\n"));
  assert.equal(parseOitccas(answer("结束"))[0]!.body, open!.body);
  assert.throws(() => parseOitccas(JSON.stringify({ success: false, errorMessage: "参数错误" })), /参数错误/);
});
