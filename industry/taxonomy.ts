// 这个行业的分类体系：类别、标签词表、公司（主体）名录，以及防止张冠李戴的身份词典。
// 模型按这里的词表打标签，主题页（topics.json）按标签归类，筛选栏按类别分组。
// 换行业时：类别的 key 会出现在网址里（/all?category=…），上线后就不要再改；标签和名录可以随时增减。

/**
 * 网页上的类别（筛选栏、卡片角标、RSS 分类订阅）。key 是网址和接口里的身份，上线后不要改。
 * section 是日报里的分节标题（几个类别可以共用一节，按这里的顺序排）；guide 告诉结构抽取模型这一类收什么、
 * 和相邻类别的边界在哪（总的归类原则写在 prompts/structure.md 里）。
 * commentary 标出评论类（教程、观点）：日报写过的事又有评论类的后续报道，只占一行快讯（报道它的信源够多时除外）。
 * 没归上类的资料在日报里放进第一个 key 为 industry 的类别所在的节（没有就放最后一节）。
 * tagColor 是飞书推送卡片里跟在标题后面的这一类小标签的颜色（飞书 text_tag 的颜色名）。
 * feedLabel 是分类 RSS 标题里的名字（不写就用 label）。公开接口、RSS 和 MCP 里要把一类并进另一类发布，写在站点设置里（site/site.ts 的 PUBLIC_CATEGORIES）。
 */
export const CATEGORIES = [
  { key: "competitor", tagColor: "red", label: "竞争情报", feedLabel: "竞争情报", section: "竞品动态", guide: "灵巧手和末端执行器同行（含自研手的整机厂讲自己的手）的新品、规格、价格、技术路线、融资、产能和量产、专利、关键人事、中标。主体是同行的一律归这里，即使是融资（不归资本与政策）或中标（不归招采与订单）。" },
  { key: "tender", tagColor: "orange", label: "招采与订单", feedLabel: "招采与订单", section: "招采线索", guide: "采购意向、招标公告、变更、中标或成交结果，以及公开的真实订单和交付。中标方是同行时仍归这里，用实体标签补上同行。工业机械手（注塑、码垛、冲压、上下料）的采购不是灵巧手采购，按实际内容归类。" },
  { key: "customer", tagColor: "blue", label: "客户动态", feedLabel: "客户动态", section: "客户动态", guide: "整机厂、具身大模型公司、科研实验室、数据采集企业的动作：融资、扩产、新平台、新数据采集项目、换用或评测灵巧手。讲的是“谁可能要买手”；同一家公司讲自研手时归竞争情报。" },
  { key: "commercial", tagColor: "turquoise", label: "产业商业化", feedLabel: "产业商业化", section: "产业与供应链", guide: "没有明确主体客户的产业层面信息：场景落地、供应链变化（电机、减速器、丝杠、触觉传感器）、市场数据、行业报告、客户需求反馈。" },
  { key: "capital-policy", tagColor: "purple", label: "资本与政策", feedLabel: "资本与政策", section: "资本与政策", guide: "非同行公司的投融资、产业政策、补贴、标准立项和起草单位征集、科研资助。同行的融资归竞争情报。" },
  { key: "tech", tagColor: "violet", label: "技术前沿", feedLabel: "技术前沿", section: "技术前沿", guide: "VLA、灵巧操作、触觉感知、Sim-to-Real、数据采集、遥操作、力控的研究、开源和观点。论文写明用了哪款灵巧手时仍归这里，用实体标签补上那家公司。" },
] as const satisfies ReadonlyArray<{ key: string; tagColor: string; label: string; feedLabel?: string; section: string; guide: string; commentary?: true }>;

/**
 * 这个行业最受关注的一类发布：日报报头的“N 条招采线索”、改分类后修订已出的报告都按它数。
 * category 是类别，tag 是标签，两者都对上才算；unit 接在数字后面。
 * 没有这样一类的行业设成 null，报头就不显示这个数。
 */
export const RELEASE: { category: string; tag: string; unit: string } | null = { category: "tender", tag: "招标公告", unit: "条招采线索" };

