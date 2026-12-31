[豹聊手册](../README.md)　·　[08 开发者中心](../chapters/08.md)　·　[本章功能](../features.md#ch-08)　·　[查报错](../questions.md)

# 做人物卡、LOG 样式、皮肤和演出模板

**正式版 20261220-ec0f8dc**

不用一开始就拿整场团来试。挑一条旁白、一句带表情的对白，再加一张你能用的图，改起来快，出问题也好找。

### 本篇目录

1. [人物卡怎么做，才能存好再打开？](#dev-art-1)
2. [给 LOG 做套样式](#dev-art-2)
3. [想改整套皮肤，还是只给角色换气泡？](#dev-art-3)
4. [做小剧场和演出](#dev-art-4)

<a name="dev-art-1"></a>

## 01　人物卡怎么做，才能存好再打开？

跟着[人物卡模板示例](../references/G09.md)，选好规则，先做姓名、一个数值和一项技能。给它们固定的字段名，免得下一版找不回玩家以前填的内容。

从空卡开始，填一点，保存，关掉再打开。改过的值还在、没填的地方也能正常显示，再加徽章和外部插件。只读快照和能编辑的卡要分开试。只想填张卡来跑团，看[怎么填人物卡](identity.md#identity-3)就够了。

<a name="dev-art-2"></a>

## 02　给 LOG 做套样式

照 [LOG 样式模板协议](../references/G20.md)，先把普通对话、旁白、场外和图片排出来，再添字体、变量、素材和不同的排法。挪一次章节，看看插图有没有跟着原话走。位置不对可以查[消息和元素怎么对应](../references/G28.md)。

除了看预览，还要实际导入、打印，打开发出去的阅读页。记得试试超长的名字、长图，还有刚好在翻页处连着说的几句话。

一条特定角色的样式怎么总被普通对话盖掉？先看工程里的 displayRules。它从前往后取第一条符合的规则，同一条里填了几项就得同时满足。把指定角色的规则放前面，把通用规则放后面。各挑一句应该命中和不该命中的话对照。

<a name="dev-art-3"></a>

## 03　想改整套皮肤，还是只给角色换气泡？

整套界面看 [UI 自定义包](../references/G22.md)，只动角色发出去的那条消息，看[聊天装扮](../references/G27.md)。要调弹窗大小、让窗口能拖动，翻[弹窗模板](../references/G25.md)。窗口是单独打开还是浮在原页面上，看[内部运行环境](../references/G23.md)。

在电脑和手机上都试试。长段落能滚到底吗？深色下字看得清吗？键盘弹出来会不会挡住发送按钮？最要紧的，想换回默认界面时，按钮还找得到吗？

想先看看现成的界面包，见[世界里的导入入口](looks.md#looks-3)。

<a name="dev-art-4"></a>

## 04　做小剧场和演出

角色开口时配什么对话框，查[角色演出资源](../references/G24.md)。想让指定频道或整个世界一起看，查[世界级演出](../references/G29.md)。想让大家一起画，先看[共享屏幕画板](../references/G37.md)里谁能演示、谁能画。

演完还想回放，去看[正式版会记下哪些内容](../references/G32.md)和[测试版的差别](versions.md)。已经做好房间包，先对照 [CCFOLIA 导入说明](../references/G21.md)，再问清原作者哪些素材可以一起带过来。

<a name="assets"></a>

<details>
<summary>找现成的模板和开发示例</summary>

下面的链接打开官方仓库里的原文件。浏览器直接显示代码时，可以用「另存为」保留文件名和扩展名。正式版按 20261220-ec0f8dc 取材。修改时先另存一份。

[角色卡模板开发文档](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/character-sheet-template-development.md) · [默认模板 v3（CoC7th）](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/template/sealchat-default-template-v3-coc7th.html)

[忍神模板 v1](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/template/sealchat-shinobigami-template-v1.html) · [匕首之心模板 v1](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/template/sealchat-daggerheart-template-v1.html)

[三角机构模板 v1](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/template/sealchat-triangle-agency-template-v1.html) · [LOG 样式模板开发文档](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/log-layout-style-authoring.md)

[样式校验脚本](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/log-style-validate.py) · [UI 自定义包开发指南](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/ui-customization-package-development-guide.md)

[主题构建脚本](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/build-theme-packages.mjs) · [主题包 neon-runner · JSON](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/sealchat-ui-package-neon-runner.json)

[主题包 neon-runner · CSS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-neon-runner.css) · [主题包 neon-runner · JS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-neon-runner.js)

[主题包 rlyeh-archive · JSON](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/sealchat-ui-package-rlyeh-archive.json) · [主题包 rlyeh-archive · CSS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-rlyeh-archive.css)

[主题包 rlyeh-archive · JS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-rlyeh-archive.js) · [主题包 triangle-agency · JSON](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/sealchat-ui-package-triangle-agency.json)

[主题包 triangle-agency · CSS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-triangle-agency.css) · [主题包 triangle-agency · JS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-triangle-agency.js)

[主题包 channel-api-lab-win97 · JSON](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/sealchat-ui-package-channel-api-lab-win97.json) · [主题包 channel-api-lab-win97 · CSS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-channel-api-lab-win97.css)

[主题包 channel-api-lab-win97 · JS](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui-customization-package/theme-channel-api-lab-win97.js) · [Channel Embed API 开发指南](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/channel-embed-api-developer-guide.md)

[官方示例 · API 演示](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/builtin/channel-embed-tools/channel-embed-api-demo/index.html) · [官方示例 · 忍神剧情板](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/builtin/channel-embed-tools/shinobigami-plotboard/index.html)

[官方示例 · 剧场角色立绘](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/builtin/channel-embed-tools/theater-character-portrait/index.html) · [官方示例 · 剧场对话浮层](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/builtin/channel-embed-tools/theater-dialogue-overlay/index.html)

[Fluid Modal 弹窗模板](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/ui/fluid-modal-template.md) · [Bridge API](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/sealchat-bridge-api.md)

[Webhook 外部数据操作 API（v1）](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/sealchat-webhook-api.md) · [隐式 BOT Interaction](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/bot-interaction.md)

[平台 MCP 接入](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/mcp.md) · [Theater MCP（剧场 MCP）](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/theater-mcp.md)

[SealChat Agent 爬取协议](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/SEALCHAT_AGENT_CRAWL_GUIDE_COMPACT.md) · [频道未读提醒](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/channel-digest-push.md)

[Internal Surface 独立运行环境](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/Internal_surface_architecture.md) · [Agent Skills 目录（README）](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/skills/README.md)

[log-layout-style-designer](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/skills/log-layout-style-designer/SKILL.md) · [sealchat-theater-room](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/skills/skills%20sealchat-theater-room/SKILL.md)

[sealchat-ui-theme-design](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/skills/skills%20sealchat-ui-theme-design/SKILL.md) · [sealchat-mcp](https://raw.githubusercontent.com/kagangtuya-star/sealchat/ec0f8dc6f042750db746f8e802f7d89b588cab71/doc/skills/sealchat-mcp/SKILL.md)

测试版留档　[特效文字模板技能原文](https://raw.githubusercontent.com/kagangtuya-star/sealchat/80f9fa37bda822dbe11f161788848a6fecf39f0a/doc/skills/sealchat-text-effect/SKILL.md)（旧测试样例 80f9fa37）　·　[阅读本次留档 G40](../references/G40.md)

</details>

---

[上一篇 · 开发文档与示例](dev.md)　·　[返回本章](../chapters/08.md)　·　[下一篇 · 频道应用开发与发布](dev-app.md)

[返回手册](../README.md)　·　[查功能](../features.md)　·　[查报错](../questions.md)　·　[技术参考](../references/README.md)
