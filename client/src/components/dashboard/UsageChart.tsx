import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import {
  BarChart3,
  PieChart,
  Activity,
  RefreshCw,
  Download,
  CheckCheck,
  FileSpreadsheet,
} from 'lucide-react';
import type { HistoricalUsagePoint, ServiceExpense, Tenant } from '../../types/dashboard';
import { formatUSD } from '../../data/mockData';
import { exportAnalyticsCsv, exportServiceExpensesCsv } from '../../utils/exportUtils';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface UsageChartProps {
  activeTenant: Tenant;
  historicalData: Record<string, HistoricalUsagePoint[]>;
  serviceExpenses: ServiceExpense[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

export const UsageChart: React.FC<UsageChartProps> = ({
  activeTenant,
  historicalData,
  serviceExpenses,
  isLoading = false,
  onRefresh,
}) => {
  const [timeScope, setTimeScope] = useState<'7D' | '30D' | '90D' | '6M'>('7D');
  const [metricView, setMetricView] = useState<'cost' | 'requests' | 'compute'>('cost');

  // ── Export feedback state ─────────────────────────────────────────────────
  const [trendToast, setTrendToast] = useState<'idle' | 'success' | 'empty'>('idle');
  const [expenseToast, setExpenseToast] = useState<'idle' | 'success' | 'empty'>('idle');
  const trendTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expenseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showTrendToast = useCallback((kind: 'success' | 'empty') => {
    if (trendTimerRef.current) clearTimeout(trendTimerRef.current);
    setTrendToast(kind);
    trendTimerRef.current = setTimeout(() => setTrendToast('idle'), 3000);
  }, []);

  const showExpenseToast = useCallback((kind: 'success' | 'empty') => {
    if (expenseTimerRef.current) clearTimeout(expenseTimerRef.current);
    setExpenseToast(kind);
    expenseTimerRef.current = setTimeout(() => setExpenseToast('idle'), 3000);
  }, []);

  // ── Data ─────────────────────────────────────────────────────────────────
  const points = useMemo(() => {
    return historicalData[timeScope] || historicalData['7D'] || [];
  }, [historicalData, timeScope]);

  const labels = useMemo(() => points.map((p) => p.timeLabel), [points]);

  const totalScopeSpend = useMemo(() => {
    return points.reduce((acc, p) => acc + p.cost, 0);
  }, [points]);

  const totalScopeRequests = useMemo(() => {
    return points.reduce((acc, p) => acc + p.requests, 0);
  }, [points]);

  // ── Export handlers ───────────────────────────────────────────────────────
  const handleExportTrend = useCallback(() => {
    if (points.length === 0) {
      showTrendToast('empty');
      return;
    }
    exportAnalyticsCsv(points, timeScope, activeTenant.slug);
    showTrendToast('success');
  }, [points, timeScope, activeTenant.slug, showTrendToast]);

  const handleExportExpenses = useCallback(() => {
    if (serviceExpenses.length === 0) {
      showExpenseToast('empty');
      return;
    }
    exportServiceExpensesCsv(serviceExpenses, activeTenant.slug);
    showExpenseToast('success');
  }, [serviceExpenses, activeTenant.slug, showExpenseToast]);

  // ── Chart data / options ──────────────────────────────────────────────────
  const lineChartData = useMemo(() => {
    return {
      labels,
      datasets: [
        {
          label:
            metricView === 'cost'
              ? 'Spend ($ USD)'
              : metricView === 'requests'
              ? 'API Invocations (k Req)'
              : 'Compute Hours (vCPU-hrs)',
          data: points.map((p) =>
            metricView === 'cost'
              ? p.cost
              : metricView === 'requests'
              ? p.requests
              : p.computeHours
          ),
          borderColor:
            metricView === 'cost'
              ? '#2563EB'
              : metricView === 'requests'
              ? '#0D9488'
              : '#6366F1',
          backgroundColor:
            metricView === 'cost'
              ? 'rgba(37, 99, 235, 0.08)'
              : metricView === 'requests'
              ? 'rgba(13, 148, 136, 0.08)'
              : 'rgba(99, 102, 241, 0.08)',
          tension: 0.35,
          fill: true,
          pointBackgroundColor: '#FFFFFF',
          pointBorderColor:
            metricView === 'cost'
              ? '#2563EB'
              : metricView === 'requests'
              ? '#0D9488'
              : '#6366F1',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    };
  }, [labels, points, metricView]);

  const lineChartOptions: ChartOptions<'line'> = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: {
          boxWidth: 10,
          usePointStyle: true,
          color: '#475569',
          font: { size: 11, weight: 'bold' },
        },
      },
      tooltip: {
        backgroundColor: '#FFFFFF',
        titleColor: '#0F172A',
        bodyColor: '#475569',
        borderColor: '#E2E8F0',
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        callbacks: {
          label: (context) => {
            const val = context.parsed.y ?? 0;
            if (metricView === 'cost') return ` Spend: $${val.toLocaleString()}`;
            if (metricView === 'requests') return ` Volume: ${val}k invocations`;
            return ` Compute: ${val} vCPU-hrs`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { color: '#F1F5F9' },
        ticks: { color: '#64748B', font: { size: 11 } },
        title: {
          display: true,
          text: `Time Period (${timeScope})`,
          color: '#64748B',
          font: { size: 11, weight: 'bold' },
        },
      },
      y: {
        grid: { color: '#F1F5F9' },
        title: {
          display: true,
          text:
            metricView === 'cost'
              ? 'Expenditure (USD)'
              : metricView === 'requests'
              ? 'API Requests (k)'
              : 'Compute (vCPU-hrs)',
          color: '#64748B',
          font: { size: 11, weight: 'bold' },
        },
        ticks: {
          color: '#64748B',
          font: { size: 11 },
          callback: (value) => {
            if (metricView === 'cost') return `$${value}`;
            return value;
          },
        },
      },
    },
  }), [metricView, timeScope]);

  const doughnutData = useMemo(() => ({
    labels: serviceExpenses.map((s) => s.service),
    datasets: [
      {
        data: serviceExpenses.map((s) => s.amount),
        backgroundColor: serviceExpenses.map((s) => s.color),
        borderColor: '#FFFFFF',
        borderWidth: 3,
        hoverOffset: 4,
      },
    ],
  }), [serviceExpenses]);

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#FFFFFF',
        titleColor: '#0F172A',
        bodyColor: '#475569',
        borderColor: '#E2E8F0',
        borderWidth: 1,
        padding: 10,
        callbacks: {
          label: (ctx) => ` $${ctx.parsed.toLocaleString()} (${ctx.label})`,
        },
      },
    },
    cutout: '72%',
  }), []);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Week 3 notice banner */}
      <div className="bg-amber-50/70 border border-amber-200/90 rounded-xl px-4 py-2.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <span>
            <strong>Week 3 Data Visualization (Demo Fallback):</strong> Chart.js renders simulated historical expenditure and service breakdown metrics until a backend analytics endpoint is available.
          </span>
        </div>
        <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full shrink-0">
          Demo Telemetry
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* ── Historical Trend Line Chart (8 cols) ── */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          {/* Chart Header */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <BarChart3 size={18} className="text-blue-600" />
                  Historical Usage &amp; Cost Metrics
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Resource consumption and billing expenditure trends for {activeTenant.name}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Metric Type Toggle */}
              <div className="flex items-center bg-slate-50 p-1 rounded-xl border border-slate-200/80 text-xs font-semibold">
                <button
                  onClick={() => setMetricView('cost')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    metricView === 'cost'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Spending ($)
                </button>
                <button
                  onClick={() => setMetricView('requests')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    metricView === 'requests'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Invocations
                </button>
                <button
                  onClick={() => setMetricView('compute')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    metricView === 'compute'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  vCPU
                </button>
              </div>

              {/* Time Scope Toggle */}
              <div className="flex items-center bg-slate-50 p-1 rounded-xl border border-slate-200/80 text-xs font-semibold">
                {(['7D', '30D', '90D', '6M'] as const).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => setTimeScope(sc)}
                    className={`px-2.5 py-1 rounded-lg uppercase transition-all cursor-pointer ${
                      timeScope === sc
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>

              {/* Export trend CSV button */}
              <button
                onClick={handleExportTrend}
                disabled={isLoading}
                title={
                  points.length === 0
                    ? 'No trend data to export'
                    : `Export ${timeScope} trend data to CSV`
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold shadow-xs cursor-pointer transition-all duration-200 ${
                  trendToast === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : trendToast === 'empty'
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                } disabled:opacity-40`}
              >
                {trendToast === 'success' ? (
                  <CheckCheck size={13} className="text-emerald-600" />
                ) : (
                  <Download size={13} />
                )}
                <span className="hidden sm:inline">
                  {trendToast === 'success' ? 'Exported!' : trendToast === 'empty' ? 'No Data' : 'CSV'}
                </span>
              </button>

              {onRefresh && (
                <button
                  onClick={onRefresh}
                  disabled={isLoading}
                  title="Refresh Telemetry"
                  className="p-1.5 rounded-xl border border-slate-200/80 hover:bg-slate-50 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw size={14} className={isLoading ? 'animate-spin text-blue-600' : ''} />
                </button>
              )}
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="relative h-[280px] w-full pt-4">
            {isLoading ? (
              <div className="h-full flex items-center justify-center flex-col gap-2 text-slate-400">
                <RefreshCw size={24} className="animate-spin text-blue-600" />
                <span className="text-xs">Aggregating time-series metrics...</span>
              </div>
            ) : points.length === 0 ? (
              <div className="h-full flex items-center justify-center flex-col gap-2 text-slate-400">
                <Activity size={24} className="text-slate-300" />
                <span className="text-xs">No telemetry recorded for this time scope</span>
              </div>
            ) : (
              <Line data={lineChartData} options={lineChartOptions} />
            )}
          </div>

          {/* Chart Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
              Interval: {timeScope} scope &bull; {totalScopeRequests.toLocaleString()} aggregate requests
            </span>
            <span className="font-medium text-slate-700">
              Scope Total: {formatUSD(totalScopeSpend)}
            </span>
          </div>
        </div>

        {/* ── Expenditures Doughnut (4 cols) ── */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <PieChart size={17} className="text-blue-600" />
                Expenditures by Service
              </h3>
              {/* Export service expenses CSV button */}
              <button
                onClick={handleExportExpenses}
                title={
                  serviceExpenses.length === 0
                    ? 'No expense data to export'
                    : 'Export service breakdown to CSV'
                }
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all duration-200 ${
                  expenseToast === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : expenseToast === 'empty'
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-white'
                }`}
              >
                {expenseToast === 'success' ? (
                  <CheckCheck size={12} />
                ) : (
                  <FileSpreadsheet size={12} className="text-emerald-600" />
                )}
                <span>
                  {expenseToast === 'success'
                    ? 'Exported!'
                    : expenseToast === 'empty'
                    ? 'No Data'
                    : 'Export'}
                </span>
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution across cloud infrastructure
            </p>
          </div>

          {/* Doughnut Chart */}
          <div className="relative h-[190px] my-3 flex items-center justify-center">
            {serviceExpenses.length === 0 ? (
              <div className="text-center text-xs text-slate-400">
                No service expense data available
              </div>
            ) : (
              <>
                <Doughnut data={doughnutData} options={doughnutOptions} />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                  <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">
                    Total Spend
                  </span>
                  <span className="text-base font-bold text-slate-900">
                    {formatUSD(activeTenant.currentSpend, false)}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Service items list */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            {serviceExpenses.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between text-xs py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="text-slate-700 font-medium truncate">{s.service}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-slate-600">
                  <span className="font-semibold text-slate-900">{formatUSD(s.amount, false)}</span>
                  <span className="text-slate-400 text-[11px]">({s.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
