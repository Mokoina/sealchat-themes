[豹聊手册](../README.md)　·　[05 站长与服务器管理](../chapters/05.md)　·　[本章功能](../features.md#ch-05)　·　[查报错](../questions.md)

# 改了配置怎么没生效？维护工具该怎么用？

**正式版 20261220-ec0f8dc**

同一台电脑上，手动开过一次，后来又装成了系统服务，甚至还跑着 Docker？先弄清现在大家连上的是哪一个，再看它读了哪份配置。

### 本篇目录

1. [豹聊读的是哪份配置、哪个数据库？](#repair-1)
2. [想看看有哪些历史版本](#repair-2)
3. [什么情况下才需要维护工具](#repair-3)
4. [能看站点状态，就已经在记录卡顿了吗？](#use-d08)

<a name="repair-1"></a>

## 01　豹聊读的是哪份配置、哪个数据库？

设置过 `SEALCHAT_CONFIG_PATH`，先按它指的地方找。没设过，程序默认从启动时的工作目录找 `config.yaml`。系统服务启动的地方，和你现在打开命令行的地方可能不一样。也别忘了看看最近恢复过哪一版配置、有没有改用外部数据库。

<strong>用维护命令前要先找到对的库。</strong> 这一版先看环境变量 `SEALCHAT_DSN`，再看配置里的 `dbUrl`，最后才是默认的 `./data/chat.db`。配置文件读不到也可能用回默认位置，没弄清楚前别急着运行命令。

<a name="repair-2"></a>

## 02　想看看有哪些历史版本

认准是这套站点，备份也留好后，Windows 用户可以到正式包的程序目录里打开 PowerShell，看以前存了哪些配置。

```text
.\sealchat-server.exe --config-list
```

Linux 用的是 `./sealchat-server`。如果看不到以往的配置，或者冒出来一个没见过的数据库，先停下来，回到上一节对一下启动位置。求助时贴报错和相关字段名就够，详细配置里可能有私人地址和密码。

<a name="repair-3"></a>

## 03　什么情况下才需要维护工具

站点突然变慢，去【平台管理】的【平台状态监测】看看从什么时候开始的、当时多少人在线、刚刚改过什么。搜不到旧消息，先看看是不是换了频道、没权限、消息归档了或筛选条件没清。

确实是 SQLite 的搜索索引出了问题，再约时间考虑重建。清理磁盘空间、重建全文索引、退回旧配置、重置密码、清历史记录是几件不同的事，别挨个试一遍。

Windows 已经装成系统服务的话，先找它用的账号和数据目录，别双击再开一份。参数见[这版的运维说明](../references/G07.md)。恢复或清理会动到真实数据，先确定会改哪些，再试过备份确实能恢复。

<a name="use-d08"></a>

## 04　能看站点状态，就已经在记录卡顿了吗？

【平台管理】→【基本设置】里，【允许非平台管理员查看状态监测】决定谁能看。要留下性能记录，先展开【性能检测】，再看【启用性能检测】。开之前确认本机有存放空间，再定轻量采样间隔和保留天数。

<a href="../images/monitor-enable.png"><img src="../images/monitor-enable.png" width="390" alt="展开性能检测，在这里开启采样"></a>

<strong>展开性能检测</strong>　① 在这里开启采样

回【状态监测】对照卡顿发生的时间，看那段有没有采到数据。想查昨天的问题，今天才开始采样，昨天的记录不会凭空补出来。

<a name="ops"></a>

<details>
<summary>找配置名和维护参数</summary>

先在界面里找设置。下面的名字方便在配置和运维说明里搜索。先核对运行目录、版本和备份，别把整份配置发给别人。

注册与登录　验证码看 captcha，会话看 authSession，代理转发看 proxy。音频处理程序和导入目录分别看 audio.ffmpegPath、audio.importDir。

存储与导出　画廊配额和图片地址看 galleryQuotaMB、imageBaseUrl。再按需要找 logUpload、export.retentionDays、mcp.uploadPendingMaxMB，别拿草稿大小当成附件上限。

站点运行　查数据库用 sqlite，查流量用 qos。界面和频道应用分别查 uiCustomization、channelApp。先对照当前版本有哪些字段，别照搬测试版配置。

配置历史　--config-list 列出记录，--config-show 查看指定版本，--config-export 搭配 --output 留在本机。--config-rollback 会改变当前配置，先确认目标版本。

系统服务　--install 和 --uninstall 分别安装和移除系统服务。先确认服务账号与工作目录，避免同时启动两份。--download 取的是程序包，换版本前另核对平台、通道和数据。

账号　--user-secret 用于重置密码。先按 --username 核对对象，--admin-only 只允许重置平台管理员。别把密码写进求助消息，也别和数据库维护或配置版本操作混用。

维护　--sqlite-vacuum 用于整理空间，--sqlite-fts-rebuild 单独用于重建全文索引。--cleanup-webhook-bot-friends 涉及失去引用的系统 BOT 和残留关系。先核对目标库、影响范围和恢复方法，别随手加 --yes 跳过确认。

[查参数和注意事项](../references/G07.md) · [备份与恢复](copy.md) · [Docker 挂载位置](docker.md)

</details>

---

[上一篇 · 站点服务｜骰子、音频、PDF](services.md)　·　[返回本章](../chapters/05.md)　·　[下一章 · 常见问题与故障排查](../chapters/06.md)

[返回手册](../README.md)　·　[查功能](../features.md)　·　[查报错](../questions.md)　·　[技术参考](../references/README.md)
