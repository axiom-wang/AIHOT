// 英文版用的行业词：类别、标签、主题和公司的英文名。键是 taxonomy.ts、topics.json 里的中文写法或 key；
// 换行业时和它们一起改。网页英文页和英文的公开接口都读这里，没写到的词照原样显示；tests/industry-english.standalone.test.ts 检查都写到了。
import type { CATEGORIES } from "./taxonomy.ts";

type CategoryKey = (typeof CATEGORIES)[number]["key"];

/** 类别：筛选标签、分类 RSS 标题、日报栏目。 */
export const CATEGORY_EN: Record<CategoryKey, { label: string; feedLabel: string; section: string }> = {
  competitor: { label: "Competitors", feedLabel: "Competitor Intelligence", section: "Competitor moves" },
  tender: { label: "Tenders & Orders", feedLabel: "Tenders & Orders", section: "Tender leads" },
  customer: { label: "Customers", feedLabel: "Customer Moves", section: "Customer moves" },
  commercial: { label: "Industry", feedLabel: "Industry & Supply Chain", section: "Industry & supply chain" },
  "capital-policy": { label: "Capital & Policy", feedLabel: "Capital & Policy", section: "Capital & policy" },
  tech: { label: "Research", feedLabel: "Research Frontier", section: "Research frontier" },
};

/** 标签（含 TAG_DISPLAY 里给读者看的短词）。 */
export const TAG_EN: Record<string, string> = {
  产品发布: "Product launches", 价格变化: "Pricing", 技术路线: "Technical approach", 融资: "Funding", "产能/量产": "Production", 产能与量产: "Production",
  采购意向: "Procurement plans", 招标公告: "Tenders", 中标结果: "Awards", "订单/交付": "Orders & deliveries", 订单与交付: "Orders & deliveries",
  场景落地: "Deployments", 供应链: "Supply chain", 合作: "Partnerships", 人事: "People", "论文/研究": "Research", 论文: "Papers", 开源: "Open source",
  政策: "Policy", 标准: "Standards", 观点: "Opinion", 其他: "Other",
  机器人基础模型: "Robot foundation models", 灵巧操作: "Dexterous manipulation", 手内操作: "In-hand manipulation", 全身控制: "Whole-body control",
  触觉感知: "Tactile sensing", 视触觉: "Visuotactile sensing", 力控: "Force control", 遥操作: "Teleoperation", 数据采集: "Data collection",
  跨本体: "Cross-embodiment", 模仿学习: "Imitation learning", 人手视频学习: "Learning from human video", 腱绳驱动: "Tendon drive", 直驱: "Direct drive",
  连杆传动: "Linkage drive", 欠驱动: "Underactuation", 微型执行器: "Micro actuators", "减速器/丝杠": "Gears & screws", 减速器与丝杠: "Gears & screws",
  人形机器人: "Humanoids", 双臂机器人: "Dual-arm robots",
};

