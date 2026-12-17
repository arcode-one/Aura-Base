import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// file:// не загружает модули. Для открытия двойным кликом собираем тот же код в один скрипт.
export default defineConfig(({ mode }) => ({
  base: './',
  optimizeDeps: {
    include: [
      '@lucide/vue',
      'gsap',
      'three',
      'three/addons/controls/OrbitControls.js',
      'echarts/core',
      'echarts/charts',
      'echarts/components',
      'echarts/renderers',
    ],
  },
  define: mode === 'offline' ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {},
  plugins: [
    vue(),
    {
      name: 'aura-browser-entry',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replace(
            /<!-- offline -->[\s\S]*?<!-- end -->/,
            '<script type="module" src="/src/main.ts"></script>',
          )
        },
      },
    },
  ],
  build:
    mode === 'offline'
      ? {
          outDir: 'offline',
          lib: {
            entry: 'src/main.ts',
            name: 'Aura',
            formats: ['iife'],
            fileName: () => 'aura.js',
            cssFileName: 'aura',
          },
          rolldownOptions: { output: { codeSplitting: false } },
        }
      : {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  { name: 'three-core', test: /three\.core\.js$/, priority: 2 },
                  { name: 'three-renderer', test: /three\.module\.js$/ },
                ],
              },
            },
          },
        },
}))
