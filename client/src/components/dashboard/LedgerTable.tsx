import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  RotateCcw,
  AlertOctagon,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Filter,
  Calendar,
  DollarSign,
  CheckCheck,
  Download,
  ArrowUpDown,
} from 'lucide-react';
import type { BillingTransaction } from '../../types/dashboard';
import { exportTransactionsCsv } from '../../utils/exportUtils';

interface LedgerTableProps {
  transactions: BillingTransaction[];
  searchTerm: string;
  onSearchChange: (val: string) => void;
  onOpenRecordModal: () => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  tenantSlug?: string;
}

type StatusOption = 'all' | 'committed' | 'pending' | 'failed' | 'rolled_back';
type TypeOption = 'all' | 'credit' | 'debit';
type SortField = 'eventId' | 'amount' | 'status' | 'timestamp';
type SortDirection = 'asc' | 'desc';

// Helper to safely parse transaction timestamps (supports ISO strings & display dates)
function parseTxDate(timestampStr: string): Date | null {
  if (!timestampStr) return null;
  const parsed = new Date(timestampStr);
  if (!isNaN(parsed.getTime())) return parsed;
  // If formatted like "Today at 04:32 PM" or "Yesterday at 09:20 PM"
  const lower = timestampStr.toLowerCase();
  const now = new Date();
  if (lower.startsWith('today') || lower.startsWith('just now')) {
    return now;
  }
  if (lower.startsWith('yesterday')) {
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    return yesterday;
  }
  return null;
}

