# Credits

- **视觉技术参考**：https://www.bricelab.dev/ 。仅研究其公开页面呈现与粒子、雾气、反射的实现原理；本项目使用独立编写的 WebGL / Three.js 代码，没有复制原站场景代码或点云资产。
- **机器人**：`public/neon-deity-parts.glb` 沿用此前 LEOEATLE VJ 项目的本地模型资产，本版未重新生成模型。
- **机械骷髅**：通过 Tripo API 以 v3.1、50,000 面目标与 detailed 贴图生成，任务 ID `39187114-e027-46e4-9499-54a16705bc65`，文件 `public/models/leoeatle-skull.glb`。
- **机械翼装神像**：通过 Tripo API 以 v3.1、50,000 面目标与 detailed 贴图生成，任务 ID `92af1285-e4b6-4a89-8136-47d0f7ea8dc9`，文件 `public/models/leoeatle-seraph.glb`。
- **轨道反应堆**：通过 Tripo API 以 v3.1、50,000 面目标与 detailed 贴图生成，任务 ID `8ec9fa47-dcef-4a46-9a2b-32e616a60972`，文件 `public/models/leoeatle-orbit.glb`。
- **十套远景建筑**：由本项目通过 Three.js 参数化生成维护舱框架、加速环、DJ 桁架、祭坛门拱、翼形弧线、反应堆环体、王冠殿堂、机械花冠、巨石碑林和日蚀巨环，仅渲染低密度粒子，不使用外部模型资产。
- **四套新增主体造型**：CROWN、BLOOM、MONOLITH、ECLIPSE 均为本项目原创参数化粒子造型，在顶点 shader 中生成并响应音频，不使用外部模型资产。
- **字体采样**：`public/leoeatle-display.typeface.json` 沿用此前 LEOEATLE VJ 项目的字形资产。
- **演示音频**：`public/test-track.wav` 沿用此前项目的 128 BPM 测试信号。
- **界面字体**：DM Mono 与 Manrope，通过 Google Fonts 加载。
- **运行库**：Three.js（MIT）与 Vite（MIT）。
