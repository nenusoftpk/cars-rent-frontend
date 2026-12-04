'use client';
/**
 * Shared print flow for the Vehicle Rental Agreement (A4).
 * Used by New Booking success modal, Booking Detail, and All Bookings actions.
 *
 * Flow:
 * 1. Load the latest booking + full customer + full car.
 * 2. If the customer already has a stored thumb image -> print immediately.
 * 3. Otherwise open the biometric modal (manual image / ZKTeco scan / blank ink box).
 * 4. Optional save-to-customer only with explicit consent.
 *
 * The agreement HTML is built in THIS file, so every customer / guarantor / car
 * field and every image (shown whole, never cropped) is controlled here.
 */
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import {
  Fingerprint,
  Printer,
  Upload,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import AppModal from '@/components/modals/AppModal';
import { useLazyGetCustomerQuery, useUpdateCustomerMutation } from '@/redux/api/customerApi';
import { useLazyGetCarQuery } from '@/redux/api/carApi';
import { useLazyGetBookingQuery } from '@/redux/api/bookingApi';
import { errorMessage } from '@/redux/api/baseApi';
import { useAuth } from '@/hooks/useAuth';
import { printHtml, getBusinessInfo } from '@/lib/printTemplates';
import { formatPKR, formatNum } from '@/lib/money';
import { fmtDate, fmtDateTime } from '@/lib/dates';
import { captureZKTecoThumb, checkZKTecoAvailable } from '@/lib/zktecoCapture';
import { isBrowserOnline } from '@/offline/offlineAdapter';

/* ==================================================================
 * Scan progress labels (3 scans, best one is kept)
 * ================================================================== */
const SCAN_LABELS = {
  waiting: (p) => `Place thumb on scanner (scan ${p.step} of ${p.total})`,
  captured: (p) => `Scan ${p.step} of ${p.total} done`,
  poor: () => 'Poor scan, press firmly and try again',
  lift: () => 'Lift your thumb',
};

/* ==================================================================
 * AGREEMENT HTML BUILDER
 * ================================================================== */

const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const dash = (v) => {
  const s = v === null || v === undefined ? '' : String(v).trim();
  return s || '-';
};

const absUrl = (u) => {
  if (!u) return '';
  const s = String(u).trim();
  if (!s) return '';
  if (/^(data:|https?:|blob:)/i.test(s)) return s;
  if (typeof location !== 'undefined' && location.origin) {
    return s.startsWith('/') ? location.origin + s : `${location.origin}/${s}`;
  }
  return s;
};

const AGREEMENT_CSS = `
@page{size:A4 portrait;margin:8mm}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;color:#0b1c44;font-size:10.5px;line-height:1.4;
  -webkit-print-color-adjust:exact;print-color-adjust:exact}
.head{display:flex;justify-content:space-between;align-items:center;border-bottom:2.5px solid #0866f5;padding-bottom:6px;margin-bottom:8px}
.head img{height:42px;max-width:150px;object-fit:contain}
.biz h1{margin:0;font-size:16px;color:#0866f5}
.biz p{margin:1px 0;color:#475569;font-size:10px}
.r{text-align:right}
.big{font-size:13px;font-weight:700;color:#0866f5}
.pill{display:inline-block;padding:1px 7px;border-radius:99px;background:#eef3fb;font-size:9px;font-weight:700;color:#0866f5}
.pill-fp{background:#dbeafe;color:#1d4ed8}
h3{font-size:11.5px;margin:10px 0 4px;color:#0866f5;border-bottom:1.5px solid #0866f5;padding-bottom:2px;
  break-after:avoid;page-break-after:avoid}
section{break-inside:avoid;page-break-inside:avoid}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px}
.grid .it{padding:2px 0;border-bottom:1px dotted #cbd5e1;overflow-wrap:anywhere}
.grid .full{grid-column:1 / -1}
.grid b{color:#475569;font-weight:600;margin-right:4px}
.profile{display:grid;grid-template-columns:1fr 34mm;gap:10px;align-items:start}
.photo-box{width:34mm;height:42mm;border:1px solid #d5dfee;border-radius:4px;background:#fff;
  display:flex;align-items:center;justify-content:center;overflow:hidden}
.photo-box img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
.docs4{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
.docs3{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
.doc{text-align:center;break-inside:avoid;page-break-inside:avoid}
.doc .frame{width:100%;aspect-ratio:1.586 / 1;border:1px solid #d5dfee;border-radius:3px;background:#fff;
  display:flex;align-items:center;justify-content:center;overflow:hidden}
.doc .frame.tall{aspect-ratio:3 / 4}
.doc .frame img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
.doc .cap{font-size:9px;color:#475569;margin-top:2px}
.doc .frame.empty{font-size:8.5px;color:#94a3b8;background:#f8fafc}
.car-wrap{display:grid;grid-template-columns:1fr 62mm;gap:10px;align-items:start}
.car-img{width:62mm;height:38mm;border:1px solid #d5dfee;border-radius:4px;background:#f8fafc;
  display:flex;align-items:center;justify-content:center;overflow:hidden}
.car-img img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
table{width:100%;border-collapse:collapse;margin:4px 0}
th{background:#eef3fb;text-align:left;color:#0866f5}
th,td{border:1px solid #d5dfee;padding:3px 6px;font-size:10px;vertical-align:top}
.tot td{font-weight:700;background:#f6f9fe}
.box{border:1px solid #d5dfee;border-radius:4px;padding:4px 6px;font-size:10px;margin-top:4px}
.terms{border:1px solid #d5dfee;border-radius:5px;padding:6px 10px;background:#f8fafc;line-height:1.5}
.terms ol{margin:0;padding-inline-start:18px}
.terms li{margin-bottom:4px;white-space:pre-wrap;overflow-wrap:anywhere;break-inside:avoid;page-break-inside:avoid}
.terms li::marker{color:#0866f5;font-weight:700}
.terms-empty{margin:0;font-size:9px;color:#64748b}
.thumb-box{width:26mm;height:32mm;border:1.5px dashed #94a3b8;border-radius:4px;background:#f8fafc;
  display:flex;align-items:center;justify-content:center;text-align:center;font-size:8.5px;color:#64748b;padding:2px}
.thumb-img{width:26mm;height:32mm;border:1px solid #d5dfee;border-radius:4px;background:#f8fafc;
  display:flex;align-items:center;justify-content:center;overflow:hidden}
.thumb-img img{max-width:100%;max-height:100%;object-fit:contain}
.sig-row{display:flex;gap:14px;align-items:flex-end}
.sig{flex:1;border-top:1px solid #0b1c44;padding-top:3px;text-align:center;font-size:9px;min-width:90px}
.g-card{border:1px solid #d5dfee;border-radius:6px;padding:6px 8px;margin:6px 0;background:#fafbfd;
  break-inside:avoid;page-break-inside:avoid}
.g-title{font-size:10.5px;margin-bottom:4px}
.g-title b{color:#0866f5}
.cap-c{text-align:center;font-size:9px;color:#475569;margin-top:2px}
.foot{margin-top:10px;text-align:center;color:#64748b;font-size:9px;border-top:1px solid #e2e8f0;padding-top:4px}
`;

const UNITS = {
  daily: { rate: 'Daily rent (agreed)', one: 'day', many: 'days' },
  hourly: { rate: 'Hourly rent (agreed)', one: 'hour', many: 'hours' },
  km: { rate: 'Rate per KM (agreed)', one: 'km', many: 'km' },
  miles: { rate: 'Rate per mile (agreed)', one: 'mile', many: 'miles' },
};

function buildAgreementHtml({ booking: b = {}, customer: c = {}, car = {}, thumbImageUrl, inkThumbBox, staffName }) {
  const biz = (typeof getBusinessInfo === 'function' && getBusinessInfo()) || {};

  // ---- small helpers ----
  const img = (url) => {
    const src = absUrl(url);
    return src ? `<img src="${esc(src)}" alt="" onerror="this.style.display='none'"/>` : '';
  };
  const item = (k, v, full) =>
    `<div class="it${full ? ' full' : ''}"><b>${esc(k)}:</b>${esc(dash(v))}</div>`;
  const grid = (pairs) => `<div class="grid">${pairs.map(([k, v, f]) => item(k, v, f)).join('')}</div>`;
  const doc = (label, url, tall) =>
    `<div class="doc"><div class="frame${tall ? ' tall' : ''}${url ? '' : ' empty'}">${url ? img(url) : 'Not provided'}</div><div class="cap">${esc(label)}</div></div>`;

  // ---- booking numbers ----
  const type = UNITS[b.rateType] ? b.rateType : 'daily';
  const u = UNITS[type];
  const qty = Number(b.days ?? b.rentalUnits ?? 1) || 0;
  const rate = b.rate ?? b.rentRate ?? 0;
  const rentAmount = b.rentAmount ?? b.rentalAmount ?? 0;
  const total = b.total ?? b.totalAmount ?? 0;
  const paid = b.paid ?? b.totalPaid ?? 0;
  const balance = b.balance ?? Math.max(total - paid, 0);
  const deposit = b.depositPaid ?? b.securityReceived ?? 0;
  const bookingNo = b.number || b.bookingNumber || '';
  const staff = b.staffName || staffName || '';

  // ---- customer ----
  const currentAddress = c.currentAddress || c.address || '';
  const permanentAddress = c.permanentAddress || '';
  const hasFp = Boolean(c.hasFingerprint || c.biometric?.available || thumbImageUrl);
  const thumb = thumbImageUrl || c.biometric?.thumbImage || c.thumbImage || null;
  const gender = c.gender ? String(c.gender).charAt(0).toUpperCase() + String(c.gender).slice(1) : '';

  // ---- car ----
  const carImage = car.image || car.images?.[0] || b.carImage || '';
  const carName = `${car.name || b.carName || ''}${car.year ? ` (${car.year})` : ''}`.trim();

  // ---- guarantors ----
  const guarantors = [1, 2]
    .map((n) => ({ n, g: c[`guarantor${n}`] || {} }))
    .filter(({ g }) => g && g.enabled);

  // ---- terms ----
  const terms = Array.isArray(b.termsAndConditions)
    ? b.termsAndConditions.filter((t) => typeof t === 'string').map((t) => t.trim()).filter(Boolean)
    : [];

  /* ---------------- header ---------------- */
  const logo = biz.showLogo !== false && biz.logo ? `<img src="${esc(absUrl(biz.logo))}" alt=""/>` : '';
  const header = `
  <div class="head">
    <div style="display:flex;gap:10px;align-items:center">
      ${logo}
      <div class="biz"><h1>${esc(biz.businessName || 'Rent a Car')}</h1>
        <p>${esc(biz.address || '')}</p><p>Phone: ${esc(biz.phone || '')}</p></div>
    </div>
    <div class="r">
      <div class="big">VEHICLE RENTAL AGREEMENT</div>
      <div>Booking: <b>${esc(bookingNo)}</b></div>
      <div>Invoice: <b>${esc(b.invoiceNo || b.invoiceNumber || '-')}</b></div>
      <div>Date: ${fmtDate(b.createdAt || new Date())}</div>
      <div><span class="pill">${esc(b.displayStatus || b.status || '')}</span></div>
    </div>
  </div>`;

  /* ---------------- 1. customer ---------------- */
  const customerSection = `
  <section>
    <h3>1. Customer Details</h3>
    <div class="profile">
      ${grid([
        ['Full name', c.name || b.customerName],
        ['Father name', c.fatherName],
        ['Mobile', c.mobile || b.customerMobile],
        ['Alternate phone', c.alternatePhone],
        ['CNIC', c.cnic],
        ['Licence no', c.licenseNo || c.licenseNumber],
        ['Licence expiry', c.licenseExpiry ? fmtDate(c.licenseExpiry) : ''],
        ['Email', c.email],
        ['Gender', gender],
        ['City', c.city],
        ['Customer type', c.type],
        ['Customer code', c.customerCode],
        ['Current address', currentAddress, true],
        ['Permanent address', permanentAddress, true],
        ['Customer since', c.createdAt ? fmtDate(c.createdAt) : ''],
        ['Status', c.status],
      ])}
      <div class="photo-box">${c.photo ? img(c.photo) : '<span style="font-size:9px;color:#94a3b8">No photo</span>'}</div>
    </div>
  </section>

  <section>
    <h3>2. Customer Documents</h3>
    <div class="docs4">
      ${doc('CNIC Front', c.cnicFront)}
      ${doc('CNIC Back', c.cnicBack)}
      ${doc('Driving Licence', c.licenseImage)}
      ${doc('Customer Photo', c.photo, true)}
    </div>
  </section>`;

  /* ---------------- 3. vehicle ---------------- */
  const carSection = `
  <section>
    <h3>3. Vehicle Details</h3>
    <div class="car-wrap">
      ${grid([
        ['Name / Model', carName],
        ['Brand', car.brand],
        ['Number plate', car.plate || car.numberPlate || b.carPlate],
        ['Colour', car.color || car.colour],
        ['Fuel', car.fuel || car.fuelType],
        ['Transmission', car.transmission],
        ['Seats', car.seats || car.seatingCapacity],
        ['Category', car.category || car.type],
        ['Chassis no', car.chassisNumber],
        ['Engine no', car.engineNumber],
        ['Registration', car.registrationNumber || car.registrationCity],
        ['Odometer', car.odometer != null && car.odometer !== '' ? `${formatNum(car.odometer)} km` : ''],
      ])}
      <div class="car-img">${carImage ? img(carImage) : '<span style="font-size:9px;color:#94a3b8">No car image</span>'}</div>
    </div>
  </section>`;

  /* ---------------- 4. rental + billing ---------------- */
  const chargesRows = (b.charges || [])
    .map((x) => `<tr><td>${esc(x.label)}</td><td class="r">${formatPKR(x.amount)}</td></tr>`)
    .join('');

  const rentalSection = `
  <section>
    <h3>4. Rental & Billing</h3>
    ${grid([
      ['Pick up', `${fmtDateTime(b.pickupAt || b.pickupDate)}`],
      ['Pick up place', b.pickupLocation],
      ['Return', `${fmtDateTime(b.returnAt || b.returnDate)}`],
      ['Return place', b.returnLocation],
      ['Rental type', type === 'daily' ? 'Per day' : type === 'hourly' ? 'Per hour' : type === 'km' ? 'Per KM' : 'Per mile'],
      ['Duration / distance', `${qty} ${qty === 1 ? u.one : u.many}`],
      [u.rate, formatPKR(rate)],
      ['Rental amount', formatPKR(rentAmount)],
      ['Driver', b.driverName || 'Self-drive'],
      ['Responsible staff', staff],
      ['Payment method', b.method],
    ])}
    <table>
      <tr><th>Description</th><th class="r">Amount</th></tr>
      <tr><td>Car rent - ${esc(carName)} (${esc(car.plate || b.carPlate || '')}) &middot; ${qty} ${qty === 1 ? u.one : u.many} &times; ${formatPKR(rate)}</td><td class="r">${formatPKR(rentAmount)}</td></tr>
      ${b.driverCharges > 0 ? `<tr><td>Driver charges</td><td class="r">${formatPKR(b.driverCharges)}</td></tr>` : ''}
      ${chargesRows}
      <tr class="tot"><td class="r">Total bill</td><td class="r">${formatPKR(total)}</td></tr>
      <tr><td class="r">Advance received</td><td class="r">${formatPKR(paid)}</td></tr>
      <tr><td class="r">Security deposit (held separately, refundable)</td><td class="r">${formatPKR(deposit)}</td></tr>
      <tr class="tot"><td class="r">Remaining balance</td><td class="r">${formatPKR(balance)}</td></tr>
    </table>
    ${b.instructions ? `<div class="box"><b>Special instructions:</b> ${esc(b.instructions)}</div>` : ''}
  </section>`;

  /* ---------------- 5. terms ---------------- */
  const termsSection = `
  <section>
    <h3>5. Terms & Conditions</h3>
    <div class="terms">
      ${terms.length
        ? `<ol>${terms.map((t) => `<li dir="auto">${esc(t)}</li>`).join('')}</ol>`
        : '<p class="terms-empty">No additional Terms & Conditions recorded.</p>'}
    </div>
  </section>`;

  /* ---------------- 6. customer biometric + signatures ---------------- */
  const thumbHtml = thumb
    ? `<div class="thumb-img">${img(thumb)}</div>`
    : `<div class="thumb-box">${inkThumbBox ? 'Ink thumbprint<br/>area' : 'No thumbprint<br/>on file'}</div>`;

  const biometricSection = `
  <section>
    <h3>6. Customer Thumb Fingerprint & Signatures ${hasFp ? '<span class="pill pill-fp">Fingerprint</span>' : ''}</h3>
    <div class="sig-row">
      <div style="text-align:center">${thumbHtml}<div class="cap-c">Customer thumb</div>
        ${c.biometric?.scannedAt ? `<div class="cap-c">${fmtDate(c.biometric.scannedAt)}</div>` : ''}</div>
      <div class="sig">Customer signature<br/><span style="color:#475569">Date: ${fmtDate(new Date())}</span></div>
      <div class="sig">Authorised employee<br/><span style="color:#475569">${esc(staff)}</span></div>
    </div>
  </section>`;

  /* ---------------- 7. guarantors ---------------- */
  const guarantorSection = guarantors.length
    ? `<h3>7. Guarantor(s)</h3>${guarantors
        .map(({ n, g }) => {
          const gThumb = g.biometric?.thumbImage || null;
          const gFp = Boolean(g.hasFingerprint || g.biometric?.available || gThumb);
          const gCur = g.currentAddress || g.address || '';
          return `
      <div class="g-card">
        <div class="g-title"><b>Guarantor ${n}:</b> ${esc(dash(g.name))} ${gFp ? '<span class="pill pill-fp">Fingerprint</span>' : ''}</div>
        ${grid([
          ['Full name', g.name],
          ['Father name', g.fatherName],
          ['Mobile', g.mobile],
          ['CNIC', g.cnic],
          ['Current address', gCur, true],
          ['Permanent address', g.permanentAddress, true],
        ])}
        <div class="docs3" style="margin-top:5px">
          ${doc('CNIC Front', g.cnicFront)}
          ${doc('CNIC Back', g.cnicBack)}
          ${doc('Guarantor Photo', g.photo, true)}
        </div>
        <div class="sig-row" style="margin-top:6px">
          <div style="text-align:center">
            ${gThumb ? `<div class="thumb-img">${img(gThumb)}</div>` : '<div class="thumb-box">Ink thumb<br/>area</div>'}
            <div class="cap-c">G${n} thumb</div>
            ${g.biometric?.scannedAt ? `<div class="cap-c">${fmtDate(g.biometric.scannedAt)}</div>` : ''}
          </div>
          <div class="sig">Guarantor ${n} signature</div>
        </div>
      </div>`;
        })
        .join('')}`
    : '';

  const footer = `<div class="foot">${esc(biz.receiptFooter || 'Thank you for choosing us. This is a computer-generated agreement.')}</div>`;

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(`Rental Agreement ${bookingNo}`)}</title>
<style>${AGREEMENT_CSS}</style></head><body>
${header}${customerSection}${carSection}${rentalSection}${termsSection}${biometricSection}${guarantorSection}${footer}
</body></html>`;
}

/* ==================================================================
 * HOOK
 * ================================================================== */
export function useRentalAgreementPrint() {
  const { user } = useAuth();
  const [fetchCustomer] = useLazyGetCustomerQuery();
  const [fetchCar] = useLazyGetCarQuery();
  const [fetchBooking] = useLazyGetBookingQuery();
  const [updateCustomer] = useUpdateCustomerMutation();

  const [bioModal, setBioModal] = useState(null); // { booking, customer, car }
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState(null);
  const [thumbConsent, setThumbConsent] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [scannerReady, setScannerReady] = useState(null);
  const [inkOnly, setInkOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  const printAgreement = useCallback(
    ({ booking, customer, car, thumbImageUrl, inkThumbBox }) => {
      const html = buildAgreementHtml({
        booking: booking || {},
        customer: customer || {},
        car: car || {},
        thumbImageUrl,
        inkThumbBox,
        staffName: booking?.staffName || user?.name || '',
      });
      printHtml(html, `Agreement ${booking?.number || booking?.bookingNumber || ''}`);
    },
    [user?.name]
  );

  /**
   * Entry point. Pass a mapped booking (list/detail) or the enriched success object.
   * Optional preloaded customer/car avoid extra fetches (e.g. New Booking page).
   */
  const startPrintAgreement = useCallback(
    async (booking, { customer: preCustomer, car: preCar } = {}) => {
      if (!booking) return;

      setLoading(true);

      try {
        // Latest saved booking (terms, charges, payments)
        const bookingId = booking.id || booking._id;

        if (bookingId && isBrowserOnline()) {
          try {
            const latestBooking = await fetchBooking(bookingId, false).unwrap();
            if (latestBooking) booking = { ...booking, ...latestBooking };
          } catch {
            toast.error('Unable to load the latest booking details. Please try again.');
            return;
          }
        }

        let customer = preCustomer || null;
        let car = preCar || null;

        const customerId = booking.customerId || booking.customer?.id;
        const carId = booking.carId || booking.car?.id;

        // Always load the COMPLETE customer (father name, addresses, guarantors, biometric).
        // preCustomer is only used as a fallback if the fresh load fails.
        if (customerId && isBrowserOnline()) {
          try {
            customer = await fetchCustomer(customerId).unwrap();
          } catch {
            /* keep preCustomer */
          }
        }

        if (!car && carId) {
          try {
            car = await fetchCar(carId).unwrap();
          } catch {
            /* fall back to booking snapshot */
          }
        }

        const enrichedBooking = {
          ...booking,
          customerName: booking.customerName || customer?.name,
          customerMobile: booking.customerMobile || customer?.mobile,
          carName: booking.carName || car?.name,
          carPlate: booking.carPlate || car?.plate,
          carImage: booking.carImage || car?.image,
          termsAndConditions: Array.isArray(booking.termsAndConditions)
            ? booking.termsAndConditions
            : [],
        };

        const thumbUrl = customer?.biometric?.thumbImage || customer?.thumbImage || null;

        // Print directly if a fingerprint is already stored
        if (thumbUrl) {
          printAgreement({
            booking: enrichedBooking,
            customer,
            car,
            thumbImageUrl: thumbUrl,
            inkThumbBox: false,
          });
          return;
        }

        // Otherwise ask how to add the thumbprint
        setThumbFile(null);
        setThumbPreview(null);
        setThumbConsent(false);
        setInkOnly(false);
        setScanStatus('');
        setScannerReady(null);
        setBioModal({ booking: enrichedBooking, customer, car });

        try {
          setScannerReady(await checkZKTecoAvailable());
        } catch {
          setScannerReady(false);
        }
      } finally {
        setLoading(false);
      }
    },
    [fetchBooking, fetchCustomer, fetchCar, printAgreement]
  );

  const handleScanThumb = async () => {
    if (!isBrowserOnline()) {
      toast.error('Fingerprint capture requires an internet connection.');
      return;
    }
    setScanning(true);
    setScanStatus('');
    try {
      const result = await captureZKTecoThumb({
        onProgress: (p) => setScanStatus(SCAN_LABELS[p.state]?.(p) || ''),
      });
      setThumbFile(result.file);
      setThumbPreview(result.dataUrl);
      setThumbConsent(false);
      setInkOnly(false);
      toast.success(`Thumb scanned successfully (best of ${result.scans || 1} scans)`);
    } catch (err) {
      toast.error(err?.message || 'Could not capture fingerprint. Check the scanner.');
    } finally {
      setScanning(false);
      setScanStatus('');
    }
  };

  const handleManualThumbFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file.');
      return;
    }
    setThumbFile(file);
    setInkOnly(false);
    const reader = new FileReader();
    reader.onload = () => setThumbPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const finishBioAndPrint = async (saveToCustomer) => {
    const ctx = bioModal;
    if (!ctx) return;

    let thumbUrl = null;
    let useInk = inkOnly;

    if (saveToCustomer && thumbFile && thumbConsent) {
      try {
        await updateCustomer({
          id: ctx.customer?.id || ctx.booking.customerId,
          thumbImage: thumbFile,
          biometricConsent: 'true',
        }).unwrap();
        toast.success('Fingerprint saved to customer record');
        thumbUrl = thumbPreview;
      } catch (e) {
        toast.error(
          `Could not save fingerprint: ${errorMessage(e)}. Printing with current image only.`
        );
        thumbUrl = thumbPreview;
      }
    } else if (thumbPreview && !inkOnly) {
      thumbUrl = thumbPreview;
    } else {
      useInk = true;
    }

    printAgreement({
      booking: ctx.booking,
      customer: ctx.customer,
      car: ctx.car,
      thumbImageUrl: thumbUrl,
      inkThumbBox: useInk,
    });
    setBioModal(null);
  };

  const biometricDialog = (
    <AppModal
      open={!!bioModal}
      onClose={() => !scanning && setBioModal(null)}
      title="Add Customer Thumbprint"
      subtitle="Choose how to include the customer’s thumbprint on the rental agreement."
      size="md"
      footer={
        <div className="flex flex-col sm:flex-row gap-2 w-full">
          <button
            className="btn btn-neutral"
            onClick={() => setBioModal(null)}
            disabled={scanning}
          >
            Cancel
          </button>
          <button
            className="btn btn-outline flex-1"
            disabled={scanning}
            onClick={() => {
              setInkOnly(true);
              setThumbFile(null);
              setThumbPreview(null);
              finishBioAndPrint(false);
            }}
          >
            Print with blank ink box
          </button>
          <button
            className="btn btn-primary flex-1"
            onClick={() => finishBioAndPrint(!!(thumbFile && thumbConsent))}
            disabled={scanning}
          >
            <Printer size={16} />
            {thumbFile && thumbConsent
              ? 'Save & Print'
              : thumbPreview
                ? 'Print with this image'
                : 'Print'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-line p-3 space-y-2">
            <p className="font-semibold text-sm flex items-center gap-2">
              <Upload size={15} /> Manual thumbprint image
            </p>
            <p className="text-xs text-muted">
              Upload an existing scan or photo of an ink thumbprint.
            </p>
            <label className="btn btn-neutral btn-sm w-full cursor-pointer">
              <Upload size={14} />
              Choose image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleManualThumbFile}
              />
            </label>
          </div>

          <div className="rounded-xl border border-primary/30 bg-primary/[0.03] p-3 space-y-2">
            <p className="font-semibold text-sm flex items-center gap-2">
              <Fingerprint size={15} className="text-primary" /> Scan with ZKTeco
            </p>
            <div className="flex items-center gap-1.5 text-xs">
              {scannerReady === null ? (
                <span className="text-muted">Checking scanner…</span>
              ) : scannerReady ? (
                <span className="text-success flex items-center gap-1">
                  <Wifi size={12} /> Scanner ready
                </span>
              ) : (
                <span className="text-warning flex items-center gap-1">
                  <WifiOff size={12} /> Scanner not detected
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm w-full"
              onClick={handleScanThumb}
              disabled={scanning || !isBrowserOnline()}
            >
              {scanning ? (
                <>
                  <RefreshCw size={14} className="animate-spin" /> Scanning…
                </>
              ) : (
                <>
                  <Fingerprint size={14} /> Scan Thumb
                </>
              )}
            </button>
            {scanning && scanStatus && (
              <p className="text-xs font-semibold text-primary animate-pulse">{scanStatus}</p>
            )}
            {!isBrowserOnline() && (
              <p className="text-xs text-danger">
                Fingerprint capture requires an internet connection.
              </p>
            )}
          </div>
        </div>

        {(thumbPreview || inkOnly) && (
          <div className="flex flex-col sm:flex-row gap-4 items-start rounded-xl border border-line bg-soft p-3">
            <div className="w-24 h-32 rounded-xl border border-line bg-white overflow-hidden grid place-items-center shrink-0">
              {thumbPreview ? (
                <img
                  src={thumbPreview}
                  alt="Thumb preview"
                  className="size-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-muted text-center px-2">
                  Blank ink box will be printed
                </span>
              )}
            </div>
            <div className="flex-1 space-y-2 min-w-0">
              {thumbFile && (
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="size-4 mt-0.5 accent-primary cursor-pointer shrink-0"
                    checked={thumbConsent}
                    onChange={(e) => setThumbConsent(e.target.checked)}
                  />
                  <span className="text-xs leading-snug">
                    Customer has given consent to store this fingerprint image
                    securely for identification purposes. (Required only if you
                    want to save it to the customer record.)
                  </span>
                </label>
              )}
              <p className="text-xs text-muted">
                You can print with the image for this agreement only, or save it
                to the customer for future use (requires consent).
              </p>
            </div>
          </div>
        )}
      </div>
    </AppModal>
  );

  return {
    startPrintAgreement,
    biometricDialog,
    printing: loading,
  };
}