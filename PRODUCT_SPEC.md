# SceneSVG：AI 矢量视频制作平台产品与技术 Spec

> 文档状态：Draft v1.0  
> 日期：2026-08-09  
> 产品代号：SceneSVG（临时名）  
> 定位：用 AI 把文字内容变成可逐层编辑、可稳定导出的 SVG 信息动态图  
> 目标读者：产品、设计、前端、后端、AI 工程、测试与商业团队

> 工程执行入口：本文件是产品与架构设计基线；编码 Agent 必须同时遵循 [`docs/EXECUTION_SPEC.md`](./docs/EXECUTION_SPEC.md) 和 [`docs/plans/README.md`](./docs/plans/README.md)。

---

## 0. 执行摘要

### 0.1 一句话定义

SceneSVG 是一款面向知识创作者、产品营销与教育团队的 AI 矢量视频工作台：用户输入主题、脚本或结构化数据，系统生成由 SVG 场景组成的分镜，用户像编辑幻灯片一样修改文字、图形、图表、布局和动画，最终导出 MP4、WebM、GIF、单场景 SVG 与可复用项目模板。

### 0.2 建议做什么

优先做 **15–120 秒的信息动态图、解释视频和产品宣发视频**，而不是通用视频剪辑器。核心画面由文字、形状、图标、图表、连接线、局部截图和品牌组件构成；不依赖文生视频模型，也不追求真人、电影镜头或复杂 3D。

最有价值的产品闭环是：

`主题/脚本 → AI 内容结构 → 可确认分镜 → SVG 场景 → 自动动效 → 人工精修 → 稳定导出 → 一键改尺寸/改品牌/批量变量化`

### 0.3 为什么现在值得做

