<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { init, use, type ECharts } from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { money, pretty } from '../domain'

use([BarChart, GridComponent, SVGRenderer])
const props = defineProps<{ points: Array<{ date: string; income: number }> }>()
defineEmits<{ select: [date: string] }>()
const el = ref<HTMLDivElement>()
let chart: ECharts
function draw() {
  const node = el.value!
  const css = getComputedStyle(node)
  const n = props.points.length
  const gap = parseFloat(getComputedStyle(node.parentElement!).columnGap)
  const column = (node.clientWidth - (n - 1) * gap) / n
  const values = props.points.map((p) => p.income)
  chart.resize()
  chart.setOption(
    {
      animation: false,
      grid: { left: -gap / 2, right: -gap / 2, bottom: 33, top: node.clientHeight * 0.17 - 33 },
      xAxis: { show: false, type: 'category', data: props.points.map((p) => p.date) },
      yAxis: { show: false, type: 'value', min: 0, max: Math.max(...values, 1) },
      series: [
        {
          type: 'bar',
          data: values,
          barWidth: Math.min(column * 0.72, 85),
          barMinHeight: node.clientHeight * 0.01,
          itemStyle: { color: css.getPropertyValue('--amber').trim(), borderRadius: [8, 8, 0, 0] },
          emphasis: { itemStyle: { color: css.getPropertyValue('--white').trim() } },
        },
      ],
    },
    true,
  )
}
const observer = new ResizeObserver(draw)
onMounted(() => {
  chart = init(el.value!, undefined, { renderer: 'svg' })
  observer.observe(el.value!)
  draw()
})
watch(() => props.points, draw, { flush: 'post' })
onBeforeUnmount(() => {
  observer.disconnect()
  chart.dispose()
})
function emphasize(index: number, active: boolean) {
  chart.dispatchAction({ type: active ? 'highlight' : 'downplay', seriesIndex: 0, dataIndex: index })
}
</script>
<template>
  <div class="chart">
    <div ref="el" class="bars" aria-hidden="true"></div>
    <button
      v-for="({ date, income }, i) in points"
      :key="date"
      :data-do="'report:' + date"
      :aria-label="pretty(date) + ', ' + money(income)"
      :title="pretty(date) + ' · ' + money(income)"
      @mouseenter="emphasize(i, true)"
      @mouseleave="emphasize(i, false)"
      @focus="emphasize(i, true)"
      @blur="emphasize(i, false)"
      @click="$emit('select', date)"
    >
      <small>{{ points.length === 7 || i % 5 === 0 ? Number(date.slice(-2)) : '' }}</small>
    </button>
  </div>
</template>