/** 周报月报的总述可以直接写、不必在报道里找到出处的行业通用词（小写）。站名会自动算进去。 */
export const PLAIN_TERMS: readonly string[] = ["ai", "vla", "dof", "sdk", "ros", "ceo", "cto", "ipo"];

/**
 * 内容理解一步给每篇资料判的“内容类型”（写在 prompts/content-understanding.md 里，改了类型要同步改那份提示词）。
 * 评分提示词（prompts/selection-score.md）按类型给五个维度不同的权重。
 */
export const ITEM_TYPES = ["competitor_move", "procurement", "customer_signal", "deployment_order", "research_paper", "capital_policy", "opinion_analysis"] as const;

// ── 标签词表 ────────────────────────────────────────────────────────────────────────────

/** 每篇资料的第一个标签必须是这些“分类标签”之一。最后一个（其他）是没给分类标签时的兜底。 */
export const CATEGORY_TAGS = [
  "产品发布", "价格变化", "技术路线", "融资", "产能/量产", "采购意向", "招标公告", "中标结果", "订单/交付", "场景落地", "供应链", "合作", "人事",
  "论文/研究", "开源", "政策", "标准", "观点", "其他",
] as const;

/** 可选的主题标签（来自信源表的检索关键词）。 */
export const TOPIC_TAGS = [
  "VLA", "机器人基础模型", "灵巧操作", "手内操作", "全身控制", "触觉感知", "视触觉", "力控", "遥操作", "数据采集", "Sim-to-Real", "跨本体", "模仿学习",
  "人手视频学习", "腱绳驱动", "直驱", "连杆传动", "欠驱动", "微型执行器", "减速器/丝杠", "人形机器人", "双臂机器人",
] as const;

/** 可选的实体标签：我方、直接对手和最常被问到的几家竞品兼客户。 */
export const ENTITY_TAGS = ["曦诺未来", "Sharpa", "舞肌科技", "Tesla Optimus", "Figure", "智元"] as const;

/** 模型常写的近义词，统一成词表里的写法（英文写成小写）。 */
export const TAG_SYNONYMS: Readonly<Record<string, string>> = {
  发布: "产品发布", 新品: "产品发布", 新品发布: "产品发布", 产品更新: "产品发布", 产品: "产品发布",
  价格: "价格变化", 降价: "价格变化", 涨价: "价格变化", 报价: "价格变化", 定价: "价格变化",
  路线: "技术路线", 技术方案: "技术路线",
  投资: "融资", 投融资: "融资", 收购: "融资", 并购: "融资", "融资/收购": "融资", ipo: "融资",
  量产: "产能/量产", 产能: "产能/量产", 扩产: "产能/量产",
  采购: "采购意向", 招标: "招标公告", 招采: "招标公告", 中标: "中标结果", 成交: "中标结果", 成交结果: "中标结果",
  订单: "订单/交付", 交付: "订单/交付", 落地: "场景落地", 应用: "场景落地", 应用落地: "场景落地",
  零部件: "供应链", 上游: "供应链", "合作/生态": "合作", 生态: "合作", 战略合作: "合作", 任命: "人事", 离职: "人事",
  论文: "论文/研究", 研究: "论文/研究", paper: "论文/研究", papers: "论文/研究",
  "开源/仓库": "开源", 仓库: "开源", repo: "开源", "open-source": "开源",
  "政策/监管": "政策", 监管: "政策", 补贴: "政策", 法规: "政策", 标准化: "标准", 国标: "标准",
  大佬观点: "观点", 访谈: "观点", 评论: "观点", 分析: "观点",
  具身大模型: "机器人基础模型", 基础模型: "机器人基础模型", 触觉: "触觉感知", 触觉传感: "触觉感知", 视触觉传感: "视触觉",
  力控制: "力控", 遥操: "遥操作", 数采: "数据采集", "sim2real": "Sim-to-Real", "sim-to-real": "Sim-to-Real",
  模仿: "模仿学习", 腱驱动: "腱绳驱动", 绳驱: "腱绳驱动", 直接驱动: "直驱", 连杆: "连杆传动", 减速器: "减速器/丝杠", 丝杠: "减速器/丝杠",
  人形: "人形机器人", 双臂: "双臂机器人",
};

