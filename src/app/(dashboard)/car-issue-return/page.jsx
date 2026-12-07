'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  KeyRound,
  Undo2,
  Printer,
  CircleCheck,
  TriangleAlert,
  Check,
  X,
  AlertTriangle,
  Minus,
} from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import PageContainer from '@/components/layout/PageContainer';
import PermissionGuard from '@/components/layout/PermissionGuard';
import SectionCard from '@/components/common/SectionCard';
import Tabs from '@/components/common/Tabs';
import SmartImage, { Avatar } from '@/components/common/SmartImage';
import EmptyState from '@/components/common/EmptyState';
import Form from '@/components/forms/Form';
import FormInput from '@/components/forms/FormInput';
import FormSelect from '@/components/forms/FormSelect';
import FormDatePicker from '@/components/forms/FormDatePicker';
import FormTimePicker from '@/components/forms/FormTimePicker';
import FormPhotoUpload from '@/components/forms/FormPhotoUpload';
import MoneyInput from '@/components/forms/MoneyInput';
import PaymentMethodPicker from '@/features/bookings/PaymentMethodPicker';
import { issueSchema, returnSchema } from '@/validations';
import { FUEL_LEVELS } from '@/constants';
import {
  useGetBookingsQuery,
  useGetBookingQuery,
} from '@/redux/api/bookingApi';
import {
  useIssueCarMutation,
  useReturnCarMutation,
  useGetBookingInspectionsQuery,
} from '@/redux/api/carInspectionApi';
import { useAddPaymentMutation } from '@/redux/api/paymentApi';
import { useGetStaffQuery } from '@/redux/api/staffApi';
import { errorMessage } from '@/redux/api/baseApi';
import { useListParams } from '@/hooks/useListParams';
import { useAuth } from '@/hooks/useAuth';
import { calcReturn } from '@/lib/pricing';
import { formatPKR, formatNum } from '@/lib/money';
import { fmtDateTime, toDay, joinDT } from '@/lib/dates';
import { useInspectionPrint } from '@/features/bookings/useInspectionPrint';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

// ======================================================
// CHECKLIST (must match backend DEFAULT_CHECKLIST)
// ======================================================

const DEFAULT_CHECKLIST = [
  { key: 'external_cleanliness', label: 'External Cleanliness' },
  { key: 'internal_cleanliness', label: 'Internal Cleanliness' },
  { key: 'music_system', label: 'Music System' },
  { key: 'air_conditioning', label: 'Air Conditioning' },
  { key: 'spare_tyre_tools', label: 'Spare Tyre & Tools' },
  { key: 'wipers', label: 'Wipers' },
  { key: 'headlights_indicators', label: 'Head Lights & Indicators' },
  { key: 'side_mirrors', label: 'Side Mirrors' },
  { key: 'rear_view_mirror', label: 'Rear view Mirror' },
  { key: 'car_dashboard', label: 'Car Dashboard' },
  { key: 'brakes', label: 'Brakes' },
  { key: 'rim_tire', label: 'Rim & Tire' },
  { key: 'hub_caps', label: 'Hub Caps' },
  { key: 'cigarette_lighter', label: 'Cigarettes Lighter' },
];

const STATUS_OPTIONS = [
  { value: 'ok', label: 'OK' },
  { value: 'not_ok', label: 'Not OK' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'missing', label: 'Missing' },
];

const FUEL = FUEL_LEVELS.map((f) => ({ value: f, label: f }));

const DEFAULT_SETTINGS = {
  graceHours: 1,
  kmLimitPerDay: 0,
  extraKmRate: 0,
};

// ======================================================
// HELPERS
// ======================================================

const finish = (b, r, key, status) => ({
  ...b,
  ...(r?.booking ? r.booking : { status, displayStatus: status }),
  ...(r?.total != null
    ? { total: r.total, balance: Math.max(r.total - (b?.paid || 0), 0) }
    : {}),
  [key]: r?.inspection || r?.booking?.[key] || b?.[key],
});

