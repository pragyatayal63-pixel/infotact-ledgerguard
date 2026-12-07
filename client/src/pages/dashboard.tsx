import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { api, ApiError } from '../api/client';

import { Sidebar } from '../components/common/Sidebar';
import { Navbar } from '../components/common/Navbar';
import { ExecutiveHeader } from '../components/dashboard/ExecutiveHeader';
import { SummaryCards } from '../components/dashboard/SummaryCards';
import { UsageChart } from '../components/dashboard/UsageChart';
import { ResourceLimitsGauge } from '../components/dashboard/ResourceLimitsGauge';
import { LedgerTable } from '../components/dashboard/LedgerTable';
import { DatabasePoolStatus } from '../components/dashboard/DatabasePoolStatus';
import { AuditResiliencyView } from '../components/dashboard/AuditResiliencyView';
import { EngineSettingsView } from '../components/dashboard/EngineSettingsView';
import { AddTransactionModal } from '../components/transactions/AddTransactionModal';

import type {
  DashboardTab,
  BillingTransaction,
  Tenant,
  NotificationItem,
  TransactionStatus,
} from '../types/dashboard';
import type {
  TransactionRecord,
  TransactionType,
  BalanceResponseData,
  BackendTransactionStatus,
} from '../api/types';

function mapBackendStatus(status: BackendTransactionStatus): TransactionStatus {
  if (status === 'completed') return 'committed';
  if (status === 'pending') return 'pending';
  if (status === 'failed') return 'failed';
  return 'pending';
}