/** 网页前端展示的标签名：把内部斜杠写法换成自然短词，null 表示不对读者展示（存储、接口与后台仍保留原标签）。 */
export const TAG_DISPLAY: Readonly<Record<string, string | null>> = {
  "产能/量产": "产能与量产",
  "订单/交付": "订单与交付",
  "论文/研究": "论文",
  "减速器/丝杠": "减速器与丝杠",
};

// ── 公司与主体 ──────────────────────────────────────────────────────────────────────────

/**
 * 公司主题：id → 显示名、卡片上显示的标签（null 表示只用 entity:<id> 归类）、别名。
 * aliases 给结构抽取模型看；orgNames 是这家公司发消息时开头用的组织名（公司、实验室、团队），
 * 在它自己的主题页上读者知道说的是谁，可以省去；otherNames 是公司的其他称呼（官方账号名、子品牌）。
 * 所有这些名字都用来认出说的是哪家公司，比如把事实的主体对到发布方。
 * 每家公司在竞争和客户上的角色写在 prompts/watchlist.md。
 */
export const ENTITIES: Record<string, { name: string; displayTag: string | null; aliases: string[]; orgNames?: string[]; otherNames?: string[] }> = {
  // 我方
  xynova: { name: "曦诺未来", displayTag: "曦诺未来", aliases: ["曦诺未来", "Xynova", "xynova-tech"], orgNames: ["曦诺未来", "Xynova"] },
  // 直接对手
  sharpa: { name: "Sharpa", displayTag: "Sharpa", aliases: ["Sharpa", "Sharpa Robotics", "Sharpa Wave"], orgNames: ["Sharpa"] },
  "wuji-tech": { name: "舞肌科技", displayTag: "舞肌科技", aliases: ["舞肌科技", "WUJI TECH", "Wuji Hand", "舞肌"], orgNames: ["舞肌科技", "WUJI"] },
  // 其他灵巧手同行
  "inspire-robots": { name: "因时机器人", displayTag: null, aliases: ["因时机器人", "因时科技", "Inspire Robots"], orgNames: ["因时机器人", "因时科技", "因时"] },
  linkerbot: { name: "灵心巧手", displayTag: null, aliases: ["灵心巧手", "Linkerbot", "LinkerHand"], orgNames: ["灵心巧手"] },
  paxini: { name: "帕西尼感知科技", displayTag: null, aliases: ["帕西尼感知科技", "帕西尼", "PaXini"], orgNames: ["帕西尼"] },
  brainco: { name: "强脑科技 BrainCo", displayTag: null, aliases: ["强脑科技", "BrainCo", "Revo"], orgNames: ["强脑科技", "BrainCo"] },
  "shadow-robot": { name: "Shadow Robot", displayTag: null, aliases: ["Shadow Robot", "Shadow Dexterous Hand"], orgNames: ["Shadow Robot"] },
  "wonik-robotics": { name: "Wonik Robotics（Allegro Hand）", displayTag: null, aliases: ["Wonik Robotics", "Allegro Hand", "원익로보틱스"], orgNames: ["Wonik Robotics", "WONIK ROBOTICS"] },
  tesollo: { name: "Tesollo", displayTag: null, aliases: ["Tesollo", "TESOLLO", "DG-5F"], orgNames: ["Tesollo"] },
  schunk: { name: "SCHUNK", displayTag: null, aliases: ["SCHUNK", "雄克"], orgNames: ["SCHUNK"] },
  robotis: { name: "ROBOTIS", displayTag: null, aliases: ["ROBOTIS"], orgNames: ["ROBOTIS"] },
  // 竞品兼客户
  tesla: { name: "Tesla Optimus", displayTag: "Tesla Optimus", aliases: ["Tesla Optimus", "Tesla", "特斯拉", "Optimus"], orgNames: ["Tesla", "特斯拉"] },
  "figure-ai": { name: "Figure", displayTag: "Figure", aliases: ["Figure AI", "Figure Robotics", "Figure"], orgNames: ["Figure"] },
  agibot: { name: "智元机器人", displayTag: "智元", aliases: ["智元机器人", "智元", "AGIBOT", "AgiBot"], orgNames: ["智元机器人", "智元", "AGIBOT"] },
  // 潜在客户：整机厂
  unitree: { name: "宇树科技", displayTag: null, aliases: ["宇树科技", "Unitree Robotics", "Unitree"], orgNames: ["宇树科技", "宇树"] },
  galbot: { name: "银河通用", displayTag: null, aliases: ["银河通用", "Galbot Robotics", "Galbot"], orgNames: ["银河通用"] },
  "limx-dynamics": { name: "逐际动力", displayTag: null, aliases: ["逐际动力", "LimX Dynamics"], orgNames: ["逐际动力"] },
  "1x-technologies": { name: "1X", displayTag: null, aliases: ["1X Technologies", "1X NEO"], orgNames: ["1X"] },
  // 潜在客户：具身模型和数据采集公司
  "physical-intelligence": { name: "Physical Intelligence", displayTag: null, aliases: ["Physical Intelligence"], orgNames: ["Physical Intelligence"] },
  "skild-ai": { name: "Skild AI", displayTag: null, aliases: ["Skild AI"], orgNames: ["Skild AI", "Skild"] },
  "generalist-ai": { name: "Generalist", displayTag: null, aliases: ["Generalist AI", "Generalist Robotics"], orgNames: ["Generalist"] },
  "dyna-robotics": { name: "Dyna Robotics", displayTag: null, aliases: ["Dyna Robotics"], orgNames: ["Dyna Robotics", "Dyna"] },
  "sunday-robotics": { name: "Sunday Robotics", displayTag: null, aliases: ["Sunday Robotics"], orgNames: ["Sunday Robotics"] },
  nvidia: { name: "NVIDIA", displayTag: null, aliases: ["NVIDIA", "英伟达", "GR00T"], orgNames: ["NVIDIA", "英伟达"] },
  "google-deepmind": { name: "Google DeepMind", displayTag: null, aliases: ["Google DeepMind", "DeepMind", "Gemini Robotics"], orgNames: ["Google DeepMind", "DeepMind"] },
  "toyota-research": { name: "Toyota Research Institute", displayTag: null, aliases: ["Toyota Research Institute", "TRI", "丰田研究院"], orgNames: ["Toyota Research Institute"] },
};

