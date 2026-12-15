import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useT } from '../../stores/useLocaleStore';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { Select } from './Select';
import { TableSkeleton } from './Skeleton';

interface DataTableProps<TData> {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  searchPlaceholder?: string;
  enableSelection?: boolean;
  onSelectionChange?: (selectedRows: TData[]) => void;
  toolbarExtra?: ReactNode;
  bulkActions?: (selectedRows: TData[], clearSelection: () => void) => ReactNode;
  onRowClick?: (row: TData) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  initialPageSize?: number;
}

export function DataTable<TData>({
  data,
  columns,
  searchPlaceholder,
  enableSelection = false,
  toolbarExtra,
  bulkActions,
  onRowClick,
  loading = false,
  error = null,
  onRetry,
  initialPageSize = 8,
}: DataTableProps<TData>) {
  const { t, isRtl } = useT();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const selectionColumn: ColumnDef<TData, unknown> = {
    id: '__select__',
    header: ({ table }) => (
      <input
        type="checkbox"
        checked={table.getIsAllPageRowsSelected()}
        onChange={table.getToggleAllPageRowsSelectedHandler()}
        className="h-3.5 w-3.5 rounded border-slate-300 text-[#142A43] focus:ring-[#65B9E8] cursor-pointer"
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <div onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          className="h-3.5 w-3.5 rounded border-slate-300 text-[#142A43] focus:ring-[#65B9E8] cursor-pointer"
          aria-label="Select row"
        />
      </div>
    ),
    size: 36,
  };

  const finalColumns = enableSelection ? [selectionColumn, ...columns] : columns;

  const table = useReactTable({
    data,
    columns: finalColumns,
    state: {
      sorting,
      globalFilter,
      rowSelection,
    },
    enableRowSelection: enableSelection,
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: { pageSize: initialPageSize },
    },
  });

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const clearSelection = () => setRowSelection({});

  return (
    <div className="bg-white border border-slate-200/90 rounded-lg shadow-[0_1px_2px_rgba(20,42,67,0.04)] overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={globalFilter ?? ''}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder ?? t.common.search}
            className="w-full ps-8 pe-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/25 transition-colors"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">{toolbarExtra}</div>
      </div>

      {/* Bulk action bar */}
      {enableSelection && selectedRows.length > 0 && bulkActions && (
        <div className="px-4 py-2 bg-[#142A43] text-white flex items-center justify-between gap-3 text-xs">
          <span className="font-medium">
            {selectedRows.length} {t.common.selected}
          </span>
          <div className="flex items-center gap-2">
            {bulkActions(selectedRows, clearSelection)}
          </div>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <TableSkeleton rows={6} cols={Math.min(finalColumns.length, 6)} />
      ) : error ? (
        <ErrorState
          title={t.common.errorTitle}
          description={error}
          onRetry={onRetry}
          retryLabel={t.common.retry}
        />
      ) : table.getRowModel().rows.length === 0 ? (
        <EmptyState title={t.common.noData} description={t.common.noDataHint} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="bg-slate-50/90 border-b border-slate-200">
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort() && header.id !== '__select__';
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                        className={`px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-start whitespace-nowrap select-none ${
                          canSort ? 'cursor-pointer hover:text-[#142A43]' : ''
                        }`}
                      >
                        <div className="inline-flex items-center gap-1">
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                          {canSort && (
                            <span className="text-slate-400">
                              {sorted === 'asc' ? (
                                <ArrowUp className="w-3 h-3 text-[#142A43]" />
                              ) : sorted === 'desc' ? (
                                <ArrowDown className="w-3 h-3 text-[#142A43]" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 opacity-60" />
                              )}
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={`transition-colors ${
                    row.getIsSelected() ? 'bg-[#65B9E8]/10' : 'hover:bg-slate-50/80'
                  } ${onRowClick ? 'cursor-pointer' : ''}`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3.5 py-2.5 text-slate-700 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && table.getFilteredRowModel().rows.length > 0 && (
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div>
            {t.common.showing}{' '}
            <span className="font-medium text-[#142A43] tabular-nums">
              {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}–
              {Math.min(
                (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                table.getFilteredRowModel().rows.length
              )}
            </span>{' '}
            {t.common.of}{' '}
            <span className="font-medium text-[#142A43] tabular-nums">
              {table.getFilteredRowModel().rows.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Select
              size="xs"
              searchable={false}
              className="w-28"
              ariaLabel={t.common.perPage}
              value={String(table.getState().pagination.pageSize)}
              onChange={(val) => table.setPageSize(Number(val))}
              options={[8, 15, 25, 50].map((sz) => ({
                value: String(sz),
                label: `${sz} / ${t.common.page}`,
              }))}
            />
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label={t.common.prev}
            >
              {isRtl ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </button>
            <span className="px-2 font-medium text-[#142A43] tabular-nums">
              {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}
            </span>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label={t.common.next}
            >
              {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
