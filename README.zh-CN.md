# Verdant FX · 花境对决特效拆解

最早做盾时，每次攻击都会把整个罩子点亮。战斗里一旦连发，就看不清哪一下打中了哪里。后来我们把每发炮弹接触盾面的时间、位置和方向记下来，让水、光、冰分别做出自己的反应。

![同样的四次命中，依次作用于水纹盾、粒子光盾和冰盾](docs/shields.webp)

**[下载离线演示](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/docs/index.html)** · [English](README.md) · [特效 Skill](skills/verdant-battle-fx/SKILL.md) · [游戏实机预告](https://x.com/MRLUOLUO2/status/2137249447155573132)

## 怎么看出差别

下载并打开 `index.html`。使用支持 WebGL 2 的浏览器即可，右上角可切换语言和受击声。页面中的花朵、夜景和粒子都由代码生成。

1. 选 **四连击**，把进度拖到 **3.72 秒**。这时已经打了三下。来回切换三种材质，时间轴会停在同一位置。
2. 调到 **0.25 倍速**，从 **4.33 秒**前开始播放。看最后一发接触盾面的位置，再看裂纹从哪里展开。
3. 点盾面让每发都打在同一点，点盾外恢复分散落点。选 **冰晶风暴**，每轮四枚同时出手，四轮共十六次命中。

| 材质 | 受击怎么做 | 破盾怎么做 |
| --- | --- | --- |
| [水纹盾](src/fx/orbit-liquid-shield.js) | 平时只有流动高光。命中时局部轻微内凹，每击向外传一圈水纹。 | 从最后一发撕开，水珠按惯性飞散、下坠。 |
| [粒子光盾](src/fx/orbit-light-shield.js) | 给 10,600 个光点各自的相位和亮度。只有受击面出现放射光。 | 按与落点的距离依次释放光粒。 |
| [冰盾](src/fx/orbit-ice-plates.js) | 撞出凹坑，刻出有厚度的裂口。冰纹跟着晶面运动，雾在外侧漂移。 | 68 块共享边界的冰片沿裂隙松开，露出侧壁。 |

## 想在自己的工程里用

先读 [多段时间轴](src/timeline.js) 和 [护盾接入层](src/shield.js)。这份演示把 1,600 点总伤害分别分成 1、4、16 次结算。游戏中已经有自己的伤害公式时，保留原判定，只把命中结果交给表现层。这样拖动回放不会再次扣血。

[冰晶目标分配](src/fx/orbit-storm.js) 保留了游戏里的四轮节奏、逐发扣盾、溢出伤害和目标倒下后移出候选池的做法。单目标示例专门用于比较材质。示例里的盾轴向固定，移动角色需要把落点记在角色局部坐标里。

将 [verdant-battle-fx](skills/verdant-battle-fx) 整个目录复制进编程助手的技能目录，可用下面这句试试。

> 用 $verdant-battle-fx 把我的单发冰晶改成四轮齐射。保留总伤害，每发都要有受击反馈。最后一击从落点破盾，拖动回放时不能二次扣血。

不用编程助手也能阅读 [材质与半场领域做法](skills/verdant-battle-fx/references/materials.md) 和 [命中记录规范](skills/verdant-battle-fx/references/events.md)。项目只分享演示和特效方法，没有包含游戏角色、原始场景、原声、玩家存档或对战服务器。

## 本地开发

需要 Node.js 22 或更高版本和 npm。在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm run trace
npm run build
```

构建结果在 `docs/index.html`。测试覆盖不同帧率、漏帧补结算、伤害守恒、破盾、倒放重建和裂纹拓扑。遇到问题时，欢迎在 Issue 中附上浏览器、材质和时间点。如果这个项目帮你做出了更有手感的技能，也欢迎点个 Star。

代码和指南采用 [MIT 许可](LICENSE)。打包的 Three.js 保留其[原许可](THIRD_PARTY_LICENSES.txt)。
