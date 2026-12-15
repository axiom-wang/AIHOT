// Which tender notices are leads (设计方案 7.2, narrowed in 7.5 on a month of real notices): the title names
// one of the 采购监控 words, and is not a building project's construction, supervision, survey, design or
// consulting. A title that also names equipment, a platform, a system or a training or laboratory room
// stays, whatever else it says: a missed lead costs more than one more notice to read.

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

export function isLead(title: string): boolean {
  if (!leadWords(title).length) return false;
  const project = title.replace(AGENCY, "");
  return !(CONSTRUCTION.test(project) && !EQUIPMENT.test(project));
}
