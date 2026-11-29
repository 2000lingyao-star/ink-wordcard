# ink-wordcard · 手表背单词快应用

给小米手环 9 Pro（Vela / 快应用）写的离线背单词应用：词库打包进包体，不联网，课堂模式速刷。

![设备](https://img.shields.io/badge/device-Mi%20Band%209%20Pro-000) ![框架](https://img.shields.io/badge/framework-Vela%20QuickApp-blue)

## 交互

| 动作 | 效果 |
|---|---|
| 点一下 | 下一张 |
| 长按 | 显示释义，2.5 秒自动收回 |
| 释义显示时点一下 | 立刻收起，不翻页 |
| 底部 ＋ / ✓ | 加入错词本（✓ = 已收） |
| 底部 ← / → | 上一个 / 下一个 |
| 错词本 | 逐条查看、进详情看附录、可删 |

## 设备参数

- 小米手环 9 Pro：物理 336×480，官方 `designWidth: 168` → 逻辑画布 **168×240dp**
- 真机限制：快应用读不到其他快应用目录 → 6008 词库直接打包进 rpk
- 真机看不到 `console.log` → 调试一律把值印在页面上

## 结构

```
src/app.ux                    应用入口
src/manifest.json             包名 ink.hm.wordcard
src/config-watch.json         Vela 必需（内容 {} 即可）
src/common/store.js           词库读取、storage、fitFont 字号计算
src/common/words.js           6008 词 ["word","释义"]
src/common/nav.js             页面跳转封装
src/pages/index/index.ux      首页（模式选择）
src/pages/card/index.ux       刷词页
src/pages/wrong/index.ux      错词本
src/pages/detail/index.ux     单词详情 / 附录（可上下滚）
src/pages/quiz/index.ux       测试
```

## 构建

```bash
npm install --legacy-peer-deps
export NODE_OPTIONS=--openssl-legacy-provider
npm run build          # 产出 dist/ink.hm.wordcard.debug.0.1.0.rpk
```

必须用 **aiot-toolkit** 打包（`hap-toolkit` 是手机快应用的，打出来的包手表装不上）。
自检判据：

```bash
unzip -p dist/ink.hm.wordcard.debug.0.1.0.rpk app.js | grep -o "window\.\|document\." | wc -l
# 必须为 0
```

当前包体：**125,715 字节**。

## 安装（侧载）

1. 手机装 AstroBox V2，登录小米账号并导入已绑定的手环（自动取 AuthKey）
2. 关闭小米运动健康的蓝牙连接，手环进设置 →「连接新手机」模式
3. AstroBox 里选「安装本地 rpk」，挑上面的包

## 踩过的坑

- 必须有 `src/app.ux` 与 `src/config-watch.json`，缺任一个直接报错/告警
- Node 24 + webpack5 的 md4 问题：构建前加 `NODE_OPTIONS=--openssl-legacy-provider`
- `.word` 用 `lines: 1; text-overflow: ellipsis;`，Vela 不认 `text-wrap`
- **`@click` 必须挂在撑开尺寸的 `<div>` 上**，挂 `<text>` 点不动；按钮要写 `height` + `flex: 1` + `flex-shrink: 0`
- **列表行不要按字数反算字号**：行高写死 40dp 而短词算出 28dp 会顶破上沿被切，统一 15dp 字号
- **`<scroll>` 写 `flex: 1` 滑不动**：父高由内容决定时滚动区等于内容高，没有可滚距离；滚动区必须死高（本包 168px = 240 − 26 头 − 46 底栏），且该页不要绑右滑返回
- **三元切换符号会让定宽按钮变形**：`✓` 比 `＋` 宽，会把胶囊撑开挤掉左右按钮；用固定宽文本 + `overflow: hidden` 夹住

## 版本

- v0.1.1 — 修刷词页按钮跑位 / 错词本短词截断 / 详情页无法滚动；已收态改回对勾
- v0.1.0 — 首版：6008 词离线词库、错词本、测试

## 许可

MIT（`src/common/words.js` 词库来自公开词表，仅学习用途）
