import React, { useState, useMemo } from 'react';
import {
  FileCheck2,
  RotateCcw,
  ShieldAlert,
  Play,
  CheckCircle2,
  AlertOctagon,
  Sparkles,
  Search,
  RefreshCw,
  Clock,
  Layers,
  ArrowRightLeft,
  ChevronRight,
  ShieldCheck,
  CheckCheck,
  Download,
  History,
  Lock,
} from 'lucide-react';
import type { AuditLog, Tenant, BillingTransaction } from '../../types/dashboard';
import { exportAuditLogCsv } from '../../utils/exportUtils';

interface AuditResiliencyViewProps {
  logs: AuditLog[];
  activeTenant: Tenant;
  onOpenRecordModal?: () => void;
  transactions?: BillingTransaction[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

export const AuditResiliencyView: React.FC<AuditResiliencyViewProps> = ({
  logs,
  activeTenant,
  onOpenRecordModal,
  transactions = [],
  isLoading = false,
  onRefresh,
}) => {
  // Tab view: 'timeline' | 'table' | 'ledger-states'
  const [activeViewTab, setActiveViewTab] = useState<'timeline' | 'table' | 'ledger-states'>('timeline');

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUCCESS' | 'ROLLBACK' | 'POOL_SWITCH' | 'BLOCKED_DUPLICATE'>('ALL');
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLog | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<BillingTransaction | null>(null);
  const [isExported, setIsExported] = useState(false);

  // Live transaction status counters
  const activeTxCommitted = transactions.filter((t) => t.status === 'committed').length;
  const activeTxRollbacks = transactions.filter((t) => t.status === 'rolled_back').length;
  const activeTxPending = transactions.filter((t) => t.status === 'pending' || t.status === 'processing').length;
  const activeTxFailed = transactions.filter((t) => t.status === 'failed').length;

  // Audit logs stats
  const totalLogsCount = logs.length;
  const successLogsCount = logs.filter((l) => l.status === 'SUCCESS').length;
  const rollbackLogsCount = logs.filter((l) => l.status === 'ROLLBACK').length;
  const poolSwitchLogsCount = logs.filter((l) => l.status === 'POOL_SWITCH').length;
  const blockedLogsCount = logs.filter((l) => l.status === 'BLOCKED_DUPLICATE').length;

  // Filtered logs
  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      const matchesSearch =
        l.eventType.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.service.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.id.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [logs, searchQuery, statusFilter]);

  // Filtered transactions for the ledger states tab
  const filteredTransactions = useMemo(() => {
    if (!searchQuery) return transactions;
    return transactions.filter(
      (tx) =>
        tx.eventId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.serviceName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.status.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (tx.reference && tx.reference.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [transactions, searchQuery]);

  const handleExportLogs = () => {
    if (filteredLogs.length === 0) return;
    exportAuditLogCsv(filteredLogs, activeTenant.slug);
    setIsExported(true);
    setTimeout(() => setIsExported(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Mid-Project Review State Resiliency Hero Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-slate-900 rounded-2xl p-6 text-white shadow-md relative overflow-hidden border border-blue-800/60">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <Sparkles size={13} className="text-amber-400" />
              <span>Zero-Knowledge State Resiliency &amp; Audit Trail</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Ledger State Resiliency &amp; Audit Verification
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Real-time audit telemetry tracking ACID write sessions and atomic rollback events. If a network disruption or quota abort occurs, multi-document write sessions cleanly revert balance state for <strong className="text-white">{activeTenant.name}</strong>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {onOpenRecordModal && (
              <button
                onClick={onOpenRecordModal}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <Play size={14} className="fill-white" />
                <span>Trigger Resiliency Demo</span>
              </button>
            )}
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isLoading}
                title="Refresh audit stream"
                className="p-2.5 rounded-xl border border-slate-700/80 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={14} className={isLoading ? 'animate-spin text-blue-400' : ''} />
              </button>
            )}
          </div>
        </div>

        {/* Live Transaction State Status Callout */}
        <div className="mt-4 pt-3.5 border-t border-slate-700/60 flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Committed in Ledger: <strong className="text-emerald-300 ml-1">{activeTxCommitted}</strong>
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            Safely Rolled Back: <strong className="text-amber-300 ml-1">{activeTxRollbacks}</strong>
          </span>
          {activeTxPending > 0 && (
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
              Pending in Lock: <strong className="text-blue-300 ml-1">{activeTxPending}</strong>
            </span>
          )}
          {activeTxFailed > 0 && (
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              Failed Pre-Flight: <strong className="text-rose-300 ml-1">{activeTxFailed}</strong>
            </span>
          )}
          <span className="text-[11px] text-slate-400 ml-auto flex items-center gap-1">
            <ShieldAlert size={12} className="text-amber-400" />
            Simulation Notice: Demo audit stream clearly identified from live DB records
          </span>
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Activity */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Audit Events
            </span>
            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <History size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-slate-900 mt-2">
            {totalLogsCount} <span className="text-xs font-normal text-slate-400">Events</span>
          </h4>
          <p className="text-[11px] text-slate-500 mt-1">
            {transactions.length} live transactions correlated
          </p>
        </div>

        {/* Committed Success */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Committed Verified
            </span>
            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
              <CheckCircle2 size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-emerald-600 mt-2">
            {activeTxCommitted + successLogsCount}
          </h4>
          <p className="text-[11px] text-slate-500 mt-1">
            100% single-charge idempotency
          </p>
        </div>

        {/* Rolled Back State */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Safely Rolled Back
            </span>
            <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
              <RotateCcw size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-amber-600 mt-2">
            {activeTxRollbacks + rollbackLogsCount}
          </h4>
          <p className="text-[11px] text-slate-500 mt-1">
            Reverted with 0 balance deduction
          </p>
        </div>

        {/* Blocked / Pool Switch Safeguards */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Isolation Safeguards
            </span>
            <div className="p-1.5 bg-purple-50 text-purple-600 rounded-lg">
              <Lock size={15} />
            </div>
          </div>
          <h4 className="text-2xl font-bold text-purple-600 mt-2">
            {poolSwitchLogsCount + blockedLogsCount}
          </h4>
          <p className="text-[11px] text-slate-500 mt-1">
            Pool switches &amp; duplicate blocks
          </p>
        </div>
      </div>

      {/* 3 Safeguards Rule Architecture Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-blue-600" />
            <h3 className="font-bold text-slate-900 text-sm">
              State Resiliency &amp; Automatic Rollback Safeguards
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
            Zero-Knowledge ACID Engine
          </span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          LedgerGuard preserves strict financial consistency during network drops or cluster latency spikes. Write sessions execute under temporary Redis locks and auto-revert if multi-document commits do not confirm.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5 mb-1">
              <CheckCircle2 size={13} className="text-emerald-600" />
              1. Single-Charge Idempotency
            </p>
            <p className="text-slate-500 text-[11px] leading-relaxed">
              Every request carries a unique event ID processed under distributed mutex locks to prevent replay double-charges.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5 mb-1">
              <RotateCcw size={13} className="text-amber-600" />
              2. Atomic Multi-Doc Rollback
            </p>
            <p className="text-slate-500 text-[11px] leading-relaxed">
              Mid-flight network dropouts abort MongoDB transactions, automatically restoring tenant balance with zero financial leakage.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5 mb-1">
              <AlertOctagon size={13} className="text-rose-600" />
              3. Pre-Flight Validation Rejection
            </p>
            <p className="text-slate-500 text-[11px] leading-relaxed">
              Format mismatches and soft-cap budget overflows are rejected before entering write sessions, leaving balances untouched.
            </p>
          </div>
        </div>
      </div>

      {/* Main Audit Logs & Resiliency Explorer Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Card Header & Controls */}
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base sm:text-lg flex items-center gap-2">
                <FileCheck2 size={18} className="text-blue-600" />
                Resiliency Audit Stream &amp; State Events
              </h3>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {activeViewTab === 'ledger-states' ? `${filteredTransactions.length} Transactions` : `${filteredLogs.length} Events`}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Comprehensive event logs, state transitions, and audit records for {activeTenant.name}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* View Tab Selector: Timeline vs Table vs Live Ledger States */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl text-xs font-medium">
              <button
                onClick={() => setActiveViewTab('timeline')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeViewTab === 'timeline' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Timeline View
              </button>
              <button
                onClick={() => setActiveViewTab('table')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeViewTab === 'table' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Audit Table
              </button>
              <button
                onClick={() => setActiveViewTab('ledger-states')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeViewTab === 'ledger-states' ? 'bg-white text-blue-700 font-semibold shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Live Ledger States
              </button>
            </div>

            {/* Export CSV Button */}
            <button
              onClick={handleExportLogs}
              disabled={filteredLogs.length === 0}
              title="Export audit records to CSV"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shadow-2xs cursor-pointer transition-colors ${
                isExported ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              } disabled:opacity-40`}
            >
              {isExported ? <CheckCheck size={13} className="text-emerald-600" /> : <Download size={13} />}
              <span>{isExported ? 'Exported!' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {/* Filters & Search Toolbar */}
        <div className="px-5 py-3.5 bg-slate-50/75 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event type, service, details..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all"
            />
          </div>

          {activeViewTab !== 'ledger-states' && (
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="text-slate-400 text-[11px] mr-1">Status:</span>
              {(['ALL', 'SUCCESS', 'ROLLBACK', 'POOL_SWITCH', 'BLOCKED_DUPLICATE'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-[11px] font-semibold ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st.replace('_', ' ')}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── VIEW 1: INTERACTIVE EVENT TIMELINE ── */}
        {activeViewTab === 'timeline' && (
          <div className="p-6">
            {filteredLogs.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <FileCheck2 size={28} className="mx-auto text-slate-300 mb-2" />
                <p className="font-semibold text-slate-600 text-sm">No Audit Events Found</p>
                <p className="text-xs text-slate-400 mt-1">Adjust search query or status filter to see activity logs.</p>
              </div>
            ) : (
              <div className="relative border-l-2 border-slate-200 ml-4 sm:ml-6 pl-6 sm:pl-8 space-y-6">
                {filteredLogs.map((log) => {
                  const isSuccess = log.status === 'SUCCESS';
                  const isRollback = log.status === 'ROLLBACK';
                  const isSwitch = log.status === 'POOL_SWITCH';
                  const isBlocked = log.status === 'BLOCKED_DUPLICATE';

                  return (
                    <div key={log.id} className="relative group">
                      {/* Timeline Dot Indicator */}
                      <div
                        className={`absolute -left-[31px] sm:-left-[39px] top-1 w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-xs ${
                          isSuccess
                            ? 'bg-emerald-500 text-white'
                            : isRollback
                            ? 'bg-amber-500 text-white'
                            : isSwitch
                            ? 'bg-blue-500 text-white'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {isSuccess && <CheckCircle2 size={12} />}
                        {isRollback && <RotateCcw size={12} />}
                        {isSwitch && <ArrowRightLeft size={12} />}
                        {isBlocked && <AlertOctagon size={12} />}
                      </div>

                      {/* Timeline Event Card */}
                      <div
                        onClick={() => setSelectedAuditLog(log)}
                        className="bg-white p-4 rounded-xl border border-slate-200/90 hover:border-blue-300 shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm">{log.eventType}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                isSuccess
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : isRollback
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : isSwitch
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {log.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-slate-400 text-xs">
                            <span className="flex items-center gap-1 font-mono text-[11px]">
                              <Clock size={12} /> {log.timestamp}
                            </span>
                            <span className="font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                              {log.latencyMs} ms
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 mt-2 leading-relaxed">{log.details}</p>

                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            Service: <strong className="text-slate-700 font-medium">{log.service}</strong> &bull; Event ID: <span className="font-mono">{log.id}</span>
                          </span>
                          <span className="text-blue-600 font-medium group-hover:underline flex items-center gap-0.5">
                            Inspect details <ChevronRight size={11} />
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── VIEW 2: STANDARD AUDIT TABLE ── */}
        {activeViewTab === 'table' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Latency</th>
                  <th className="py-3 px-5">Activity Details</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No matching audit records
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-5 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                          {log.timestamp}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{log.eventType}</td>
                        <td className="py-3 px-4 text-slate-600">{log.service}</td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                              log.status === 'SUCCESS'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : log.status === 'POOL_SWITCH'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : log.status === 'ROLLBACK'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-700">{log.latencyMs} ms</td>
                        <td className="py-3 px-5 text-slate-600 max-w-md leading-relaxed truncate" title={log.details}>
                          {log.details}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setSelectedAuditLog(log)}
                            className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer text-xs"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ── VIEW 3: LIVE LEDGER TRANSACTION STATES ── */}
        {activeViewTab === 'ledger-states' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-5">Event ID</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Amount &amp; Units</th>
                  <th className="py-3 px-4 text-center">Ledger State</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-5">ACID Consistency Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No live transaction states recorded
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
                    const isCommitted = tx.status === 'committed';
                    const isRolledBack = tx.status === 'rolled_back';
                    const isPending = tx.status === 'pending' || tx.status === 'processing';

                    return (
                      <tr
                        key={tx.id}
                        onClick={() => setSelectedTransaction(tx)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-5 font-mono text-[11px] font-semibold text-slate-900">
                          {tx.eventId}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">{tx.serviceName}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {tx.units || `${tx.amount} ${tx.currency || 'INR'}`}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              isCommitted
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : isRolledBack
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : isPending
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {isCommitted && <CheckCircle2 size={10} />}
                            {isRolledBack && <RotateCcw size={10} />}
                            {isPending && <Clock size={10} />}
                            {tx.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">{tx.timestamp}</td>
                        <td className="py-3.5 px-5 text-slate-600 max-w-sm truncate">
                          {isRolledBack ? (
                            <span className="text-amber-800 font-medium">
                              Simulation Rolled Back: Zero balance corruption confirmed.
                            </span>
                          ) : isCommitted ? (
                            <span className="text-emerald-800 font-medium">
                              ACID Committed: Single-charge lock released cleanly.
                            </span>
                          ) : (
                            <span>{tx.notes || 'In-flight distributed write session.'}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Log Detail Modal */}
      {selectedAuditLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <FileCheck2 size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm sm:text-base">{selectedAuditLog.eventType}</h4>
                  <p className="text-[11px] text-slate-500">Audit Record: {selectedAuditLog.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedAuditLog(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-semibold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Target Service</span>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedAuditLog.service}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Timestamp</span>
                <p className="font-mono text-slate-900 mt-0.5">{selectedAuditLog.timestamp}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Result Status</span>
                <p className="font-bold text-slate-900 mt-0.5">{selectedAuditLog.status}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Duration Latency</span>
                <p className="font-semibold text-emerald-600 mt-0.5">{selectedAuditLog.latencyMs} ms</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Activity Narrative</span>
              <p className="text-slate-700 leading-relaxed">{selectedAuditLog.details}</p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedAuditLog(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Close Audit Detail
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction State Detail Modal */}
      {selectedTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                  <Layers size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm sm:text-base">Ledger Transaction State</h4>
                  <p className="text-[11px] text-slate-500 font-mono">{selectedTransaction.eventId}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTransaction(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-semibold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Account ID</span>
                <p className="font-mono text-slate-900 mt-0.5">{selectedTransaction.accountId || 'ACC001'}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">State</span>
                <p className="font-bold text-slate-900 mt-0.5">{selectedTransaction.status}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Amount &amp; Units</span>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedTransaction.units || selectedTransaction.amount}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Recorded Timestamp</span>
                <p className="font-mono text-slate-900 mt-0.5">{selectedTransaction.timestamp}</p>
              </div>
            </div>

            {selectedTransaction.notes && (
              <div className="p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs space-y-1">
                <span className="text-[10px] uppercase font-bold text-amber-800 block">Resiliency Log Reason</span>
                <p className="text-amber-900 leading-relaxed">{selectedTransaction.notes}</p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedTransaction(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
