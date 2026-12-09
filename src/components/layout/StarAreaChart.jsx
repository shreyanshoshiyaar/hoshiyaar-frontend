import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// The 7-day star chart on the More page. Kept in its own file and loaded lazily, so the chart library (recharts)
// is only downloaded when this chart is shown, not with the dashboard.
export default function StarAreaChart({ data, tooltip, gradientId, topOpacity = 0.3, strokeWidth = 4, tickWeight = 800, dy = 10 }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3B82F6" stopOpacity={topOpacity} />
            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: tickWeight, fill: '#94A3B8' }} dy={dy} />
        <YAxis hide />
        <Tooltip content={tooltip} />
        <Area type="monotone" dataKey="stars" stroke="#3B82F6" strokeWidth={strokeWidth} fillOpacity={1} fill={`url(#${gradientId})`} animationDuration={1500} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
