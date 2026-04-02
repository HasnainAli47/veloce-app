"use client";
import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend,
} from "recharts";
import { STATUS_LABELS } from "@/lib/utils";

interface Analytics {
  statusCounts: Record<string, number>;
  categoryBreakdown: { category: string; count: number; avgComplexity: number }[];
  conversionRate: number;
  total: number;
  won: number;
  activePipeline: number;
  complexityTrend: { date: string; score: number; category: string }[];
}

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-gray-400 text-sm animate-pulse p-8">Loading analytics...</div>;
  if (!data) return null;

  const statusChartData = Object.entries(data.statusCounts).map(([status, count]) => ({
    name: STATUS_LABELS[status] ?? status,
    count,
  }));

  const categoryChartData = data.categoryBreakdown.map((c) => ({
    name: c.category.replace("_", " "),
    count: c.count,
    complexity: c.avgComplexity,
  }));

  const trendData = data.complexityTrend.reduce((acc: Record<string, any>, item) => {
    if (!acc[item.date]) acc[item.date] = { date: item.date, avgScore: 0, count: 0 };
    acc[item.date].avgScore =
      (acc[item.date].avgScore * acc[item.date].count + item.score) /
      (acc[item.date].count + 1);
    acc[item.date].count++;
    return acc;
  }, {});

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-0.5">Pipeline overview and trends</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-3xl font-bold text-gray-900">{data.total}</p>
          <p className="text-sm text-gray-500 mt-1">Total Briefs</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-3xl font-bold text-green-600">{data.conversionRate}%</p>
          <p className="text-sm text-gray-500 mt-1">Conversion Rate</p>
          <p className="text-xs text-gray-400">{data.won} won / {data.total} total</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-3xl font-bold text-indigo-600">
            ${(data.activePipeline / 1000).toFixed(0)}k
          </p>
          <p className="text-sm text-gray-500 mt-1">Active Pipeline</p>
          <p className="text-xs text-gray-400">Estimated value</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-3xl font-bold text-purple-600">
            {data.categoryBreakdown[0]?.category.replace("_", " ") ?? "N/A"}
          </p>
          <p className="text-sm text-gray-500 mt-1">Top Category</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Briefs by stage */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h3 className="font-semibold text-gray-700 mb-4">Briefs by Stage</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={statusChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Category breakdown */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h3 className="font-semibold text-gray-700 mb-4">Projects by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={categoryChartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={80} />
              <Tooltip />
              <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Complexity trend */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 lg:col-span-2">
          <h3 className="font-semibold text-gray-700 mb-4">
            Average Complexity Score Over Time
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={Object.values(trendData)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="avgScore"
                stroke="#6366f1"
                strokeWidth={2}
                dot={false}
                name="Avg Complexity"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
