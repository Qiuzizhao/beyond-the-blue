# Beyond the Blue · 向着更远的地方

一列青蓝色的列车，穿过花坡、灯塔与海港。沿着海上铁道，看日光慢慢变成晚霞。

[开始旅程](https://qiuzizhao.github.io/beyond-the-blue/) · [从夕阳出发](https://qiuzizhao.github.io/beyond-the-blue/Beyond-the-Blue-Sunset.html)

使用 Three.js 和 WebGL 2 实时渲染。默认进入电影运镜，循环播放约 78 秒的旅程，配乐为ヨルシカ的《老人と海》。若浏览器限制自动播放，轻点画面或按 M 即可播放配乐。其他视角可听到列车、海浪和鸟鸣。

| 操作 | 功能 |
| --- | --- |
| 1 / 2 / 3 / 4 | 跟随列车、车厢视角、电影运镜、自由探索 |
| 拖动、滚轮 | 转动视角、拉近或拉远 |
| 双击电影画面 | 跳到下一个镜头 |
| WASD、Q / E | 在自由探索中移动、升降 |
| 空格、M | 暂停或继续、切换声音 |
| L、R | 切换光照、画质 |
| H、F | 隐藏界面、切换全屏 |

可下载单个 HTML 文件离线打开。建议使用支持 WebGL 2 且已开启硬件加速的浏览器。

## 本地开发

仓库包含完整源码、素材和可直接打开的两个单文件网页。使用 Node.js 22 或更新版本，在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm run build
```

构建会更新根目录的 `index.html` 和 `Beyond-the-Blue-Sunset.html`。GitHub Pages 从 `main` 分支根目录发布。修改源码后请重新构建，并将生成的两个网页一起提交。若只想在本地检查构建结果，可用 `npm run build:pages` 输出到 `dist/`。

| 文件 | 用途 |
| --- | --- |
| `shell.html`、`main.js`、`build.mjs` | 页面模板、场景整合和打包 |
| `cinema.js`、`cadence.js`、`optics.js` | 电影镜头、帧间隔和后期处理 |
| `sea.js`、`mirror.js`、`*.webp`、`wave_field.bin` | 海面、反射、天空贴图和波浪数据 |
| `train.js`、`railway.js`、`harbor.js`、`station-clock.js` | 程序化模型和场景细节 |
| `music.js`、`soundtrack.m4a`、`sound.js`、`sounds/` | 电影配乐、环境音和混音 |
| `test/` | 帧率、音效和可见性测试 |
| `*.jpg`、`*-check.mp4`、`sound-preview.mp3`、`visual-audit.html` | 开发期间的画面、音效和历史复检记录 |

仓库已包含生成好的波浪数据和音效。仅在重新生成这些素材时需要 Python 和 NumPy，生成音效另需 FFmpeg。相关脚本为 `wave_field.py` 和 `sounds/generate.py`。