/** 主题（topics.json 的 slug）：名字和一句话介绍。 */
export const TOPIC_EN: Record<string, { name: string; definition: string }> = {
  xynova: { name: "Xynova", definition: "Coverage of Xynova and its Flex 2 and Prima 1 hands, including papers that use them." },
  sharpa: { name: "Sharpa", definition: "Sharpa's hands, tactile sensing, models, pricing, funding and customers." },
  "wuji-tech": { name: "WUJI", definition: "WUJI's direct-drive hands, releases, pricing, open-source work and customers." },
  "inspire-robots": { name: "Inspire Robots", definition: "Inspire Robots' dexterous hands and micro actuators, production and customers." },
  linkerbot: { name: "Linkerbot", definition: "Linkerbot's LinkerHand series, data collection solutions and company news." },
  paxini: { name: "PaXini", definition: "PaXini's tactile sensors and dexterous hands." },
  brainco: { name: "BrainCo", definition: "BrainCo's Revo dexterous hands and prosthetics." },
  "shadow-robot": { name: "Shadow Robot", definition: "Shadow Robot's dexterous hands and research partnerships." },
  "wonik-robotics": { name: "Wonik Robotics (Allegro Hand)", definition: "Allegro Hand releases and research use." },
  tesollo: { name: "Tesollo", definition: "Tesollo's robotic hands and grippers, production and partners." },
  tesla: { name: "Tesla Optimus", definition: "Optimus and the hand Tesla builds for it: design, production and suppliers." },
  "figure-ai": { name: "Figure", definition: "Figure's humanoids and hands, models, funding and deployments." },
  agibot: { name: "AGIBOT", definition: "AGIBOT's humanoids, hands, data collection and partnerships." },
  unitree: { name: "Unitree", definition: "Unitree's humanoids and the hands they ship with, funding and IPO." },
  galbot: { name: "Galbot", definition: "Galbot's robots, models, funding and deployments." },
  "limx-dynamics": { name: "LimX Dynamics", definition: "LimX Dynamics' robots, funding and deployments." },
  "1x-technologies": { name: "1X", definition: "1X's NEO humanoid, its hands, funding and deliveries." },
  "physical-intelligence": { name: "Physical Intelligence", definition: "Physical Intelligence's robot foundation models and the hardware they run on." },
  "skild-ai": { name: "Skild AI", definition: "Skild AI's robot brain, funding and hardware partners." },
  "generalist-ai": { name: "Generalist", definition: "Generalist's embodied foundation models and data collection." },
  "dyna-robotics": { name: "Dyna Robotics", definition: "Dyna Robotics' models, deployments and funding." },
  "sunday-robotics": { name: "Sunday Robotics", definition: "Sunday's home robot, glove-based data collection and funding." },
  nvidia: { name: "NVIDIA Robotics", definition: "GR00T, Isaac and NVIDIA's robotics research and partners." },
  "google-deepmind": { name: "Google DeepMind Robotics", definition: "Gemini Robotics and DeepMind's manipulation research." },
  vla: { name: "VLA & Robot Foundation Models", definition: "Vision-language-action models and foundation models for robots." },
  "dexterous-manipulation": { name: "Dexterous Manipulation", definition: "Dexterous and in-hand manipulation research and demos." },
  tactile: { name: "Tactile Sensing", definition: "Tactile and visuotactile sensing for robot hands." },
  "force-control": { name: "Force Control", definition: "Force control and compliant manipulation." },
  "teleop-data": { name: "Teleoperation & Data Collection", definition: "Teleoperation rigs, gloves and data collection for robot learning." },
  learning: { name: "Imitation Learning & Sim-to-Real", definition: "Imitation learning, learning from human video, cross-embodiment and sim-to-real." },
  "whole-body": { name: "Whole-Body Control", definition: "Whole-body control of humanoids and mobile manipulators." },
  actuation: { name: "Hand Actuation", definition: "Tendon, direct-drive, linkage and underactuated hand designs." },
  components: { name: "Core Components", definition: "Micro actuators, gears and screws inside robot hands." },
  humanoid: { name: "Humanoids & Dual-Arm Robots", definition: "Humanoid and dual-arm robots that need hands." },
  "product-launches": { name: "Product Launches", definition: "New hands, robots and versions, with their specs." },
  pricing: { name: "Pricing", definition: "Prices and price changes of hands and robots." },
  "tech-route": { name: "Technical Approach", definition: "Choices of actuation, sensing and design, and why companies make them." },
  "tender-notices": { name: "Procurement & Tenders", definition: "Procurement plans and tender notices for hands and robot platforms." },
  "tender-results": { name: "Awards", definition: "Tender awards: who won, with which brand, at what price." },
  orders: { name: "Orders & Deployments", definition: "Real orders, deliveries and deployments." },
  funding: { name: "Funding", definition: "Funding rounds, IPOs and acquisitions." },
  "mass-production": { name: "Production", definition: "Capacity, mass production and factories." },
  "supply-chain": { name: "Supply Chain", definition: "Motors, gears, screws, sensors and other upstream changes." },
  partnerships: { name: "Partnerships", definition: "Partnerships and ecosystem deals." },
  people: { name: "People", definition: "Key hires, departures and appointments." },
  papers: { name: "Papers & Open Source", definition: "Papers, technical reports and open-source releases." },
  "policy-standards": { name: "Policy & Standards", definition: "Industrial policy, subsidies, standards and research funding." },
  opinions: { name: "Opinion", definition: "Interviews, analysis and industry views." },
};

/** 主题分组（topics.json 的 groups）。 */
export const TOPIC_GROUP_EN: Record<string, { name: string; blurb: string }> = {
  company: { name: "Competitors & Customers", blurb: "Direct competitors, other hand makers, competitor-customers and key customers" },
  field: { name: "Research Areas", blurb: "VLA, tactile sensing, teleoperation and data collection…" },
  genre: { name: "Content Types", blurb: "Launches, tenders, awards, funding, papers…" },
};

/** 日报报头“N 条招采线索”。 */
export const RELEASE_UNIT_EN = { one: "tender lead", many: "tender leads" };
