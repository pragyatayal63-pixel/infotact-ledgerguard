/**
 * exportUtils.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Shared CSV export helpers for LedgerGuard.
 *
 * Rules:
 * - Every cell is RFC-4180-compliant: wrapped in double-quotes, any embedded
 *   double-quote is escaped as two consecutive double-quotes ("").
 * - Newlines (\r \n) inside cell values are removed to prevent row-break
 *   injection in spreadsheets.
 * - No secrets, tokens or authentication data are ever included.
 * - All filenames include an ISO-date stamp (YYYY-MM-DD) so exports are
 *   traceable without manual renaming.
 */

import type {
  BillingTransaction,
  HistoricalUsagePoint,
  ServiceExpense,
  AuditLog,
} from '../types/dashboard';

// ─── Low-level helpers ───────────────────────────────────────────────────────

/**
 * Escapes a single CSV cell value per RFC 4180.
 * Always wraps in double-quotes; doubles any internal double-quote character.
 * Strips bare carriage-return / line-feed to prevent row injection.
 */
function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  // Strip line-break characters to prevent CSV row injection
  const cleaned = str.replace(/[\r\n]+/g, ' ');
  // Escape embedded double-quotes by doubling them
  const escaped = cleaned.replace(/"/g, '""');
  return `"${escaped}"`;
}

/** Joins an array of cell values into a single RFC-4180 CSV row string. */
function buildCsvRow(cells: (string | number | null | undefined)[]): string {
  return cells.map(escapeCsvCell).join(',');
}

/** Builds a complete CSV string from a header row + data rows. */
function buildCsvContent(
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const headerRow = buildCsvRow(headers);
  const dataRows = rows.map(buildCsvRow);
  return [headerRow, ...dataRows].join('\r\n');
}

/** Returns today's date as YYYY-MM-DD for use in filenames. */
function todayDateStamp(): string {
  return new Date().toISOString().slice(0, 10); // e.g. "2026-11-29"
}

/**
 * Triggers a file download in the browser.
 * Revokes the object URL after a short delay to avoid memory leaks.
 */
function triggerDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Revoke after the browser has time to initiate the download
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ─── Public export functions ─────────────────────────────────────────────────

/**
 * Exports a list of BillingTransaction records to a CSV file.
 *
 * @param transactions  The records to export (may already be a filtered subset).
 * @param tenantSlug    Used in the filename for traceability (e.g. "acme-prod").
 * @param isFiltered    When true, the filename reflects that filters were active.
 */
export function exportTransactionsCsv(
  transactions: BillingTransaction[],
  tenantSlug: string,
  isFiltered = false
): void {
  if (transactions.length === 0) return;

  const headers = [
    'Event ID',
    'Account ID',
    'Service Name',
    'Category',
    'Type',
    'Amount',
    'Currency',
    'Status',
    'Timestamp',
    'Reference',
    'Units',
    'Notes',
  ];

  const rows = transactions.map((tx) => [
    tx.eventId,
    tx.accountId ?? 'ACC001',
    tx.serviceName,
    tx.category,
    tx.type ?? 'credit',
    tx.amount,
    tx.currency ?? 'INR',
    tx.status,
    tx.timestamp,
    tx.reference,
    tx.units,
    tx.notes ?? '',
  ]);

  const csvContent = buildCsvContent(headers, rows);
  const filterTag = isFiltered ? '-filtered' : '';
  const filename = `ledgerguard-${tenantSlug}-ledger${filterTag}-${todayDateStamp()}.csv`;
  triggerDownload(csvContent, filename);
}

/**
 * Exports historical usage/analytics data points to a CSV file.
 *
 * @param points      Array of HistoricalUsagePoint for the selected time scope.
 * @param scope       The time scope string shown in the filename (e.g. "7D").
 * @param tenantSlug  Tenant identifier for the filename.
 */
export function exportAnalyticsCsv(
  points: HistoricalUsagePoint[],
  scope: string,
  tenantSlug: string
): void {
  if (points.length === 0) return;

  const headers = ['Period', 'Cost (USD)', 'API Requests', 'Compute Hours (vCPU-hrs)'];

  const rows = points.map((p) => [p.timeLabel, p.cost, p.requests, p.computeHours]);

  const csvContent = buildCsvContent(headers, rows);
  const filename = `ledgerguard-${tenantSlug}-analytics-${scope}-${todayDateStamp()}.csv`;
  triggerDownload(csvContent, filename);
}

/**
 * Exports service expense breakdown to a CSV file.
 *
 * @param expenses    Array of ServiceExpense objects.
 * @param tenantSlug  Tenant identifier for the filename.
 */
export function exportServiceExpensesCsv(
  expenses: ServiceExpense[],
  tenantSlug: string
): void {
  if (expenses.length === 0) return;

  const headers = ['Service', 'Amount (USD)', 'Share (%)'];

  const rows = expenses.map((e) => [e.service, e.amount, e.percentage]);

  const csvContent = buildCsvContent(headers, rows);
  const filename = `ledgerguard-${tenantSlug}-service-expenses-${todayDateStamp()}.csv`;
  triggerDownload(csvContent, filename);
}

/**
 * Exports audit log entries to a CSV file.
 *
 * @param logs        AuditLog array (may be pre-filtered by the caller).
 * @param tenantSlug  Tenant identifier for the filename.
 */
export function exportAuditLogCsv(logs: AuditLog[], tenantSlug: string): void {
  if (logs.length === 0) return;

  const headers = ['Log ID', 'Timestamp', 'Event Type', 'Service', 'Status', 'Latency (ms)', 'Details'];

  const rows = logs.map((log) => [
    log.id,
    log.timestamp,
    log.eventType,
    log.service,
    log.status,
    log.latencyMs,
    log.details,
  ]);

  const csvContent = buildCsvContent(headers, rows);
  const filename = `ledgerguard-${tenantSlug}-audit-log-${todayDateStamp()}.csv`;
  triggerDownload(csvContent, filename);
}