/**
 * 身份词典：摘要和标题里出现的公司，必须在原文里也出现过，否则退回原标题、丢掉摘要（防止模型张冠李戴）。
 * 只列需要严格核对的名字：我方和两家直接对手。产品名 Flex 2、Prima 1、W01 太常见，不单独作为身份依据。
 */
export const IDENTITY_LEXICON: ReadonlyArray<{ id: string; name: string; patterns: RegExp[] }> = [
  { id: "xynova", name: "曦诺未来 / Xynova", patterns: [/曦诺|xynova/i] },
  { id: "wuji-tech", name: "舞肌科技 / WUJI", patterns: [/舞肌|\bwuji\b/i] },
  { id: "sharpa", name: "Sharpa", patterns: [/\bsharpa\b/i] },
];

/** 这些域名上的文章，发布方就是对应的公司（托管平台如 GitHub、arXiv 不算）。 */
export const PUBLISHER_DOMAINS: ReadonlyArray<{ entityId: string; domains: readonly string[] }> = [
  { entityId: "sharpa", domains: ["sharpa.com"] },
  { entityId: "inspire-robots", domains: ["inspire-robots.com"] },
  { entityId: "linkerbot", domains: ["linkerbot.cn"] },
  { entityId: "shadow-robot", domains: ["shadowrobot.com"] },
  { entityId: "wonik-robotics", domains: ["allegrohand.com"] },
  { entityId: "tesollo", domains: ["tesollo.com"] },
  { entityId: "generalist-ai", domains: ["generalistai.com"] },
  { entityId: "skild-ai", domains: ["skild.ai"] },
  { entityId: "physical-intelligence", domains: ["physicalintelligence.company"] },
  { entityId: "figure-ai", domains: ["figure.ai"] },
];

/** 原文里的这些写法也算提到了对应公司。 */
export const IDENTITY_CONTEXT_ALIASES: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [
  { entityId: "wuji-tech", pattern: /@wuji_global\b/i },
  { entityId: "sharpa", pattern: /@SharpaRobotics\b/i },
];