const buildDefaultChecklist = () =>
  DEFAULT_CHECKLIST.map((item) => ({
    key: item.key,
    label: item.label,
    status: 'ok',
    notes: '',
  }));

const mergeIssueChecklist = (issueInspection) => {
  const fromIssue = Array.isArray(issueInspection?.checklist)
    ? issueInspection.checklist
    : [];
  const map = new Map(fromIssue.map((i) => [i.key, i]));

  return DEFAULT_CHECKLIST.map((def) => {
    const existing = map.get(def.key);
    return {
      key: def.key,
      label: def.label,
      status: existing?.status || 'ok',
      notes: existing?.notes || '',
    };
  });
};

// Visual indicator for comparative checklist
function StatusIcon({ status, size = 16 }) {
  if (status === 'ok')
    return <Check size={size} className="text-success shrink-0" />;
  if (status === 'damaged')
    return <AlertTriangle size={size} className="text-warning shrink-0" />;
  if (status === 'missing' || status === 'not_ok')
    return <X size={size} className="text-danger shrink-0" />;
  return <Minus size={size} className="text-muted shrink-0" />;
}

function ComparativeCell({ issueStatus, returnStatus }) {
  const issueOk = issueStatus === 'ok';
  const returnOk = returnStatus === 'ok';

  // Double tick = OK on both
  if (issueOk && returnOk) {
    return (
      <span className="inline-flex items-center gap-0.5 text-success font-semibold text-xs">
        <Check size={14} />
        <Check size={14} />
      </span>
    );
  }

  // Issue OK, Return not OK → single tick + missing indicator
  if (issueOk && !returnOk) {
    return (
      <span className="inline-flex items-center gap-1 text-xs">
        <Check size={14} className="text-success" />
        <StatusIcon status={returnStatus} size={14} />
      </span>
    );
  }

  // Issue not OK
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <StatusIcon status={issueStatus} size={14} />
      <StatusIcon status={returnStatus} size={14} />
    </span>
  );
}

// ======================================================
// BOOKING PICKER
// ======================================================

