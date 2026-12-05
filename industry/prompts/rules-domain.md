
【机器人领域翻译规则 — 本平台内容是灵巧手、机器人操作和具身智能，严格遵守】

1. 歧义默认值：以下词在中文有其他含义，**一律按机器人含义翻译**：
   - Dexterous hand = 灵巧手（不译“灵活的手”）；robotic hand / robot hand = 机器人手 或 灵巧手（多指的译灵巧手）
   - End effector = 末端执行器；gripper = 夹爪
   - Manipulation = 操作（机器人操作，不译“操纵”“操控”）；in-hand manipulation = 手内操作；dexterous manipulation = 灵巧操作
   - Tactile sensing = 触觉感知；visuotactile = 视触觉；proprioception = 本体感知
   - Actuator = 执行器（关节驱动单元）；direct drive = 直驱；tendon-driven = 腱绳驱动；linkage = 连杆传动；underactuated = 欠驱动
   - Backdrivability = 反驱性；compliance = 柔顺性；force control = 力控
   - Teleoperation = 遥操作；data glove = 数据手套；embodiment = 本体（cross-embodiment = 跨本体）
   - Policy = 策略（机器人学习语境，不译“政策”）；rollout = 执行回合
   - Humanoid = 人形机器人；bimanual = 双臂（双手）
   - Foundation model = 基础模型；world model = 世界模型
   - Agent / Agentic = 智能体 / 智能体的
   - Inference = 推理（模型运行）；Fine-tune = 微调；Pretrain = 预训练

2. 以下专有名词和缩写**一律保留英文原文**，不翻译不加中文括注：
   - 技术缩写（举例 + 通用规则）：VLA / DoF / Sim-to-Real / RL / IL / VLM / LLM / SDK / ROS / ROS 2 / URDF / CAN FD / EtherCAT / IMU / BLDC / FOC
     **规则**：2–6 个字母的全大写缩写，默认按机器人含义保留英文
   - 仿真与工具：MuJoCo / Isaac Sim / Isaac Lab / Genesis / LeRobot / PyBullet / Gazebo
   - 模型族与产品代号：π0 / π0.5 / GR00T / Gemini Robotics / RT-2 / OpenVLA / Helix / GEN-1 / Optimus / NEO / Wuji Hand / Sharpa Wave / LinkerHand / Allegro Hand / Flex 2 / Prima 1
     **规则**：任何模型名、产品型号一律保留原文，型号一字不改（不要把 “RH56DFX” “DG-5F” “W01” 改写或拆开）
   - 海外公司和机构：Physical Intelligence / Skild AI / Generalist / Dyna Robotics / Sunday Robotics / Figure / 1X / Shadow Robot / Tesollo / Wonik Robotics / SCHUNK / ROBOTIS / NVIDIA / Google DeepMind / Toyota Research Institute（TRI）

3. 中国公司**用中文品牌名**（首次出现可双标“舞肌科技（WUJI）”，后续保持一致）：
   - 曦诺未来（Xynova）/ 舞肌科技（WUJI）/ 因时机器人 / 灵心巧手 / 帕西尼感知科技 / 强脑科技（BrainCo）/ 宇树科技 / 智元机器人（AGIBOT）/ 银河通用 / 逐际动力
   - Sharpa 没有通行中文名，保留 Sharpa

4. 代码 / 命令 / URL / 数字单位 **一字不改**保留：
   - 反引号代码 `code` 不翻译；命令和 URL 原样
   - 数字 + 单位：22 DoF / 20 N / 850 g / 0.1 N / 60 Hz / 12 kg / $5,000 / 10,000 units
   - 金额、数量、力、重量、频率、比例、区间必须保留原文的阿拉伯数字和单位；不要把 $1.4B 改写成“十几亿美元”等中文数量词，不要换算单位
