// Reading the two platforms' keyword searches into notices. Both lists give the publication day only
// (Beijing calendar day, kept date-only); a ggzy notice page gives the minute.
import * as cheerio from "cheerio";
import { collapseWhitespace, htmlBlockText } from "@aihot/backend/lib/text";
import { beijingIsoAt } from "@aihot/contracts/time";

export interface Notice {
  title: string;
  url: string;
  /** "YYYY-MM-DD" from a list, ISO 8601 with its offset from a notice page, or null when neither has one. */
  publishedAt: string | null;
  /** The notice's text when the list carries it; otherwise its page is read by the article pipeline. */
  body: string | null;
  /** What the list says about the notice, kept in the article's raw record. */
  fields: Record<string, string>;
  /** Other addresses the list gives the same notice under (selectLeads). */
  also?: string[];
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const asText = (v: unknown) => (typeof v === "string" || typeof v === "number" ? collapseWhitespace(String(v)) : "");
const day = (v: unknown) => (DAY.test(asText(v)) ? asText(v) : null);
const present = (fields: Record<string, string>) => Object.fromEntries(Object.entries(fields).filter(([, v]) => v));

/**
 * 全国公共资源交易平台 (getTradList). A record's `url` is the notice's frame page (/html/a/), whose text is
 * loaded into an iframe from the same path under /html/b/: that page is the notice itself.
 */
export function parseGgzy(body: string): { notices: Notice[]; pages: number } {
  const doc = JSON.parse(body) as { code?: number; message?: string; data?: { records?: unknown; pages?: unknown } };
  if (doc.code !== 200 || !Array.isArray(doc.data?.records)) throw new Error(`ggzy: unexpected answer (${asText(doc.message) || "no records"})`);
  const notices = (doc.data.records as Array<Record<string, unknown>>).flatMap((r) => {
    const title = asText(r.title);
    const path = asText(r.url);
    if (!title || !path.startsWith("/information/deal/html/a/")) return [];
    return [{
      title,
      url: `https://www.ggzy.gov.cn${path.replace("/html/a/", "/html/b/")}`,
      publishedAt: day(r.publishTime),
      body: null,
      fields: present({ platform: "全国公共资源交易平台", region: asText(r.provinceText), noticeType: asText(r.informationTypeText), business: asText(r.businessTypeText), publisher: asText(r.transactionSourcesPlatformText) }),
    }];
  });
  return { notices, pages: Number(doc.data.pages) || 1 };
}

/**
 * A ggzy notice page (/html/b/): its text, and its publication minute (Beijing time). The site sends it as
 * text/plain, so the article pipeline would take the markup for the text; it is read here instead. Some
 * copies of a notice have an empty text block, also on ggzy itself: the body is then "".
 */
export function parseGgzyPage(html: string): { body: string; publishedAt: string | null } {
  const $ = cheerio.load(html);
  const content = $("#mycontent");
  if (!content.length) throw new Error("ggzy: notice page without its text block");
  const body = htmlBlockText(content.html());
  const at = /发布时间：\s*(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/.exec($(".p_o").text());
  return { body, publishedAt: at ? beijingIsoAt(at[1]!, at[2]!) : null };
}

/**
 * 东方招标·招标在线 (TenderProjectPagedList): one entry per project, newest first. Its detail page is drawn
 * by scripts, so the text comes from the list: the project's facts, then its announcement when the list
 * has it (sometimes only a link to the government procurement site). The project's status is left out:
 * it changes as the project goes on and would make the same notice a new revision.
 */
export function parseOitccas(body: string): Notice[] {
  const doc = JSON.parse(body) as { success?: boolean; errorMessage?: string; data?: { children?: unknown } };
  if (!doc.success || !Array.isArray(doc.data?.children)) throw new Error(`oitccas: unexpected answer (${asText(doc.errorMessage) || "no projects"})`);
  return (doc.data.children as Array<Record<string, unknown>>).flatMap((p) => {
    const title = asText(p.ProjectName);
    const formNo = asText(p.FormNo);
    if (!title || !formNo) return [];
    const fields = present({
      platform: "东方招标", purchaser: asText(p.Purchaser), method: asText(p.ProjectSubType), projectNo: asText(p.ProjectNo),
      category: asText(p.ProjectProperty), opening: day(p.TenderOpeningDate) ?? "",
    });
    const facts = [
      `项目名称：${title}`,
      fields.purchaser && `采购人：${fields.purchaser}`,
      fields.method && `采购方式：${fields.method}`,
      fields.projectNo && `项目编号：${fields.projectNo}`,
      fields.category && `采购类别：${fields.category}`,
      fields.opening && `开标日期：${fields.opening}`,
    ].filter(Boolean);
    const text = htmlBlockText(typeof p.TenderContent === "string" ? p.TenderContent : "");
    return [{
      title,
      url: `https://www.oitccas.com/pages/tender_online_info.html?FormNo=${encodeURIComponent(formNo)}`,
      publishedAt: day(p.ReleaseTime) ?? day(p.CreateDate),
      body: [...facts, text].filter(Boolean).join("\n"),
      fields,
    }];
  });
}

/** The same notice is listed again under another id (as 公告信息 and as 中标公告, say): one title, one notice. */
export function titleKey(title: string): string {
  return collapseWhitespace(title).replace(/（/g, "(").replace(/）/g, ")").replace(/\s+/g, "");
}
