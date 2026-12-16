// Which tender notices are leads (设计方案 7.2, narrowed in 7.5 on real notices): the title names one of the
// 采购监控 words, and is not a building project's construction, supervision, survey, design or consulting
// (unless it also names equipment, a platform, a system or a training or laboratory room); nor a vocational
// school's or a primary or secondary school's purchase, a purchase of no hardware (a survey, a report,
// patents, operations, software), or an industrial job (inspection, spare parts, loading, calibration).
// A title that names the hand itself stays, whatever else it says: a missed hand lead costs more than one
// more notice to read. And one project is one lead: its tender, then its result, nothing more.
import { titleKey } from "./parse.ts";

// "机械手" alone is not among them: a month of notices brought only industrial ones (vulcanising presses,
// drilling, glazing, hot cells, underwater). A hand tender names it 灵巧手, 多指 or 仿生手.
export const LEAD_WORDS = [
  "灵巧手", "多指机械手", "末端执行器", "具身智能", "人形机器人", "灵巧操作", "遥操作",
  "触觉传感器", "机器人数据采集", "机器人训练平台", "双臂机器人", "机器人实验平台", "仿生手",
] as const;

// A building project named after the industry (创新中心、产业园) is let in parts: 施工、监理、勘察、设计、全过程工程咨询.
const CONSTRUCTION = /施工|监理|勘察|工程咨询|配套基础设施|[（(]设计[）)]|项目设计/;
const EQUIPMENT = /设备|平台|系统|实训|实验/;
// Titles often open with the procurement agency ("某工程勘察设计咨询有限公司关于……"): its name says nothing of the project.
const AGENCY = /^.*?(?:有限责任公司|有限公司|集团公司)/;

export function leadWords(title: string): string[] {
  return LEAD_WORDS.filter((w) => title.includes(w));
}

// Leads of a month (7.5) that were noise: about half were 具身智能 training rooms of vocational and
// secondary schools; universities' research and data-collection platforms are kept.
const SCHOOL = /职业|技师学院|技工学校|职教|中专|中学|附中|小学|学校|专业群/;
const NON_EQUIPMENT = /调研|报告|专利|知识产权|运营|应用场景|服务中心|软件开发|云端软件|研究(?!院|所|中心|生)|研发|评议/;
const INDUSTRIAL = /巡检|备件|上料|校准|工控机|矿井|电厂|发电/;
const HAND = /灵巧手|多指|仿生手|末端执行器|触觉|灵巧操作|遥操作/;

export function isLead(title: string): boolean {
  if (!leadWords(title).length) return false;
  if (HAND.test(title)) return true;
  const project = title.replace(AGENCY, "");
  if (CONSTRUCTION.test(project) && !EQUIPMENT.test(project)) return false;
  return !SCHOOL.test(project) && !NON_EQUIPMENT.test(project) && !INDUSTRIAL.test(project);
}

/** A school's purchase that names no hand. Its contract is often titled without the school's name. */
export function isSchoolPurchase(title: string): boolean {
  return leadWords(title).length > 0 && !HAND.test(title) && SCHOOL.test(title.replace(AGENCY, ""));
}

/** A notice as far as its project goes: its title, and what the list says (region, noticeType). */
export interface ProjectNotice {
  title: string;
  fields?: Record<string, string>;
}

// What a title adds to its project's name to say which notice it is, read from its end.
const NOTICE_TAIL = /(?:\((?:第.次|二次|三次|成交|采购包\d+)\)|电子化|公开|招标|竞争性谈判|竞争性磋商|询价|采购|中标|成交|交易|结果|候选人|更正|变更|澄清|废标|终止|开标记录|合同备案|合同|公示|公告|采购包\d+|第.次)$/;

/** The project a notice is about: its title without the words for the kind of notice, nor the project's number. */
export function projectKey(title: string): string {
  let key = titleKey(title).replace(/\([^()]*[A-Za-z0-9][A-Za-z0-9-]{3,}[^()]*\)/g, "");
  for (let shorter = key.replace(NOTICE_TAIL, ""); shorter !== key; shorter = key.replace(NOTICE_TAIL, "")) key = shorter;
  return key;
}

/** A result (award, contract, failure) tells who won; anything else is the tender or a change to it. */
export function noticeStage(n: ProjectNotice): "tender" | "result" {
  return /中标|成交|结果|候选人|合同|废标|终止/.test(`${n.title} ${n.fields?.noticeType ?? ""}`) ? "result" : "tender";
}

// One project's notices are titled with and without the agency's or the purchaser's name ("（林荫校区）…项目"
// and "四川省成都市第七中学（林荫校区）…项目中标结果公告"): one name inside the other, in one region. A name
// this short is too general to say it is one project.
const MIN_PROJECT_KEY = 10;

export function sameProject(a: ProjectNotice, b: ProjectNotice): boolean {
  const [ra, rb] = [a.fields?.region, b.fields?.region];
  if (ra && rb && ra !== rb) return false;
  const [ka, kb] = [projectKey(a.title), projectKey(b.title)];
  const [short, long] = ka.length <= kb.length ? [ka, kb] : [kb, ka];
  return short.length >= MIN_PROJECT_KEY && long.includes(short);
}

const followUp = (n: ProjectNotice) => (/合同|更正|变更|澄清/.test(`${n.title} ${n.fields?.noticeType ?? ""}`) ? 1 : 0);

/**
 * The notices that are news for their project, given those already `known`: a project's first notice, and
 * its first result after a tender (the result names the winner and the price). A correction, a contract, a
 * second lot or a second result of the same project is not. Among notices found together, a contract or a
 * correction yields to the notice itself.
 */
export function newProjectNotices<T extends ProjectNotice>(notices: T[], known: ProjectNotice[] = []): T[] {
  const seen = [...known];
  const out: T[] = [];
  for (const n of [...notices].sort((a, b) => followUp(a) - followUp(b))) {
    const same = seen.filter((s) => sameProject(s, n));
    if (same.length && (noticeStage(n) === "tender" || same.some((s) => noticeStage(s) === "result"))) continue;
    seen.push(n);
    out.push(n);
  }
  return out;
}
