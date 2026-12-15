import type { ColumnDef } from '@tanstack/react-table';
import { Eye, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { formatDateTime } from '../../i18n/formatters';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import type { AuditLog } from '../../types/domain';

export function AuditLogsPage() {
  const { t, locale } = useT();
  const { auditLogs, refreshAuditLogs } = useInventoryStore();
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAuditLogs();
    } finally {
      setRefreshing(false);
    }
  };

  const columns: ColumnDef<AuditLog, unknown>[] = [
    {
      accessorKey: 'timestamp',
      header: t.admin.timestamp,
      cell: ({ row }) => (
        <span className="text-slate-500 whitespace-nowrap">
          {formatDateTime(row.original.timestamp, locale)}
        </span>
      ),
    },
    { accessorKey: 'userName', header: t.admin.userCol },
    {
      accessorKey: 'module',
      header: t.admin.module,
      cell: ({ row }) => <Badge tone="navy">{row.original.module}</Badge>,
    },
    {
      accessorKey: 'action',
      header: t.admin.action,
      cell: ({ row }) => (
        <span className="font-mono text-[11px] font-semibold text-[#142A43]">
          {row.original.action}
        </span>
      ),
    },
    { accessorKey: 'recordLabel', header: t.admin.record },
    {
      accessorKey: 'ipAddress',
      header: t.admin.ipAddress,
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-slate-500">{row.original.ipAddress}</span>
      ),
    },
    {
      accessorKey: 'outcome',
      header: t.admin.outcome,
      cell: ({ row }) => (
        <Badge tone={row.original.outcome === 'success' ? 'success' : 'danger'}>
          {row.original.outcome}
        </Badge>
      ),
    },
    {
      id: 'diff',
      header: t.common.actions,
      cell: ({ row }) => (
        <Button size="xs" variant="ghost" onClick={() => setSelected(row.original)}>
          <Eye className="w-3.5 h-3.5" />
          <span>{t.ops.viewDiff}</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.admin.auditLogsTitle}
        subtitle={t.admin.auditLogsSub}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.auditLogs }]}
        actions={
          <Button variant="secondary" size="sm" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{t.common.retry}</span>
          </Button>
        }
      />
      <DataTable
        data={auditLogs}
        columns={columns}
        searchPlaceholder={t.admin.auditSearch}
      />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.action} · ${selected.recordLabel}` : ''}
        subtitle={selected ? `${selected.userName} · ${formatDateTime(selected.timestamp, locale)}` : ''}
        size="lg"
      >
        {selected && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="border border-slate-200 rounded-md p-3 bg-slate-50">
              <div className="font-semibold text-[#142A43] mb-2">{t.ops.beforeValues}</div>
              <pre className="text-[11px] font-mono text-slate-700 whitespace-pre-wrap break-all">
                {JSON.stringify(selected.previousValues ?? {}, null, 2)}
              </pre>
            </div>
            <div className="border border-slate-200 rounded-md p-3 bg-slate-50">
              <div className="font-semibold text-[#142A43] mb-2">{t.ops.afterValues}</div>
              <pre className="text-[11px] font-mono text-slate-700 whitespace-pre-wrap break-all">
                {JSON.stringify(selected.newValues ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
