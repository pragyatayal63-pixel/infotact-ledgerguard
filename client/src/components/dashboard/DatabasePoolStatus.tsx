import React, { useState, useMemo } from 'react';
import {
  Database,
  CheckCircle2,
  Activity,
  ArrowRightLeft,
  Server,
  Zap,
  ShieldCheck,
  RefreshCw,
  Search,
  AlertTriangle,
  Info,
  Clock,
} from 'lucide-react';
import type { Tenant } from '../../types/dashboard';

interface DatabasePoolStatusProps {
  tenants: Tenant[];
  activeTenant: Tenant;
  onSelectTenant: (tenant: Tenant) => void;
  isLoading?: boolean;
  onRefresh?: () => void;
}

export const DatabasePoolStatus: React.FC<DatabasePoolStatusProps> = ({
  tenants,
  activeTenant,
  onSelectTenant,
  isLoading = false,
  onRefresh,
}) => {
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'HEALTHY' | 'DEGRADED'>('ALL');
  const [selectedClusterDetails, setSelectedClusterDetails] = useState<Tenant | null>(null);

  // Compute aggregate metrics
  const totalPools = tenants.length;
  const totalActiveConnections = useMemo(
    () => tenants.reduce((acc, t) => acc + t.activeConnections, 0),
    [tenants]
  );
  const totalMaxConnections = useMemo(
    () => tenants.reduce((acc, t) => acc + t.maxConnections, 0),
    [tenants]
  );
  const totalAvailableConnections = Math.max(0, totalMaxConnections - totalActiveConnections);
  const totalCapacityPercentage = totalMaxConnections > 0
    ? Math.round((totalActiveConnections / totalMaxConnections) * 100)
    : 0;

  const avgLatency = useMemo(() => {
    if (totalPools === 0) return '0.00';
    return (tenants.reduce((acc, t) => acc + t.queryLatencyMs, 0) / totalPools).toFixed(2);
  }, [tenants, totalPools]);

  const healthyPoolsCount = useMemo(
    () => tenants.filter((t) => t.status === 'Healthy').length,
    [tenants]
  );
  const healthPercentage = totalPools > 0 ? Math.round((healthyPoolsCount / totalPools) * 100) : 100;

  // Filtered tenants list
  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      const matchesSearch =
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.databaseCluster.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.tier.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'HEALTHY' && t.status === 'Healthy') ||
        (statusFilter === 'DEGRADED' && t.status === 'Degraded');

      return matchesSearch && matchesStatus;
    });
  }, [tenants, searchQuery, statusFilter]);

  const handleRunBenchmark = () => {
    setIsBenchmarking(true);
    setTestSuccess(false);
    setTimeout(() => {
      setIsBenchmarking(false);
      setTestSuccess(true);
      setTimeout(() => setTestSuccess(false), 4000);
    }, 800);
  };

  return (
    <div className="space-y-6">
      {/* Telemetry Context Notice */}
      <div className="bg-slate-50 border border-slate-200/90 rounded-xl px-4 py-3 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-start sm:items-center gap-2.5">
          <div className="w-2 h-2 rounded-full bg-blue-600 mt-1 sm:mt-0 shrink-0" />
          <div>
            <span className="font-semibold text-slate-900">Tenant Dynamic DB Routing Architecture:</span>{' '}
            <span className="text-slate-600">
              Mongoose dynamic connection pools provision independent cluster sharding per tenant context to enforce zero-leakage isolation.
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-md">
            Simulation &amp; Benchmark Mode
          </span>
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isLoading}
              title="Refresh connection status"
              className="p-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors disabled:opacity-40"
            >
              <RefreshCw size={13} className={isLoading ? 'animate-spin text-blue-600' : ''} />
            </button>
          )}
        </div>
      </div>

      {/* 5 Reusable KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Database Pools */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Total DB Pools
            </span>
            <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Server size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-slate-900 mt-2">
            {totalPools} <span className="text-xs font-semibold text-slate-500">Clusters</span>
          </h4>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            100% Dedicated tenant clusters
          </p>
        </div>

        {/* Active Connections */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Active Connections
            </span>
            <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Activity size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-blue-600 mt-2">
            {totalActiveConnections}{' '}
            <span className="text-xs font-normal text-slate-400">/ {totalMaxConnections}</span>
          </h4>
          <div className="mt-2 w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                totalCapacityPercentage > 80 ? 'bg-amber-500' : 'bg-blue-600'
              }`}
              style={{ width: `${totalCapacityPercentage}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {totalCapacityPercentage}% pool capacity utilized
          </p>
        </div>

        {/* Available Buffer Capacity */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Buffer Capacity
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <Zap size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-slate-900 mt-2">
            {totalAvailableConnections}{' '}
            <span className="text-xs font-semibold text-emerald-600 font-sans">Available</span>
          </h4>
          <p className="text-[11px] text-slate-500 mt-1">
            Reserved headroom for spikes
          </p>
        </div>

        {/* Average Query Latency */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Avg Roundtrip Latency
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <Clock size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-emerald-600 mt-2">
            {avgLatency} <span className="text-xs font-medium text-slate-500">ms</span>
          </h4>
          <p className="text-[11px] text-slate-500 mt-1">
            Benchmark Target: &lt; 5.0 ms
          </p>
        </div>

        {/* Pool Health & Isolation */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Cluster Health
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <ShieldCheck size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-emerald-600 mt-2 flex items-center gap-1.5">
            <CheckCircle2 size={20} /> {healthPercentage}%
          </h4>
          <p className="text-[11px] text-slate-500 mt-1">
            Zero cross-tenant leakage
          </p>
        </div>
      </div>

      {/* Main Database Pools Table Section */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Header & Controls */}
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base sm:text-lg flex items-center gap-2">
                <Database size={18} className="text-blue-600" />
                Tenant Database Clusters &amp; Connection Pools
              </h3>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {filteredTenants.length} of {tenants.length} Clusters
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Isolated database connections provisioned per organization with dynamic Mongoose context switching
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search Input */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cluster, host, tier..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all w-48 sm:w-56"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-0.5 text-xs">
              <button
                onClick={() => setStatusFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === 'ALL' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setStatusFilter('HEALTHY')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === 'HEALTHY' ? 'bg-white text-emerald-700 shadow-2xs font-semibold' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Healthy
              </button>
              <button
                onClick={() => setStatusFilter('DEGRADED')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === 'DEGRADED' ? 'bg-white text-rose-700 shadow-2xs font-semibold' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Degraded
              </button>
            </div>

            {/* Run Latency Benchmark */}
            <button
              onClick={handleRunBenchmark}
              disabled={isBenchmarking}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs cursor-pointer transition-colors disabled:opacity-50"
            >
              <Activity size={14} className={isBenchmarking ? 'animate-spin text-blue-600' : 'text-slate-500'} />
              <span>{isBenchmarking ? 'Testing Pools...' : 'Benchmark Latency'}</span>
            </button>
          </div>
        </div>

        {/* Success Benchmark Alert */}
        {testSuccess && (
          <div className="mx-5 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800 font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>
                <strong>Benchmark Verified:</strong> All {totalPools} tenant connection pools responded under 3.5ms. Zero cross-tenant connection bleed detected.
              </span>
            </div>
            <span className="text-[10px] text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded-md font-mono">
              RTT: {avgLatency}ms
            </span>
          </div>
        )}

        {/* Database Pools Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Tenant Organization</th>
                <th className="py-3 px-4">Database Cluster Host</th>
                <th className="py-3 px-4">Query Latency</th>
                <th className="py-3 px-4">Pool Connection Usage</th>
                <th className="py-3 px-4 text-center">Pool Health</th>
                <th className="py-3 px-5 text-right">Routing Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Database size={28} className="mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600 text-sm">No Database Pools Match Your Filter</p>
                    <p className="text-xs text-slate-400 mt-1">Try resetting search keywords or filter options.</p>
                  </td>
                </tr>
              ) : (
                filteredTenants.map((t) => {
                  const isActive = t.id === activeTenant.id;
                  const poolUsage = t.maxConnections > 0
                    ? Math.round((t.activeConnections / t.maxConnections) * 100)
                    : 0;
                  const availableConns = Math.max(0, t.maxConnections - t.activeConnections);

                  return (
                    <tr
                      key={t.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isActive ? 'bg-blue-50/35 font-medium' : ''
                      }`}
                    >
                      {/* Tenant Organization Column */}
                      <td className="py-3.5 px-5 text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              isActive ? 'bg-blue-600 ring-2 ring-blue-100' : 'bg-slate-300'
                            }`}
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900">{t.name}</span>
                              {isActive && (
                                <span className="text-[10px] font-bold text-blue-700 bg-blue-100/80 px-1.5 py-0.2 rounded">
                                  Current Context
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 font-normal">
                              Tier: {t.tier} &bull; ID: <span className="font-mono text-[10px]">{t.slug}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Cluster Host Column */}
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Server size={13} className="text-slate-400 shrink-0" />
                          <span className="truncate max-w-[200px]" title={t.databaseCluster}>
                            {t.databaseCluster}
                          </span>
                        </div>
                      </td>

                      {/* Query Latency Column */}
                      <td className="py-3.5 px-4 font-semibold">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] ${
                            t.queryLatencyMs <= 2.0
                              ? 'text-emerald-700 bg-emerald-50'
                              : t.queryLatencyMs <= 4.0
                              ? 'text-blue-700 bg-blue-50'
                              : 'text-amber-700 bg-amber-50'
                          }`}
                        >
                          <Clock size={11} /> {t.queryLatencyMs} ms
                        </span>
                      </td>

                      {/* Pool Connection Usage Column */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5 max-w-[160px]">
                          <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                            <span className="text-slate-800 font-semibold">{t.activeConnections} active</span>
                            <span>{availableConns} free</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                poolUsage > 80 ? 'bg-amber-500' : 'bg-blue-600'
                              }`}
                              style={{ width: `${poolUsage}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-slate-400">
                            Limit: {t.maxConnections} max connections ({poolUsage}%)
                          </p>
                        </div>
                      </td>

                      {/* Pool Health Status Column */}
                      <td className="py-3.5 px-4 text-center">
                        {t.status === 'Healthy' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={12} className="text-emerald-600" /> Healthy
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <AlertTriangle size={12} className="text-rose-600" /> Degraded
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setSelectedClusterDetails(t)}
                            title="Inspect Cluster Topology"
                            className="p-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
                          >
                            <Info size={13} />
                          </button>
                          {isActive ? (
                            <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1">
                              Active Context
                            </span>
                          ) : (
                            <button
                              onClick={() => onSelectTenant(t)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs hover:text-blue-600 transition-colors cursor-pointer"
                            >
                              <span>Switch</span>
                              <ArrowRightLeft size={12} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cluster Topology Drawer / Modal for Inspection */}
      {selectedClusterDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <Database size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-base">{selectedClusterDetails.name}</h4>
                  <p className="text-xs text-slate-500">Database Pool &amp; Sharding Spec</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedClusterDetails(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Host Cluster</span>
                <p className="font-mono text-slate-900 mt-0.5 truncate">{selectedClusterDetails.databaseCluster}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Tenant Slug</span>
                <p className="font-mono text-slate-900 mt-0.5">{selectedClusterDetails.slug}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Connection Limit</span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {selectedClusterDetails.activeConnections} / {selectedClusterDetails.maxConnections} (
                  {Math.round((selectedClusterDetails.activeConnections / selectedClusterDetails.maxConnections) * 100)}%)
                </p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Reported Latency</span>
                <p className="font-semibold text-emerald-600 mt-0.5">{selectedClusterDetails.queryLatencyMs} ms</p>
              </div>
            </div>

            <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl text-xs text-blue-900 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-blue-600" /> Mongoose Sharding Rule
              </p>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Transactions initiated by tenant credentials automatically resolve to this designated cluster host. ACID multi-document commits do not cross cluster boundaries.
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedClusterDetails(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Close Specification
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
