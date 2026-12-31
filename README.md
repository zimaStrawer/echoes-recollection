# 回响集 · Echoes

[打开回响集](https://zima-echoes.pages.dev/) · 一个由声音串起的五幕互动网站

按住空格约两秒，看到「松开」时放手，进入下一幕。轻按会回到黑白过场。触屏上按住底部的提示键即可。若浏览器未自动播放声音，点击右下角的声音按钮。打开「关于」可以直接选场。

| 场景 | 交互 | 配乐 |
| --- | --- | --- |
| 序幕与过场 | 长按让音乐逐渐清晰 | Electron · JMHBM |
| 奥伯拉丁的回归 | 转动怀表 | Return of the Obra Dinn · Lucas Pope |
| 四叠半神话大系 | 推开拉门 | 明石さんのテーマ · 大島ミチル |
| 海洋之歌 | 泛起波纹 | Le chant de la mer · Nolwenn Leroy |
| 星际拓荒 | 调整信号镜 | Travelers · Andrew Prahlow |
| 极乐迪斯科 | 调查雨港 | Cleaning out the Rooms (Wandering Horn) · Sea Power |

按 `M` 切换声音，`F` 切换全屏，`?` 打开帮助，`Esc` 取消切换或跳过当前演示。

## 本地运行

网站的完整静态文件在 [public](public/) 下，无需构建。使用 Node.js 和 npm 运行以下命令，打开 [本地预览](http://127.0.0.1:8792/)。

```sh
npm ci
npm run dev
```

预览服务运行时，可在另一个终端执行 `npm test`。测试使用本机 Chrome，覆盖键盘、触屏、界面动效、配乐切换和滤波。可以通过 `SITE_URL` 指定测试地址。

## 发布

Cloudflare Pages 使用直接上传模式。拥有项目权限的维护者在登录 Wrangler 后，从仓库根目录运行 `npm run deploy`。线上目录为 `public/`，推送 Git 提交不会自动更新站点。

## 声音与素材

[音乐清单](public/music.js) 保存每首配乐的文件路径、循环区间与音量。[播放器](public/score.js) 按场景加载曲目，[混音器](public/audio.js) 处理环境声和交互音效。五幕配乐和封面的署名见上表及站内曲目信息。仓库公开不代表对第三方音乐或封面授予再使用许可。