import {
  demoTenants,
  demoResourceMetrics,
  demoHistoricalUsage,
  demoServiceExpenses,
  demoAuditLogs,
  demoNotifications,
} from '../data/mockData';
import { exportTransactionsCsv } from '../utils/exportUtils';

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user: authUser, company: authCompany, logout } = useAuth();

  // Route-derived active tab to guarantee two-way sync with URLs & browser navigation
  const currentTab: DashboardTab = useMemo(() => {
    const path = location.pathname.replace(/\/+$/, '') || '/dashboard';
    if (path === '/dashboard/ledger') return 'ledger';
    if (path === '/dashboard/analytics') return 'analytics';
    if (path === '/dashboard/db-pools') return 'pools';
    if (path === '/dashboard/audit') return 'audit';
    if (path === '/dashboard/settings') return 'settings';
    return 'overview';
  }, [location.pathname]);

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);

  // Live API State
  const [balanceData, setBalanceData] = useState<BalanceResponseData | null>(null);
  const [apiTransactions, setApiTransactions] = useState<TransactionRecord[]>([]);
  const [sessionRollbacks, setSessionRollbacks] = useState<BillingTransaction[]>([]);
  const [isLedgerLoading, setIsLedgerLoading] = useState<boolean>(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  // Active tenant derived strictly from authenticated company session
  const activeTenant: Tenant = useMemo(() => ({
    id: authCompany?.tenantId || 'tenant-default',
    name: authCompany?.name || 'Enterprise Tenant',
    slug: authCompany?.tenantId || 'default',
    tier: 'Enterprise Active',
    databaseCluster: `cluster-${authCompany?.tenantId || 'isolated'}.db.internal`,
    queryLatencyMs: 1.8,
    activeConnections: 14,
    maxConnections: 50,
    monthlyBudget: 15000,
    currentSpend: balanceData ? balanceData.balance : 0,
    status: 'Healthy',
  }), [authCompany, balanceData]);

  // Search & Notifications state
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>(demoNotifications);

  const user = useMemo(() => ({
    name: authUser?.name || 'Administrator',
    email: authUser?.email || '',
    role: authUser?.role || 'Admin',
    company: authCompany?.name || 'Enterprise',
  }), [authUser, authCompany]);

  // Fetch real balance and transactions from API
  const refreshTransactionsAndBalance = useCallback(async () => {
    setIsLedgerLoading(true);
    setLedgerError(null);
    try {
      const [balRes, txRes] = await Promise.all([
        api.getBalance('ACC001'),
        api.listTransactions({ accountId: 'ACC001', limit: 50, page: 1 }),
      ]);
      setBalanceData(balRes.data);
      setApiTransactions(txRes.data.transactions);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Failed to fetch ledger data';
      setLedgerError(message);
    } finally {
      setIsLedgerLoading(false);
    }
  }, []);

  // Fetch initial data on tenant / company load without synchronous setState in effect
  useEffect(() => {
    let ignore = false;
    async function initData() {
      setIsLedgerLoading(true);
      setLedgerError(null);
      try {
        const [balRes, txRes] = await Promise.all([
          api.getBalance('ACC001'),
          api.listTransactions({ accountId: 'ACC001', limit: 50, page: 1 }),
        ]);
        if (!ignore) {
          setBalanceData(balRes.data);
          setApiTransactions(txRes.data.transactions);
        }
      } catch (err) {
        if (!ignore) {
          const message = err instanceof ApiError ? err.message : 'Failed to fetch ledger data';
          setLedgerError(message);
        }
      } finally {
        if (!ignore) {
          setIsLedgerLoading(false);
        }
      }
    }

    initData();
    return () => {
      ignore = true;
    };
  }, [activeTenant.id]);

  // Merge live transactions with session rollbacks
  const tenantTransactions = useMemo(() => {
    const mappedApiTxs: BillingTransaction[] = apiTransactions.map((tx) => ({
      id: tx._id,
      eventId: tx.eventId,
      tenantId: activeTenant.id,
      accountId: tx.accountId,
      type: tx.type,
      currency: tx.currency,
      serviceName: `${tx.type === 'credit' ? 'Account Credit' : 'Account Debit'} (${tx.currency})`,
      category: 'API Gateway',
      amount: tx.amount,
      status: mapBackendStatus(tx.status),
      timestamp: new Date(tx.createdAt).toLocaleString(),
      reference: tx._id,
      units: `${tx.type === 'credit' ? '+' : '-'}${tx.amount} ${tx.currency}`,
    }));

    return [...sessionRollbacks, ...mappedApiTxs];
  }, [apiTransactions, sessionRollbacks, activeTenant.id]);

  const committedCount = tenantTransactions.filter((t) => t.status === 'committed').length;
  const rolledBackCount = tenantTransactions.filter((t) => t.status === 'rolled_back').length;
  const pendingCount = tenantTransactions.filter((t) => t.status === 'pending' || t.status === 'processing').length;
  const failedCount = tenantTransactions.filter((t) => t.status === 'failed').length;

  const currentResources =
    demoResourceMetrics[activeTenant.id] || demoResourceMetrics['tenant-acme'];
  const currentHistorical =
    demoHistoricalUsage[activeTenant.id] || demoHistoricalUsage['tenant-acme'];
  const currentServiceExpenses =
    demoServiceExpenses[activeTenant.id] || demoServiceExpenses['tenant-acme'];

  // Handle live transaction success from API
  const handleTransactionSuccess = (tx: TransactionRecord, newBalance: number, isReplay: boolean) => {
    refreshTransactionsAndBalance();

    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: isReplay ? 'Idempotent Replay Verified' : 'Transaction Committed',
      message: isReplay
        ? `Event ${tx.eventId} was already processed. Single-charge verified; balance unchanged at ${newBalance} ${tx.currency}.`
        : `Event ${tx.eventId} completed successfully for ${activeTenant.name}. New balance: ${newBalance} ${tx.currency}.`,
      time: 'Just now',
      read: false,
      type: isReplay ? 'info' : 'success',
    };

    setNotifications((prev) => [notif, ...prev]);
  };

  // Handle rollback demo from API
  const handleTransactionRollback = (rollbackInfo: {
    eventId: string;
    accountId: string;
    amount: number;
    type: TransactionType;
    currency: string;
    timestamp: string;
    reason: string;
  }) => {
    const rollbackTx: BillingTransaction = {
      id: `rollback-${Date.now()}`,
      eventId: rollbackInfo.eventId,
      tenantId: activeTenant.id,
      accountId: rollbackInfo.accountId,
      type: rollbackInfo.type,
      currency: rollbackInfo.currency,
      serviceName: `${rollbackInfo.type === 'credit' ? 'Account Credit' : 'Account Debit'} (Rolled Back)`,
      category: 'API Gateway',
      amount: rollbackInfo.amount,
      status: 'rolled_back',
      timestamp: rollbackInfo.timestamp,
      reference: 'ROLLED_BACK_ACID',
      units: `${rollbackInfo.amount} ${rollbackInfo.currency}`,
      notes: rollbackInfo.reason,
    };

    setSessionRollbacks((prev) => [rollbackTx, ...prev]);

    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: 'State Safely Rolled Back',
      message: `Event ${rollbackInfo.eventId} triggered simulated failure. Multi-document transaction aborted with zero balance deduction.`,
      time: 'Just now',
      read: false,
      type: 'rollback',
    };

    setNotifications((prev) => [notif, ...prev]);
  };

  const handleErrorNotification = (title: string, message: string) => {
    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title,
      message,
      time: 'Just now',
      read: false,
      type: 'alert',
    };
    setNotifications((prev) => [notif, ...prev]);
  };

  const handleMarkNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleMarkNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleDismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleClearAllNotifications = () => {
    setNotifications([]);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleExportStatement = () => {
    if (tenantTransactions.length === 0) return;
    exportTransactionsCsv(tenantTransactions, activeTenant.slug, false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased flex flex-col">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTenant={activeTenant}
        user={user}
        onLogout={handleLogout}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="lg:pl-64 flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <Navbar
          user={user}
          company={authCompany}
          activeTenant={activeTenant}
          notifications={notifications}
          onMarkNotificationsAsRead={handleMarkNotificationsAsRead}
          onMarkNotificationAsRead={handleMarkNotificationAsRead}
          onDismissNotification={handleDismissNotification}
          onClearAllNotifications={handleClearAllNotifications}
          onLogout={handleLogout}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          searchTerm={globalSearch}
          onSearchChange={setGlobalSearch}
        />

        {/* Dashboard Main Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* Global API Connectivity Error Banner */}
          {ledgerError && (
            <div
              role="alert"
              className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
            >
              <div>
                <span className="font-bold">Backend Sync Warning: </span>
                <span>{ledgerError}</span>
              </div>
              <button
                onClick={refreshTransactionsAndBalance}
                disabled={isLedgerLoading}
                className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 font-semibold transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
              >
                {isLedgerLoading ? 'Retrying...' : 'Retry Sync'}
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {currentTab === 'overview' && (
            <>
              {/* Executive Header */}
              <ExecutiveHeader
                activeTenant={activeTenant}
                user={user}
                onOpenRecordModal={() => setIsRecordModalOpen(true)}
                onExportStatement={handleExportStatement}
              />

              {/* 4 Clean Statistic Cards */}
              <SummaryCards
                activeTenant={activeTenant}
                committedCount={committedCount}
                rolledBackCount={rolledBackCount}
                pendingCount={pendingCount}
                failedCount={failedCount}
                realBalance={balanceData}
                isLoading={isLedgerLoading}
              />

              {/* Week 3 Data Visualization: Usage Trend & Microservice Expenditure Distribution */}
              <UsageChart
                activeTenant={activeTenant}
                historicalData={currentHistorical}
                serviceExpenses={currentServiceExpenses}
                isLoading={isLedgerLoading}
                onRefresh={refreshTransactionsAndBalance}
              />

              {/* Resource Consumption & Quotas */}
              <ResourceLimitsGauge
                activeTenant={activeTenant}
                resources={currentResources}
              />

              {/* Tenant Dynamic DB Isolation & Latency Benchmark */}
              <DatabasePoolStatus
                tenants={demoTenants}
                activeTenant={activeTenant}
                onSelectTenant={() => {}}
              />

              {/* Idempotent Billing Ledger Table */}
              <LedgerTable
                transactions={tenantTransactions}
                searchTerm={globalSearch}
                onSearchChange={setGlobalSearch}
                onOpenRecordModal={() => setIsRecordModalOpen(true)}
                isLoading={isLedgerLoading}
                error={ledgerError}
                onRetry={refreshTransactionsAndBalance}
                tenantSlug={activeTenant.slug}
              />
            </>
          )}

          {/* TAB 2: IDEMPOTENT LEDGER */}
          {currentTab === 'ledger' && (
            <div className="space-y-6">
              <LedgerTable
                transactions={tenantTransactions}
                searchTerm={globalSearch}
                onSearchChange={setGlobalSearch}
                onOpenRecordModal={() => setIsRecordModalOpen(true)}
                isLoading={isLedgerLoading}
                error={ledgerError}
                onRetry={refreshTransactionsAndBalance}
                tenantSlug={activeTenant.slug}
              />
            </div>
          )}

          {/* TAB 3: USAGE & ANALYTICS */}
          {currentTab === 'analytics' && (
            <div className="space-y-6">
              {/* Analytics Header Summary */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                    Cloud Infrastructure Telemetry &amp; Resource Allocation
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real-time resource quota monitoring, historical telemetry curves, and service expenditure breakdowns
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Tenant: {activeTenant.name}
                  </span>
                </div>
              </div>

              <UsageChart
                activeTenant={activeTenant}
                historicalData={currentHistorical}
                serviceExpenses={currentServiceExpenses}
                isLoading={isLedgerLoading}
                onRefresh={refreshTransactionsAndBalance}
              />

              <ResourceLimitsGauge
                activeTenant={activeTenant}
                resources={currentResources}
              />
            </div>
          )}

          {/* TAB 4: DYNAMIC DB POOLS */}
          {currentTab === 'pools' && (
            <div className="space-y-6">
              {/* Header Overview Card */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                    Dynamic Database Connection Pools
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Multi-tenant isolated connection pools, cluster topologies, and real-time query latency benchmarks
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Active Context: {activeTenant.name}
                  </span>
                </div>
              </div>

              <DatabasePoolStatus
                tenants={demoTenants}
                activeTenant={activeTenant}
                onSelectTenant={() => {}}
                isLoading={isLedgerLoading}
                onRefresh={refreshTransactionsAndBalance}
              />
            </div>
          )}

          {/* TAB 5: AUDIT & RESILIENCY */}
          {currentTab === 'audit' && (
            <div className="space-y-6">
              {/* Header Overview Card */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                    Audit Trail &amp; Transaction State Resiliency
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Zero-knowledge event history, ACID session abort traces, and automated rollback consistency monitoring
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Tenant: {activeTenant.name}
                  </span>
                </div>
              </div>

              <AuditResiliencyView
                logs={demoAuditLogs}
                activeTenant={activeTenant}
                onOpenRecordModal={() => setIsRecordModalOpen(true)}
                transactions={tenantTransactions}
                isLoading={isLedgerLoading}
                onRefresh={refreshTransactionsAndBalance}
              />
            </div>
          )}

          {/* TAB 6: ENGINE SETTINGS */}
          {currentTab === 'settings' && (
            <EngineSettingsView activeTenant={activeTenant} />
          )}
        </main>
      </div>

      {/* Record Transaction Modal */}
      <AddTransactionModal
        isOpen={isRecordModalOpen}
        onClose={() => setIsRecordModalOpen(false)}
        activeTenant={activeTenant}
        onTransactionSuccess={handleTransactionSuccess}
        onTransactionRollback={handleTransactionRollback}
        onErrorNotification={handleErrorNotification}
      />
    </div>
  );
}