export const LedgerTable: React.FC<LedgerTableProps> = ({
  transactions,
  searchTerm,
  onSearchChange,
  onOpenRecordModal,
  isLoading = false,
  error = null,
  onRetry,
  tenantSlug = 'tenant',
}) => {
  // Advanced Filter States
  const [statusFilter, setStatusFilter] = useState<StatusOption>('all');
  const [typeFilter, setTypeFilter] = useState<TypeOption>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState<boolean>(false);

  // Export feedback toast
  const [exportToast, setExportToast] = useState<'idle' | 'success' | 'empty'>('idle');
  const exportToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showExportToast = useCallback((kind: 'success' | 'empty') => {
    if (exportToastTimerRef.current) clearTimeout(exportToastTimerRef.current);
    setExportToast(kind);
    exportToastTimerRef.current = setTimeout(() => setExportToast('idle'), 3000);
  }, []);

  // Sorting State
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  // Pagination & Modal
  const [selectedTx, setSelectedTx] = useState<BillingTransaction | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 8;

  // Check if any non-default filter is actively applied
  const hasActiveFilters = useMemo(() => {
    return (
      Boolean(searchTerm.trim()) ||
      statusFilter !== 'all' ||
      typeFilter !== 'all' ||
      Boolean(startDate) ||
      Boolean(endDate) ||
      Boolean(minAmount) ||
      Boolean(maxAmount)
    );
  }, [searchTerm, statusFilter, typeFilter, startDate, endDate, minAmount, maxAmount]);

  // Clear all filters action
  const handleClearAllFilters = () => {
    onSearchChange('');
    setStatusFilter('all');
    setTypeFilter('all');
    setStartDate('');
    setEndDate('');
    setMinAmount('');
    setMaxAmount('');
    setCurrentPage(1);
  };

  // Comprehensive Multi-dimensional Filter Logic
  const filtered = useMemo(() => {
    const searchLower = searchTerm.trim().toLowerCase();
    const minVal = minAmount ? parseFloat(minAmount) : null;
    const maxVal = maxAmount ? parseFloat(maxAmount) : null;
    const startDateTime = startDate ? new Date(startDate).setHours(0, 0, 0, 0) : null;
    const endDateTime = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : null;

    return transactions.filter((tx) => {
      // 1. Text Search across event ID, account ID, service, reference, category
      if (searchLower) {
        const matchesSearch =
          tx.eventId.toLowerCase().includes(searchLower) ||
          (tx.accountId && tx.accountId.toLowerCase().includes(searchLower)) ||
          tx.serviceName.toLowerCase().includes(searchLower) ||
          tx.reference.toLowerCase().includes(searchLower) ||
          tx.category.toLowerCase().includes(searchLower);
        if (!matchesSearch) return false;
      }

      // 2. Transaction Status
      if (statusFilter !== 'all' && tx.status !== statusFilter) {
        return false;
      }

      // 3. Transaction Type (Credit / Debit)
      if (typeFilter !== 'all') {
        const txType = tx.type || 'credit';
        if (txType !== typeFilter) return false;
      }

      // 4. Amount Range
      if (minVal !== null && !isNaN(minVal) && tx.amount < minVal) {
        return false;
      }
      if (maxVal !== null && !isNaN(maxVal) && tx.amount > maxVal) {
        return false;
      }

      // 5. Date Range
      if (startDateTime !== null || endDateTime !== null) {
        const txDate = parseTxDate(tx.timestamp);
        if (txDate) {
          const txTime = txDate.getTime();
          if (startDateTime !== null && txTime < startDateTime) return false;
          if (endDateTime !== null && txTime > endDateTime) return false;
        }
      }

      return true;
    });
  }, [transactions, searchTerm, statusFilter, typeFilter, startDate, endDate, minAmount, maxAmount]);

  // Apply optional sorting
  const sorted = useMemo(() => {
    if (!sortField) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'amount') {
        cmp = a.amount - b.amount;
      } else if (sortField === 'eventId') {
        cmp = a.eventId.localeCompare(b.eventId);
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      } else if (sortField === 'timestamp') {
        const da = parseTxDate(a.timestamp)?.getTime() ?? 0;
        const db = parseTxDate(b.timestamp)?.getTime() ?? 0;
        cmp = da - db;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortField, sortDirection]);

  // Pagination slices
  const totalPages = Math.ceil(sorted.length / itemsPerPage) || 1;
  const currentItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sorted.slice(start, start + itemsPerPage);
  }, [sorted, currentPage, itemsPerPage]);

  const exportCSV = useCallback(() => {
    if (filtered.length === 0) {
      showExportToast('empty');
      return;
    }
    exportTransactionsCsv(filtered, tenantSlug, hasActiveFilters);
    showExportToast('success');
  }, [filtered, tenantSlug, hasActiveFilters, showExportToast]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base sm:text-lg flex items-center gap-2">
                <Layers size={18} className="text-blue-600" />
                Idempotent Billing Ledger
              </h3>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {isLoading ? 'Loading...' : `${filtered.length} of ${transactions.length} Records`}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Live transactional ledger powered by backend MongoDB ACID transactions and Redis idempotency locks
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onRetry && (
              <button
                onClick={onRetry}
                disabled={isLoading}
                title="Refresh Ledger"
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold shadow-xs cursor-pointer transition-colors disabled:opacity-40"
              >
                <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
              </button>
            )}

            <button
              onClick={() => setIsFilterPanelOpen((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shadow-xs cursor-pointer transition-colors ${
                isFilterPanelOpen || hasActiveFilters
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Filter size={14} />
              <span>Filters</span>
              {hasActiveFilters && (
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
              )}
            </button>

            {/* ── Export CSV button with inline toast feedback ── */}
            <div className="relative">
              <button
                onClick={exportCSV}
                disabled={isLoading}
                title={
                  filtered.length === 0
                    ? 'No records to export'
                    : hasActiveFilters
                    ? `Export ${filtered.length} filtered record${filtered.length !== 1 ? 's' : ''} to CSV`
                    : `Export all ${filtered.length} record${filtered.length !== 1 ? 's' : ''} to CSV`
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shadow-xs cursor-pointer transition-all duration-200 ${
                  exportToast === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : exportToast === 'empty'
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                } disabled:opacity-40`}
              >
                {exportToast === 'success' ? (
                  <CheckCheck size={14} className="text-emerald-600" />
                ) : exportToast === 'empty' ? (
                  <AlertOctagon size={14} className="text-amber-500" />
                ) : (
                  <Download size={14} className="text-emerald-600" />
                )}
                <span>
                  {exportToast === 'success'
                    ? 'Exported!'
                    : exportToast === 'empty'
                    ? 'No Records'
                    : hasActiveFilters
                    ? `Export Filtered (${filtered.length})`
                    : 'Export CSV'}
                </span>
              </button>
            </div>

            <button
              onClick={onOpenRecordModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              <Plus size={14} />
              <span>Record Event</span>
            </button>
          </div>
        </div>

        {/* Search Bar & Quick Status Tabs */}
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by Event ID, Account, or Reference..."
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Quick Status Tabs */}
          <div className="flex items-center flex-wrap bg-slate-100/80 p-1 rounded-xl text-xs font-semibold self-start md:self-auto gap-1">
            <button
              onClick={() => {
                setStatusFilter('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              All
            </button>
            <button
              onClick={() => {
                setStatusFilter('committed');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'committed'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Committed
            </button>
            <button
              onClick={() => {
                setStatusFilter('rolled_back');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'rolled_back'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Rolled Back
            </button>
            <button
              onClick={() => {
                setStatusFilter('pending');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'pending'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Pending
            </button>
            <button
              onClick={() => {
                setStatusFilter('failed');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'failed'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Failed
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Filters Drawer */}
        {isFilterPanelOpen && (
          <div className="pt-3 pb-1 border-t border-slate-100 text-xs space-y-3 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Type Filter */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Transaction Type
                </label>
                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value as TypeOption);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 outline-none focus:bg-white focus:border-blue-500 text-xs cursor-pointer"
                >
                  <option value="all">All Types (Credit &amp; Debit)</option>
                  <option value="credit">Credit (+)</option>
                  <option value="debit">Debit (-)</option>
                </select>
              </div>

              {/* Min Amount */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
                  <DollarSign size={13} className="text-slate-400" />
                  Min Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={minAmount}
                  onChange={(e) => {
                    setMinAmount(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="0.00"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 outline-none focus:bg-white focus:border-blue-500 text-xs"
                />
              </div>

              {/* Max Amount */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
                  <DollarSign size={13} className="text-slate-400" />
                  Max Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={maxAmount}
                  onChange={(e) => {
                    setMaxAmount(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="No limit"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 outline-none focus:bg-white focus:border-blue-500 text-xs"
                />
              </div>

              {/* Date Range Start to End */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
                  <Calendar size={13} className="text-slate-400" />
                  Date Range
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-1/2 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 outline-none focus:bg-white focus:border-blue-500 text-[11px]"
                  />
                  <span className="text-slate-400 text-xs">&ndash;</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-1/2 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 outline-none focus:bg-white focus:border-blue-500 text-[11px]"
                  />
                </div>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Reset All Filters</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active Filters Pill Bar */}
        {hasActiveFilters && (
          <div className="flex items-center gap-2 flex-wrap pt-1 text-xs">
            <span className="text-[11px] font-medium text-slate-400">Active Filters:</span>

            {searchTerm && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px]">
                Search: "{searchTerm}"
                <button
                  onClick={() => onSearchChange('')}
                  className="hover:text-slate-900 cursor-pointer ml-0.5"
                >
                  <X size={12} />
                </button>
              </span>
            )}

            {statusFilter !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px]">
                Status: {statusFilter.replace('_', ' ')}
                <button
                  onClick={() => setStatusFilter('all')}
                  className="hover:text-blue-900 cursor-pointer ml-0.5"
                >
                  <X size={12} />
                </button>
              </span>
            )}

            {typeFilter !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px]">
                Type: {typeFilter}
                <button
                  onClick={() => setTypeFilter('all')}
                  className="hover:text-indigo-900 cursor-pointer ml-0.5"
                >
                  <X size={12} />
                </button>
              </span>
            )}

            {(minAmount || maxAmount) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px]">
                Amount: {minAmount ? `min $${minAmount}` : ''}{minAmount && maxAmount ? ' - ' : ''}{maxAmount ? `max $${maxAmount}` : ''}
                <button
                  onClick={() => {
                    setMinAmount('');
                    setMaxAmount('');
                  }}
                  className="hover:text-emerald-900 cursor-pointer ml-0.5"
                >
                  <X size={12} />
                </button>
              </span>
            )}

            {(startDate || endDate) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px]">
                Date: {startDate || 'Start'} &rarr; {endDate || 'Now'}
                <button
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="hover:text-amber-900 cursor-pointer ml-0.5"
                >
                  <X size={12} />
                </button>
              </span>
            )}

            <button
              onClick={handleClearAllFilters}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 underline cursor-pointer ml-1"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 m-5 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertOctagon size={16} className="text-rose-600 shrink-0" />
            <span>Failed to load transactions: <strong>{error}</strong></span>
          </div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="px-3 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg font-semibold transition-colors cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Table view */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <th className="py-3 px-5">
                <button
                  type="button"
                  onClick={() => handleSort('eventId')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer uppercase"
                >
                  <span>Event ID</span>
                  <ArrowUpDown size={11} className={sortField === 'eventId' ? 'text-blue-600' : 'text-slate-400'} />
                </button>
              </th>
              <th className="py-3 px-4">Account</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('amount')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer uppercase ml-auto"
                >
                  <span>Amount</span>
                  <ArrowUpDown size={11} className={sortField === 'amount' ? 'text-blue-600' : 'text-slate-400'} />
                </button>
              </th>
              <th className="py-3 px-5 text-center">
                <button
                  type="button"
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer uppercase mx-auto"
                >
                  <span>Status</span>
                  <ArrowUpDown size={11} className={sortField === 'status' ? 'text-blue-600' : 'text-slate-400'} />
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('timestamp')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer uppercase"
                >
                  <span>Created Time</span>
                  <ArrowUpDown size={11} className={sortField === 'timestamp' ? 'text-blue-600' : 'text-slate-400'} />
                </button>
              </th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {isLoading ? (
              // 8 Loading Skeleton Rows
              Array.from({ length: 8 }).map((_, idx) => (
                <tr key={`skeleton-${idx}`} className="animate-pulse">
                  <td className="py-3.5 px-5">
                    <div className="h-4 bg-slate-200 rounded w-32" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-4 bg-slate-200 rounded w-16" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-4 bg-slate-200 rounded w-14" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="h-4 bg-slate-200 rounded w-20 ml-auto" />
                  </td>
                  <td className="py-3.5 px-5 text-center">
                    <div className="h-4 bg-slate-200 rounded w-20 mx-auto" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-4 bg-slate-200 rounded w-28" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="h-4 bg-slate-200 rounded w-12 ml-auto" />
                  </td>
                </tr>
              ))
            ) : filtered.length === 0 ? (
              // Empty Filtered State
              <tr>
                <td colSpan={7} className="py-14 text-center text-slate-400">
                  <div className="max-w-xs mx-auto space-y-3">
                    <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                      <Filter size={20} />
                    </div>
                    <p className="font-semibold text-slate-700 text-sm">
                      {hasActiveFilters ? 'No transactions match your filters' : 'No transactions found'}
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {hasActiveFilters
                        ? 'Try clearing or broadening your search criteria, amount thresholds, or date boundaries.'
                        : 'Execute a credit or debit event with idempotency verification to populate the billing ledger.'}
                    </p>
                    {hasActiveFilters ? (
                      <button
                        onClick={handleClearAllFilters}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                      >
                        <RotateCcw size={14} />
                        <span>Clear All Filters</span>
                      </button>
                    ) : (
                      <button
                        onClick={onOpenRecordModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Record Transaction</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              currentItems.map((tx) => {
                const isCredit = tx.type === 'credit' || !tx.type;
                return (
                  <tr
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                  >
                    <td className="py-3.5 px-5 font-semibold text-slate-900 group-hover:text-blue-600 transition-colors font-mono text-[11px]">
                      {tx.eventId}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800 font-mono text-[11px]">
                      {tx.accountId || 'ACC001'}
                    </td>
                    <td className="py-3.5 px-4">
                      {isCredit ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <ArrowDownLeft size={10} /> Credit
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <ArrowUpRight size={10} /> Debit
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                      <span className={isCredit ? 'text-emerald-700' : 'text-slate-900'}>
                        {isCredit ? '+' : '-'}{tx.amount.toFixed(2)} {tx.currency || 'INR'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      {tx.status === 'committed' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={11} /> Committed
                        </span>
                      )}
                      {tx.status === 'rolled_back' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <RotateCcw size={11} /> Rolled Back
                        </span>
                      )}
                      {(tx.status === 'processing' || tx.status === 'pending') && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          <Clock size={11} className="animate-spin" /> {tx.status === 'pending' ? 'Pending' : 'Processing'}
                        </span>
                      )}
                      {tx.status === 'failed' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertOctagon size={11} /> Failed
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                      {tx.timestamp}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTx(tx);
                        }}
                        className="text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-4 sm:px-6 bg-slate-50/60 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500">
        <div>
          Showing{' '}
          <span className="font-semibold text-slate-700">
            {filtered.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}
          </span>{' '}
          to{' '}
          <span className="font-semibold text-slate-700">
            {Math.min(currentPage * itemsPerPage, filtered.length)}
          </span>{' '}
          of <span className="font-semibold text-slate-700">{filtered.length}</span> matching records
          {transactions.length !== filtered.length && (
            <span className="text-slate-400 ml-1">
              (filtered from {transactions.length} total)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1 || filtered.length === 0}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft size={14} />
            <span>Prev</span>
          </button>
          <span className="px-2 text-slate-600 font-semibold">
            {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages || filtered.length === 0}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Transaction Details Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="font-bold text-slate-900 text-sm">
                Transaction Event Details
              </h4>
              <button
                onClick={() => setSelectedTx(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Event ID</span>
                <span className="font-mono font-semibold text-slate-900">{selectedTx.eventId}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Account ID</span>
                <span className="font-mono font-semibold text-slate-900">{selectedTx.accountId || 'ACC001'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Type</span>
                <span className="font-semibold text-slate-900 uppercase">{selectedTx.type || 'credit'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold text-slate-900">{selectedTx.amount.toFixed(2)} {selectedTx.currency || 'INR'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 items-center">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold text-slate-900">
                  {selectedTx.status === 'committed' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 size={10} /> Committed
                    </span>
                  )}
                  {selectedTx.status === 'rolled_back' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      <RotateCcw size={10} /> Rolled Back
                    </span>
                  )}
                  {(selectedTx.status === 'processing' || selectedTx.status === 'pending') && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      <Clock size={10} className="animate-spin" /> {selectedTx.status === 'pending' ? 'Pending' : 'Processing'}
                    </span>
                  )}
                  {selectedTx.status === 'failed' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <AlertOctagon size={10} /> Failed
                    </span>
                  )}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Backend Record ID</span>
                <span className="font-mono text-slate-700">{selectedTx.reference}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Created Time</span>
                <span className="text-slate-700">{selectedTx.timestamp}</span>
              </div>

              {selectedTx.notes && (
                <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-600 text-[11px] leading-relaxed">
                  <p className="font-semibold text-slate-800 mb-0.5">Notes:</p>
                  {selectedTx.notes}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
