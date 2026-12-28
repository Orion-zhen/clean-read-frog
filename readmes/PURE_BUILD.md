# Pure 构建

`pure` 发行版是 Read Frog 的下游构建版本，不包含 Read Frog 账号/云端功能，也不包含推广的模型服务商集成。

它会移除：

- Read Frog 登录、账号、套餐、订阅、用量和托管 AI 相关界面。
- 基于账号的 AI 字幕转录、Notebase 集成、生词标记和侧边栏复习。
- 官方账户自动同步、依赖官方账户授权的墨墨背单词、官网试卷联动、付费语音、赠送会员和站点推广提示。
- 内置的托管 AI 服务商。
- 赞助/推广服务商（目前包括 Jalapeno Cloud、IF API、Atlas Cloud 和 Tensdaq），以及它们的默认配置、添加服务商选项、持久化配置和深层链接。
- 身份验证 Cookie 权限以及自动打开的 Read Frog 网站新手引导。
- 设置侧栏中的官方 PDF 翻译链接，以及官方电子书阅读器专用的内容脚本。
- 官方博客消息推送、设置页问卷和 What's New 弹窗，以及官方介绍视频。
- 官方站点规则后台轮询。Pure 使用随扩展打包的站点规则，也支持用户自定义规则。
- 错误提示中的登录、套餐升级和付款入口，包括 Notebase 额度提示。
- PostHog 统计上报。

本地翻译服务商、由用户提供 API Key 的服务商、自定义 AI 操作、常规字幕翻译、WebDAV 和 Google Drive 配置同步以及扩展的其他功能仍然可用。

在「偏好设置 → 手动同步」中，WebDAV 可同步配置，Google Drive 和配置文件还可同步术语库。

要将自定义 AI 指令的结果保存到本地 Anki，请先在电脑上安装 AnkiConnect 插件并打开 Anki。在「自定义 AI 指令 → 连接的应用」中连接 Anki，再为需要保存结果的指令启用 Anki。保存时不需要登录 Read Frog。

侧边栏保留翻译和 AI 对话。对话使用你配置的模型服务商，可以读取当前网页、视频字幕和指定网址，不提供官方联网搜索或笔记库工具。发送消息前，请确认你愿意把相关内容交给所选服务商。

## 常规构建

```bash
pnpm install
pnpm build:pure
```

其他浏览器及压缩包构建命令：

```bash
pnpm build:pure:edge
pnpm build:pure:firefox
pnpm zip:pure:all
```

生产环境的 Pure 构建不需要 Read Frog 的 Google/PostHog 环境变量。如果自行构建的软件包需要使用 Google Drive 同步，请自行设置 `WXT_GOOGLE_CLIENT_ID`。

## 构建本地 Firefox XPI

以下步骤用于生成未签名的 Pure Firefox XPI，并覆盖安装当前具有相同扩展 ID 的 Read Frog。

### 1. 准备环境

在仓库根目录安装依赖：

```bash
pnpm install --frozen-lockfile
```

### 2. 设置本地版本号

在 `package.json` 中，将 `version` 修改为高于 Firefox 当前已安装版本的、尚未使用过的版本号。例如，当前安装的是 `1.46.3`，可以改为：

```json
{
  "version": "1.46.4"
}
```

不要使用远高于当前版本的版本号，否则将来可能无法被正常的官方更新覆盖。

### 3. 仅构建 Firefox 产物

如需检查构建结果但暂时不打包，运行：

```bash
pnpm build:pure:firefox
```

构建结果位于：

```text
.output/firefox-mv3/
```

### 4. 构建并打包 XPI

运行 Firefox Pure 打包命令：

```bash
pnpm zip:pure:firefox
```

WXT 会在 `.output/` 下生成 Firefox ZIP。将它复制为 `.xpi` 文件：

```bash
VERSION=$(node -p "require('./package.json').version")

cp \
  ".output/read-frogextension-${VERSION}-firefox.zip" \
  ".output/read-frogextension-${VERSION}-firefox-unsigned.xpi"
```

最终可安装文件为：

```text
.output/read-frogextension-<version>-firefox-unsigned.xpi
```

XPI 本质上是使用 `.xpi` 扩展名的 ZIP 包。上述 XPI 没有经过 Mozilla 签名。

### 5. 配置 Firefox 允许安装未签名扩展

正式版 Firefox 无法永久安装未签名 XPI。请使用 Firefox Developer Edition、Nightly，或支持关闭签名检查的 ESR，然后：

