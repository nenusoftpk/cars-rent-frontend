'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Save, ChevronLeft, ChevronRight } from 'lucide-react';

import AppModal from '@/components/modals/AppModal';
import Tabs from '@/components/common/Tabs';
import Form from '@/components/forms/Form';
import FormInput from '@/components/forms/FormInput';
import FormSelect from '@/components/forms/FormSelect';
import FormDatePicker from '@/components/forms/FormDatePicker';
import FormImageUpload from '@/components/forms/FormImageUpload';
import FormFileUpload from '@/components/forms/FormFileUpload';
import MoneyInput from '@/components/forms/MoneyInput';
import NumberPlateInput from '@/components/forms/NumberPlateInput';
import FormRadioGroup from '@/components/forms/FormRadioGroup';

import { carSchema } from '@/validations';
import {
  BRAND_MODELS,
  CAR_COLORS,
  FUEL_TYPES,
  TRANSMISSIONS,
  CAR_STATUSES,
} from '@/constants';
import {
  useAddCarMutation,
  useUpdateCarMutation,
  useUploadCarImagesMutation,
  useUploadCarDocumentMutation,
  useRemoveCarImageMutation,
  useSetCarStatusMutation,
} from '@/redux/api/carApi';
import { errorMessage } from '@/redux/api/baseApi';

const EMPTY = {
  brand: '',
  model: '',
  year: new Date().getFullYear(),
  plate: '',
  color: 'White',
  fuel: 'Petrol',
  transmission: 'Automatic',
  seats: 5,
  status: 'Available',
  odometer: 0,
  dailyRate: '',
  hourlyRate: 0,
  perKmRate: 0,
  perMileRate: 0,
  insuranceExpiry: '',
  tokenExpiry: '',
  registrationExpiry: '',
  nextServiceDate: '',
  nextOilChangeDate: '',
  image: null,
  registrationDoc: null,
  insuranceDoc: null,

  // ---------- Commission / Ownership ----------
  ownershipType: 'business_owned',
  ownerName: '',
  ownerMobile: '',
  ownerAddress: '',
  businessPercentage: 25,
};

// Map every field to its tab so validation jumps to the correct tab
const TAB_OF = {
  brand: 'basic',
  model: 'basic',
  year: 'basic',
  plate: 'basic',
  color: 'basic',
  fuel: 'basic',
  transmission: 'basic',
  seats: 'basic',
  odometer: 'basic',
  status: 'basic',
  ownershipType: 'basic',
  ownerName: 'basic',
  ownerMobile: 'basic',
  ownerAddress: 'basic',
  businessPercentage: 'basic',
  dailyRate: 'pricing',
  hourlyRate: 'pricing',
  perKmRate: 'pricing',
  perMileRate: 'pricing',
  insuranceExpiry: 'documents',
  tokenExpiry: 'documents',
  registrationExpiry: 'documents',
  registrationDoc: 'documents',
  insuranceDoc: 'documents',
  nextServiceDate: 'maintenance',
  nextOilChangeDate: 'maintenance',
  image: 'basic',
};

const TAB_ORDER = ['basic', 'pricing', 'documents', 'maintenance'];

// Shorter labels so the tab bar never forces horizontal overflow on mobile
const TAB_LABELS = {
  basic: 'Basic',
  pricing: 'Pricing',
  documents: 'Documents',
  maintenance: 'Service',
};

/** Fields validated when leaving each tab (Next) or when jumping forward */
const TAB_FIELDS = {
  basic: [
    'brand',
    'model',
    'year',
    'plate',
    'color',
    'fuel',
    'transmission',
    'seats',
    'odometer',
    'status',
    'ownershipType',
    'ownerName',
    'ownerMobile',
    'ownerAddress',
    'businessPercentage',
    'image',
  ],
  pricing: ['dailyRate', 'hourlyRate', 'perKmRate', 'perMileRate'],
  documents: [
    'insuranceExpiry',
    'tokenExpiry',
    'registrationExpiry',
    'registrationDoc',
    'insuranceDoc',
  ],
  maintenance: ['nextServiceDate', 'nextOilChangeDate'],
};

