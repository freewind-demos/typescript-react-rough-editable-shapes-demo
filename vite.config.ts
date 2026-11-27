// Vite 配置：只注册 React 插件，本 demo 不需要后端
import { defineConfig } from 'vite' // Vite 的类型化配置函数
import react from '@vitejs/plugin-react' // 支持 JSX 与 React Fast Refresh

export default defineConfig({ // 导出配置
  plugins: [react()], // 启用 React 插件
}) // 配置结束