1. 打开 `about:config`；
2. 搜索 `xpinstall.signatures.required`；
3. 将其设置为 `false`；
4. 打开 `about:addons`；
5. 点击右上角齿轮，选择“从文件安装附加组件”；
6. 选择上一步生成的 `*-firefox-unsigned.xpi`。

### 6. 保持扩展 ID 不变

Firefox Pure 构建继续使用 `wxt.config.ts` 中的扩展 ID：

```text
{bd311a81-4530-4fcc-9178-74006155461b}
```

要让本地构建覆盖当前安装的 Read Frog，并继续使用同一份扩展存储数据，必须保持该 ID 不变。安装时不要先卸载当前扩展；直接安装版本号更高的本地 XPI，让 Firefox 将其作为更新处理。

安装前建议备份 Firefox Profile。虽然相同扩展 ID 通常会保留 `storage.local` 等数据，但如果新旧版本的数据结构不兼容，仍可能出现配置迁移问题。

为了防止本地版本被 AMO 上的官方版本自动替换，可以在 `about:addons` 的 Read Frog 详情页中关闭该扩展的自动更新。

## 构建策略

Pure 发行版采用失败关闭（fail-closed）策略：

- 每个 API 服务商都必须显式标记为 `neutral`、`sponsored` 或 `referral`；
- 赞助/推广服务商会从服务商目录、默认值、已存储配置、链接和输出资源中移除；
- 账号、oRPC、Hosted AI、Notebase 和基于账号的字幕网关会替换为不发起网络请求的 Pure 适配层；
- 如果新的账号/云端模块引入代码但没有显式提供 Pure 适配层，构建将直接失败；
- 每次 Pure 构建完成后，都会审计生成的 manifest 和入口点。

功能服务商注册表与设置搜索注册表共享同一套能力策略，因此禁用的功能不会留下无效设置或命令面板入口。

官方消息推送、介绍视频、套餐徽章和 Notebase 编辑器的 Pure 适配层集中在下游的 `scripts/pure-build-output.ts`。这些组件在 Pure 构建时被替换，不修改上游 UI 文件。适配层只允许已审查的导入位置，新调用点需要重新审查。

## 跟进上游更新

此 fork 使用合并提交保留上游历史和 `main` 中的下游修改。不要通过 rebase 或强制推送重写 `main`。

同步前备份扩展配置。配置迁移后，旧版本可能无法读取新配置，WebDAV 和 Google Drive 同步设备应使用兼容的配置版本。

```bash
git switch main
git pull --ff-only origin main
git fetch --no-tags upstream main
git switch -c sync/upstream-update
git merge --no-ff --no-commit upstream/main
```

如果发生冲突，先在同步分支解决，不要整体采用 `ours` 或 `theirs`。检查安装引导、账户和云端网关、付费入口、推广服务商、官方消息推送及统计上报是否仍受 Pure 策略控制。上游搬迁模块后，只允许已审查的调用点使用 Pure 适配层，不要扩大整个目录的白名单。保留 WebDAV 和已有配置同步逻辑。

合并后安装依赖并验证：

```bash
pnpm install --frozen-lockfile
pnpm fmt:check
pnpm lint
SKIP_FREE_API=true pnpm test
SKIP_FREE_API=true pnpm test:pure
pnpm build:pure
pnpm build:pure:edge
pnpm build:pure:firefox
```

检查构建产物和实际浏览器中的设置页、popup、划词工具，确认没有账户查询、官方促销请求和统计上报。通过验证后提交并推送同步分支，通过 PR 创建合并提交进入 `main`（不要 squash 或 rebase，否则 GitHub 仍会把这些上游提交算作未同步）：

```bash
git add .
git commit -m "fix(sync): merge upstream while preserving pure builds and WebDAV"
git push -u origin sync/upstream-update
```

合并后可以检查 GitHub 上的 `main` 是否包含上游最新提交。第二列为 `0` 表示没有落后。上游后续提交仍会产生新的差距。

```bash
git fetch --no-tags origin main
git fetch --no-tags upstream main
git rev-list --left-right --count origin/main...upstream/main
```

自动同步工作流发生合并失败时，会在运行摘要中报告版本和冲突文件并停止，不会推送未解决的同步分支或修改 `main`。人工解决并合并后，可以重新运行 Sync Upstream 或手动触发 Pure Release。
