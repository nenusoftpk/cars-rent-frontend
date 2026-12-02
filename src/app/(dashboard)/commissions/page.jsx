'use client';

import { useState, useMemo } from 'react';
import { toast } from 'sonner';
import {
  Wallet,
  TrendingUp,
  HandCoins,
  Clock,
  Plus,
  Eye,
  Ban,
  Search,
  Filter,
} from 'lucide-react';

import PageHeader from '@/components/layout/PageHeader';
import PageContainer from '@/components/layout/PageContainer';
import PermissionGuard from '@/components/layout/PermissionGuard';
import StatCard from '@/components/common/StatCard';
import SectionCard from '@/components/common/SectionCard';
import StatusBadge from '@/components/common/StatusBadge';
import NetworkError from '@/components/feedback/NetworkError';
import EmptyState from '@/components/common/EmptyState';
import NoResults from '@/components/common/NoResults';
import Pagination from '@/components/tables/Pagination';
import FilterPanel from '@/components/filters/FilterPanel';
import SearchInput from '@/components/filters/SearchInput';
import SelectFilter from '@/components/filters/SelectFilter';
import PageSizeSelector from '@/components/filters/PageSizeSelector';
import DataTable from '@/components/tables/DataTable';
import TableActions from '@/components/tables/TableActions';
import AppModal from '@/components/modals/AppModal';
import ConfirmDialog from '@/components/modals/ConfirmDialog';
import Form from '@/components/forms/Form';
import FormInput from '@/components/forms/FormInput';
import FormSelect from '@/components/forms/FormSelect';
import FormDatePicker from '@/components/forms/FormDatePicker';
import MoneyInput from '@/components/forms/MoneyInput';
import PaymentMethodPicker from '@/features/bookings/PaymentMethodPicker';

import {
  useGetCommissionsQuery,
  useGetCommissionSummaryQuery,
  useGetOwnerPayoutsQuery,
  useCreateOwnerPayoutMutation,
  useVoidOwnerPayoutMutation,
  useGetCommissionQuery,
} from '@/redux/api/commissionApi';
import { errorMessage } from '@/redux/api/baseApi';
import { useListParams } from '@/hooks/useListParams';
import { useAuth } from '@/hooks/useAuth';
import { formatPKR } from '@/lib/money';
import { fmtDate, fmtDateTime, toDay } from '@/lib/dates';
import { uid, cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';

// ======================================================
// CONSTANTS
// ======================================================

const DEFAULTS = { sort: 'finalizedAt:desc', pageSize: 20, tab: 'ledger' };

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Fully Paid' },
];

const PAYOUT_STATUS_OPTIONS = [
  { value: 'completed', label: 'Completed' },
  { value: 'void', label: 'Voided' },
];

const statusTone = (s) => {
  if (s === 'paid' || s === 'completed') return 'success';
  if (s === 'partially_paid') return 'warning';
  if (s === 'void') return 'danger';
  return 'neutral';
};

// ======================================================
// MAIN PAGE
// ======================================================