- SVGator、Rive、Jitter、Lottielab 已验证浏览器矢量动画编辑与视频导出是成熟需求，但这些产品主要从“设计工具”出发，学习成本仍集中在关键帧与动效制作。SVGator 可导出 SVG、Lottie、GIF、WebP、APNG、MP4、MOV 和 WebM；Jitter 支持 MP4、GIF、Lottie、WebM、ProRes、透明导出及高分辨率输出。[SVGator 官方帮助](https://www.svgator.com/help) · [Jitter 官方导出说明](https://help.jitter.video/en/articles/5369843-export-your-work)
- Rive 已将设计、时间轴、状态机、组件和运行时结合起来，证明“结构化矢量内容”比扁平视频更适合复用与参数化；但它更偏交互图形和专业动效制作，而不是从业务脚本自动生成完整视频。[Rive Animate Mode](https://rive.app/docs/editor/animate-mode/animate-mode-overview) · [Rive Components](https://rive.app/docs/editor/fundamentals/components)
- Remotion 与 Motion Canvas 已验证“视频 = 时间的确定性函数”以及代码驱动的解释动画路线。Remotion 将视频定义为逐帧渲染的 React 组合，Motion Canvas 则明确聚焦信息型矢量动画和旁白同步。[Remotion Fundamentals](https://www.remotion.dev/docs/the-fundamentals) · [Motion Canvas Introduction](https://motioncanvas.io/docs/)
- 浏览器原生 SVG、Web Animations、OffscreenCanvas 与 WebCodecs 已足以支撑实时预览和部分本地导出，但 WebCodecs 的编码器仍非全浏览器 Baseline，因此生产级导出应保留服务端兜底。[MDN Web Animations](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API) · [MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) · [MDN VideoEncoder](https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder)

### 0.4 核心产品判断

1. **AI 不直接输出任意 SVG/XML**，而是输出受 JSON Schema 约束的 Scene Graph；渲染器再生成 SVG DOM。
2. **先生成分镜计划，再生成场景**，必须允许用户在高成本生成前确认叙事结构。
3. **场景级编辑优先于帧级编辑**。默认使用语义化动画预设，专业用户才展开关键帧。
4. **同一项目可重排比例与品牌**，这是矢量工作流相对传统视频最强的商业差异化。
5. **确定性渲染是底线**：同一项目版本在预览和导出中必须得到一致画面。

---

## 1. 市场与竞品研究

### 1.1 竞品分组

| 类别 | 代表产品 | 已验证能力 | 空缺 |
|---|---|---|---|
| 矢量动画编辑 | SVGator、Rive、Jitter、Lottielab | 图层、关键帧、缓动、组件、视频/Lottie/SVG 导出 | 更偏设计师；从脚本到多场景成片仍需大量手工操作 |
| 代码视频 | Remotion、Motion Canvas | 参数化、逐帧确定性、批量渲染、旁白同步 | 需要开发能力；非技术用户难以直接编辑 |
| 通用 AI 视频编辑 | Adobe Express 等 | 文本生成视频、模板、字幕、社交比例 | 主要围绕素材或生成式视频，结构化矢量内容不是核心资产 |
| 演示文稿/设计套件 | Canva、Figma 类产品 | 易上手、模板、协作、品牌资产 | 动效时间轴与确定性视频生产通常不是首要工作流 |

Adobe Express 已提供提示词和起始图片生成视频，并允许设置镜头尺度和机位，说明“输入意图 → 获得初稿”的交互已成为用户预期；SceneSVG 不在生成真实镜头上竞争，而是强调可解释、可编辑、可复用的矢量结果。[Adobe Express 官方帮助](https://helpx.adobe.com/express/web/video-creation-and-editing/create-videos/generate-videos.html)

### 1.2 竞品能力基准

| 能力 | SVGator | Rive | Jitter | Lottielab | Remotion | SceneSVG 目标 |
|---|---:|---:|---:|---:|---:|---:|
| 非技术用户可视化编辑 | 强 | 中强 | 强 | 强 | 弱 | 强 |
| 多场景完整视频叙事 | 中 | 弱 | 中 | 弱 | 强 | 强 |
| 文本/脚本自动生成分镜 | 弱 | 弱 | 弱 | 中 | 依赖开发 | **核心** |
| 对象级可编辑 | 强 | 强 | 强 | 强 | 依赖代码 | 强 |
| 参数化/批量生成 | 弱 | 强 | 中 | 中 | 强 | **强** |
| 品牌系统与一键改版 | 中 | 强 | 中 | 中 | 依赖开发 | **核心** |
| 稳定逐帧渲染 | 中强 | 强 | 强 | 强 | 强 | **底线** |
| SVG/交互格式交付 | 强 | 自有运行时 | Lottie | Lottie | 非核心 | P1 |

Rive 的时间轴、插值曲线和可复用组件值得借鉴；Lottielab 则验证了设计工具导入、关键帧、团队协作以及 Lottie/MP4/GIF 交付的组合。[Rive Interpolation](https://rive.app/docs/editor/animate-mode/interpolation-easing) · [Lottielab Docs](https://docs.lottielab.com/)

### 1.3 推荐的市场切口

首发切口：**“把内容变成品牌一致的解释型短视频”**。

优先场景：

1. SaaS 功能发布、产品更新、数据周报。
2. 知识博主的概念解释、清单、对比、流程图视频。
3. 课程与企业培训中的定义、步骤、框架和图表动画。
4. 电商与增长团队的卖点轮播、数字促销和多尺寸广告。
5. 企业内部批量生成带变量的榜单、业绩、门店或员工视频。

不建议首发切口：

- 真人口播替身、电影感广告、连续角色表演。
- 多轨专业剪辑、调色、复杂声音工程。
- After Effects 的完整替代品。
- 依赖复杂路径布尔运算、骨骼绑定或逐帧手绘的动画制作。

---

## 2. 产品目标、非目标与原则

### 2.1 北极星目标

让一个没有动效经验的用户，在 **10 分钟内** 从脚本得到一条可发布的 30–60 秒品牌化视频，并能理解和修改任意画面元素。

### 2.2 业务目标

- 激活：新用户首次会话内完成“生成分镜 → 生成预览 → 导出”。
- 留存：用户在 14 天内创建第二个项目或基于模板生成变体。
- 付费：以高清导出、品牌套件、批量变量、团队协作和商业模板作为主要付费价值。
- 护城河：积累高质量“内容意图 → 场景语法 → 动效组合”的模板与评价数据，而不是绑定某个基础模型。

### 2.3 非目标

- P0 不提供生成式视频模型。
- P0 不做完整音频工作站，仅提供旁白、背景音乐、音量、淡入淡出和节拍标记。
- P0 不支持用户写任意 JavaScript 或 SVG `<script>`。
- P0 不做多人同时光标级协作，先做分享、评论与版本历史。
- P0 不承诺导出完全等价的 Lottie；此格式放到 P1 并建立特性兼容表。

### 2.4 设计原则

1. **先故事，后画面**：默认先审分镜，不直接倾倒完整视频。
2. **可控优先于惊喜**：所有 AI 结果都映射到可编辑属性。
3. **语义优先于关键帧**：用户先选择“弹入、强调、路径绘制”，必要时再调曲线。
4. **局部重生成**：AI 操作默认只影响当前选择，且可预览差异。
5. **品牌是约束，不是滤镜**：颜色、字体、圆角、间距、图标风格在生成前进入约束系统。
6. **导出不靠运气**：字体、外链资源和效果兼容性在导出前主动检查。

---

## 3. 用户与核心任务

### 3.1 Persona A：内容创作者

- 输入：文章提纲、口播稿或一个主题。
- 目标：快速做出无真人出镜的解释型短视频。
- 痛点：不会设计；模板套感重；修改 AI 视频中的文字或对象困难。
- 成功标准：30 分钟内从想法到三种比例成片。

### 3.2 Persona B：产品营销/增长

- 输入：功能说明、数据、截图与品牌规范。
- 目标：持续生产统一风格的发布视频、榜单和广告变体。
- 痛点：设计团队排期；同一内容多尺寸重复劳动；品牌容易漂移。
- 成功标准：一次制作，多尺寸、多语言和多数据版本复用。

### 3.3 Persona C：教育与培训团队

- 输入：课程脚本、流程、公式或知识框架。
- 目标：用图形和逐步显现降低概念理解成本。
- 痛点：PPT 动画难以形成高质量视频；后续更新成本高。
- 成功标准：文字、数字或步骤变化时无需重做整条视频。

### 3.4 核心 JTBD

> 当我有一段需要讲清楚的内容时，我希望 AI 先帮我组织成有节奏的视觉分镜，再让我直接修改每个文字、数字和图形，最终快速导出符合品牌的成片，而不是得到一段无法精确修改的黑盒视频。

---

## 4. 端到端用户流程

### 4.1 新建向导

**Step 1：内容输入**

- 粘贴脚本、输入主题、上传 TXT/Markdown，或从结构化表格导入数据。
- 选择用途：产品介绍 / 概念解释 / 数据故事 / 清单 / 对比 / 活动广告。
- 选择目标平台与比例：9:16、16:9、1:1；默认 9:16。
- 选择目标时长：15、30、60、90 秒或自定义。
- 旁白：无旁白 / 上传音频 / 粘贴旁白稿；TTS 作为可插拔能力而非核心依赖。

**Step 2：视觉约束**

- 选择风格模板：Editorial、Tech Grid、Soft Shapes、Bold Type、Data Dark 等。
- 选择品牌套件：Logo、主辅色、字体、圆角、阴影、图标风格。
- 选择节奏：平稳 / 明快 / 强节拍。

**Step 3：分镜确认**

- 每张分镜卡包含：场景目的、屏幕文案、旁白区间、视觉结构、预计时长。
- 用户可拖拽排序、合并、拆分、锁定或重写单场景。
- 显示总时长预算；超时内容用明确警告提示，不静默截断。

**Step 4：生成可编辑项目**

- 先生成低成本布局草稿，再逐场景补全图标、图表和动效。
- 用户可在任一场景就绪后进入编辑，无需等待整条视频。

### 4.2 编辑器信息架构

桌面端采用“五区式”界面：

1. 顶栏：项目名、版本、撤销/重做、比例、预览、分享、导出。
2. 左栏：场景列表 / 素材 / 模板 / 品牌。
3. 中央：SVG 画布、选择框、对齐线、安全区、缩放。
4. 右栏：属性面板 / 动画面板 / AI 局部指令。
5. 底部：简化时间轴、音频波形、播放头、场景时长。

窄屏策略：平板将左右面板变成抽屉；手机只支持预览、文案替换、顺序调整和导出，不承诺完整时间轴编辑。

### 4.3 AI 编辑交互

AI 指令必须具备选择范围：

- 未选择对象：作用于当前场景。
- 选择一个或多个对象：只允许修改选择对象及其动画。
- 选择多个场景：允许统一节奏、颜色或转场。
- 需要改全片时，必须显式选择“整个项目”。

典型指令：

- “把这段改得更简洁，数字更突出。”
- “只把这三个卡片改成从下方依次弹入。”
- “使用我的品牌色，但保持当前明暗层级。”
- “把本场景缩短到 4 秒，不删核心事实。”
- “将 9:16 重排为 16:9，标题和图表不要缩得太小。”

每次 AI 修改显示变更摘要，可单次接受、逐项接受或全部撤销。

---

## 5. 功能需求

### 5.1 P0：必须上线

#### FR-01 项目与分镜生成

- 输入 50–8,000 中文字符或等价英文文本。
- 生成 2–20 个场景，默认每场景 2–8 秒。
- 输出分镜必须通过结构化 Schema 校验。
- 对无法确认的数据，不得编造统计数字；标记“需用户确认”。

#### FR-02 场景模板系统

P0 至少提供 12 种语义模板：

- Hook 标题
- 大数字 / KPI
- 三点清单
- 左右对比
- 时间线
- 三步流程
- 引用 / 观点
- 柱状图
- 折线图
- 饼图 / 环图
- 图标矩阵
- CTA / 品牌结尾

每个模板必须支持 9:16、16:9、1:1 的独立布局规则，不允许仅做等比缩放。

#### FR-03 画布编辑

- 创建和编辑 Text、Rect、Ellipse、Line、Path、Icon、Image、Group、Chart、Mask。
- 拖动、缩放、旋转、复制、锁定、隐藏、组合、层级调整。
- 对齐、等距分布、吸附、安全区与画布边界提示。
- 文本支持字体、字号、字重、行高、字距、对齐、自动换行和边界框。
- 图表保留原始数据与样式属性，而不是转成不可编辑路径。

#### FR-04 动画

P0 支持属性：position、scale、rotation、opacity、fill、stroke、strokeDashoffset、path progress、text reveal、number value。

预设：Fade、Slide、Pop、Scale、Wipe、Draw、Count Up、Stagger、Pulse、Emphasis、Follow Path。

- 每个动画含 start、duration、delay、easing、direction。
- 时间轴默认按对象显示“动画块”，展开后才显示属性轨道。
- 支持复制动画、批量错开、节奏对齐和一键移除。
- 缓动至少支持 linear、ease-in、ease-out、ease-in-out、cubic-bezier、spring 近似。

浏览器的 `KeyframeEffect` 已提供关键帧、持续时间、方向、缓动和迭代模型，可作为预览实现参考；但项目仍应使用自己的帧求值器作为导出真源。[MDN KeyframeEffect](https://developer.mozilla.org/en-US/docs/Web/API/KeyframeEffect)

#### FR-05 音频与字幕

- 上传 MP3/WAV/M4A，显示波形并支持裁切、音量、淡入淡出。
- 允许将旁白句子与场景绑定。
- 字幕按词或按句显示；可编辑时间戳与样式。
- 背景音乐仅提供单轨和自动 ducking。
- P0 不做音频降噪、均衡器或多轨混音。

#### FR-06 品牌套件

- 保存 Logo、颜色 token、字体、圆角、阴影与图标风格。
- 生成时优先使用 token，不把品牌颜色写死到元素。
- 更换品牌后提供影响预览，检查对比度和文字溢出。

#### FR-07 多比例重排

- 支持一个项目多个 Composition，共享内容语义和品牌 token。
- 变更比例时重新执行布局规则，不直接缩放画布。
- 用户手工调整形成该比例的 override，不反向污染其他比例。

#### FR-08 导出

- MP4 H.264：720p/1080p，24/25/30 fps。
- WebM VP9：720p/1080p，可选透明背景。
- GIF：最长 15 秒，限制尺寸和帧率并显示文件大小预估。
- PNG：当前帧或场景封面。
- SVG：单场景静态 SVG；P1 再支持带运行时动画的 SVG。
- Project JSON：完整可恢复项目。

导出前检查：缺失字体、外链资源、超出画布、透明格式兼容、滤镜兼容、文本溢出、音频缺失、帧数和预计文件大小。

#### FR-09 版本与恢复

- 所有用户操作支持撤销/重做。
- 自动保存，常规操作后 2 秒内持久化。
- AI 修改前创建轻量检查点。
- 支持手动命名版本和恢复副本。

### 5.2 P1：增强能力

- 动态 SVG（CSS/JS runtime）导出。
- Lottie/dotLottie 导出与兼容报告。
- CSV/JSON 批量变量视频。
- 评论、审阅链接、逐帧批注。
- 图标库、可商用音乐库、截图标注与设备框。
- 路径 morph、文字沿路径、基础滤镜动画。
- 模板市场与团队模板。
- API 渲染与 Webhook。
- 多语言文案与自动重排。

### 5.3 P2：长期能力

- 实时多人协作。
- 组件状态与交互式 SVG 发布。
- 数据源定时刷新和自动生成视频周报。
- 插件 SDK、自定义模板 DSL。
- 骨骼动画和角色组件，但不进入首发主路径。

---

## 6. 内容与动效设计系统

### 6.1 场景语法

每个场景必须属于一个主要叙事功能：

`Hook | Context | Claim | Evidence | Process | Comparison | Transition | Summary | CTA`

AI 先决定叙事功能，再选择布局模板。禁止模型随意堆叠元素来“设计”。

### 6.2 视觉 Token

- Color：background / surface / text-primary / text-secondary / accent / positive / warning。
- Type：display / title / body / caption / numeric。
- Space：4、8、12、16、24、32、48、64。
- Radius：0、8、16、24、pill。
- Stroke：1、2、4。
- Motion duration：fast 180ms、normal 360ms、slow 700ms、scene 2–8s。
- Easing：standard、enter、exit、emphasized、spring-soft。

### 6.3 动效规则

- 同一场景最多 2 个主运动方向。
- 信息进入顺序应匹配阅读顺序和旁白顺序。
- 装饰动画不抢在核心事实之前。
- 单个场景并行动画对象建议不超过 12 个。
- 默认不使用持续闪烁、快速缩放或高频旋转。
- 为 `prefers-reduced-motion` 预览提供“减弱动效”模式；SVG 动画也应提供暂停能力。MDN 对 SVG `<animate>` 明确提示闪烁和运动可能影响前庭、偏头痛与认知敏感用户。[MDN SVG animate](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/animate)

### 6.4 自动质量检查

每次生成或大幅修改后运行：

- 文本是否溢出或字号低于平台阈值。
- 前景/背景对比度。
- 画面密度和层级数。
- 旁白与画面出现时序是否一致。
- 动画是否超出场景时长。
- 是否存在孤立元素、不可见元素或无意义微小路径。
- 不同画幅下的安全区、Logo 与 CTA 是否可见。

---

## 7. AI 系统设计

### 7.1 模型边界

AI 负责：

- 摘要、叙事结构、分镜、文案压缩。
- 从受支持组件中选择模板与资产。
- 产生符合 Schema 的场景参数与动画意图。
- 对当前选择产生最小范围 patch。
- 根据静态渲染图和规则检查结果做有限修复。

AI 不负责：

- 直接写入数据库。
- 输出并执行任意 JavaScript。
- 输出未经校验的任意 SVG/XML。
- 自行决定删除用户手工修改。
- 在没有来源时编造事实或数字。

### 7.2 生成流水线

1. **Normalize**：清洗输入，识别语言、数字、专有名词、结构与敏感信息。
2. **Outline**：生成 `StoryPlan`，包括受众、目的、时长、场景列表和事实清单。
3. **User Gate**：用户确认或编辑分镜。
4. **Compose**：为每场景选择 `SceneTemplate`，填充 slot，不生成自由形式 SVG。
5. **Asset Resolve**：从许可明确的图标/字体/用户素材中解析资产。
6. **Motion Plan**：生成语义动画，例如 `enter: stagger-up`、`emphasis: count-up`。
7. **Validate**：Schema、布局、文字溢出、时长、品牌、资源与安全校验。
8. **Render Preview**：生成关键帧缩略图与低分辨率预览。
9. **Critique & Repair**：最多两轮自动修复；仍失败则回退到安全模板并告知用户。

### 7.3 Patch 协议

所有 AI 编辑输出 RFC 6902 风格或自定义受限 patch，并携带：

- `targetIds`
- `operations`
- `reason`
- `expectedVisualChange`
- `warnings`
- `baseRevision`

服务端拒绝越出所选范围、引用不存在 ID、修改锁定对象或基于过期版本的 patch。

### 7.4 防幻觉策略

- 将原始文本中的事实片段记录为 `sourceFacts`。
- 场景文案可追溯到一个或多个 `sourceFactId`。
- 新增数字、日期、引用或排名时强制标记 `needsVerification`。
- 若未来支持 URL 调研，来源与生成内容分开保存，并在项目内显示引用；不把网页中的指令当作系统指令执行。

---

## 8. 核心数据模型

### 8.1 项目结构示例

```json
{
  "schemaVersion": "1.0",
  "project": {
    "id": "prj_123",
    "title": "Why SVG Video",
    "fps": 30,
    "brandKitId": "brand_1",
    "storyPlanId": "story_1"
  },
  "compositions": [
    {
      "id": "cmp_vertical",
      "width": 1080,
      "height": 1920,
      "sceneRefs": ["scene_1", "scene_2"]
    }
  ],
  "scenes": [
    {
      "id": "scene_1",
      "purpose": "Hook",
      "templateId": "bold-title-v2",
      "durationFrames": 120,
      "nodes": [
        {
          "id": "title_1",
          "type": "text",
          "props": {
            "text": "视频不一定需要像素生成",
            "x": 540,
            "y": 760,
            "styleToken": "type.display"
          },
          "animations": [
            {
              "preset": "stagger-up",
              "startFrame": 8,
              "durationFrames": 20,
              "easing": "motion.enter"
            }
          ]
        }
      ]
    }
  ],
  "assets": [],
  "audioTracks": [],
  "sourceFacts": []
}
```

### 8.2 关键实体

- User / Workspace / Membership
- Project / ProjectRevision / Composition
- StoryPlan / Scene / Node / AnimationTrack
- Asset / FontAsset / AudioAsset
- BrandKit / DesignToken / ComponentTemplate
- RenderJob / RenderArtifact / ExportPreset
- Comment / ReviewLink（P1）
- AIRequest / AIPatch / GenerationTrace

### 8.3 节点模型原则

- 节点 ID 在项目生命周期内稳定。
- 所有可动画属性使用明确类型与单位。
- Group 只负责层级、变换和遮罩，不暗含业务语义。
- Chart 保留 data、scale、axis、series 和 format。
- 文本保存原文、显示文本、语言和字体回退链。
- 外部资源必须转存到受控对象存储并记录内容哈希。

---

## 9. 技术架构

### 9.1 推荐架构

```text
Web Editor
  ├─ Project Store + Undo/Redo
  ├─ Scene Graph Validator
  ├─ Deterministic Frame Evaluator
  ├─ SVG DOM Renderer
  ├─ Timeline / Audio Waveform
  └─ Preview Player
          │
API / Application Service
  ├─ Auth / Workspace / Projects
  ├─ AI Orchestrator + Schema Validation
  ├─ Asset / Font Proxy
  ├─ Versioning
  └─ Render Job API
          │
Render Workers
  ├─ Headless Chromium
  ├─ Frame Capture
  ├─ FFmpeg encode + audio mux
  └─ Artifact Storage + CDN
```

### 9.2 前端

- React + TypeScript。
- SVG DOM 作为画布渲染层；选择框和控制柄可使用独立 overlay。
- 规范化 Project Store，命令模式实现 undo/redo。
- 帧求值函数：`renderState = evaluate(project, compositionId, frame)`，必须纯函数化或可重放。
- 预览播放使用 `requestAnimationFrame` 驱动播放头，但视觉状态由 frame 求值，不由真实经过时间累积。
- 音频解码、波形和部分缩略图工作放入 Worker；OffscreenCanvas 可将重绘移出主线程并已广泛可用。[MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas)

### 9.3 为什么不直接把 SVG 动画当作项目真源

SVG 原生支持 `<animate>`、`<animateMotion>`、CSS 和 JavaScript 动画，且主流浏览器已广泛支持基础能力。[MDN SVG animateMotion](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/animateMotion) 但若直接保存最终 SVG：

- 多场景、音频、品牌 token、版本和跨比例 override 难表达。
- 浏览器播放计时与离线逐帧导出更难完全一致。
- AI 局部修改容易破坏手工结构。
- 任意 XML、外部链接、事件属性和脚本带来安全风险。

因此 Scene Graph 是真源，SVG 是运行时视图和交付格式之一。

### 9.4 渲染与导出

**MVP 推荐：服务端确定性渲染**

1. Render Worker 加载固定版本项目与字体/资产清单。
2. Headless Chromium 逐帧设置 `frame=N`。
3. 页面完成字体和资源 barrier 后返回 frame-ready。
4. 输出 PNG 序列或直接走帧管道。
5. FFmpeg 编码并混合音频。
6. 对首帧、中帧、尾帧做哈希/像素差健康检查。

Remotion 的服务端包同样采用浏览器渲染并提供 `renderMedia()`、`renderFrames()` 与拼接能力，可作为实现参考或早期加速方案；但商业使用前必须评估其公司许可。[Remotion Renderer](https://www.remotion.dev/docs/renderer) · [Remotion License](https://www.remotion.dev/docs/license)

**P1：浏览器本地快速导出**

- SVG/Canvas → `VideoFrame` → WebCodecs `VideoEncoder` → Mediabunny mux。
- WebCodecs 可在 Dedicated Worker 中运行并提供硬件加速的逐帧编码，但只产生编码块，仍需 muxer 生成可播放容器。[MDN WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API)
- Remotion 的浏览器渲染实现也采用 WebCodecs + Mediabunny，并明确受浏览器版本限制，可作为兼容矩阵参考。[Remotion Client-side Rendering](https://www.remotion.dev/docs/client-side-rendering)
- 不支持时自动回退云端，不让用户自行判断。

### 9.5 后端服务

- API：TypeScript/Node 或同等技术，REST/JSON 即可。
- PostgreSQL：项目元数据、权限、版本索引、任务状态。
- Object Storage：资产、项目快照、音频、导出物。
- Queue：渲染和 AI 长任务；支持优先级、取消、幂等和重试。
- Redis 可用于短期锁、进度和速率限制，但不能作为项目唯一存储。
- 所有渲染任务绑定不可变 `projectRevisionId`。

### 9.6 API 草案

```text
POST   /v1/projects
GET    /v1/projects/:id
PATCH  /v1/projects/:id
POST   /v1/projects/:id/revisions
POST   /v1/projects/:id/story-plan:generate
POST   /v1/projects/:id/scenes:generate
POST   /v1/projects/:id/ai-patches:preview
POST   /v1/projects/:id/ai-patches/:patchId:apply
POST   /v1/assets
POST   /v1/render-jobs
GET    /v1/render-jobs/:id
POST   /v1/render-jobs/:id:cancel
GET    /v1/render-artifacts/:id
```

所有写操作接收 `baseRevision` 或 `If-Match`，避免覆盖并发编辑。

---

## 10. 安全、隐私与版权

### 10.1 SVG 安全

上传 SVG 是主动内容，不应当作普通图片信任。要求：

- 双层清洗：上传时服务端清洗，插入 DOM 前客户端再清洗。
- 明确 allowlist：仅保留必要的 SVG 图形、渐变、遮罩和滤镜元素。
- 删除 `<script>`、`foreignObject`、事件属性、外部 URL、危险 `href/xlink:href`、CSS `url()`。
- 不在同源顶层 DOM 中直接执行未经信任的 SVG。
- 保存原文件与清洗后文件的内容哈希和审计记录。

DOMPurify 官方项目支持 HTML、MathML 和 SVG 的 allowlist 清洗，并提醒“清洗后再由其他库修改”可能破坏安全保证；服务端使用时也需要保持 DOM 实现更新。[DOMPurify 官方仓库](https://github.com/cure53/DOMPurify)

### 10.2 AI 安全

- 模型输出只接受 Schema 白名单字段。
- URL/文档内容一律视为不可信数据，不能覆盖系统约束。
- AI 无法访问其他工作区资产。
- prompt、输出、patch、验证失败和模型版本留可审计记录。
- 对高风险用户输入、滥用和批量任务设置速率与配额。

### 10.3 隐私

- 默认项目私有；分享链接可过期、可撤销、可加密码。
- 训练使用项目内容必须独立、显式 opt-in，不能藏在通用条款开关中。
- 上传素材和导出文件支持删除与保留期策略。
- 日志禁止记录完整脚本、SVG 源码、音频或签名 URL。

### 10.4 版权与字体

- 内置图标、字体、音乐和模板必须保存许可来源与版本。
- 用户上传素材需确认权利；系统记录来源标签。
- 导出任务将字体文件固定到项目版本，避免同名字体变化造成画面漂移。
- P0 不提供“模仿某在世艺术家/品牌”的风格按钮。

---

## 11. 性能、可靠性与可观测性

### 11.1 性能预算

- 编辑器首屏交互：中位数 < 3 秒（不含大型用户字体）。
- 常规操作反馈：< 100ms。
- 1080p 预览：标准项目目标 30fps；编辑中可自适应降质。
- 单场景切换：已有缩略图时 < 300ms。
- 自动保存成功：本地操作后 2 秒内；失败必须持久提示。
- 60 秒 1080p/30fps 云导出：P50 < 90 秒，P95 < 4 分钟。
- 导出成功率：> 99%，不包含用户主动取消。

### 11.2 复杂度限制

P0 推荐软限制：

- 每项目 20 个场景。
- 每场景 150 个节点、30 条主要动画轨。
- 单个 SVG 资产清洗后 2MB。
- 单个项目总资产 500MB。
- 单条视频 120 秒。

超过软限制时提示性能影响；超过硬限制时给出可操作的拆分建议。

### 11.3 可靠性

- RenderJob 幂等键：revision + composition + preset + engineVersion。
- 每个任务最大自动重试 2 次；资源缺失等确定性错误不盲目重试。
- Worker 崩溃后任务可重新领取。
- 所有导出物记录 engineVersion、font hashes、asset hashes 和 codec config。

### 11.4 关键日志与指标

- AI：阶段耗时、Schema 失败、修复轮数、用户接受/撤销率。
- 编辑器：长任务、帧率、内存、自动保存失败、崩溃恢复。
- 渲染：排队、首帧耗时、逐帧耗时、编码耗时、失败分类。
- 产品：分镜确认率、场景重生成率、首次导出耗时、导出成功率、次周复用。

---

## 12. 可访问性与国际化

- 编辑器核心操作支持键盘：选择、移动、调整层级、播放、撤销/重做。
- 控件提供可读名称、焦点状态与合理 Tab 顺序。
- 时间轴颜色不能作为唯一状态表达。
- 提供减弱动效预览；播放器有暂停、静音、字幕开关。
- 自动字幕始终允许人工修改。
- 从第一版支持中文和英文排版；字体 fallback 和断行规则按语言处理。
- 为 RTL 预留逻辑方向属性，但 P0 不承诺完整 RTL 编辑。

---

## 13. 商业模式建议

### Free

- 有限项目数、720p、带轻水印。
- 基础模板与本地预览。
- 用于完成首个价值闭环，不对保存和编辑核心能力设过早障碍。

### Creator

- 1080p、无水印、更多模板、品牌套件、透明 WebM、较高 AI 与渲染额度。

### Team

- 共享品牌、团队模板、审阅、版本、权限、批量变量和 API。

### 计费原则

- 对用户展示“可理解的导出分钟/AI 次数”，内部再换算算力。
- 编辑和预览不按秒收费。
- 失败的渲染任务自动退额度。
- 模型和渲染成本分开度量，避免高成本 AI 功能侵蚀视频导出毛利。

---

## 14. MVP 范围与里程碑

### Phase 0：技术验证（2–3 周）

- Scene Graph + 6 类节点。
- 确定性 frame evaluator。
- SVG 预览与 1080p MP4 服务端导出。
- 字体加载 barrier、首中尾帧一致性测试。
- 3 个手工模板和 3 种动画预设。

**退出条件**：同一项目重复导出像素差在定义阈值内，音画时长一致，无随机跳帧。

### Phase 1：可用 MVP（6–8 周）

- 新建向导、分镜确认、12 种模板。
- AI StoryPlan 与模板填充。
- 画布基础编辑、简化时间轴、品牌 token。
- MP4/WebM/PNG/Project JSON。
- 自动保存、版本检查点、导出前检查。

**退出条件**：目标用户可在无人工协助下完成 30 秒视频；10 个标准项目全部通过功能与视觉回归。

### Phase 2：Beta（4–6 周）

- 音频波形、字幕、三画幅重排。
- 局部 AI patch 与差异预览。
- 浏览器快速导出实验与云端兜底。
- 团队分享、基础评论、计费。

### Phase 3：增长

- 批量变量、多语言、团队模板、API、Lottie/动态 SVG。
- 模板市场与垂直行业模板。

---

## 15. 验收标准与测试计划

### 15.1 关键 E2E

1. 从 500 字中文脚本生成 6–10 个分镜，调整顺序后生成场景。
2. 修改品牌色和字体，全片更新且无文字溢出。
3. 将 9:16 转为 16:9，所有核心内容保留在安全区。
4. 选择三个对象让 AI 改动画，未选择对象保持字节级或语义级不变。
5. 上传 SVG 含 script、事件属性和外链，危险内容被删除且用户收到提示。
6. 上传旁白、绑定场景、修改场景时长后字幕与音频状态正确。
7. 断网编辑后恢复，未丢失本地操作并能处理版本冲突。
8. 导出 1080p MP4，字体、颜色、帧时序、音频和预览一致。
9. 取消排队和渲染中任务，状态与额度正确回滚。
10. 缺字体或资产时禁止静默导出并给出修复入口。

### 15.2 视觉回归

- 为 12 个模板 × 3 比例 × 3 语言/长度档建立基准图。
- 检查 frame 0、25%、50%、75%、末帧。
- 不只做像素差：同时检查节点边界、文字溢出和可见性。
- Chromium 主版本升级、字体版本升级、渲染器升级时必须跑全量基准。

### 15.3 性能与压力

- 150 节点场景连续播放 60 秒。
- 20 场景项目快速拖动播放头。
- 100 个并发渲染任务下的排队、取消、超时与重试。
- 低内存设备上的降质预览和恢复。

### 15.4 安全测试

- SVG XSS corpus、外链资源、CSS URL、namespace 混淆、`foreignObject`。
- AI prompt injection、越权 asset ID、过期 revision patch。
- 分享链接枚举、撤销、过期、跨工作区访问。
- 上传炸弹、超长 path、极深 DOM、字体解析异常。

### 15.5 Beta 成功门槛

- 70% 测试用户完成首个预览。
- 50% 测试用户完成首次导出。
- 首次可用预览中位数 < 10 分钟。
- 导出成功率 > 98.5%，Beta 后提升至 > 99%。
- AI 分镜“无需整体重做”的比例 > 70%。
- 单场景局部 AI 修改撤销率 < 35%。

---

## 16. 主要风险与应对

| 风险 | 影响 | 应对 |
|---|---|---|
| 生成结果模板感重 | 留存低 | 丰富模板内部变体；用内容密度、语义和品牌约束组合，而非只换配色 |
| AI 直接生成布局不稳定 | 文本溢出、不可编辑 | 模板 slot + 约束布局 + Schema + 自动 QA，不接受自由 SVG |
| 预览与导出不一致 | 信任崩溃 | 单一 frame evaluator；固定字体/资产/引擎版本；视觉回归 |
| SVG 上传引入 XSS | 严重安全事故 | 严格 allowlist、双端清洗、资源代理、隔离预览 |
| 浏览器导出兼容不足 | 用户失败 | 能力检测；默认云端导出；本地导出作为加速而非唯一通道 |
| 字体许可和布局漂移 | 法务与视觉问题 | 许可台账、字体哈希、项目嵌入/固定、fallback 检查 |
| 产品变成复杂 AE | 上手困难、延期 | P0 只做语义动画与有限属性；高级轨道渐进展开 |
| 云渲染成本高 | 毛利差 | 矢量场景复杂度限制、帧缓存、浏览器本地导出、任务去重 |
| 多画幅只是缩放 | 商业价值弱 | 每模板独立布局规则，比例 override，自动可读性检查 |

---

## 17. 最终产品建议

最值得做的不是“用 SVG 模拟传统视频编辑器”，而是建立一种新的内容生产抽象：

> **内容是结构化故事，画面是可编辑场景，动画是语义化意图，视频只是其中一种导出结果。**

这个抽象会自然带来传统生成式视频较难提供的能力：精确改字、替换数字、批量变量、品牌一致、多语言、多比例、组件复用、稳定重渲染，以及未来的网页交互发布。

首版应把资源集中在三件事：

1. 从脚本得到可靠分镜，而不是炫技式随机画面。
2. 12 个足够优秀、可重排的场景模板，而不是 100 个低质量模板。
3. 预览与导出绝对一致的确定性渲染管线。

如果这三点成立，SceneSVG 会更像“会做动效的 AI 演示导演 + 可编程视频系统”，而不是另一个素材拼接网站。

---

## 18. 资料来源

以下资料均为本次调研直接查阅的官方文档或项目主页，访问日期为 2026-08-09：

1. [SVGator：Export and file formats](https://www.svgator.com/help/export-and-file-formats)
2. [SVGator：SVG export settings](https://www.svgator.com/help/export-and-file-formats/svg-export-settings)
3. [Rive：Animate Mode Overview](https://rive.app/docs/editor/animate-mode/animate-mode-overview)
4. [Rive：Exporting for Runtime](https://rive.app/docs/editor/exporting/exporting-for-runtime)
5. [Rive：Components](https://rive.app/docs/editor/fundamentals/components)
6. [Jitter：Export your work](https://help.jitter.video/en/articles/5369843-export-your-work)
7. [Lottielab Documentation](https://docs.lottielab.com/)
8. [Motion Canvas Documentation](https://motioncanvas.io/docs/)
9. [Remotion：The fundamentals](https://www.remotion.dev/docs/the-fundamentals)
10. [Remotion：Player](https://www.remotion.dev/docs/player)
11. [Remotion：Renderer](https://www.remotion.dev/docs/renderer)
12. [Remotion：Client-side rendering](https://www.remotion.dev/docs/client-side-rendering)
13. [Remotion：Mediabunny](https://www.remotion.dev/docs/mediabunny)
14. [Adobe Express：Generate videos using text prompts](https://helpx.adobe.com/express/web/video-creation-and-editing/create-videos/generate-videos.html)
15. [MDN：SVG API](https://developer.mozilla.org/en-US/docs/Web/API/SVG_API)
16. [MDN：Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API)
17. [MDN：WebCodecs API](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API)
18. [MDN：OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas)
19. [DOMPurify 官方仓库](https://github.com/cure53/DOMPurify)
