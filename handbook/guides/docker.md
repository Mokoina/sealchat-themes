[豹聊手册](../README.md)　·　[05 站长与服务器管理](../chapters/05.md)　·　[本章功能](../features.md#ch-05)　·　[查报错](../questions.md)

# Docker 装的豹聊，文件都放在哪儿？

**正式版 20261220-ec0f8dc**

先找找当时用的 Compose 文件。豹聊这一版附了两份示例。用普通版，配置在一个叫 config 的文件夹里。用生产版，配置文件就在 Compose 文件旁边，数据库也得单独找。如果你改过目录、环境变量或数据库地址，得按自己实际用的地方找。

### 本篇目录

1. [第一次用普通版怎么装？](#docker-1)
2. [在服务器上找哪个文件夹？](#docker-2)
3. [用的是生产版，别漏了数据库](#docker-3)
4. [搬完怎么知道搬对了？](#docker-4)

<a name="docker-1"></a>

## 01　第一次用普通版怎么装？

用 `docker-compose.yml` 新装时，在它旁边建一个 `config` 文件夹，把同版的 `config.docker.yaml.example` 复制进去，副本改名叫 `config.yaml`。最后应该是 `config/config.yaml`。已经有同名文件的话，打开对照一下，别直接盖掉。

示例里的 `latest` 会变，先看看准备启动的镜像是不是你想装的版本。

确定这是新站、数据放对了地方、暂时只有自己能进，再到 Compose 文件所在目录打开终端。

1. 用 `docker compose up -d` 启动。
2. 用 `docker compose ps` 看容器有没有跑起来，按显示的端口打开登录页。
3. 没起来的话，用 `docker compose logs --tail 80 sealchat` 看最近的报错。发给别人求助前，记得把里面的密码和密钥遮好。

<a name="docker-2"></a>

## 02　在服务器上找哪个文件夹？

| 服务器上的位置 | 在容器里看到的位置 | 里面有什么 |
| --- | --- | --- |
| ./config | /app/config | 环境变量 SEALCHAT\_CONFIG\_PATH 指向 /app/config/config.yaml |
| ./data | /app/data | 默认 SQLite 的 chat.db、导出及运行数据 |
| ./sealchat-data | /app/sealchat-data | 上传的附件、音频等本地资源 |
| ./static | /app/static | 本地静态资源 |

老站有时是把单个文件放到 `/app/config.yaml`。改成上面这种接入整个文件夹的方式，原来的文件不会自己搬过去。先暂停写入、做好备份，对过新旧配置，再切换路径。

<a name="docker-3"></a>

## 03　用的是生产版，别漏了数据库

`docker-compose.prod.yml` 用的是旁边的 `./config.yaml`，容器里看到的是 `/app/config.yaml`。它还给 PostgreSQL 单独留了一块存数据的地方，叫 `postgres_data`，在容器里对应 `/var/lib/postgresql/data`。实际卷名的前面可能带着项目名。

<strong>只拷走上面的文件夹，带不走独立数据库里的账号、世界和聊天记录。</strong> 看看配置里的 `dbUrl`，再确认运行中的豹聊连的确实是这个库。用数据库自己的备份办法把它单独备好，另找一个空库试着恢复。远程数据库和存图用的对象存储也要分别备份，搬完还得能读。

<a name="docker-4"></a>

## 04　搬完怎么知道搬对了？

新站先单独开着试，别让新旧两个站同时往一个库里写。用原账号翻一段老聊天，点开以前上传的图和音频。

要是突然让你重新注册，老账号也找不着，<strong>先停下来，别注册新号</strong>。回去找启动目录、挂载到容器里的文件夹和数据库地址，看看是不是读到了另一份空数据。可以对照[普通示例](https://github.com/kagangtuya-star/sealchat/blob/ec0f8dc6f042750db746f8e802f7d89b588cab71/docker-compose.yml)和[生产示例](https://github.com/kagangtuya-star/sealchat/blob/ec0f8dc6f042750db746f8e802f7d89b588cab71/docker-compose.prod.yml)。

---

[上一篇 · 开放注册、权限与重置密码](admin.md)　·　[返回本章](../chapters/05.md)　·　[下一篇 · 备份、换服务器和升级](copy.md)

[返回手册](../README.md)　·　[查功能](../features.md)　·　[查报错](../questions.md)　·　[技术参考](../references/README.md)
