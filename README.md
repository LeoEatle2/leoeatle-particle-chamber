# LEOEATLE · Particle Chamber

一个独立的 Three.js / Vite 多页面实时视觉项目。

## GitHub Pages

线上入口：`https://leoeatle2.github.io/leoeatle-particle-chamber/`。

推送到 `main` 分支后，`.github/workflows/deploy-pages.yml` 会安装依赖、构建 `dist/` 并自动部署到 GitHub Pages。Vite 的 `base` 已配置为 `/leoeatle-particle-chamber/`，模型、音轨和页面链接均使用相对路径。

## 运行

```bash
npm install
npm run dev
```

打开终端显示的本地地址。`index.html` 是音频驱动的 VJ 主场景，`reference.html` 是静态粒子人形研究页，两页可通过右上角链接互相切换。

```bash
npm run build
npm run preview
```

## 六种 VJ 模式

- **ENTITY**：机器人保持实体轮廓，低频驱动表面呼吸，kick 让粒子沿法线炸开；四座机械哨兵守卫两侧。
- **VORTEX**：粒子错峰脱离机器人，形成旋转螺旋场，军鼓驱动扩撒；无人机群沿外圈伴飞。
- **WORDMARK**：机器人重组成粒子 `LEOEATLE`，高频与军鼓产生细微切片和闪烁；音箱阵列同步振动。
- **SKULL**：机械骷髅随低频呼吸，kick 驱动下颌和表面冲击；仪式方尖碑悬浮共振。
- **SERAPH**：机械翼装神像摆动双翼，军鼓驱动翼展；小型翼使绕场飞行。
- **ORBIT**：多层环体组成轨道反应堆，主体慢速刚性旋转，Snare 驱动短促回摆；Tripo API 生成的固定机械舱体提供落地基座、支撑塔与背部框架，灯带响应音频，不再使用伴飞小模型。

点击播放按钮使用内置 128 BPM 演示音轨，也可载入本地音乐或授权麦克风。支持灵敏度调节、实时频谱与 BPM 显示。

快捷键：`1`–`6` 切换模式，`Space` 播放或暂停，`H` 隐藏或恢复界面。

## 实现

原参考站使用 WebGPU、storage buffer 与 compute kernel。本项目没有复制其实现，而是以兼容性更稳的 WebGL 完成同类视觉：机器人、文字，以及 Tripo API 生成的高精度机械骷髅、翼装神像和轨道反应堆的表面采样保存为 BufferAttributes，顶点 shader 负责呼吸、爆散、漩涡、翼展与错峰 morph，片元 shader 负责法线光照与粒子闪烁。建筑、玻璃、LED 阵列、雨丝、地面雾和降分辨率湿地反射由独立场景模块构成；ORBIT 使用 Tripo API 生成的固定式机械舱体，其余五组伴生模型按零件使用 InstancedMesh，并响应同一组音频参数。

桌面采样 72,000 点，窄屏采样 52,000 点。最终生产构建在本机 Chrome 的 1440×900 与 390×844 等测试视口达到约 60 fps；实际表现取决于 GPU 和浏览器。测试覆盖真实 kick、播放暂停、本地文件、灵敏度、隐藏界面，以及 390 / 768 / 1024 像素布局，无控制台错误或资源 404。

最终截图位于 `previews/`。
