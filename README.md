# 拼豆时光 · Bead Atelier

一款基于 **Three.js + Vite** 打造的 3D 唯美手工拼豆网页游戏，尽可能还原真实世界中从选图纸、备豆摇豆、镊子/拼豆笔摆豆、铺烫纸、预热熨斗、画圈熨烫、重书压平冷却、撕烫纸、脱模翻面，到加装钥匙扣/冰箱贴/胸针配件、评分与景深拍照保存的完整沉浸体验。

## 运行方式

```bash
cd perler-bead-studio
npm install
npm run dev
```

打开浏览器访问 `http://localhost:5173`。

生产构建：

```bash
npm run build
npm run preview
```

## 玩法与快捷键

- **左键**：放置 / 拖动 / 点击交互
- **右键拖拽**：旋转视角
- **滚轮**：缩放
- **中键拖拽**：平移视角
- **摆豆阶段快捷键**：`1` 镊子 / `2` 拼豆笔 / `3` 取豆 / `Z` 撤销 / `Y` 重做 / `H` 提示高亮
- **熨烫阶段快捷键**：`空格` 掀角查看 / `Q` `E` 旋转熨斗 / `S` 蒸汽测试提示

## 调试参数

- `?debug`：显示 FPS Stats 面板
- `?stage=place&pattern=strawberry`：直达指定阶段（可选 `title`、`choose`、`setup`、`pour`、`place`、`cover`、`heat`、`iron`、`cool`、`peel`、`lift`、`flip`、`finish`、`photo`）
- 控制台提供 `window.__game` 钩子：`goto`、`autoPour`、`autoPlace`、`autoIron`、`finishAll`、`screenshot`
