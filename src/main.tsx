// 应用入口：挂载 React 根节点
import { StrictMode } from 'react' // 严格模式，开发时暴露副作用问题
import { createRoot } from 'react-dom/client' // React 19 的根节点 API
import 'sakura.css/css/sakura.css' // classless 主题，提供基础排版
import './style.css' // demo 自己的布局样式
import App from './App.tsx' // 页面主组件

createRoot(document.getElementById('root')!).render( // 找到挂载点并渲染
  <StrictMode> // 开启严格模式
    <App /> // 渲染主组件
  </StrictMode> // 严格模式结束
) // 渲染结束
