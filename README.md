# Flaude Simulator · 最后一班

[官方网站](https://flaude-game.vercel.app/) · [直接游玩](https://flaude-game.vercel.app/play.html)

v1.1.0 采用同一份 [play.html](./play.html) 运行网页和离线游戏。网站入口为 [index.html](./index.html)。下载游戏后，用浏览器直接打开 HTML 即可，无需服务器或账号。

## 迁移存档

1. 在原设备的「设置」选择「导出 JSON」。正在听证、审讯、填写放行报告或玩小游戏时，直接点窗口里的「导出存档」。内网窗口的按钮为「导出」。
2. 在目标设备打开新版，进入「设置」→「导入 JSON」。选择文件，或粘贴 JSON 后点「读取粘贴内容」。
3. 核对天数与结局数量后确认导入。回到主页选择「继续上班」。导入已完结的剧情时选择「继续剧情」。
4. 检查原来的工单、草稿与互动步骤。等底部显示「已保存」后再关闭窗口。

导入会替换当前周目和偏好设置。若要保留两条不同的周目进度，先分别导出。两边的剧情结局、成就、已读档案和已获得的交班点会合并，相同交班点以导入的版本为准。导出的文件含手写草稿和对话，请自行保管。

## 格式和兼容性

- JSON v2 包含 `run`、`prof`、`cp`、`lang` 和 `ui`。自动保存和导出使用同一份交互状态。小游戏根据档案编号重新绑定本地规则，导入不会重复提交已经结算的选择。
- 可读取 v1 JSON 及旧版本地存档。旧版 JSON 缺失的中间步骤只能从可用的进度继续。使用新版导出的文件时，目标端也请更新到 1.1.0。
- 网页与本地 HTML 的浏览器存储可能相互独立。旧离线副本不会自行更新。不要在确认迁移成功前删除原文件或清空浏览器数据。

## 本地回归测试

在本目录中安装 Playwright，再运行测试。

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/roundtrip.cjs
```

可用环境变量 `CHROME_PATH` 指定浏览器可执行文件，`LEGACY_HTML` 指向原版 v1.0.0 游戏 HTML，额外测试真实旧版导出与自动存档升级。`PREVIOUS_HTML` 可指向早期 v2 构建，用于校验新旧 v2 的双向迁移。若已安装 Chrome，可设置 `PW_CHANNEL=chrome`。另有 `node tests/migration.cjs` 用于验证在已安装的 Chrome 中导入与恢复。测试只使用本机临时服务器及隔离的浏览器环境，不接触玩家存档。

本项目为玩家制作的非官方讽刺游戏。