const toBlob = async (v) => {
  if (v instanceof Blob) return v;
  if (v?.file instanceof Blob) return v.file;
  const src = typeof v === 'string' ? v : v?.preview || v?.url || v?.src || '';
  if (/^(data|blob):/i.test(src)) {
    try {
      return await (await fetch(src)).blob();
    } catch {
      return null;
    }
  }
  return null;
};

const isPicked = (v) => !!v && !(typeof v === 'string' && /^https?:/i.test(v));

const toTitleCase = (str = '') =>
  String(str)
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');

const ALL_BRANDS = Object.keys(BRAND_MODELS || {});
const ALL_MODELS = Object.values(BRAND_MODELS || {}).flat();

export default function CarFormModal({ open, car, onClose }) {
  const editing = !!car?.id;
  const [tab, setTab] = useState('basic');
  const [maxStep, setMaxStep] = useState(0);

  const [add, { isLoading: adding }] = useAddCarMutation();
  const [update, { isLoading: saving }] = useUpdateCarMutation();
  const [setStatus] = useSetCarStatusMutation();
  const [uploadImages] = useUploadCarImagesMutation();
  const [uploadDoc] = useUploadCarDocumentMutation();
  const [removeImage] = useRemoveCarImageMutation();

  const initialStatus = useRef('Available');

  const form = useForm({
    resolver: zodResolver(carSchema),
    defaultValues: EMPTY,
    shouldFocusError: true,
    mode: 'onSubmit',
  });

  const brandValue = form.watch('brand');
  const ownershipType = form.watch('ownershipType');
  const busy = adding || saving;
  const stepIndex = TAB_ORDER.indexOf(tab);
  const isLastStep = stepIndex === TAB_ORDER.length - 1;

  const brandSuggestions = useMemo(() => {
    const q = (brandValue || '').trim().toLowerCase();
    if (!q) return ALL_BRANDS;
    return ALL_BRANDS.filter((b) => b.toLowerCase().includes(q));
  }, [brandValue]);

  const modelSuggestions = useMemo(() => {
    const brandKey = Object.keys(BRAND_MODELS || {}).find(
      (b) => b.toLowerCase() === (brandValue || '').trim().toLowerCase()
    );
    const list = brandKey ? BRAND_MODELS[brandKey] : ALL_MODELS;
    return list || [];
  }, [brandValue]);

  useEffect(() => {
    if (!open) return;
    setTab('basic');
    setMaxStep(0);

    initialStatus.current = car?.manualStatus || 'Available';

    form.reset({
      ...EMPTY,
      ...(car || {}),
      status: initialStatus.current,
      plate: car?.plate || car?.numberPlate || '',
      dailyRate: car?.dailyRate ?? car?.dailyRent ?? '',
      hourlyRate: car?.hourlyRate ?? car?.hourlyRent ?? 0,
      perKmRate: car?.perKmRate ?? car?.perKmRent ?? 0,
      perMileRate: car?.perMileRate ?? car?.perMileRent ?? 0,
      fuel: car?.fuel || car?.fuelType || 'Petrol',
      seats: car?.seats ?? car?.seatingCapacity ?? 5,
      image: car?.image || car?.images?.[0] || null,
      registrationDoc: car?.registrationDoc || car?.registrationDocument || null,
      insuranceDoc: car?.insuranceDoc || car?.insuranceDocument || null,
      tokenExpiry: car?.tokenExpiry || car?.tokenTaxExpiry || '',
      insuranceExpiry: car?.insuranceExpiry || '',
      registrationExpiry: car?.registrationExpiry || '',
      nextServiceDate: car?.nextServiceDate || '',
      nextOilChangeDate: car?.nextOilChangeDate || '',
      brand: car?.brand || '',
      model: car?.model || '',
      year: car?.year || new Date().getFullYear(),
      color: car?.color || 'White',

      // ---------- Commission / Ownership ----------
      ownershipType: car?.ownershipType || 'business_owned',
      ownerName: car?.ownerName || car?.carOwner?.name || '',
      ownerMobile: car?.ownerMobile || car?.carOwner?.mobile || '',
      ownerAddress: car?.ownerAddress || car?.carOwner?.address || '',
      businessPercentage:
        car?.businessPercentage ??
        car?.commissionSettings?.businessPercentage ??
        25,
    });
  }, [open, car]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (values) => {
    values.brand = toTitleCase(values.brand);
    values.model = toTitleCase(values.model);
    values.color = toTitleCase(values.color);

    const raw = form.getValues();
    const image = await toBlob(raw.image);
    const registrationDoc = await toBlob(raw.registrationDoc);
    const insuranceDoc = await toBlob(raw.insuranceDoc);

    const unreadable = [
      ['photo', raw.image, image],
      ['registration book', raw.registrationDoc, registrationDoc],
      ['insurance paper', raw.insuranceDoc, insuranceDoc],
    ]
      .filter(([, v, b]) => isPicked(v) && !b)
      .map(([n]) => n);

    if (unreadable.length) {
      console.warn(
        '[CarFormModal] unreadable file value(s):',
        unreadable,
        raw.image,
        raw.registrationDoc,
        raw.insuranceDoc
      );
    }

    const fields = {
      brand: values.brand,
      model: values.model,
      year: values.year,
      plate: values.plate,
      color: values.color,
      fuel: values.fuel,
      transmission: values.transmission,
      seats: values.seats,
      odometer: values.odometer,
      dailyRate: values.dailyRate,
      hourlyRate: values.hourlyRate,
      perKmRate: values.perKmRate,
      perMileRate: values.perMileRate,
      insuranceExpiry: values.insuranceExpiry,
      tokenExpiry: values.tokenExpiry,
      registrationExpiry: values.registrationExpiry,
      nextServiceDate: values.nextServiceDate,
      nextOilChangeDate: values.nextOilChangeDate,

      // ---------- Commission / Ownership ----------
      ownershipType: values.ownershipType || 'business_owned',
      ownerName: values.ownerName || '',
      ownerMobile: values.ownerMobile || '',
      ownerAddress: values.ownerAddress || '',
      businessPercentage: Number(values.businessPercentage) || 25,
    };

    let saved;
    try {
      if (editing) {
        saved = await update({ id: car.id, ...fields }).unwrap();
      } else {
        fields.status = values.status;
        saved = await add(fields).unwrap();
      }
    } catch (e) {
      toast.error(errorMessage(e));
      return;
    }

    const carId = saved?.id || car?.id;

    let statusError = null;
    if (editing && values.status !== initialStatus.current) {
      try {
        await setStatus({
          id: car.id,
          status: values.status,
          statusReason:
            values.status === 'Available'
              ? ''
              : `Marked ${values.status.toLowerCase()} from the car form`,
        }).unwrap();
      } catch (e) {
        statusError = e;
      }
    }

    let uploadError = null;
    try {
      if (image && carId) {
        const oldImage = editing && typeof car?.image === 'string' ? car.image : '';
        await uploadImages({ id: carId, files: [image] }).unwrap();
        if (oldImage) {
          try {
            await removeImage({ id: carId, url: oldImage }).unwrap();
          } catch {
            /* keep old photo if remove fails */
          }
        }
      }

      if (registrationDoc && carId) {
        await uploadDoc({
          id: carId,
          type: 'registration',
          file: registrationDoc,
        }).unwrap();
      }

      if (insuranceDoc && carId) {
        await uploadDoc({
          id: carId,
          type: 'insurance',
          file: insuranceDoc,
        }).unwrap();
      }
    } catch (e) {
      uploadError = e;
    }

    if (statusError) {
      toast.error(
        `Car details saved, but the status was not changed: ${errorMessage(statusError)}`
      );
    }

    if (uploadError) {
      toast.error(
        `Car saved, but a file did not upload: ${errorMessage(uploadError)}. Open the car and try again.`
      );
    } else if (unreadable.length) {
      toast.error(
        `Car saved, but the ${unreadable.join(' and ')} could not be read from the form, so nothing was uploaded. Open the car, choose the file again and save.`
      );
    } else if (!carId && (image || registrationDoc || insuranceDoc)) {
      toast.error(
        'Car saved, but the server did not return its id, so the files were not uploaded.'
      );
    } else if (!statusError) {
      toast.success(editing ? 'Car changes saved successfully' : 'Car saved successfully');
    }
    onClose();
  };

  const onInvalid = (errs) => {
    const first = Object.keys(errs)[0];
    const targetTab = TAB_OF[first] || 'basic';
    setTab(targetTab);

    const tabLabel = TAB_LABELS[targetTab] || targetTab;
    toast.error(`Please check the highlighted fields in the “${tabLabel}” tab.`);
  };

  const validateTab = async (tabKey) => {
    const fields = TAB_FIELDS[tabKey] || [];
    if (!fields.length) return true;
    return form.trigger(fields, { shouldFocus: true });
  };

  const goNext = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const ok = await validateTab(tab);
    if (!ok) return;
    const nextIdx = Math.min(stepIndex + 1, TAB_ORDER.length - 1);
    setMaxStep((m) => Math.max(m, nextIdx));
    setTab(TAB_ORDER[nextIdx]);
  };

  const goBack = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (stepIndex <= 0) return;
    setTab(TAB_ORDER[stepIndex - 1]);
  };

  const handleTabChange = async (next) => {
    if (next === tab) return;
    const nextIdx = TAB_ORDER.indexOf(next);
    if (nextIdx < 0) return;

    if (nextIdx <= maxStep) {
      setTab(next);
      return;
    }

    for (let i = stepIndex; i < nextIdx; i++) {
      const key = TAB_ORDER[i];
      const ok = await validateTab(key);
      if (!ok) {
        setTab(key);
        toast.error(
          `Please complete the required fields in “${TAB_LABELS[key]}” before continuing.`
        );
        return;
      }
      setMaxStep((m) => Math.max(m, i + 1));
    }
    setTab(next);
  };

  const tabItems = TAB_ORDER.map((value, i) => {
    const completed = i < maxStep || (i === maxStep && i < stepIndex);
    const hasError = Object.keys(form.formState.errors || {}).some(
      (f) => TAB_OF[f] === value
    );
    let label = TAB_LABELS[value];
    if (hasError) label = `⚠ ${label}`;
    else if (completed || i < stepIndex) label = `✓ ${label}`;
    return { value, label };
  });

  return (
    <AppModal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Car' : 'Add Car'}
      subtitle="Fields marked * are required. Complete each step to continue."
      footer={
        <>
          {stepIndex > 0 ? (
            <button
              type="button"
              className="btn btn-neutral"
              onClick={goBack}
              disabled={busy}
            >
              <ChevronLeft size={16} />
              Back
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-neutral"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
          )}

          {!isLastStep ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={goNext}
              disabled={busy}
            >
              Next
              <ChevronRight size={16} />
            </button>
          ) : (
            <button
              className="btn btn-primary"
              form="car-form"
              type="submit"
              disabled={busy}
            >
              <Save size={16} />
              {busy ? 'Saving…' : editing ? 'Save Changes' : 'Save Car'}
            </button>
          )}
        </>
      }
    >
      <Tabs
        value={tab}
        onChange={handleTabChange}
        className="mb-4"
        tabs={tabItems}
      />

      <Form
        id="car-form"
        form={form}
        onSubmit={onSubmit}
        onInvalid={onInvalid}
        className="space-y-4"
      >
        {/* ---------- BASIC ---------- */}
        <div className={tab === 'basic' ? 'space-y-4' : 'hidden'}>
          {/* Photo + core fields */}
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
            <div className="shrink-0 self-center sm:self-start">
              <FormImageUpload
                name="image"
                label="Car Photo"
                width="w-48"
                height="h-32"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FormInput
                    name="brand"
                    label="Brand"
                    required
                    placeholder="e.g. Toyota"
                    list="brand-suggestions"
                    autoComplete="off"
                  />
                  <datalist id="brand-suggestions">
                    {brandSuggestions.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <FormInput
                    name="model"
                    label="Model"
                    required
                    placeholder="e.g. Corolla"
                    list="model-suggestions"
                    autoComplete="off"
                  />
                  <datalist id="model-suggestions">
                    {modelSuggestions.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormInput
                  name="year"
                  label="Model Year"
                  required
                  type="number"
                  min={1990}
                  max={new Date().getFullYear() + 1}
                  placeholder="e.g. 2022"
                />
                <NumberPlateInput name="plate" required />
              </div>
            </div>
          </div>

          {/* Specs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <FormInput
                name="color"
                label="Colour"
                placeholder="e.g. White"
                list="color-suggestions"
                autoComplete="off"
              />
              <datalist id="color-suggestions">
                {(CAR_COLORS || []).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <FormSelect
              name="fuel"
              label="Fuel Type"
              required
              options={FUEL_TYPES}
              placeholder={null}
            />
            <FormSelect
              name="transmission"
              label="Transmission"
              required
              options={TRANSMISSIONS}
              placeholder={null}
            />
            <FormInput
              name="seats"
              label="Seats"
              required
              type="number"
              min={2}
              max={15}
            />
            <MoneyInput
              name="odometer"
              label="Current Meter Reading"
              suffix="km"
              compact
            />
          </div>

          {/* Status */}
          <div className="min-w-0 overflow-x-auto">
            <FormRadioGroup
              name="status"
              label="Car Status"
              required
              options={CAR_STATUSES}
            />
          </div>
          <p className="text-xs text-muted">
            “Booked” and “On Rent” are set automatically when you book or issue
            a car. Use “Under Repair” to stop bookings.
          </p>

          {/* ---------- OWNERSHIP / COMMISSION ---------- */}
          <div className="space-y-3 pt-2 border-t border-line">
            <FormRadioGroup
              name="ownershipType"
              label="Car Ownership"
              required
              options={[
                { value: 'business_owned', label: 'Business Owned' },
                { value: 'commission', label: 'Commission / Third-Party' },
              ]}
            />

            {ownershipType === 'commission' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                <p className="text-sm font-semibold text-amber-800">
                  Owner Details (required for commission cars)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    name="ownerName"
                    label="Owner Full Name"
                    required
                    placeholder="e.g. Ali Khan"
                  />
                  <FormInput
                    name="ownerMobile"
                    label="Owner Mobile"
                    required
                    placeholder="03XX-XXXXXXX"
                  />
                </div>

                <FormInput
                  name="ownerAddress"
                  label="Owner Address"
                  placeholder="Optional"
                />

                <MoneyInput
                  name="businessPercentage"
                  label="Business Commission %"
                  required
                  suffix="%"
                  hint="Owner will automatically receive the remaining percentage"
                />

                <p className="text-xs text-muted">
                  Example: If Business Commission is 25%, the owner will get 75%
                  of the net profit after eligible expenses.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ---------- PRICING ---------- */}
        <div className={tab === 'pricing' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'hidden'}>
          <MoneyInput
            name="dailyRate"
            label="Rent Per Day"
            required
            hint="Used for daily bookings"
          />
          <MoneyInput
            name="hourlyRate"
            label="Rent Per Hour"
            hint="Optional – used for hourly bookings"
          />
          <MoneyInput
            name="perKmRate"
            label="Rent Per KM"
            hint="Optional – used for distance-based bookings"
          />
          <MoneyInput
            name="perMileRate"
            label="Rent Per Mile"
            hint="Optional – used for mile-based bookings"
          />
        </div>

        {/* ---------- DOCUMENTS ---------- */}
        <div className={tab === 'documents' ? 'space-y-4' : 'hidden'}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <FormDatePicker name="insuranceExpiry" label="Insurance Expiry Date" />
            <FormDatePicker name="tokenExpiry" label="Token Tax Expiry Date" />
            <FormDatePicker name="registrationExpiry" label="Registration Expiry" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormFileUpload name="registrationDoc" label="Registration Book" />
            <FormFileUpload name="insuranceDoc" label="Insurance Paper" />
          </div>
          <p className="text-xs text-muted">
            Registration book and insurance paper are optional. You can upload them later.
          </p>
        </div>

        {/* ---------- MAINTENANCE ---------- */}
        <div className={tab === 'maintenance' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'hidden'}>
          <FormDatePicker
            name="nextServiceDate"
            label="Next Service Date"
            hint="You will get a reminder"
          />
          <FormDatePicker
            name="nextOilChangeDate"
            label="Next Oil Change Date"
            hint="You will get a reminder"
          />
          <p className="sm:col-span-2 text-sm text-muted">
            To record a service, oil change or repair that was done, open the
            car and press “Add Service Record”.
          </p>
        </div>
      </Form>
    </AppModal>
  );
}