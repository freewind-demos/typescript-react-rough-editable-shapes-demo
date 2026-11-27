## 简介

演示 rough.js 生成的图形如何从“画布上的像素”变成 React 里可编辑的数据节点。

页面上的每个矩形、椭圆、直线、箭头和便签都是一条数据记录。rough.js 只负责把记录转成带手绘抖动 SVG path，React 负责渲染和交互。你可以选中节点、拖拽移动、拉角改尺寸、在右侧改填充和线条，画面立即重绘。

## 快速开始

### 环境要求

Node.js 与 pnpm。

### 运行

```bash
# 安装依赖
pnpm install

# 启动开发服务器
pnpm run dev
```

打开终端提示的地址即可操作。构建用 `pnpm run build`。

## 注意事项

- 手绘抖动由每个节点的 `seed` 决定，拖动和改属性时 seed 不变，所以笔触不会重新乱跳。
- 文字由 SVG `text` 渲染，rough.js 本身不画字。
- 每次新建节点都会分配新 seed，因此笔触各不相同。

## 教程

1. 关键概念：rough.js 有两种用法。canvas 模式直接把图形画成像素，画完无法单独选中；generator 模式返回图元对象，`toPaths()` 把图元转成 SVG path 字符串。后者保留了图形的结构信息，适合交给 React 管理。

2. demo 原理：每个节点存成一条 `Shape` 记录，字段包括类型、位置、尺寸、填充样式、seed 等。渲染时用 `useMemo` 根据记录生成 path 数组。交互只改记录，不改 DOM：点选改 `selectedId`，拖拽改 `x/y`，拉角改 `x/y/w/h`，属性面板改颜色或粗糙度。状态一变，React 重新生成 path，画面跟着变。

3. 关键代码解读：

`src/types.ts` 定义 `Shape`，这是可编辑的最小单元。没有它，rough.js 画完就丢失了结构。

`src/App.tsx` 的 `buildDrawables` 把一条 `Shape` 交给 `generator` 生成图元，`toPaths()` 再转成 path。箭头由一条主线和两条短线拼成。

`src/App.tsx` 的 `onSvgMove` 统一处理三种拖拽：新建、移动、拉伸。坐标通过 SVG 的 `getBoundingClientRect()` 从屏幕坐标换算到 viewBox 坐标，窗口缩放时依然准确。

`src/App.tsx` 的属性面板直接 `setShapes` 更新选中节点，这是“可改”的核心：用户改的是数据，不是画好的像素。
