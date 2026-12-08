// Which 36Kr and PEdaily reports are embodied-robotics funding news (设计方案 6.6): the title and summary
// together name the industry and a financing. The rest of those sites' daily output is dropped here, before
// any model sees it.

const STRONG_INDUSTRY = /具身|人形机器人|灵巧手/;
// "机器人" alone also names products outside the industry; those compounds do not count as a mention.
const OTHER_ROBOTS = /扫地机器人|割草机器人|泳池机器人|聊天机器人|炒股机器人/g;

// A round is written with its letter or name before "轮" (Pre-A+轮, B 轮, 天使轮); a bare "轮" also
// appears in 轮式 and 轮足.
const ROUND = /(?:天使|种子|pre-?[a-h]\+*|[a-h]\+*)\s*\+?\s*轮/i;
const FINANCING = /融资|领投|跟投|估值/;
// "上市" alone is also a product launch (新品上市).
const LISTING = /上市/;
const LISTING_CONTEXT = /ipo|招股|挂牌|递表|过会/i;

export function namesIndustry(text: string): boolean {
  return STRONG_INDUSTRY.test(text) || text.replace(OTHER_ROBOTS, "").includes("机器人");
}

export function namesFinancing(text: string): boolean {
  return FINANCING.test(text) || ROUND.test(text) || (LISTING.test(text) && LISTING_CONTEXT.test(text));
}

export function isFundingNews(title: string, summary: string): boolean {
  const text = `${title}\n${summary}`;
  return namesIndustry(text) && namesFinancing(text);
}