function BookingPick({ mode, value, onChange }) {
  const { data, isLoading } = useGetBookingsQuery({
    view: mode === 'issue' ? 'reserved' : 'active',
    pageSize: 100,
    sort: 'pickupAt:asc',
  });

  return (
    <div className="max-w-xl">
      <label className="label" htmlFor="bk-pick">
        {mode === 'issue'
          ? 'Select booking to hand over'
          : 'Select active rental to take back'}{' '}
        <span className="text-danger">*</span>
      </label>
      <select
        id="bk-pick"
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={isLoading}
      >
        <option value="">
          {isLoading
            ? 'Loading…'
            : data?.items?.length
              ? 'Choose a booking…'
              : 'No bookings available'}
        </option>
        {data?.items?.map((b) => (
          <option key={b.id} value={b.id}>
            {b.number} - {b.customerName} - {b.carName} ({b.carPlate})
            {b.isOverdue ? ' - OVERDUE' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}

function BookingCard({ b }) {
  return (
    <div className="rounded-2xl bg-soft border border-line p-3 grid sm:grid-cols-[auto_1fr_1fr] gap-4 items-center">
      <SmartImage
        src={b.carImage}
        alt={b.carName}
        width={150}
        height={90}
        className="w-32 h-auto"
      />
      <div>
        <p className="font-extrabold">
          {b.carName}{' '}
          <span className="text-muted font-medium">· {b.carPlate}</span>
        </p>
        <p className="text-xs text-muted">{b.number}</p>
        <p className="text-xs mt-1">
          Pick up: <b>{fmtDateTime(b.pickupAt)}</b>
        </p>
        <p className={`text-xs ${b.isOverdue ? 'text-danger' : ''}`}>
          Due back: <b>{fmtDateTime(b.returnAt)}</b>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Avatar src={b.customerPhoto} name={b.customerName} size={44} />
        <div>
          <b>{b.customerName}</b>
          <p className="text-xs text-muted">{b.customerMobile}</p>
          <p className="text-xs">
            Balance:{' '}
            <b className={b.balance > 0 ? 'text-danger' : 'text-success'}>
              {formatPKR(b.balance)}
            </b>
          </p>
        </div>
      </div>
    </div>
  );
}

function Done({ b, kind, onAgain }) {
  const { printHandover, printReturn, busy } = useInspectionPrint();
  return (
    <SectionCard>
      <EmptyState
        icon={CircleCheck}
        title={
          kind === 'issue' ? 'Car issued successfully' : 'Car returned successfully'
        }
        message={`${b.number} · ${b.customerName} · ${b.carName} (${b.carPlate})`}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() =>
                kind === 'issue' ? printHandover(b) : printReturn(b)
              }
            >
              <Printer size={16} />
              {kind === 'issue' ? 'Print Handover Form' : 'Print Return Form'}
            </button>
            <Link href={`/bookings/${b.id}`} className="btn btn-neutral">
              View Booking
            </Link>
            <button className="btn btn-outline" onClick={onAgain}>
              {kind === 'issue' ? 'Issue Another Car' : 'Return Another Car'}
            </button>
          </div>
        }
      />
    </SectionCard>
  );
}

// ======================================================
// CHECKLIST EDITOR (Issue)
// ======================================================

function ChecklistEditor({ value = [], onChange }) {
  const items = value.length ? value : buildDefaultChecklist();

  const update = (key, patch) => {
    const next = items.map((item) =>
      item.key === key ? { ...item, ...patch } : item
    );
    onChange(next);
  };

  const markAllOk = () => {
    onChange(
      items.map((item) => ({
        ...item,
        status: 'ok',
        notes: '',
      }))
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">
          Tick every item that is OK. Change status only for problems.
        </p>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={markAllOk}
        >
          Mark All OK
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-2">
        {items.map((item) => (
          <div
            key={item.key}
            className={cn(
              'rounded-xl border p-3 space-y-2 transition',
              item.status === 'ok'
                ? 'border-line bg-white'
                : 'border-warning/40 bg-warning/5'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 cursor-pointer select-none min-w-0">
                <input
                  type="checkbox"
                  className="size-4 accent-primary shrink-0"
                  checked={item.status === 'ok'}
                  onChange={(e) =>
                    update(item.key, {
                      status: e.target.checked ? 'ok' : 'not_ok',
                      notes: e.target.checked ? '' : item.notes,
                    })
                  }
                />
                <span className="text-sm font-medium truncate">{item.label}</span>
              </label>

              {item.status !== 'ok' && (
                <select
                  className="input input-sm w-[120px] shrink-0"
                  value={item.status}
                  onChange={(e) => update(item.key, { status: e.target.value })}
                >
                  {STATUS_OPTIONS.filter((o) => o.value !== 'ok').map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {item.status !== 'ok' && (
              <input
                type="text"
                className="input input-sm"
                placeholder="Optional note…"
                value={item.notes || ''}
                onChange={(e) => update(item.key, { notes: e.target.value })}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ======================================================
// COMPARATIVE CHECKLIST (Return)
// ======================================================

function ComparativeChecklist({ issueChecklist = [], value = [], onChange }) {
  const issueMap = useMemo(() => {
    const m = new Map();
    (issueChecklist || []).forEach((i) => m.set(i.key, i));
    return m;
  }, [issueChecklist]);

  const items = value.length
    ? value
    : DEFAULT_CHECKLIST.map((def) => {
        const prev = issueMap.get(def.key);
        return {
          key: def.key,
          label: def.label,
          status: prev?.status === 'ok' ? 'ok' : 'ok', // default return to ok
          notes: '',
        };
      });

  const update = (key, patch) => {
    const next = items.map((item) =>
      item.key === key ? { ...item, ...patch } : item
    );
    onChange(next);
  };

  const markAllOk = () => {
    onChange(items.map((item) => ({ ...item, status: 'ok', notes: '' })));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted space-y-0.5">
          <p>
            <span className="inline-flex items-center gap-0.5 text-success font-semibold">
              <Check size={12} />
              <Check size={12} />
            </span>{' '}
            = OK on issue &amp; return
          </p>
          <p>
            <span className="inline-flex items-center gap-0.5">
              <Check size={12} className="text-success" />
              <X size={12} className="text-danger" />
            </span>{' '}
            = Was OK at issue, problem found on return
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={markAllOk}
        >
          Mark All OK
        </button>
      </div>

      <div className="rounded-xl border border-line overflow-hidden">
        <div className="grid grid-cols-[1fr_90px_1fr] gap-0 bg-soft text-xs font-semibold text-muted px-3 py-2 border-b border-line">
          <span>Item</span>
          <span className="text-center">Compare</span>
          <span>Return Status</span>
        </div>

        {items.map((item) => {
          const issueItem = issueMap.get(item.key);
          const issueStatus = issueItem?.status || 'ok';

          return (
            <div
              key={item.key}
              className={cn(
                'grid grid-cols-[1fr_90px_1fr] gap-2 items-start px-3 py-2.5 border-b border-line last:border-0',
                item.status !== 'ok' && 'bg-warning/5'
              )}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.label}</p>
                {issueItem?.notes && (
                  <p className="text-[11px] text-muted mt-0.5">
                    Issue note: {issueItem.notes}
                  </p>
                )}
              </div>

              <div className="flex justify-center pt-0.5">
                <ComparativeCell
                  issueStatus={issueStatus}
                  returnStatus={item.status}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={item.status === 'ok'}
                      onChange={(e) =>
                        update(item.key, {
                          status: e.target.checked ? 'ok' : 'not_ok',
                          notes: e.target.checked ? '' : item.notes,
                        })
                      }
                    />
                    <span className="text-xs">OK</span>
                  </label>

                  {item.status !== 'ok' && (
                    <select
                      className="input input-sm flex-1"
                      value={item.status}
                      onChange={(e) =>
                        update(item.key, { status: e.target.value })
                      }
                    >
                      {STATUS_OPTIONS.filter((o) => o.value !== 'ok').map(
                        (o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        )
                      )}
                    </select>
                  )}
                </div>

                {item.status !== 'ok' && (
                  <input
                    type="text"
                    className="input input-sm"
                    placeholder="Note about the problem…"
                    value={item.notes || ''}
                    onChange={(e) =>
                      update(item.key, { notes: e.target.value })
                    }
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ======================================================
// ISSUE PANEL
// ======================================================

function IssuePanel({ bookingId, setBookingId }) {
  const { user } = useAuth();
  const { data: b } = useGetBookingQuery(bookingId, { skip: !bookingId });

  const {
    data: staff,
    isLoading: staffLoading,
    isError: staffError,
  } = useGetStaffQuery({
    status: 'active',
    pageSize: 100,
  });

  const [issue, { isLoading }] = useIssueCarMutation();
  const [done, setDone] = useState(null);
  const [checklist, setChecklist] = useState(buildDefaultChecklist);

  const form = useForm({
    resolver: zodResolver(issueSchema),
    defaultValues: {
      bookingId,
      meter: '',
      fuel: 'Full',
      damage: '',
      staffId: user?.id || '',
      photos: [],
    },
  });

  useEffect(() => {
    form.setValue('bookingId', bookingId);
    if (b) form.setValue('meter', b.car?.odometer ?? '');
    setChecklist(buildDefaultChecklist());
  }, [bookingId, b]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    return (
      <Done
        b={done}
        kind="issue"
        onAgain={() => {
          setDone(null);
          setBookingId('');
          form.reset();
          setChecklist(buildDefaultChecklist());
        }}
      />
    );
  }

  const submit = async (v) => {
    try {
      const r = await issue({
        bookingId,
        meter: v.meter,
        fuel: v.fuel,
        damage: v.damage,
        condition: v.damage?.trim() ? 'fair' : 'good',
        photos: v.photos,
        checklist, // ← send full checklist
      }).unwrap();
      toast.success('Car issued successfully');
      setDone(finish(b, r, 'issue', 'On Rent'));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <SectionCard title="1. Select Booking">
        <BookingPick mode="issue" value={bookingId} onChange={setBookingId} />
        {form.formState.errors.bookingId && (
          <p className="field-error">
            {form.formState.errors.bookingId.message}
          </p>
        )}
      </SectionCard>

      {b && (
        <Form form={form} onSubmit={submit} className="space-y-4">
          <SectionCard title="2. Customer and Car">
            <BookingCard b={b} />
            {b.balance > 0 && (
              <p className="mt-3 text-sm flex items-center gap-2 text-orange-600">
                <TriangleAlert size={16} />
                This booking still has {formatPKR(b.balance)} to be received.
              </p>
            )}
          </SectionCard>

          <SectionCard title="3. Car Condition Now">
            <div className="grid sm:grid-cols-3 gap-3">
              <FormInput
                name="meter"
                type="number"
                min={0}
                label="Current Meter Reading (km)"
                required
              />
              <FormSelect
                name="fuel"
                label="Fuel Level"
                required
                options={FUEL}
                placeholder={null}
              />
              <FormSelect
                name="staffId"
                label="Employee Handing Over"
                required
                options={(staff?.items || []).map((employee) => ({
                  value: employee.id,
                  label: employee.name,
                }))}
                placeholder={
                  staffLoading
                    ? 'Loading employees...'
                    : staffError
                      ? 'Unable to load employees'
                      : 'Select employee'
                }
                disabled={staffLoading || staffError}
              />
            </div>
            <FormInput
              name="damage"
              as="textarea"
              label="Damage Already On The Car (if any)"
              className="mt-3"
              placeholder="e.g. Small scratch on front bumper"
            />
            <FormPhotoUpload
              name="photos"
              label="Car Condition Photos"
              className="mt-3"
            />
          </SectionCard>

          <SectionCard title="4. Inspection Checklist">
            <ChecklistEditor value={checklist} onChange={setChecklist} />
          </SectionCard>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-neutral"
              onClick={() => setBookingId('')}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-success btn-lg"
              disabled={isLoading}
            >
              <KeyRound size={18} />
              {isLoading ? 'Saving…' : 'Issue Car'}
            </button>
          </div>
        </Form>
      )}

      {!bookingId && (
        <SectionCard>
          <EmptyState
            icon={KeyRound}
            title="Choose a booking"
            message="Select a reserved booking above to hand the car to the customer."
          />
        </SectionCard>
      )}
    </>
  );
}

// ======================================================
// RETURN PANEL
// ======================================================

function ReturnPanel({ bookingId, setBookingId }) {
  const { user } = useAuth();
  const { data: b } = useGetBookingQuery(bookingId, { skip: !bookingId });

  // Load previous issue inspection (for comparative checklist)
const { data: inspections } = useGetBookingInspectionsQuery(bookingId, {
  skip: !bookingId,
});

const issueInspection = useMemo(() => {
  if (!inspections) return null;

  // New shape: { issue, returnInfo }
  if (inspections.issue) {
    return inspections.issue;
  }

  // Old / array shape
  if (Array.isArray(inspections)) {
    return inspections.find((i) => i.type === "issue") || null;
  }

  return null;
}, [inspections]);

  const {
    data: staff,
    isLoading: staffLoading,
    isError: staffError,
  } = useGetStaffQuery({
    status: 'active',
    pageSize: 100,
  });

  const settings = DEFAULT_SETTINGS;

  const [ret, { isLoading }] = useReturnCarMutation();
  const [addPayment, { isLoading: paying }] = useAddPaymentMutation();
  const [done, setDone] = useState(null);
  const [checklist, setChecklist] = useState([]);

  const now = new Date();
  const form = useForm({
    resolver: zodResolver(returnSchema),
    defaultValues: {
      bookingId,
      returnedDate: toDay(now),
      returnedTime: '10:00',
      meter: '',
      fuel: 'Full',
      damage: '',
      damageCharge: '',
      otherCharge: '',
      payNow: '',
      method: 'Cash',
      photos: [],
      staffId: user?.id || '',
    },
  });

  useEffect(() => {
    form.setValue('bookingId', bookingId);
    form.setValue(
      'returnedTime',
      format(now, 'HH:mm').slice(0, 3) + (now.getMinutes() < 30 ? '00' : '30')
    );
  }, [bookingId]); // eslint-disable-line react-hooks/exhaustive-deps

  // When issue inspection loads, initialise return checklist from it
  useEffect(() => {
    if (issueInspection) {
      setChecklist(mergeIssueChecklist(issueInspection));
    } else {
      setChecklist(buildDefaultChecklist());
    }
  }, [issueInspection]);

  const w = form.watch();
  const calc = useMemo(
    () =>
      b && b.issue
        ? calcReturn({
            booking: b,
            settings,
            returnedAt: joinDT(w.returnedDate, w.returnedTime),
            meterOut: b.issue.meter,
            meterIn: Number(w.meter) || b.issue.meter,
            damageCharge: w.damageCharge,
            otherCharge: w.otherCharge,
          })
        : null,
    [
      b,
      settings,
      w.returnedDate,
      w.returnedTime,
      w.meter,
      w.damageCharge,
      w.otherCharge,
    ]
  );

  if (done) {
    return (
      <Done
        b={done}
        kind="return"
        onAgain={() => {
          setDone(null);
          setBookingId('');
          form.reset();
          setChecklist(buildDefaultChecklist());
        }}
      />
    );
  }

  const submit = async (v) => {
    if (Number(v.payNow) > (calc?.customerPays || 0)) {
      form.setError('payNow', {
        message: `Cannot be more than ${formatPKR(calc.customerPays)}`,
      });
      return;
    }

    try {
      const other = Number(v.otherCharge) || 0;
      const r = await ret({
        bookingId,
        meter: v.meter,
        fuel: v.fuel,
        damage: v.damage,
        condition: v.damage?.trim() ? 'damaged' : 'good',
        photos: v.photos,
        damageCharges: (Number(v.damageCharge) || 0) + other,
        lateCharges: calc.lateCharge,
        extraKmCharges: 0,
        notes:
          other > 0
            ? `Other charges included in damage charges: Rs. ${other}`
            : '',
        checklist, // ← send comparative checklist
      }).unwrap();

      // Record payment directly if amount entered
      const payAmount = Number(v.payNow) || 0;
      if (payAmount > 0) {
        try {
          await addPayment({
            bookingId,
            type: 'Partial', // or 'Full' if it clears the balance
            amount: payAmount,
            method: v.method || 'Cash',
            paymentDate: toDay(),
            note: 'Received on car return',
          }).unwrap();
          toast.success(
            `Car returned and payment of ${formatPKR(payAmount)} recorded`
          );
        } catch (payErr) {
          toast.success('Car returned successfully');
          toast.warning(
            `Payment of ${formatPKR(payAmount)} was not recorded: ${errorMessage(
              payErr
            )}. Use Receive Payment on the booking.`
          );
        }
      } else {
        toast.success('Car returned successfully');
      }

      setDone(finish(b, r, 'returnInfo', 'Completed'));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const R = ({ k, v, bold, tone }) => (
    <div
      className={`flex justify-between py-1 text-sm ${
        bold ? 'font-extrabold border-t border-line mt-1 pt-2' : ''
      }`}
    >
      <span className={bold ? '' : 'text-muted'}>{k}</span>
      <span className={tone}>{v}</span>
    </div>
  );

  const busy = isLoading || paying;

  return (
    <>
      <SectionCard title="1. Select Active Rental">
        <BookingPick mode="return" value={bookingId} onChange={setBookingId} />
      </SectionCard>

      {b && calc && (
        <Form form={form} onSubmit={submit} className="space-y-4">
          <SectionCard title="2. Customer and Car">
            <BookingCard b={b} />
            <div className="grid sm:grid-cols-2 gap-3 mt-3 text-sm">
              <div className="rounded-xl border border-line p-3">
                <p className="font-semibold text-primary mb-1">
                  Before – when issued
                </p>
                <p>{fmtDateTime(b.issue?.at)}</p>
                <p>
                  Meter <b>{formatNum(b.issue?.meter)} km</b> · Fuel{' '}
                  <b>{b.issue?.fuel}</b>
                </p>
                <p className="text-muted">
                  Damage: {b.issue?.damage || 'None'}
                </p>
                <div className="flex gap-1 mt-2">
                  {b.issue?.photos?.map((u, i) => (
                    <SmartImage
                      key={i}
                      src={u}
                      alt="Before"
                      width={56}
                      height={38}
                      className="rounded border border-line"
                    />
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3">
                <p className="font-semibold text-primary mb-1">
                  After – fill in below
                </p>
                <p>
                  Meter{' '}
                  <b>{w.meter ? `${formatNum(w.meter)} km` : '-'}</b> · Fuel{' '}
                  <b>{w.fuel}</b>
                </p>
                <p className="text-muted">
                  New damage: {w.damage || 'None'}
                </p>
                <p className="text-xs text-muted mt-1">
                  Photos added: {w.photos?.length || 0}
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="3. Car Condition On Return">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <FormDatePicker name="returnedDate" label="Return Date" required />
              <FormTimePicker name="returnedTime" label="Return Time" />
              <FormInput
                name="meter"
                type="number"
                min={b.issue?.meter || 0}
                label="Final Meter Reading (km)"
                required
              />
              <FormSelect
                name="fuel"
                label="Fuel Level"
                required
                options={FUEL}
                placeholder={null}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              <FormInput
                name="damage"
                as="textarea"
                label="New Damage (if any)"
                placeholder="e.g. Dent on left door"
              />
              <FormSelect
                name="staffId"
                label="Employee Receiving The Car"
                required
                options={(staff?.items || []).map((employee) => ({
                  value: employee.id,
                  label: employee.name,
                }))}
                placeholder={
                  staffLoading
                    ? 'Loading employees...'
                    : staffError
                      ? 'Unable to load employees'
                      : 'Select employee'
                }
                disabled={staffLoading || staffError}
              />
            </div>
            <FormPhotoUpload
              name="photos"
              label="Return Condition Photos"
              className="mt-3"
            />
          </SectionCard>

          <SectionCard title="4. Inspection Checklist (Compare with Issue)">
            <ComparativeChecklist
              issueChecklist={
                issueInspection?.checklist ||
                mergeIssueChecklist(issueInspection)
              }
              value={checklist}
              onChange={setChecklist}
            />
          </SectionCard>

          <SectionCard title="5. Final Charges & Payment">
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <MoneyInput name="damageCharge" label="Damage Charge" />
                  <MoneyInput name="otherCharge" label="Other Charge" />
                </div>
                <p className="text-xs text-muted">
                  Late charge, extra days and extra kilometres are worked out
                  automatically (grace {settings.graceHours} hour,{' '}
                  {settings.kmLimitPerDay} km per day free, Rs.{' '}
                  {settings.extraKmRate} per extra km).
                </p>

                {/* Direct payment on return */}
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 space-y-3">
                  <p className="text-sm font-semibold text-primary">
                    Receive Payment Now (optional)
                  </p>
                  <MoneyInput
                    name="payNow"
                    label="Amount to Receive"
                    hint={`Amount due from customer: ${formatPKR(
                      calc.customerPays
                    )}`}
                  />
                  {calc.customerPays > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        form.setValue('payNow', calc.customerPays)
                      }
                    >
                      Receive full {formatPKR(calc.customerPays)}
                    </button>
                  )}
                  {Number(w.payNow) > 0 && (
                    <PaymentMethodPicker name="method" />
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-soft border border-line p-4">
                <R
                  k={`Rent (${b.days} ${
                    b.rateType === 'hourly' ? 'hours' : 'days'
                  })`}
                  v={formatPKR(b.rentAmount)}
                />
                {b.additionalTotal > 0 && (
                  <R
                    k="Charges already added"
                    v={formatPKR(b.additionalTotal)}
                  />
                )}
                <R
                  k={`Late return (${calc.extraDays} extra day${
                    calc.extraDays === 1 ? '' : 's'
                  })`}
                  v={formatPKR(calc.lateCharge)}
                  tone={calc.lateCharge ? 'text-danger' : ''}
                />
                <R
                  k="Damage and other charges"
                  v={formatPKR(
                    (Number(w.damageCharge) || 0) +
                      (Number(w.otherCharge) || 0)
                  )}
                />
                <R k="Final Total Bill" v={formatPKR(calc.total)} bold />
                <R k="Amount Already Received" v={formatPKR(b.paid)} />
                <R
                  k="Balance"
                  v={formatPKR(calc.balance)}
                  bold
                  tone={calc.balance > 0 ? 'text-danger' : 'text-success'}
                />
                <div className="mt-3 rounded-xl bg-warning/10 border border-warning/30 p-2.5 text-sm">
                  <b>Security deposit held: {formatPKR(calc.deposit)}</b>
                  <br />
                  Used for the bill: {formatPKR(calc.depositAdjusted)} ·{' '}
                  <b>Refund to customer: {formatPKR(calc.depositRefund)}</b>
                </div>
                <div className="mt-3 flex justify-between items-center rounded-xl bg-primary text-white px-3 py-2.5">
                  <span className="font-semibold">Customer pays now</span>
                  <b className="text-xl">{formatPKR(calc.customerPays)}</b>
                </div>
              </div>
            </div>
          </SectionCard>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-neutral"
              onClick={() => setBookingId('')}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-success btn-lg"
              disabled={busy}
            >
              <Undo2 size={18} />
              {busy ? 'Saving…' : 'Return Car'}
            </button>
          </div>
        </Form>
      )}

      {!bookingId && (
        <SectionCard>
          <EmptyState
            icon={Undo2}
            title="Choose an active rental"
            message="Select the booking of the car that is coming back."
          />
        </SectionCard>
      )}
    </>
  );
}

// ======================================================
// PAGE
// ======================================================

export default function IssueReturnPage() {
  const { params, setParams } = useListParams({ mode: 'issue' });
  const { can } = useAuth();
  const mode = params.mode === 'return' ? 'return' : 'issue';
  const bookingId = params.bookingId || '';
  const setBooking = (id) => setParams({ bookingId: id }, { keepPage: true });

  return (
    <PermissionGuard perm="issue.view" page>
      <PageHeader
        title="Car Issue / Return"
        subtitle="Hand over a car to the customer, or take it back, with full condition checklist."
      />
      <PageContainer>
        <div className="card px-3 pt-2">
          <Tabs
            value={mode}
            onChange={(m) =>
              setParams({ mode: m, bookingId: '' }, { keepPage: true })
            }
            tabs={[
              { value: 'issue', label: 'Issue Car' },
              { value: 'return', label: 'Return Car' },
            ]}
          />
        </div>

        {can('issue:create') ? (
          mode === 'issue' ? (
            <IssuePanel
              key="i"
              bookingId={bookingId}
              setBookingId={setBooking}
            />
          ) : (
            <ReturnPanel
              key="r"
              bookingId={bookingId}
              setBookingId={setBooking}
            />
          )
        ) : (
          <SectionCard>
            <EmptyState
              title="View only"
              message="You can see handover records but cannot issue or return cars."
            />
          </SectionCard>
        )}
      </PageContainer>
    </PermissionGuard>
  );
}