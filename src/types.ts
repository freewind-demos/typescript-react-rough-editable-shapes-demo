// 节点数据结构：这是 rough.js 图形可编辑的最小单元
export type ShapeKind = 'rect' | 'ellipse' | 'line' | 'arrow' | 'note' // 支持的图形种类

export type Tool = 'select' | ShapeKind // 工具栏当前选中的工具

export interface Shape { // 一个图形节点
  id: string // 唯一标识
  kind: ShapeKind // 图形种类
  x: number // 起点横坐标（或矩形左上角）
  y: number // 起点纵坐标（或矩形左上角）
  w: number // 横向增量（矩形为正宽度）
  h: number // 纵向增量（矩形为正高度）
  seed: number // rough.js 随机种子，固定后笔触不再跳变
  fill: string // 填充色
  fillStyle: string // 填充样式：hachure / solid / cross-hatch 等
  stroke: string // 线条颜色
  strokeWidth: number // 线条粗细
  roughness: number // 手绘抖动程度
  text?: string // 便签文字，仅 note 使用
}
