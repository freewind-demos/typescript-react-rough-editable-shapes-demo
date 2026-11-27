// 主组件：把 rough.js 图元渲染成可编辑的 SVG 节点
import { useMemo, useRef, useState } from 'react' // React 的钩子：记忆、引用、状态
import type { PointerEvent as ReactPointerEvent } from 'react' // 指针事件类型
import rough from 'roughjs' // rough.js 生成器入口
import type { Drawable } from 'roughjs/bin/core' // rough.js 图元类型
import type { Shape, ShapeKind, Tool } from './types.ts' // 本 demo 的数据类型

const VIEW_W = 1000 // SVG 画布逻辑宽度
const VIEW_H = 640 // SVG 画布逻辑高度
const generator = rough.generator() // 全局共用一个生成器

const initialShapes: Shape[] = [ // 默认画面，打开即看到结果
  { id: 'a', kind: 'rect', x: 60, y: 60, w: 260, h: 150, seed: 11, fill: '#ffe9a8', fillStyle: 'hachure', stroke: '#2f3e46', strokeWidth: 2, roughness: 1.6 },
  { id: 'b', kind: 'ellipse', x: 390, y: 60, w: 200, h: 150, seed: 22, fill: '#d9ead3', fillStyle: 'cross-hatch', stroke: '#2f3e46', strokeWidth: 2, roughness: 1.6 },
  { id: 'c', kind: 'arrow', x: 60, y: 300, w: 220, h: 90, seed: 33, fill: 'none', fillStyle: 'solid', stroke: '#2f3e46', strokeWidth: 2, roughness: 1.8 },
  { id: 'd', kind: 'note', x: 360, y: 280, w: 280, h: 160, seed: 44, fill: '#fde2d8', fillStyle: 'hachure', stroke: '#2f3e46', strokeWidth: 2, roughness: 2, text: '拖动我试试' },
] // 默认节点结束

type Drag = // 拖拽状态，存在 ref 里避免重复渲染
  | { mode: 'draw'; startX: number; startY: number } // 正在画新节点
  | { mode: 'move'; id: string; dx: number; dy: number } // 正在移动节点
  | { mode: 'resize'; id: string; handle: string } // 正在拉伸节点

function makeShape(kind: ShapeKind, x: number, y: number): Shape { // 按工具创建一个新节点
  return { // 返回节点数据
    id: crypto.randomUUID(), // 生成唯一标识
    kind, // 工具即图形种类
    x, // 起点横坐标
    y, // 起点纵坐标
    w: 0, // 初始宽度为零，拖拽时增长
    h: 0, // 初始高度为零，拖拽时增长
    seed: Math.floor(Math.random() * 100000), // 随机种子，手绘笔触各不相同
    fill: kind === 'note' ? '#ffe9a8' : '#d9ead3', // 便签用暖色，其余用浅绿
    fillStyle: 'hachure', // 默认排线填充
    stroke: '#2f3e46', // 默认线条颜色
    strokeWidth: 2, // 默认线宽
    roughness: 1.6, // 默认抖动程度
    text: kind === 'note' ? '便签' : undefined, // 便签带默认文字
  } // 节点数据结束
} // makeShape 结束

function drawablesOf(shape: Shape): Drawable[] { // 把节点数据转成 rough.js 图元
  const o = { // 图元的公共选项
    seed: shape.seed, // 固定种子，重绘不跳变
    stroke: shape.stroke, // 线条颜色
    strokeWidth: shape.strokeWidth, // 线条粗细
    roughness: shape.roughness, // 抖动程度
    fill: shape.fill, // 填充色
    fillStyle: shape.fillStyle as 'hachure', // 填充样式
    hachureGap: 8, // 排线间距
  } // 公共选项结束
  if (shape.kind === 'rect' || shape.kind === 'note') { // 矩形与便签
    return [generator.rectangle(shape.x, shape.y, Math.abs(shape.w), Math.abs(shape.h), o)] // 生成矩形图元
  } // 矩形分支结束
  if (shape.kind === 'ellipse') { // 椭圆
    return [generator.ellipse(shape.x + shape.w / 2, shape.y + shape.h / 2, Math.abs(shape.w), Math.abs(shape.h), o)] // 生成椭圆图元
  } // 椭圆分支结束
  if (shape.kind === 'line') { // 直线
    return [generator.line(shape.x, shape.y, shape.x + shape.w, shape.y + shape.h, o)] // 生成线图元
  } // 直线分支结束
  const angle = Math.atan2(shape.h, shape.w) // 箭头方向角
  const len = 18 // 箭头头部长度
  const x2 = shape.x + shape.w // 箭头终点横坐标
  const y2 = shape.y + shape.h // 箭头终点纵坐标
  return [ // 箭头由主线和两条短线组成
    generator.line(shape.x, shape.y, x2, y2, o), // 主线
    generator.line(x2, y2, x2 - len * Math.cos(angle - 0.5), y2 - len * Math.sin(angle - 0.5), o), // 箭头上半边
    generator.line(x2, y2, x2 - len * Math.cos(angle + 0.5), y2 - len * Math.sin(angle + 0.5), o), // 箭头下半边
  ] // 箭头图元结束
} // drawablesOf 结束

