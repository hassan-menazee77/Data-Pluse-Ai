/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { AnalyticsChart, ChartDataPoint } from "../types";

interface ChartProps {
  chart: AnalyticsChart;
}

export const AnalyticsCharts: React.FC<ChartProps> = ({ chart }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const data = chart.data || [];
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl p-6">
        <p className="text-sm text-slate-500">No numerical variables detected to plot.</p>
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const maxValue = Math.max(...values, 1);
  const minValue = 0;

  // Render Bar Chart
  const renderBarChart = () => {
    const width = 500;
    const height = 240;
    const paddingLeft = 50;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 40;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const colWidth = chartWidth / data.length;
    const barWidth = Math.max(8, colWidth * 0.55);

    return (
      <div className="w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
          {/* Y Axis Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = paddingTop + chartHeight * (1 - ratio);
            const val = Math.round(minValue + (maxValue - minValue) * ratio);
            return (
              <g key={idx} className="opacity-40">
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="currentColor"
                  strokeWidth="0.5"
                  strokeDasharray="4 4"
                  className="text-slate-300 dark:text-slate-800"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="font-mono text-[9px] fill-slate-500"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* X Axis Base Line */}
          <line
            x1={paddingLeft}
            y1={height - paddingBottom}
            x2={width - paddingRight}
            y2={height - paddingBottom}
            stroke="currentColor"
            strokeWidth="1"
            className="text-slate-400 dark:text-slate-700"
          />

          {/* Render Bars */}
          {data.map((item, idx) => {
            const ratio = item.value / maxValue;
            const barHeight = chartHeight * ratio;
            const x = paddingLeft + idx * colWidth + (colWidth - barWidth) / 2;
            const y = height - paddingBottom - barHeight;

            const isHovered = hoveredIndex === idx;

            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer transition-all duration-200"
              >
                {/* Background Hover Highlight Column */}
                <rect
                  x={paddingLeft + idx * colWidth}
                  y={paddingTop}
                  width={colWidth}
                  height={chartHeight}
                  fill="currentColor"
                  className={`text-slate-100 dark:text-slate-900 transition-opacity duration-150 ${
                    isHovered ? "opacity-30 dark:opacity-20" : "opacity-0"
                  }`}
                  rx="4"
                />

                {/* The Bar */}
                <rect
                  x={x}
                  y={Math.max(paddingTop, y)}
                  width={barWidth}
                  height={Math.max(4, barHeight)}
                  fill="url(#barGradient)"
                  className="transition-all duration-300 origin-bottom"
                  rx="4"
                />

                {/* Selected Accent Hover outline */}
                {isHovered && (
                  <rect
                    x={x - 2}
                    y={Math.max(paddingTop - 2, y - 2)}
                    width={barWidth + 4}
                    height={Math.max(4, barHeight) + 4}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    className="text-emerald-400"
                    rx="6"
                  />
                )}

                {/* X Axis Text Label */}
                <text
                  x={paddingLeft + idx * colWidth + colWidth / 2}
                  y={height - paddingBottom + 16}
                  textAnchor="middle"
                  className="font-sans text-[9px] fill-slate-500 font-medium"
                >
                  {item.label.length > 9 ? item.label.substring(0, 8) + ".." : item.label}
                </text>

                {/* Value tooltip label over the bar */}
                {isHovered && (
                  <g>
                    <rect
                      x={x + barWidth / 2 - 25}
                      y={y - 24}
                      width="50"
                      height="18"
                      className="fill-slate-900 dark:fill-slate-800"
                      rx="4"
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 12}
                      textAnchor="middle"
                      className="font-mono text-[9px] fill-white font-semibold"
                    >
                      {item.value}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Custom Luxury Gradients */}
          <defs>
            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" /> {/* Emerald 500 */}
              <stop offset="100%" stopColor="#059669" stopOpacity="0.8" />
            </linearGradient>
          </defs>
        </svg>

        {/* Informational Tooltip Bar details */}
        <div className="mt-4 flex flex-wrap justify-between items-center text-xs text-slate-500 font-mono border-t border-slate-100 dark:border-slate-800/60 pt-3">
          <span>{chart.xAxisLabel || "Metric Category"}</span>
          <span className="text-emerald-500 dark:text-emerald-400 font-semibold">
            {hoveredIndex !== null ? `${data[hoveredIndex].label}: ${data[hoveredIndex].value}` : "Hover columns to review values"}
          </span>
          <span>{chart.yAxisLabel || "Sum Total"}</span>
        </div>
      </div>
    );
  };

  // Render Line Chart with Bezier Coordinates and Area Gradients
  const renderLineChart = () => {
    const width = 500;
    const height = 240;
    const paddingLeft = 50;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 40;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const pointsCount = data.length;
    const stepX = chartWidth / Math.max(1, pointsCount - 1);

    const coords = data.map((item, idx) => {
      const ratio = item.value / maxValue;
      const x = paddingLeft + idx * stepX;
      const y = height - paddingBottom - chartHeight * ratio;
      return { x, y, label: item.label, value: item.value };
    });

    // Create Path commands
    let pathD = "";
    let areaD = `M ${paddingLeft} ${height - paddingBottom} `;

    coords.forEach((c, idx) => {
      if (idx === 0) {
        pathD += `M ${c.x} ${c.y} `;
        areaD += `L ${c.x} ${c.y} `;
      } else {
        // Build smooth lines
        const prev = coords[idx - 1];
        const cpX1 = prev.x + stepX / 2;
        const cpY1 = prev.y;
        const cpX2 = c.x - stepX / 2;
        const cpY2 = c.y;
        pathD += `C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${c.x} ${c.y} `;
        areaD += `C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${c.x} ${c.y} `;
      }
    });

    areaD += `L ${coords[coords.length - 1].x} ${height - paddingBottom} Z`;

    return (
      <div className="w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
          {/* Grids */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = paddingTop + chartHeight * (1 - ratio);
            const val = Math.round(minValue + (maxValue - minValue) * ratio);
            return (
              <g key={idx} className="opacity-40">
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="currentColor"
                  strokeWidth="0.5"
                  className="text-slate-300 dark:text-slate-800"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="font-mono text-[9px] fill-slate-500"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Area under the line */}
          <path d={areaD} fill="url(#areaGradient)" className="opacity-75" />

          {/* Golden Bezier Line */}
          <path d={pathD} fill="none" stroke="url(#lineColorGradient)" strokeWidth="2.5" />

          {/* Interactive Guides and Dots */}
          {coords.map((c, idx) => {
            const isHovered = hoveredIndex === idx;
            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                {/* Vertical Cursor Tracking Bar */}
                {isHovered && (
                  <line
                    x1={c.x}
                    y1={paddingTop}
                    x2={c.x}
                    y2={height - paddingBottom}
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    className="text-slate-400 dark:text-slate-600"
                  />
                )}

                {/* Point dot representation */}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHovered ? 6 : 4}
                  className="fill-indigo-600 dark:fill-indigo-400 stroke-white dark:stroke-slate-900 transition-all duration-200"
                  strokeWidth="2"
                />

                {/* X-axis Label Text */}
                <text
                  x={c.x}
                  y={height - paddingBottom + 16}
                  textAnchor="middle"
                  className="font-sans text-[9px] fill-slate-500 font-medium"
                >
                  {c.label.length > 9 ? c.label.substring(0, 8) + ".." : c.label}
                </text>

                {/* Value Tooltip Box */}
                {isHovered && (
                  <g>
                    <rect
                      x={c.x - 25}
                      y={c.y - 24}
                      width="50"
                      height="18"
                      className="fill-slate-900 dark:fill-slate-800"
                      rx="4"
                    />
                    <text
                      x={c.x}
                      y={c.y - 12}
                      textAnchor="middle"
                      className="font-mono text-[9px] fill-white font-semibold"
                    >
                      {c.value}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          <defs>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" /> {/* Indigo 500 */}
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="lineColorGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
          </defs>
        </svg>

        {/* Informational Legend and value breakdown */}
        <div className="mt-4 flex flex-wrap justify-between items-center text-xs text-slate-500 font-mono border-t border-slate-100 dark:border-slate-800/60 pt-3">
          <span>{chart.xAxisLabel || "Timeline Metrics"}</span>
          <span className="text-indigo-500 dark:text-indigo-400 font-semibold">
            {hoveredIndex !== null ? `${data[hoveredIndex].label}: ${data[hoveredIndex].value}` : "Move cursor along indicators"}
          </span>
          <span>{chart.yAxisLabel || "Fluctuation"}</span>
        </div>
      </div>
    );
  };

  // Render Pie / Donut Chart with percentages
  const renderPieChart = () => {
    const size = 240;
    const center = size / 2;
    const radius = 75;
    const strokeWidth = 24;

    const total = values.reduce((sum, v) => sum + v, 0);

    // Calculate arc slices
    let accumulatedAngle = 0;
    const slices = data.map((item, idx) => {
      const percentage = total > 0 ? item.value / total : 0;
      const angle = percentage * 360;

      // Calculate start and end SVG coordinates
      const startAngle = accumulatedAngle;
      const endAngle = accumulatedAngle + angle;
      accumulatedAngle = endAngle;

      // Convert angles to polar radian coordinates
      const radStart = ((startAngle - 90) * Math.PI) / 180;
      const radEnd = ((endAngle - 90) * Math.PI) / 180;

      const x1 = center + radius * Math.cos(radStart);
      const y1 = center + radius * Math.sin(radStart);
      const x2 = center + radius * Math.cos(radEnd);
      const y2 = center + radius * Math.sin(radEnd);

      const largeArc = angle > 180 ? 1 : 0;

      const pathData = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;

      const colors = [
        "stroke-emerald-500",
        "stroke-indigo-500",
        "stroke-amber-500",
        "stroke-rose-500",
        "stroke-sky-500",
        "stroke-purple-500"
      ];
      const hoverColors = [
        "text-emerald-400",
        "text-indigo-400",
        "text-amber-400",
        "text-rose-400",
        "text-sky-400",
        "text-purple-400"
      ];

      return {
        ...item,
        percentage: Math.round(percentage * 100),
        pathData,
        colorClass: colors[idx % colors.length],
        hoverColorClass: hoverColors[idx % hoverColors.length]
      };
    });

    return (
      <div className="flex flex-col md:flex-row items-center justify-around gap-6 py-2">
        {/* Dynamic Interactive Arc Ring */}
        <div className="relative w-48 h-48">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full transform -rotate-90 overflow-visible">
            {slices.map((slice, idx) => {
              const isHovered = hoveredIndex === idx;
              return (
                <path
                  key={idx}
                  d={slice.pathData}
                  fill="none"
                  className={`${slice.colorClass} cursor-pointer transition-all duration-200 stroke-linecap-round ${
                    isHovered ? "stroke-[28px] opacity-100" : "opacity-85"
                  }`}
                  strokeWidth={strokeWidth}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              );
            })}
          </svg>

          {/* Text Summary Core Center */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
            {hoveredIndex !== null ? (
              <>
                <span className="text-xl font-bold font-display text-slate-800 dark:text-slate-100">
                  {slices[hoveredIndex].percentage}%
                </span>
                <span className="text-[10px] text-slate-500 font-mono font-medium max-w-[80px] text-center truncate">
                  {slices[hoveredIndex].label}
                </span>
              </>
            ) : (
              <>
                <span className="text-lg font-bold font-display text-slate-800 dark:text-slate-100">
                  {total}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                  Total Sum
                </span>
              </>
            )}
          </div>
        </div>

        {/* Dynamic Interactive Slices Legends Breakdown */}
        <div className="flex flex-col gap-2 max-w-[200px] w-full text-xs">
          {slices.map((slice, idx) => {
            const isHovered = hoveredIndex === idx;
            const markerBg = [
              "bg-emerald-500",
              "bg-indigo-500",
              "bg-amber-500",
              "bg-rose-500",
              "bg-sky-500",
              "bg-purple-500"
            ];
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className={`flex items-center justify-between p-1.5 rounded-lg cursor-pointer transition-colors ${
                  isHovered ? "bg-slate-100 dark:bg-slate-800/80" : ""
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className={`w-2.5 h-2.5 rounded-full ${markerBg[idx % markerBg.length]}`} />
                  <span className="font-sans font-medium text-slate-700 dark:text-slate-300 truncate">
                    {slice.label}
                  </span>
                </div>
                <div className="font-mono text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <span>{slice.value}</span>
                  <span className="text-[9px] opacity-70">({slice.percentage}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/50 rounded-2xl p-5 shadow-sm transition-all relative overflow-hidden">
      <div className="flex justify-between items-center mb-5">
        <h4 className="text-sm font-semibold font-display text-slate-800 dark:text-slate-100 tracking-tight">
          {chart.title || "Variable Distribution Analysis"}
        </h4>
        <div className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
          {chart.type}
        </div>
      </div>

      <div className="w-full flex justify-center">
        {chart.type === "bar" && renderBarChart()}
        {chart.type === "line" && renderLineChart()}
        {chart.type === "pie" && renderPieChart()}
      </div>
    </div>
  );
};
