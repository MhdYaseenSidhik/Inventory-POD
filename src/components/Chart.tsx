import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { token } from '../lib/theme';

export interface ChartProps { option: (t: (n: string) => string) => echarts.EChartsOption; height?: number; label: string }

/** ECharts wrapper that reads colours from design tokens and re-renders on theme change. */
export function Chart({ option, height = 280, label }: ChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    let chart: echarts.ECharts | null = null;
    try { chart = echarts.init(ref.current, undefined, { renderer: 'svg' }); } catch { return; }
    const draw = () => {
      const base: echarts.EChartsOption = {
        color: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map(token),
        textStyle: { fontFamily: token('font-sans'), color: token('text-muted') },
        grid: { left: 56, right: 16, top: 32, bottom: 32 },
        tooltip: { trigger: 'axis', backgroundColor: token('surface'), borderColor: token('border-strong'), textStyle: { color: token('text') } },
        legend: { top: 0, textStyle: { color: token('text-muted') } },
      };
      chart!.setOption({ ...base, ...option(token) }, true);
    };
    draw();
    const ro = new ResizeObserver(() => chart?.resize());
    ro.observe(ref.current);
    window.addEventListener('themechange', draw);
    return () => { ro.disconnect(); window.removeEventListener('themechange', draw); chart?.dispose(); };
  }, [option]);
  return <div ref={ref} role="img" aria-label={label} style={{ height, width: '100%' }} />;
}