function boundsOf(shape: Shape) { // 计算节点的选择框范围
  const x1 = Math.min(shape.x, shape.x + shape.w) // 左边界
  const y1 = Math.min(shape.y, shape.y + shape.h) // 上边界
  const x2 = Math.max(shape.x, shape.x + shape.w) // 右边界
  const y2 = Math.max(shape.y, shape.y + shape.h) // 下边界
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } // 返回范围
} // boundsOf 结束

export default function App() { // 页面主组件
  const [shapes, setShapes] = useState<Shape[]>(initialShapes) // 全部节点数据
  const [selectedId, setSelectedId] = useState<string | null>(null) // 当前选中的节点
  const [hoveredId, setHoveredId] = useState<string | null>(null) // 当前悬浮的节点
  const [tool, setTool] = useState<Tool>('select') // 当前工具
  const svgRef = useRef<SVGSVGElement>(null) // SVG 元素引用，用于坐标换算
  const dragRef = useRef<Drag | null>(null) // 当前拖拽状态

  const rendered = useMemo(() => shapes.map((shape) => ({ // 根据数据重新生成 path
    shape, // 原节点数据
    paths: drawablesOf(shape).flatMap((d) => generator.toPaths(d)), // 图元转 SVG path
  })), [shapes]) // 只在节点数据变化时重算

  const selected = shapes.find((s) => s.id === selectedId) ?? null // 选中的节点数据

  function toCanvas(e: ReactPointerEvent<Element>) { // 屏幕坐标转成 SVG 坐标
    const svg = svgRef.current! // 取得 SVG 元素
    const point = svg.createSVGPoint() // 用浏览器提供的坐标换算点
    point.x = e.clientX // 填入屏幕横坐标
    point.y = e.clientY // 填入屏幕纵坐标
    const local = point.matrixTransform(svg.getScreenCTM()!.inverse()) // 反算 viewBox 逻辑坐标，自动处理缩放与留白
    return { x: local.x, y: local.y } // 返回画布内坐标
  } // toCanvas 结束

  function patch(id: string, data: Partial<Shape>) { // 更新某个节点的数据
    setShapes((prev) => prev.map((s) => (s.id === id ? { ...s, ...data } : s))) // 替换匹配节点
  } // patch 结束

  function onSvgDown(e: ReactPointerEvent<SVGSVGElement>) { // 在画布空白处按下
    if (tool === 'select') { // 选择工具下点空白
      setSelectedId(null) // 取消选中
      return // 不开始拖拽
    } // 选择分支结束
    const p = toCanvas(e) // 取得按下的 SVG 坐标
    const shape = makeShape(tool as ShapeKind, p.x, p.y) // 创建新节点
    setShapes((prev) => [...prev, shape]) // 加入节点列表
    setSelectedId(shape.id) // 选中新节点
    dragRef.current = { mode: 'draw', startX: p.x, startY: p.y } // 开始画节点
    e.currentTarget.setPointerCapture(e.pointerId) // 捕获指针，拖出画布也能收到事件
  } // onSvgDown 结束

  function onShapeDown(e: ReactPointerEvent<SVGGElement>, shape: Shape) { // 在节点上按下
    if (tool !== 'select') { // 非选择工具下点节点
      return // 交给画布处理，允许在节点上继续画
    } // 工具分支结束
    e.stopPropagation() // 选择工具下阻止冒泡，避免取消选中
    const p = toCanvas(e) // 取得 SVG 坐标
    setSelectedId(shape.id) // 选中该节点
    dragRef.current = { mode: 'move', id: shape.id, dx: p.x - shape.x, dy: p.y - shape.y } // 记录移动偏移
    svgRef.current?.setPointerCapture(e.pointerId) // 捕获指针
  } // onShapeDown 结束

  function onHandleDown(e: ReactPointerEvent<SVGRectElement>, shape: Shape, handle: string) { // 在控制点上按下
    e.stopPropagation() // 阻止冒泡
    dragRef.current = { mode: 'resize', id: shape.id, handle } // 开始拉伸
    svgRef.current?.setPointerCapture(e.pointerId) // 捕获指针
  } // onHandleDown 结束

  function onSvgMove(e: ReactPointerEvent<SVGSVGElement>) { // 指针移动
    const drag = dragRef.current // 取得当前拖拽状态
    if (!drag) { // 没有拖拽
      return // 直接返回
    } // 空拖拽结束
    const p = toCanvas(e) // 当前 SVG 坐标
    if (drag.mode === 'draw') { // 正在画新节点
      const w = p.x - drag.startX // 横向增量
      const h = p.y - drag.startY // 纵向增量
      const shape = shapes.find((s) => s.id === selectedId) // 找到刚建的节点
      if (!shape) { // 节点不存在
        return // 结束
      } // 保护结束
      const round = shape.kind === 'rect' || shape.kind === 'ellipse' || shape.kind === 'note' // 矩形类需要归一化
      patch(shape.id, round ? { // 矩形类拖拽
        x: Math.min(drag.startX, p.x), // 左上角取较小横坐标
        y: Math.min(drag.startY, p.y), // 左上角取较小纵坐标
        w: Math.abs(w), // 宽度取绝对值
        h: Math.abs(h), // 高度取绝对值
      } : { x: drag.startX, y: drag.startY, w, h }) // 线段类保留方向
      return // 画节点分支结束
    } // 画节点结束
    const shape = shapes.find((s) => s.id === drag.id) // 找到被拖的节点
    if (!shape) { // 节点不存在
      return // 结束
    } // 保护结束
    if (drag.mode === 'move') { // 正在移动
      patch(shape.id, { x: p.x - drag.dx, y: p.y - drag.dy }) // 按偏移更新位置
      return // 移动分支结束
    } // 移动结束
    if (drag.handle === 'a') { // 拖动线段起点
      patch(shape.id, { x: p.x, y: p.y, w: shape.x + shape.w - p.x, h: shape.y + shape.h - p.y }) // 起点跟随指针
      return // 起点分支结束
    } // 起点结束
    if (drag.handle === 'b') { // 拖动线段终点
      patch(shape.id, { w: p.x - shape.x, h: p.y - shape.y }) // 终点跟随指针
      return // 终点分支结束
    } // 终点结束
    const b = boundsOf(shape) // 矩形类当前范围
    const corners: Record<string, { x: number; y: number; w: number; h: number }> = { // 各控制点的拉伸结果
      nw: { x: p.x, y: p.y, w: b.x + b.w - p.x, h: b.y + b.h - p.y }, // 左上角
      ne: { x: b.x, y: p.y, w: p.x - b.x, h: b.y + b.h - p.y }, // 右上角
      sw: { x: p.x, y: b.y, w: b.x + b.w - p.x, h: p.y - b.y }, // 左下角
      se: { x: b.x, y: b.y, w: p.x - b.x, h: p.y - b.y }, // 右下角
    } // 控制点映射结束
    patch(shape.id, corners[drag.handle]) // 应用拉伸结果
  } // onSvgMove 结束

  function onSvgUp() { // 指针抬起
    dragRef.current = null // 清空拖拽状态
  } // onSvgUp 结束

  function removeSelected() { // 删除选中节点
    if (!selectedId) { // 没有选中
      return // 直接返回
    } // 保护结束
    setShapes((prev) => prev.filter((s) => s.id !== selectedId)) // 过滤掉该节点
    setSelectedId(null) // 清空选中
  } // removeSelected 结束

  const b = selected ? boundsOf(selected) : null // 选中节点的选择框
  const isLine = selected?.kind === 'line' || selected?.kind === 'arrow' // 线段类用端点控制

  return ( // 页面结构
    <div className="app">
      {/* 工具栏：选择工具与五种可画图形 */}
      <header>
        {(['select', 'rect', 'ellipse', 'line', 'arrow', 'note'] as Tool[]).map((t) => (
          <button key={t} className={tool === t ? 'on' : ''} onClick={() => setTool(t)}>
            {{ select: '选择', rect: '矩形', ellipse: '椭圆', line: '直线', arrow: '箭头', note: '便签' }[t]}
          </button>
        ))}
      </header>
      <main>
        {/* 画布：rough.js 的 path 在这里渲染成可编辑节点 */}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          onPointerDown={onSvgDown}
          onPointerMove={onSvgMove}
          onPointerUp={onSvgUp}
        >
          <rect x={0} y={0} width={VIEW_W} height={VIEW_H} fill="#fffdf8" />
          {rendered.map(({ shape, paths }) => {
            const hb = boundsOf(shape) // 命中框范围
            const isHover = hoveredId === shape.id // 是否悬浮
            return ( // 返回节点分组
              <g
                key={shape.id}
                onPointerDown={(e) => onShapeDown(e, shape)}
                onPointerEnter={() => setHoveredId(shape.id)}
                onPointerLeave={() => setHoveredId(null)}
                style={{ cursor: isHover ? 'pointer' : 'default' }}
              >
                {paths.map((p, i) => (
                  <path key={i} d={p.d} fill={p.fill} stroke={p.stroke} strokeWidth={p.strokeWidth} />
                ))}
                {shape.kind === 'note' && (
                  <text x={shape.x + 16} y={shape.y + 36} fontSize="22" fill={shape.stroke}>{shape.text}</text>
                )}
                {/* 透明命中矩形：覆盖整个包围盒，空白处也能点选，悬浮时显示橙色虚线 */}
                <rect
                  x={hb.x}
                  y={hb.y}
                  width={hb.w}
                  height={hb.h}
                  fill="transparent"
                  pointerEvents="all"
                  stroke={isHover ? '#f59e0b' : 'none'}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
              </g>
            )
          })}
          {/* 选中框：虚线框加控制点，线段类显示两端点，矩形类显示四角 */}
          {selected && b && (
            <g>
              <rect x={b.x - 6} y={b.y - 6} width={b.w + 12} height={b.h + 12} fill="none" stroke="#7aa2c8" strokeDasharray="6 4" />
              {(isLine
                ? [
                    { key: 'a', x: selected.x - 6, y: selected.y - 6 },
                    { key: 'b', x: selected.x + selected.w - 6, y: selected.y + selected.h - 6 },
                  ]
                : [
                    { key: 'nw', x: b.x - 6, y: b.y - 6 },
                    { key: 'ne', x: b.x + b.w - 6, y: b.y - 6 },
                    { key: 'sw', x: b.x - 6, y: b.y + b.h - 6 },
                    { key: 'se', x: b.x + b.w - 6, y: b.y + b.h - 6 },
                  ]
              ).map((h) => (
                <rect
                  key={h.key}
                  x={h.x}
                  y={h.y}
                  width={12}
                  height={12}
                  fill="#fff"
                  stroke="#7aa2c8"
                  onPointerDown={(e) => onHandleDown(e, selected, h.key)}
                />
              ))}
            </g>
          )}
        </svg>
        {/* 属性面板：选中节点后改填充、样式、抖动、线宽，或删除 */}
        <aside>
          {selected ? (
            <>
              <label>填充 <input type="color" value={selected.fill === 'none' ? '#ffffff' : selected.fill} onChange={(e) => patch(selected.id, { fill: e.target.value })} /></label>
              <label>样式 <select value={selected.fillStyle} onChange={(e) => patch(selected.id, { fillStyle: e.target.value })}>
                <option value="hachure">排线</option>
                <option value="solid">实色</option>
                <option value="cross-hatch">交叉</option>
                <option value="dots">点阵</option>
                <option value="zigzag">折线</option>
              </select></label>
              <label>抖动 <input type="range" min="0" max="5" step="0.1" value={selected.roughness} onChange={(e) => patch(selected.id, { roughness: Number(e.target.value) })} /></label>
              <label>线宽 <input type="range" min="1" max="6" step="0.5" value={selected.strokeWidth} onChange={(e) => patch(selected.id, { strokeWidth: Number(e.target.value) })} /></label>
              {selected.kind === 'note' && (
                <label>文字 <input value={selected.text ?? ''} onChange={(e) => patch(selected.id, { text: e.target.value })} /></label>
              )}
              <button onClick={removeSelected}>删除</button>
            </>
          ) : (
            <p>点一个节点</p>
          )}
        </aside>
      </main>
    </div>
  )
}
