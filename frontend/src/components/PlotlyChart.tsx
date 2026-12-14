import React from 'react';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import type { Data, Layout } from 'plotly.js';

const Plot = createPlotlyComponent(Plotly);

interface PlotlyChartProps {
  data: Data[];
  layout?: Partial<Layout>;
  height?: number;
}

export const PlotlyChart: React.FC<PlotlyChartProps> = ({ data, layout = {}, height = 300 }) => {
  const mergedLayout: Partial<Layout> = {
    autosize: true,
    height,
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: {
      family: 'Inter, system-ui, sans-serif',
      color: '#9AA9BB',
      size: 11,
    },
    margin: { l: 46, r: 18, t: 20, b: 42 },
    xaxis: {
      gridcolor: '#1E2D45',
      zerolinecolor: '#1E2D45',
      tickfont: { color: '#9AA9BB', size: 10 },
      ...layout.xaxis,
    },
    yaxis: {
      gridcolor: '#1E2D45',
      zerolinecolor: '#1E2D45',
      tickfont: { color: '#9AA9BB', size: 10 },
      ...layout.yaxis,
    },
    legend: {
      orientation: 'h',
      y: 1.12,
      x: 0,
      font: { color: '#9AA9BB', size: 11 },
      ...layout.legend,
    },
    ...layout,
  };

  return (
    <div className="w-full overflow-hidden">
      <Plot
        data={data}
        layout={mergedLayout}
        config={{ responsive: true, displayModeBar: false }}
        style={{ width: '100%', height: `${height}px` }}
        useResizeHandler
      />
    </div>
  );
};