export default function CommissionsPage() {
  const { can } = useAuth();
  const { params, setParams, reset, hasFilters, apiParams } = useListParams(DEFAULTS);

  const tab = params.tab || 'ledger';
  const isLedger = tab === 'ledger';
  const isPayouts = tab === 'payouts';

  // ---------- Queries ----------
  const {
    data: summary,
    isLoading: summaryLoading,
  } = useGetCommissionSummaryQuery({
    from: params.from,
    to: params.to,
  });

  const {
    data: ledgerData,
    isLoading: ledgerLoading,
    isFetching: ledgerFetching,
    error: ledgerError,
    refetch: refetchLedger,
  } = useGetCommissionsQuery(
    {
      ...apiParams,
      status: params.status,
      search: params.search,
      from: params.from,
      to: params.to,
    },
    { skip: !isLedger }
  );

  const {
    data: payoutData,
    isLoading: payoutLoading,
    isFetching: payoutFetching,
    error: payoutError,
    refetch: refetchPayouts,
  } = useGetOwnerPayoutsQuery(
    {
      ...apiParams,
      status: params.payoutStatus,
      from: params.from,
      to: params.to,
    },
    { skip: !isPayouts }
  );

  // ---------- Local UI state ----------
  const [viewId, setViewId] = useState(null);
  const [payoutModal, setPayoutModal] = useState(false);
  const [voidTarget, setVoidTarget] = useState(null);
  const [selectedLedgers, setSelectedLedgers] = useState([]); // for bulk payout

  // ---------- Mutations ----------
  const [createPayout, { isLoading: creatingPayout }] = useCreateOwnerPayoutMutation();
  const [voidPayout, { isLoading: voiding }] = useVoidOwnerPayoutMutation();

  // ---------- Helpers ----------
  const toggleLedger = (ledger) => {
    setSelectedLedgers((prev) => {
      const exists = prev.find((x) => x.id === ledger.id);
      if (exists) return prev.filter((x) => x.id !== ledger.id);
      return [...prev, ledger];
    });
  };

  const openPayoutModal = (ledger = null) => {
    if (ledger) {
      setSelectedLedgers([ledger]);
    }
    setPayoutModal(true);
  };

  const handleVoid = async () => {
    if (!voidTarget) return;
    try {
      await voidPayout({
        id: voidTarget.id,
        reason: 'Voided by administrator',
      }).unwrap();
      toast.success('Payout voided successfully');
      setVoidTarget(null);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  // ---------- Columns ----------
  const ledgerColumns = [
    {
      key: 'select',
      header: '',
      render: (row) =>
        row.status !== 'paid' ? (
          <input
            type="checkbox"
            className="size-4 accent-primary cursor-pointer"
            checked={!!selectedLedgers.find((x) => x.id === row.id)}
            onChange={() => toggleLedger(row)}
          />
        ) : null,
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (row) => (
        <div>
          <p className="font-semibold">{row.ownerName || '—'}</p>
          <p className="text-xs text-muted">{row.ownerMobile}</p>
        </div>
      ),
    },
    {
      key: 'car',
      header: 'Car / Booking',
      render: (row) => (
        <div>
          <p className="text-sm font-medium">{row.carId?.slice(-6) || '—'}</p>
          <p className="text-xs text-muted">Booking {row.bookingId?.slice(-6)}</p>
        </div>
      ),
    },
    {
      key: 'shares',
      header: 'Shares',
      render: (row) => (
        <div className="text-sm">
          <p>
            Owner: <b className="text-primary">{formatPKR(row.ownerShare)}</b>
          </p>
          <p className="text-xs text-muted">
            Business: {formatPKR(row.businessShare)}
          </p>
        </div>
      ),
    },
    {
      key: 'settlement',
      header: 'Settlement',
      render: (row) => (
        <div className="text-sm">
          <p>
            Paid: <b className="text-success">{formatPKR(row.ownerPaid)}</b>
          </p>
          <p>
            Remaining:{' '}
            <b className={row.ownerRemaining > 0 ? 'text-danger' : 'text-success'}>
              {formatPKR(row.ownerRemaining)}
            </b>
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge status={row.status.replace('_', ' ')} tone={statusTone(row.status)} />
      ),
    },
    {
      key: 'date',
      header: 'Finalized',
      render: (row) => (
        <span className="text-xs text-muted">{fmtDate(row.finalizedAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <TableActions
          actions={[
            {
              label: 'View Details',
              icon: Eye,
              onClick: () => setViewId(row.id),
            },
            {
              label: 'Record Payout',
              icon: HandCoins,
              onClick: () => openPayoutModal(row),
              hidden: row.status === 'paid',
            },
          ]}
        />
      ),
    },
  ];

  const payoutColumns = [
    {
      key: 'number',
      header: 'Payout #',
      render: (row) => <b className="tracking-wide">{row.payoutNumber}</b>,
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (row) => (
        <div>
          <p className="font-semibold">{row.ownerName}</p>
          <p className="text-xs text-muted">{row.ownerMobile}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (row) => (
        <b className={row.status === 'void' ? 'text-muted line-through' : 'text-success'}>
          {formatPKR(row.amount)}
        </b>
      ),
    },
    {
      key: 'method',
      header: 'Method',
      render: (row) => <span className="capitalize">{row.method}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      render: (row) => fmtDate(row.paymentDate),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge status={row.status} tone={statusTone(row.status)} />
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (row) =>
        row.status === 'completed' ? (
          <TableActions
            actions={[
              {
                label: 'Void Payout',
                icon: Ban,
                danger: true,
                onClick: () => setVoidTarget(row),
              },
            ]}
          />
        ) : null,
    },
  ];

  // ---------- Render ----------
  return (
    <PermissionGuard perm="reports.view">
      <PageHeader
        title="Commission & Owner Settlements"
        subtitle="Track third-party car commissions and pay owners."
        actions={
          selectedLedgers.length > 0 && (
            <button
              className="btn btn-primary"
              onClick={() => setPayoutModal(true)}
            >
              <HandCoins size={16} />
              Pay Selected ({selectedLedgers.length})
            </button>
          )
        }
      />

      <PageContainer>
        {/* Summary Cards */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            loading={summaryLoading}
            icon={TrendingUp}
            tone="blue"
            label="Business Share"
            value={formatPKR(summary?.businessCommissionEarned)}
            hint="Earned from commission cars"
          />
          <StatCard
            loading={summaryLoading}
            icon={Wallet}
            tone="green"
            label="Owner Share Total"
            value={formatPKR(summary?.ownerCommissionTotal)}
            hint="Total due to owners"
          />
          <StatCard
            loading={summaryLoading}
            icon={HandCoins}
            tone="orange"
            label="Paid to Owners"
            value={formatPKR(summary?.ownerAmountPaid)}
            hint={`${summary?.payoutCount || 0} payouts`}
          />
          <StatCard
            loading={summaryLoading}
            icon={Clock}
            tone="red"
            label="Outstanding"
            value={formatPKR(summary?.ownerAmountRemaining)}
            hint={`${summary?.pendingCount || 0} pending records`}
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mt-2 mb-1">
          <button
            className={cn(
              'btn btn-sm',
              isLedger ? 'btn-primary' : 'btn-neutral'
            )}
            onClick={() => setParams({ tab: 'ledger' })}
          >
            Commission Ledger
          </button>
          <button
            className={cn(
              'btn btn-sm',
              isPayouts ? 'btn-primary' : 'btn-neutral'
            )}
            onClick={() => setParams({ tab: 'payouts' })}
          >
            Owner Payouts
          </button>
        </div>

        {/* Filters */}
        <FilterPanel onReset={reset} cols="sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label">Search Owner</label>
            <SearchInput
              value={params.search || ''}
              onChange={(v) => setParams({ search: v })}
              placeholder="Owner name or mobile…"
            />
          </div>

          {isLedger ? (
            <SelectFilter
              label="Status"
              value={params.status || ''}
              onChange={(v) => setParams({ status: v })}
              options={STATUS_OPTIONS}
              allLabel="All Statuses"
            />
          ) : (
            <SelectFilter
              label="Status"
              value={params.payoutStatus || ''}
              onChange={(v) => setParams({ payoutStatus: v })}
              options={PAYOUT_STATUS_OPTIONS}
              allLabel="All Statuses"
            />
          )}

          <div>
            <label className="label">From Date</label>
            <input
              type="date"
              className="input"
              value={params.from || ''}
              onChange={(e) => setParams({ from: e.target.value })}
            />
          </div>
          <div>
            <label className="label">To Date</label>
            <input
              type="date"
              className="input"
              value={params.to || ''}
              onChange={(e) => setParams({ to: e.target.value })}
            />
          </div>
        </FilterPanel>

        {/* Content */}
        <SectionCard
          title={isLedger ? 'Commission Ledger' : 'Owner Payouts'}
          actions={
            isLedger && selectedLedgers.length > 0 && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setPayoutModal(true)}
              >
                <Plus size={14} />
                Create Payout ({selectedLedgers.length})
              </button>
            )
          }
        >
          {isLedger ? (
            <DataTable
              columns={ledgerColumns}
              data={ledgerData}
              isLoading={ledgerLoading}
              isFetching={ledgerFetching}
              error={ledgerError}
              onRetry={refetchLedger}
              onPage={(p) => setParams({ page: p }, { keepPage: true })}
              onPageSize={(n) => setParams({ pageSize: n })}
              hasFilters={hasFilters}
              onReset={reset}
              noun="commission records"
              emptyTitle="No commission records yet"
              emptyMessage="Commission records appear automatically when a commission car is returned."
            />
          ) : (
            <DataTable
              columns={payoutColumns}
              data={payoutData}
              isLoading={payoutLoading}
              isFetching={payoutFetching}
              error={payoutError}
              onRetry={refetchPayouts}
              onPage={(p) => setParams({ page: p }, { keepPage: true })}
              onPageSize={(n) => setParams({ pageSize: n })}
              hasFilters={hasFilters}
              onReset={reset}
              noun="payouts"
              emptyTitle="No payouts recorded"
              emptyMessage="Record a payout from the Commission Ledger tab."
            />
          )}
        </SectionCard>
      </PageContainer>

      {/* ---------- View Ledger Modal ---------- */}
      {viewId && (
        <LedgerDetailModal id={viewId} onClose={() => setViewId(null)} />
      )}

      {/* ---------- Create Payout Modal ---------- */}
      <CreatePayoutModal
        open={payoutModal}
        ledgers={selectedLedgers}
        onClose={() => {
          setPayoutModal(false);
          setSelectedLedgers([]);
        }}
        onSuccess={() => {
          setPayoutModal(false);
          setSelectedLedgers([]);
          refetchLedger();
        }}
      />

      {/* ---------- Void Confirm ---------- */}
      <ConfirmDialog
        open={!!voidTarget}
        danger
        title="Void this payout?"
        message={`Payout ${voidTarget?.payoutNumber} of ${formatPKR(
          voidTarget?.amount
        )} will be voided and the balance will be restored to the owner.`}
        confirmLabel="Yes, Void Payout"
        loading={voiding}
        onConfirm={handleVoid}
        onCancel={() => setVoidTarget(null)}
      />
    </PermissionGuard>
  );
}

// ======================================================
// LEDGER DETAIL MODAL
// ======================================================

function LedgerDetailModal({ id, onClose }) {
  const { data, isLoading, error } = useGetCommissionQuery(id, { skip: !id });

  return (
    <AppModal
      open={!!id}
      onClose={onClose}
      title="Commission Record"
      size="md"
      footer={
        <button className="btn btn-neutral" onClick={onClose}>
          Close
        </button>
      }
    >
      {isLoading ? (
        <div className="space-y-3">
          <div className="skeleton h-20" />
          <div className="skeleton h-32" />
        </div>
      ) : error ? (
        <NetworkError error={error} />
      ) : data ? (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-muted text-xs">Owner</p>
              <p className="font-semibold">{data.ownerName}</p>
              <p className="text-xs">{data.ownerMobile}</p>
            </div>
            <div>
              <p className="text-muted text-xs">Status</p>
              <StatusBadge
                status={data.status.replace('_', ' ')}
                tone={statusTone(data.status)}
              />
            </div>
          </div>

          <div className="rounded-xl border border-line p-3 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted">Eligible Rental Income</span>
              <b>{formatPKR(data.eligibleRentalIncome)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Eligible Expenses</span>
              <b>{formatPKR(data.eligibleExpenses)}</b>
            </div>
            <div className="flex justify-between border-t border-line pt-1.5">
              <span className="font-semibold">Net Profit</span>
              <b>{formatPKR(data.netProfit)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">
                Business Share ({data.businessPercentage}%)
              </span>
              <b className="text-primary">{formatPKR(data.businessShare)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">
                Owner Share ({data.ownerPercentage}%)
              </span>
              <b className="text-success">{formatPKR(data.ownerShare)}</b>
            </div>
          </div>

          <div className="rounded-xl bg-soft border border-line p-3 space-y-1">
            <div className="flex justify-between">
              <span>Paid to Owner</span>
              <b className="text-success">{formatPKR(data.ownerPaid)}</b>
            </div>
            <div className="flex justify-between">
              <span>Remaining</span>
              <b className={data.ownerRemaining > 0 ? 'text-danger' : ''}>
                {formatPKR(data.ownerRemaining)}
              </b>
            </div>
          </div>

          {data.payouts?.length > 0 && (
            <div>
              <p className="font-semibold mb-2">Related Payouts</p>
              <ul className="space-y-1">
                {data.payouts.map((p) => (
                  <li
                    key={p.id}
                    className="flex justify-between text-xs border-b border-line py-1.5"
                  >
                    <span>
                      {p.payoutNumber} · {fmtDate(p.paymentDate)}
                    </span>
                    <b>{formatPKR(p.amount)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}
    </AppModal>
  );
}

// ======================================================
// CREATE PAYOUT MODAL
// ======================================================

function CreatePayoutModal({ open, ledgers, onClose, onSuccess }) {
  const [createPayout, { isLoading }] = useCreateOwnerPayoutMutation();

  const form = useForm({
    defaultValues: {
      method: 'Cash',
      paymentDate: toDay(),
      reference: '',
      notes: '',
    },
  });

  // Pre-fill amounts = remaining
  const defaultAllocations = useMemo(() => {
    return (ledgers || []).map((l) => ({
      ledgerId: l.id,
      amount: l.ownerRemaining,
      max: l.ownerRemaining,
      ownerName: l.ownerName,
    }));
  }, [ledgers]);

  const [allocations, setAllocations] = useState([]);

  // Sync when modal opens
  useState(() => {
    if (open) {
      setAllocations(defaultAllocations);
      form.reset({
        method: 'Cash',
        paymentDate: toDay(),
        reference: '',
        notes: '',
      });
    }
  });

  // Better effect
  if (open && allocations.length === 0 && defaultAllocations.length > 0) {
    setAllocations(defaultAllocations);
  }

  const total = allocations.reduce((s, a) => s + (Number(a.amount) || 0), 0);

  const updateAmount = (idx, value) => {
    setAllocations((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], amount: value };
      return next;
    });
  };

  const onSubmit = async (values) => {
    if (allocations.length === 0) {
      toast.error('No ledgers selected');
      return;
    }

    const invalid = allocations.some(
      (a) => !a.amount || Number(a.amount) <= 0 || Number(a.amount) > a.max + 0.01
    );
    if (invalid) {
      toast.error('Please enter valid amounts (not exceeding remaining balance)');
      return;
    }

    try {
      await createPayout({
        allocations: allocations.map((a) => ({
          ledgerId: a.ledgerId,
          amount: Number(a.amount),
        })),
        method: values.method?.toLowerCase() || 'cash',
        paymentDate: values.paymentDate,
        reference: values.reference,
        notes: values.notes,
        idempotencyKey: uid('opy'),
      }).unwrap();

      toast.success('Owner payout recorded successfully');
      onSuccess?.();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <AppModal
      open={open}
      onClose={onClose}
      title="Record Owner Payout"
      subtitle="Pay outstanding commission to the car owner"
      size="md"
      footer={
        <>
          <button className="btn btn-neutral" onClick={onClose} disabled={isLoading}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            form="payout-form"
            type="submit"
            disabled={isLoading || total <= 0}
          >
            <HandCoins size={16} />
            {isLoading ? 'Saving…' : `Pay ${formatPKR(total)}`}
          </button>
        </>
      }
    >
      <Form id="payout-form" form={form} onSubmit={onSubmit} className="space-y-4">
        {/* Selected ledgers */}
        <div className="space-y-2 max-h-56 overflow-y-auto">
          {allocations.map((a, idx) => (
            <div
              key={a.ledgerId}
              className="flex items-center gap-3 rounded-xl border border-line p-3"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{a.ownerName}</p>
                <p className="text-xs text-muted">
                  Remaining: {formatPKR(a.max)}
                </p>
              </div>
              <div className="w-32">
                <MoneyInput
                  name={`alloc_${idx}`}
                  label=""
                  value={a.amount}
                  onChange={(v) => updateAmount(idx, v)}
                  compact
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-between text-sm font-bold border-t border-line pt-2">
          <span>Total Payout</span>
          <span className="text-primary">{formatPKR(total)}</span>
        </div>

        <PaymentMethodPicker name="method" />

        <div className="grid sm:grid-cols-2 gap-3">
          <FormDatePicker name="paymentDate" label="Payment Date" required />
          <FormInput name="reference" label="Reference / Txn ID" placeholder="Optional" />
        </div>

        <FormInput name="notes" label="Notes" placeholder="Optional notes" />
      </Form>
    </AppModal>
  );
}