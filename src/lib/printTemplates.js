import { formatPKR, formatNum } from './money';
import { fmtDate, fmtDateTime } from './dates';

// Clean A4 HTML documents (real text, not screenshots). Printed through a hidden iframe.
let biz = {
  businessName: 'Rent a Car',
  phone: '',
  address: '',
  logo: '/images/logo-dark.svg',
  showLogo: true,
  receiptFooter: '',
};
export const setBusinessInfo = (s) => {
  if (s) biz = { ...biz, ...s };
};
const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `@page{size:A4 portrait;margin:8mm}
*{box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;color:#0b1c44;font-size:10.5px;margin:0;line-height:1.35}
.head{display:flex;justify-content:space-between;align-items:center;border-bottom:2.5px solid #0866f5;padding-bottom:6px;margin-bottom:8px}
.head img{height:40px;max-width:140px;object-fit:contain}
.biz h1{margin:0;font-size:16px;color:#0866f5}
.biz p{margin:1px 0;color:#475569;font-size:10px}
h2{font-size:14px;margin:2px 0 6px;letter-spacing:.3px}
h3{font-size:11px;margin:8px 0 3px;color:#0866f5;border-bottom:1.5px solid #0866f5;padding-bottom:2px}
table{width:100%;border-collapse:collapse;margin:4px 0}
th{background:#eef3fb;text-align:left;font-size:10px;color:#0866f5}
th,td{border:1px solid #d5dfee;padding:3px 5px;vertical-align:top;font-size:10px}
.r{text-align:right}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px}
.grid div{padding:1px 0;border-bottom:1px dotted #cbd5e1}
.grid b{color:#475569;font-weight:600;margin-right:4px}
.tot td{font-weight:700;background:#f6f9fe}
.big{font-size:13px;font-weight:700;color:#0866f5}
.sign{display:flex;justify-content:space-between;margin-top:18px;gap:12px}
.sign div{flex:1;border-top:1px solid #0b1c44;padding-top:3px;text-align:center;font-size:9px}
.foot{margin-top:10px;text-align:center;color:#64748b;font-size:9px;border-top:1px solid #e2e8f0;padding-top:4px}
.box{border:1px solid #d5dfee;border-radius:4px;padding:4px 6px;min-height:28px;font-size:10px}
.photos{display:flex;gap:4px;flex-wrap:wrap}
.photos img{height:52px;border:1px solid #d5dfee;border-radius:3px;object-fit:cover}
.thumb-box{width:70px;height:85px;border:1.5px dashed #94a3b8;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:8px;color:#64748b;text-align:center;padding:2px;background:#f8fafc}
.thumb-img{width:70px;height:85px;border:1px solid #d5dfee;border-radius:4px;object-fit:contain;background:#f8fafc}
.doc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
.doc-grid img{width:100%;height:48px;object-fit:cover;border:1px solid #d5dfee;border-radius:3px}
.doc-grid-3{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.doc-grid-3 img{width:100%;height:52px;object-fit:cover;border:1px solid #d5dfee;border-radius:3px}
.sec{margin-bottom:4px}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.compact{font-size:9.5px}
.terms{
  font-size:10px;
  color:#0b1c44;
  line-height:1.5;
  border:1px solid #d5dfee;
  border-radius:5px;
  padding:6px 10px;
  background:#f8fafc;
  margin:4px 0 8px;
}

.terms ol{
  margin:0;
  padding-inline-start:18px;
}

.terms li{
  margin-bottom:4px;
  padding-inline-start:2px;
  white-space:pre-wrap;
  overflow-wrap:anywhere;
  break-inside:avoid;
  page-break-inside:avoid;
}

.terms li:last-child{
  margin-bottom:0;
}

.terms li::marker{
  color:#0866f5;
  font-weight:700;
}

.terms-empty{
  font-size:9px;
  color:#64748b;
  margin:0;
}

h3{
  break-after:avoid;
  page-break-after:avoid;
}
.status-pill{display:inline-block;padding:1px 6px;border-radius:99px;background:#eef3fb;font-size:9px;font-weight:700;color:#0866f5}
.stat-row{display:flex;gap:8px;margin:6px 0}
.stat-box{flex:1;border:1px solid #d5dfee;border-radius:6px;padding:6px 8px;text-align:center;background:#f8fafc}
.stat-box .lbl{font-size:8.5px;color:#64748b;margin:0}
.stat-box .val{font-size:13px;font-weight:700;margin:2px 0 0;color:#0b1c44}
.stat-box .val.green{color:#059669}
.stat-box .val.red{color:#dc2626}
.g-card{border:1px solid #d5dfee;border-radius:6px;padding:6px 8px;margin:4px 0;background:#fafbfd}
.badge-fp{display:inline-block;padding:1px 5px;border-radius:99px;background:#dbeafe;color:#1d4ed8;font-size:8px;font-weight:700}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}*{color-adjust:exact}}`;

const header = (right = '') =>
  `<div class="head"><div style="display:flex;gap:10px;align-items:center">${biz.showLogo && biz.logo
    ? `<img src="${esc(biz.logo.startsWith('/') ? location.origin + biz.logo : biz.logo)}"/>`
    : ''
  }<div class="biz"><h1>${esc(biz.businessName)}</h1><p>${esc(biz.address)}</p><p>Phone: ${esc(biz.phone)}</p></div></div><div class="r">${right}</div></div>`;

const footer = () =>
  `<div class="foot">${esc(biz.receiptFooter || 'Thank you for choosing us. This is a computer-generated agreement.')}</div>`;

const kv = (pairs) =>
  `<div class="grid">${pairs
    .map(([k, v]) => `<div><b>${esc(k)}:</b>${esc(v ?? '-')}</div>`)
    .join('')}</div>`;

const doc = (title, body) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;

// Every print button in the app calls this.
// Desktop app (Electron): open the A4 print preview window first, then the user presses Print.
// Normal browser: keep the old behaviour (browser print dialog).
export function printHtml(html, title = 'Print') {
  if (
    typeof window !== 'undefined' &&
    window.electronAPI &&
    window.electronAPI.printPreview &&
    window.posPrinter &&
    window.posPrinter.previewHtml
  ) {
    window.posPrinter
      .previewHtml({ html, title })
      .then((r) => {
        if (r && r.success === false) browserPrint(html);
      })
      .catch(() => browserPrint(html));
    return;
  }
  browserPrint(html);
}

// Browser fallback: hidden iframe + the browser's own print dialog.
function browserPrint(html) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const w = f.contentWindow;
  w.document.open();
  w.document.write(html);
  w.document.close();

  const go = () => {
    try {
      w.focus();
      w.print();
    } finally {
      setTimeout(() => f.remove(), 3000);
    }
  };

  // Wait for every <img> (customer docs, guarantor docs, thumbs) to load
  // so the print dialog shows complete images, not broken placeholders.
  const waitForImages = () => {
    const imgs = [...w.document.images];
    if (!imgs.length) {
      setTimeout(go, 200);
      return;
    }
    let left = imgs.length;
    const done = () => {
      left -= 1;
      if (left <= 0) setTimeout(go, 150);
    };
    imgs.forEach((img) => {
      if (img.complete && img.naturalWidth > 0) {
        done();
      } else {
        img.onload = done;
        img.onerror = done;
      }
    });
    // Safety timeout – print even if some remote images hang
    setTimeout(() => {
      if (left > 0) {
        left = 0;
        go();
      }
    }, 5000);
  };

  // Give the browser a tick to parse the HTML before checking images
  setTimeout(waitForImages, 50);
}

const bookingRows = (b) => `<table><tr><th>Description</th><th class="r">Amount</th></tr>
<tr><td>Car rent - ${esc(b.carName)} (${esc(b.carPlate)}) · ${b.days} ${b.rateType === 'hourly' ? 'hour(s)' : 'day(s)'} × ${formatPKR(b.rate)}</td><td class="r">${formatPKR(b.rentAmount)}</td></tr>
${(b.charges || []).map((c) => `<tr><td>${esc(c.label)}</td><td class="r">${formatPKR(c.amount)}</td></tr>`).join('')}
<tr class="tot"><td class="r">Total Bill</td><td class="r">${formatPKR(b.total)}</td></tr>
<tr><td class="r">Amount Received</td><td class="r">${formatPKR(b.paid)}</td></tr>
<tr class="tot"><td class="r">Remaining Balance</td><td class="r">${formatPKR(b.balance)}</td></tr></table>
${b.depositPaid ? `<p class="compact">Security deposit received: <b>${formatPKR(b.depositPaid)}</b> (held separately - refundable, not part of the bill). Currently held: <b>${formatPKR(b.depositHeld)}</b></p>` : ''}`;

export const invoiceDoc = (b) =>
  doc(
    `Invoice ${b.invoiceNo}`,
    header(
      `<div class="big">RENTAL INVOICE</div><div>No: <b>${esc(b.invoiceNo)}</b></div><div>Date: ${fmtDate(b.createdAt)}</div>`
    ) +
    kv([
      ['Customer', b.customerName],
      ['Mobile', b.customerMobile],
      ['Booking No', b.number],
      ['Car', `${b.carName} (${b.carPlate})`],
      ['Pick up', fmtDateTime(b.pickupAt)],
      ['Return', fmtDateTime(b.returnAt)],
    ]) +
    bookingRows(b) +
    footer()
  );

export const bookingDoc = (b) =>
  doc(
    `Booking ${b.number}`,
    header(
      `<div class="big">BOOKING CONFIRMATION</div><div>No: <b>${esc(b.number)}</b></div><div>Date: ${fmtDate(b.createdAt)}</div>`
    ) +
    `<h3>Customer & Car</h3>` +
    kv([
      ['Customer', b.customerName],
      ['Mobile', b.customerMobile],
      ['Car', `${b.carName} (${b.carPlate})`],
      ['Driver', b.driverName || 'Not required'],
      ['Pick up', `${fmtDateTime(b.pickupAt)} - ${b.pickupLocation || ''}`],
      ['Return', `${fmtDateTime(b.returnAt)} - ${b.returnLocation || ''}`],
      ['Handled by', b.staffName],
      ['Status', b.displayStatus],
    ]) +
    `<h3>Charges</h3>` +
    bookingRows(b) +
    (b.instructions ? `<h3>Special instructions</h3><div class="box">${esc(b.instructions)}</div>` : '') +
    (
      Array.isArray(b.termsAndConditions) &&
        b.termsAndConditions.length > 0
        ? `<h3>Terms & Conditions</h3>
       <div class="terms">
         <ol>
           ${b.termsAndConditions
          .filter(
            (term) =>
              typeof term === 'string' && term.trim()
          )
          .map(
            (term) => `<li dir="auto">${esc(term.trim())}</li>`
          )
          .join('')}
         </ol>
       </div>`
        : ''
    ) +
    `<div class="sign"><div>Customer signature</div><div>Authorised signature</div></div>` +
    footer()
  );

/**
 * Full one-page Vehicle Rental Agreement.
 * Pass enriched objects: booking (mapped), customer (full), car (full),
 * and optional thumbImageUrl (already authorised).
 */
export function rentalAgreementDoc({
  booking: b,
  customer: c = {},
  car: car = {},
  thumbImageUrl = null,
  inkThumbBox = false,
  staffName = '',
}) {
  const abs = (u) => {
    if (!u) return '';
    const s = String(u).trim();
    if (!s) return '';
    if (s.startsWith('data:') || s.startsWith('http://') || s.startsWith('https://') || s.startsWith('blob:')) {
      return s;
    }
    if (typeof location !== 'undefined' && location.origin) {
      return s.startsWith('/') ? location.origin + s : location.origin + '/' + s;
    }
    return s;
  };

  const imgTag = (url, style) => {
    const src = abs(url);
    if (!src) return '';
    return `<img src="${esc(src)}" style="${style}" onerror="this.style.display='none'"/>`;
  };

  const days = b.days || b.rentalUnits || 1;
  const rate = b.rate ?? b.rentRate ?? 0;
  const rentAmount = b.rentAmount ?? b.rentalAmount ?? 0;
  const total = b.total ?? b.totalAmount ?? 0;
  const paid = b.paid ?? b.totalPaid ?? 0;
  const balance = b.balance ?? Math.max(total - paid, 0);
  const deposit = b.depositPaid ?? b.securityReceived ?? 0;

  const custDocs = [
    ['Photo', c.photo],
    ['CNIC Front', c.cnicFront],
    ['CNIC Back', c.cnicBack],
    ['Licence', c.licenseImage],
  ].filter(([, u]) => u);

  const guarantors = [1, 2]
    .map((n) => ({ n, g: c[`guarantor${n}`] || {} }))
    .filter((x) => x.g && x.g.enabled);

  const carImg = car.image || car.images?.[0] || b.carImage || '';

  // Prefer explicit thumb from print flow; else customer biometric from detail API
  const resolvedThumb =
    thumbImageUrl ||
    c?.biometric?.thumbImage ||
    null;

  const rightHead = `
    <div class="big">VEHICLE RENTAL AGREEMENT</div>
    <div>Booking: <b>${esc(b.number || b.bookingNumber)}</b></div>
    <div>Invoice: <b>${esc(b.invoiceNo || b.invoiceNumber || '-')}</b></div>
    <div>Date: ${fmtDate(b.createdAt || new Date())}</div>
    <div><span class="status-pill">${esc(b.displayStatus || b.status || '')}</span></div>`;

  const customerBlock = `
    <h3>1. Customer</h3>
    <div class="two-col">
      <div>
        ${kv([
    ['Full name', c.name || b.customerName],
    ['Code', c.customerCode || '-'],
    ['Mobile', c.mobile || b.customerMobile],
    ['Alt. mobile', c.alternatePhone || '-'],
    ['Email', c.email || '-'],
    ['CNIC', c.cnic || '-'],
    ['Licence No', c.licenseNo || c.licenseNumber || '-'],
    ['Licence expiry', c.licenseExpiry ? fmtDate(c.licenseExpiry) : '-'],
    ['Address', [c.address, c.city].filter(Boolean).join(', ') || '-'],
    ['Type', c.type || '-'],
    ['Customer since', c.createdAt ? fmtDate(c.createdAt) : '-'],
  ])}
      </div>
      <div style="display:flex;gap:6px;align-items:flex-start;flex-wrap:wrap">
        ${c.photo
      ? imgTag(c.photo, 'width:56px;height:70px;object-fit:cover;border:1px solid #d5dfee;border-radius:4px')
      : ''
    }
        ${carImg
      ? imgTag(carImg, 'width:90px;height:56px;object-fit:contain;border:1px solid #d5dfee;border-radius:4px;background:#f8fafc')
      : ''
    }
      </div>
    </div>
    ${custDocs.length
      ? `<div class="doc-grid" style="margin-top:4px">${custDocs
        .map(
          ([l, u]) =>
            `<div>${imgTag(u, 'width:100%;height:48px;object-fit:cover;border:1px solid #d5dfee;border-radius:3px')}<div class="compact" style="text-align:center">${esc(l)}</div></div>`
        )
        .join('')}</div>`
      : ''
    }`;

  const guarantorBlock =
    guarantors.length > 0
      ? `<h3>Guarantor(s)</h3>${guarantors
        .map(({ n, g }) => {
          const gHasFp = Boolean(g.hasFingerprint || g.biometric?.available);
          const gThumb = g.biometric?.thumbImage || null;
          const gScanned = g.biometric?.scannedAt;
          const gDocs = [];
          if (g.photo) gDocs.push(['Photo', g.photo]);
          if (g.cnicFront) gDocs.push(['CNIC Front', g.cnicFront]);
          if (g.cnicBack) gDocs.push(['CNIC Back', g.cnicBack]);

          const docsHtml =
            gDocs.length > 0
              ? `<div class="doc-grid-3" style="margin:3px 0">${gDocs
                .map(
                  ([l, u]) =>
                    `<div>${imgTag(u, 'width:100%;height:52px;object-fit:cover;border:1px solid #d5dfee;border-radius:3px')}<div class="compact" style="text-align:center">${esc(l)}</div></div>`
                )
                .join('')}</div>`
              : `<div class="box" style="margin:2px 0">No guarantor documents on file</div>`;

          return `<div class="g-card">
              <div class="compact" style="margin-bottom:3px">
                <b style="color:#0866f5">Guarantor ${n}:</b> ${esc(g.name || '-')} · ${esc(g.mobile || '-')}
                ${gHasFp ? ' <span class="badge-fp">Fingerprint</span>' : ''}
              </div>
              ${docsHtml}
              <div style="display:flex;gap:10px;align-items:flex-end;margin-top:4px">
                <div style="text-align:center">
                  ${gThumb
              ? imgTag(gThumb, 'width:56px;height:68px;object-fit:contain;border:1px solid #d5dfee;border-radius:4px;background:#f8fafc')
              : `<div class="thumb-box" style="width:56px;height:68px">Ink thumb<br/>area</div>`
            }
                  <div class="compact" style="margin-top:1px">G${n} thumb</div>
                  ${gScanned ? `<div class="compact" style="color:#64748b">${fmtDate(gScanned)}</div>` : ''}
                </div>
                <div style="flex:1;border-top:1px solid #0b1c44;padding-top:2px;text-align:center;font-size:8.5px;min-width:100px">
                  Guarantor ${n} signature
                </div>
              </div>
            </div>`;
        })
        .join('')}`
      : '';

  const carBlock = `
    <h3>2. Vehicle</h3>
    ${kv([
    ['Name / Model', `${car.name || b.carName || ''} ${car.year ? `(${car.year})` : ''}`.trim()],
    ['Brand', car.brand || '-'],
    ['Number plate', car.plate || car.numberPlate || b.carPlate || '-'],
    ['Colour', car.color || '-'],
    ['Fuel / Transmission', `${car.fuel || car.fuelType || '-'} / ${car.transmission || '-'}`],
    ['Seats', car.seats || car.seatingCapacity || '-'],
    ['Chassis', car.chassisNumber || '-'],
    ['Engine', car.engineNumber || '-'],
    ['Odometer', car.odometer != null ? `${formatNum(car.odometer)} km` : '-'],
  ])}`;

  const rentalBlock = `
    <h3>3. Rental Details</h3>
    ${kv([
    ['Pick up', `${fmtDateTime(b.pickupAt || b.pickupDate)} · ${b.pickupLocation || '-'}`],
    ['Return', `${fmtDateTime(b.returnAt || b.returnDate)} · ${b.returnLocation || '-'}`],
    ['Duration', `${days} day${days === 1 ? '' : 's'}`],
    ['Daily rent (agreed)', formatPKR(rate)],
    ['Rental amount', formatPKR(rentAmount)],
    ['Driver', b.driverName || 'Self-drive'],
    ['Responsible staff', b.staffName || staffName || '-'],
    ['Payment method', b.method || '-'],
  ])}
    ${(b.charges || []).length ? `<table style="margin-top:2px"><tr><th>Additional charge</th><th class="r">Amount</th></tr>${(b.charges || []).map((x) => `<tr><td>${esc(x.label)}</td><td class="r">${formatPKR(x.amount)}</td></tr>`).join('')}</table>` : ''}
    <table style="margin-top:4px">
      <tr class="tot"><td>Total Bill</td><td class="r">${formatPKR(total)}</td></tr>
      <tr><td>Advance received</td><td class="r">${formatPKR(paid)}</td></tr>
      <tr><td>Security deposit (held separately)</td><td class="r">${formatPKR(deposit)}</td></tr>
      <tr class="tot"><td>Remaining balance</td><td class="r">${formatPKR(balance)}</td></tr>
    </table>
    ${b.instructions ? `<div class="box" style="margin-top:4px"><b>Special instructions:</b> ${esc(b.instructions)}</div>` : ''}`;

  const biometricBlock = `
    <h3>5. Biometric & Signatures</h3>
    <div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap">
      <div style="text-align:center">
        ${resolvedThumb
      ? imgTag(resolvedThumb, 'width:70px;height:85px;object-fit:contain;border:1px solid #d5dfee;border-radius:4px;background:#f8fafc')
      : inkThumbBox
        ? `<div class="thumb-box">Ink thumbprint<br/>area</div>`
        : `<div class="thumb-box">No thumbprint<br/>on file</div>`
    }
        <div class="compact" style="margin-top:2px">Customer thumb</div>
      </div>
      <div class="sign" style="flex:1;margin-top:0;min-width:200px">
        <div>Customer signature<br/><span class="compact">Date: ${fmtDate(new Date())}</span></div>
        <div>Authorised employee<br/><span class="compact">${esc(b.staffName || staffName || '')}</span></div>
      </div>
    </div>`;

  const bookingTerms = Array.isArray(b.termsAndConditions)
    ? b.termsAndConditions
      .filter((term) => typeof term === 'string')
      .map((term) => term.trim())
      .filter(Boolean)
    : [];

  const terms = `
  <h3>4. Terms & Conditions</h3>

  <div class="terms">
    ${bookingTerms.length > 0
      ? `<ol>
            ${bookingTerms
        .map(
          (term) => `<li dir="auto">${esc(term)}</li>`
        )
        .join('')}
           </ol>`
      : `<p class="terms-empty">
            No additional Terms & Conditions recorded.
           </p>`
    }
  </div>`;

  return doc(
    `Rental Agreement ${b.number || b.bookingNumber}`,
    header(rightHead) +
    customerBlock +
    guarantorBlock +
    carBlock +
    rentalBlock +
    terms +
    biometricBlock +
    footer()
  );
}

export const receiptDoc = (p, b) =>
  doc(
    `Receipt ${p.receiptNo}`,
    header(
      `<div class="big">PAYMENT RECEIPT</div><div>No: <b>${esc(p.receiptNo)}</b></div><div>Date: ${fmtDateTime(p.date)}</div>`
    ) +
    kv([
      ['Received from', p.customerName || b?.customerName],
      ['Booking', p.bookingNumber || b?.number],
      ['Payment type', p.type],
      ['Payment method', p.method],
      ['Received by', p.receivedByName || ''],
    ]) +
    `<table><tr><th>Details</th><th class="r">Amount</th></tr><tr><td>${esc(p.type)} - ${esc(p.note || p.bookingNumber || '')}</td><td class="r big">${formatPKR(p.amount)}</td></tr></table>` +
    (b
      ? `<p class="compact">Total bill: <b>${formatPKR(b.total)}</b> &nbsp; Received so far: <b>${formatPKR(b.paid)}</b> &nbsp; Remaining: <b>${formatPKR(b.balance)}</b></p>`
      : '') +
    `<div class="sign"><div>Customer signature</div><div>Received by</div></div>` +
    footer()
  );

export const ledgerDoc = (l, range) =>
  doc(
    `Statement ${l.customer.name}`,
    header(
      `<div class="big">CUSTOMER ACCOUNT (KHATA)</div><div>${range.from ? fmtDate(range.from) : 'Start'} to ${range.to ? fmtDate(range.to) : 'Today'}</div>`
    ) +
    kv([
      ['Customer', l.customer.name],
      ['Mobile', l.customer.mobile],
    ]) +
    `<table><tr><th>Payment Date</th><th>Details</th><th class="r">Total Bill</th><th class="r">Amount Received</th><th class="r">Remaining Balance</th></tr>
  <tr><td></td><td>Opening balance</td><td class="r"></td><td class="r"></td><td class="r">${formatPKR(l.opening)}</td></tr>
  ${l.rows
      .map(
        (r) =>
          `<tr><td>${fmtDate(r.date)}</td><td>${esc(r.details)}</td><td class="r">${r.debit ? formatPKR(r.debit) : ''}</td><td class="r">${r.credit ? formatPKR(r.credit) : ''}</td><td class="r">${formatPKR(r.balance)}</td></tr>`
      )
      .join('')}
  <tr class="tot"><td colspan="2" class="r">Totals</td><td class="r">${formatPKR(l.totals.totalBill)}</td><td class="r">${formatPKR(l.totals.received)}</td><td class="r">${formatPKR(l.totals.balance)}</td></tr></table>
  <p class="compact">Security deposits currently held for this customer: <b>${formatPKR(l.depositsHeld)}</b> (not included above)</p>` +
    footer()
  );

const photos = (arr = []) =>
  arr.length
    ? `<div class="photos">${arr
      .map(
        (u) =>
          `<img src="${esc(u.startsWith('/') ? location.origin + u : u)}"/>`
      )
      .join('')}</div>`
    : '<div class="box">No photos</div>';

/* ------------------------------------------------------------------
 * Car condition checklist (Handover / Return forms)
 * ------------------------------------------------------------------ */
const CK_STATUS = {
  ok: { t: 'OK', mark: '&#10004;', color: '#059669' },
  not_ok: { t: 'Not OK', mark: '&#10008;', color: '#dc2626' },
  damaged: { t: 'Damaged', mark: '&#9888;', color: '#d97706' },
  missing: { t: 'Missing', mark: '&#10008;', color: '#dc2626' },
};

const ckLabel = (i) =>
  i.label ||
  String(i.key || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const ckCell = (s) => {
  const x = CK_STATUS[s];
  return x
    ? `<b style="color:${x.color};white-space:nowrap">${x.mark} ${x.t}</b>`
    : '<span style="color:#94a3b8">-</span>';
};

const cap = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '-');
const TD = 'padding:2px 6px;font-size:10px';

// Handover: one row per item with its status at hand-over
const handoverChecklist = (list = []) => {
  if (!list.length) return '';
  const bad = list.filter((x) => x.status && x.status !== 'ok').length;
  return `<h3>Car condition checklist</h3>
<table style="width:100%"><tr><th style="width:24px">#</th><th>Item</th><th style="width:90px">Status</th><th>Notes</th></tr>
${list
    .map(
      (x, n) =>
        `<tr${x.status && x.status !== 'ok' ? ' style="background:#fef2f2"' : ''}><td style="${TD}">${n + 1}</td><td style="${TD}">${esc(ckLabel(x))}</td><td style="${TD}">${ckCell(x.status)}</td><td style="${TD}">${esc(x.notes || '')}</td></tr>`
    )
    .join('')}</table>
<p class="compact">${bad ? `<b style="color:#dc2626">${bad} item(s) not OK at hand-over.</b>` : 'All items were OK at hand-over.'}</p>`;
};

// Return: issue status vs return status, changed rows are highlighted
const returnChecklist = (issueList = [], returnList = []) => {
  if (!issueList.length && !returnList.length) return '';
  const issueMap = new Map(issueList.map((x) => [x.key || x.label, x]));
  const retMap = new Map(returnList.map((x) => [x.key || x.label, x]));
  const keys = [];
  [...returnList, ...issueList].forEach((x) => {
    const k = x.key || x.label;
    if (!keys.includes(k)) keys.push(k);
  });
  let changed = 0;
  const rows = keys
    .map((k, n) => {
      const i = issueMap.get(k) || {};
      const r = retMap.get(k) || {};
      const worse = (i.status || 'ok') === 'ok' && r.status && r.status !== 'ok';
      const bad = r.status && r.status !== 'ok';
      if (bad) changed += 1;
      const note = [r.notes, i.notes && !r.notes ? `(issue: ${i.notes})` : ''].filter(Boolean).join(' ');
      return `<tr${bad ? ' style="background:#fef2f2"' : ''}><td style="${TD}">${n + 1}</td><td style="${TD}">${esc(ckLabel(r.label ? r : i))}</td><td style="${TD}">${ckCell(i.status)}</td><td style="${TD}">${ckCell(r.status)}</td><td style="${TD}">${worse ? '<b style="color:#dc2626">CHANGED</b> ' : ''}${esc(note)}</td></tr>`;
    })
    .join('');
  return `<h3>Car condition checklist - issue vs return</h3>
<table style="width:100%"><tr><th style="width:24px">#</th><th>Item</th><th style="width:90px">At issue</th><th style="width:90px">At return</th><th>Notes</th></tr>${rows}</table>
<p class="compact">${changed ? `<b style="color:#dc2626">${changed} item(s) not OK at return.</b>` : 'All items OK at return.'}</p>`;
};

export const handoverDoc = (b) => {
  const i = b.issue || {};
  return doc(
    `Handover ${b.number}`,
    header(`<div class="big">CAR HANDOVER FORM</div><div>Booking: <b>${esc(b.number)}</b></div>`) +
    kv([
      ['Customer', b.customerName],
      ['Mobile', b.customerMobile],
      ['Car', `${b.carName} (${b.carPlate})`],
      ['Issued at', fmtDateTime(i.at)],
      ['Meter reading', `${formatNum(i.meter)} km`],
      ['Fuel level', i.fuel],
      ['Overall condition', cap(i.condition)],
      ['Handed over by', i.staffName],
    ]) +
    handoverChecklist(Array.isArray(i.checklist) ? i.checklist : []) +
    `<h3>Existing damage</h3><div class="box">${esc(i.damage || 'No damage recorded')}</div>` +
    (i.notes ? `<h3>Notes</h3><div class="box">${esc(i.notes)}</div>` : '') +
    `<h3>Condition photos</h3>${photos(i.photos)}` +
    `<div class="sign"><div>Customer signature</div><div>Employee signature</div></div>` +
    footer()
  );
};

export const returnDoc = (b) => {
  const r = b.returnInfo || {};
  const i = b.issue || {};
  return doc(
    `Return ${b.number}`,
    header(`<div class="big">CAR RETURN FORM</div><div>Booking: <b>${esc(b.number)}</b></div>`) +
    kv([
      ['Customer', b.customerName],
      ['Mobile', b.customerMobile],
      ['Car', `${b.carName} (${b.carPlate})`],
    ]) +
    `<h3>Before (when issued)</h3>` +
    kv([
      ['Meter', `${formatNum(i.meter)} km`],
      ['Fuel', i.fuel],
      ['Condition', cap(i.condition)],
      ['Damage', i.damage || 'None'],
    ]) +
    `<h3>After (when returned)</h3>` +
    kv([
      ['Returned at', fmtDateTime(r.at)],
      ['Meter', `${formatNum(r.meter)} km`],
      ['Fuel', r.fuel],
      ['Condition', cap(r.condition)],
      ['New damage', r.damage || 'None'],
      ['Received by', r.staffName],
      ['Distance', `${formatNum((r.meter || 0) - (i.meter || 0))} km`],
    ]) +
    returnChecklist(Array.isArray(i.checklist) ? i.checklist : [], Array.isArray(r.checklist) ? r.checklist : []) +
    `<h3>Final charges</h3><table><tr><th>Item</th><th class="r">Amount</th></tr><tr><td>Rent (${b.days} ${b.rateType === 'hourly' ? 'hours' : 'days'})</td><td class="r">${formatPKR(b.rentAmount)}</td></tr>
  <tr><td>Late return (${r.extraDays || 0} extra day/s)</td><td class="r">${formatPKR(r.lateCharge)}</td></tr><tr><td>Extra kilometres (${formatNum(r.extraKm)} km)</td><td class="r">${formatPKR(r.extraKmCharge)}</td></tr>
  <tr><td>Damage / other charges</td><td class="r">${formatPKR((r.damageCharge || 0) + (r.otherCharge || 0))}</td></tr><tr class="tot"><td class="r">Final Total</td><td class="r">${formatPKR(b.total)}</td></tr>
  <tr><td class="r">Received</td><td class="r">${formatPKR(b.paid)}</td></tr><tr class="tot"><td class="r">Remaining</td><td class="r">${formatPKR(b.balance)}</td></tr></table>
  <p class="compact">Security deposit adjusted: <b>${formatPKR(r.depositAdjusted)}</b> &nbsp; Deposit refunded: <b>${formatPKR(r.depositRefunded)}</b></p>` +
    (r.notes ? `<h3>Notes</h3><div class="box">${esc(r.notes)}</div>` : '') +
    `<h3>Return photos</h3>${photos(r.photos)}` +
    `<div class="sign"><div>Customer signature</div><div>Employee signature</div></div>` +
    footer()
  );
};

/**
 * Full colourful A4 customer details print.
 * Includes: profile, documents, fingerprint (or blank ink box),
 * guarantors with their docs + fingerprints, financial summary.
 * @param {object} c  – full customer from getCustomer (documents:true)
 * @param {boolean} can – sensitive/document permission
 */
export const getBusinessInfo = () => biz;

/* ------------------------------------------------------------------
 * Customer details print (A4). Every image is shown WHOLE (object-fit:
 * contain inside a fixed-ratio frame), nothing is cropped.
 * ------------------------------------------------------------------ */
const CUSTOMER_CSS = `
.cp-top{display:grid;grid-template-columns:36mm 1fr;gap:12px;align-items:stretch;border:1px solid #d5dfee;border-radius:8px;padding:8px;background:#f8fafc;break-inside:avoid;page-break-inside:avoid}
.cp-photo{width:36mm;height:46mm;border:1.5px solid #0866f5;border-radius:6px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}
.cp-photo img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
.cp-name{font-size:20px;font-weight:800;margin:0 0 2px;color:#0b1c44;line-height:1.2}
.cp-sub{color:#475569;font-size:11px;margin:0 0 5px}
.cp-pills{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px}
.cp-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}
.cp-stat{border:1px solid #d5dfee;border-radius:6px;padding:5px 6px;text-align:center;background:#fff}
.cp-stat .l{font-size:8.5px;color:#64748b;margin:0}
.cp-stat .v{font-size:12.5px;font-weight:700;margin:2px 0 0}
.cp-stat .v.g{color:#059669}.cp-stat .v.d{color:#dc2626}
.cp-sec{break-inside:avoid;page-break-inside:avoid}
.cp-grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px}
.cp-grid .it{padding:2px 0;border-bottom:1px dotted #cbd5e1;overflow-wrap:anywhere}
.cp-grid .full{grid-column:1 / -1}
.cp-grid b{color:#475569;font-weight:600;margin-right:4px}
.cp-docs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.cp-doc{text-align:center;break-inside:avoid;page-break-inside:avoid}
.cp-doc .fr{width:100%;aspect-ratio:1.586 / 1;border:1px solid #d5dfee;border-radius:4px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}
.cp-doc .fr img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
.cp-doc .fr.empty{background:#f8fafc;color:#94a3b8;font-size:8.5px}
.cp-doc .cap{font-size:9px;color:#475569;margin-top:2px}
.cp-thumb{width:28mm;height:34mm;border:1px solid #d5dfee;border-radius:4px;background:#f8fafc;display:flex;align-items:center;justify-content:center;overflow:hidden}
.cp-thumb img{max-width:100%;max-height:100%;object-fit:contain}
.cp-thumb.blank{border:1.5px dashed #94a3b8;font-size:8.5px;color:#64748b;text-align:center;padding:2px}
.cp-sigrow{display:flex;gap:14px;align-items:flex-end}
.cp-sig{flex:1;border-top:1px solid #0b1c44;padding-top:3px;text-align:center;font-size:9px;min-width:90px}
.cp-cap{text-align:center;font-size:9px;color:#475569;margin-top:2px}
.cp-g{border:1px solid #d5dfee;border-radius:6px;padding:7px 9px;margin:6px 0;background:#fafbfd;break-inside:avoid;page-break-inside:avoid}
.cp-gt{font-size:12px;font-weight:700;color:#0866f5;margin-bottom:4px}
`;

export const customerDoc = (c = {}, can = false) => {
  const abs = (u) => {
    if (!u) return '';
    const s = String(u).trim();
    if (!s) return '';
    if (/^(data:|https?:|blob:)/i.test(s)) return s;
    if (typeof location !== 'undefined' && location.origin) {
      return s.startsWith('/') ? location.origin + s : `${location.origin}/${s}`;
    }
    return s;
  };
  const img = (u) => {
    const src = abs(u);
    return src ? `<img src="${esc(src)}" alt="" onerror="this.style.display='none'"/>` : '';
  };
  const dash = (v) => {
    const s = v === null || v === undefined ? '' : String(v).trim();
    return s || '-';
  };
  const item = (k, v, full) => `<div class="it${full ? ' full' : ''}"><b>${esc(k)}:</b>${esc(dash(v))}</div>`;
  const grid = (pairs) => `<div class="cp-grid">${pairs.map(([k, v, f]) => item(k, v, f)).join('')}</div>`;
  const docBox = (label, url) =>
    `<div class="cp-doc"><div class="fr${url ? '' : ' empty'}">${url ? img(url) : (can ? 'Not provided' : 'Hidden')}</div><div class="cap">${esc(label)}</div></div>`;

  const hasFp = Boolean(c.hasFingerprint || c.biometric?.available);
  const thumbUrl = can ? (c.biometric?.thumbImage || null) : null;
  const scannedAt = c.biometric?.scannedAt;
  const currentAddress = c.currentAddress || c.address || '';
  const gender = c.gender ? String(c.gender).charAt(0).toUpperCase() + String(c.gender).slice(1) : '';

  const guarantors = [1, 2]
    .map((n) => ({ n, g: c[`guarantor${n}`] || {} }))
    .filter((x) => x.g && x.g.enabled);

  const rightHead = `
    <div class="big">CUSTOMER DETAILS</div>
    <div>Code: <b>${esc(c.customerCode || '-')}</b></div>
    <div>Printed: ${fmtDateTime(new Date().toISOString())}</div>`;

  /* ---- top card: photo + name + stats ---- */
  const topCard = `
  <div class="cp-top">
    <div class="cp-photo">${c.photo ? img(c.photo) : '<span style="font-size:9px;color:#94a3b8">No photo</span>'}</div>
    <div>
      <h1 class="cp-name">${esc(c.name || '-')}</h1>
      <p class="cp-sub">${c.fatherName ? `S/O ${esc(c.fatherName)} &middot; ` : ''}${esc(dash(c.mobile))}${c.city ? ` &middot; ${esc(c.city)}` : ''}</p>
      <div class="cp-pills">
        ${c.status ? `<span class="status-pill">${esc(c.status)}</span>` : ''}
        ${c.type ? `<span class="status-pill">${esc(c.type)}</span>` : ''}
        ${hasFp ? '<span class="badge-fp">Fingerprint on file</span>' : ''}
      </div>
      <div class="cp-stats">
        <div class="cp-stat"><p class="l">Total Bookings</p><p class="v">${esc(c.totalBookings ?? 0)}</p></div>
        <div class="cp-stat"><p class="l">Total Spent</p><p class="v g">${formatPKR(c.totalSpent)}</p></div>
        <div class="cp-stat"><p class="l">Remaining Balance</p><p class="v ${(c.pending || 0) > 0 ? 'd' : ''}">${formatPKR(c.pending)}</p></div>
      </div>
    </div>
  </div>`;

  /* ---- 1. details ---- */
  const detailsBlock = `
  <div class="cp-sec">
    <h3>1. Customer Details</h3>
    ${grid([
      ['Full name', c.name],
      ['Father name', c.fatherName],
      ['Mobile', c.mobile],
      ['Alternate phone', c.alternatePhone],
      ['CNIC', can ? c.cnic : 'Hidden'],
      ['Licence no', can ? (c.licenseNo || c.licenseNumber) : 'Hidden'],
      ['Licence expiry', can ? (c.licenseExpiry ? fmtDate(c.licenseExpiry) : '') : 'Hidden'],
      ['Email', c.email],
      ['Gender', gender],
      ['City', c.city],
      ['Customer type', c.type],
      ['Customer code', c.customerCode],
      ['Current address', currentAddress, true],
      ['Permanent address', c.permanentAddress, true],
      ['Customer since', c.createdAt ? fmtDate(c.createdAt) : ''],
      ['Opening balance', c.openingBalance != null ? formatPKR(c.openingBalance) : ''],
      ...(c.notes ? [['Notes', c.notes, true]] : []),
    ])}
  </div>`;

  /* ---- 2. documents ---- */
  const docsBlock = `
  <div class="cp-sec">
    <h3>2. Customer Documents</h3>
    <div class="cp-docs">
      ${docBox('CNIC Front', can ? c.cnicFront : '')}
      ${docBox('CNIC Back', can ? c.cnicBack : '')}
      ${docBox('Driving Licence', can ? c.licenseImage : '')}
    </div>
  </div>`;

  /* ---- 3. biometric + signatures ---- */
  const biometricBlock = `
  <div class="cp-sec">
    <h3>3. Customer Thumb Fingerprint</h3>
    <div class="cp-sigrow">
      <div>
        ${thumbUrl
          ? `<div class="cp-thumb">${img(thumbUrl)}</div>`
          : '<div class="cp-thumb blank">Ink thumbprint<br/>area<br/>(blank if not scanned)</div>'}
        <div class="cp-cap">Customer thumb</div>
        ${scannedAt ? `<div class="cp-cap">Scanned: ${fmtDate(scannedAt)}</div>` : ''}
      </div>
      <div class="cp-sig">Customer signature<br/><span style="color:#475569">Date: ${fmtDate(new Date())}</span></div>
      <div class="cp-sig">Authorised employee</div>
    </div>
  </div>`;

  /* ---- 4. guarantors ---- */
  const guarantorBlock = guarantors.length
    ? `<h3>4. Guarantor(s)</h3>${guarantors
        .map(({ n, g }) => {
          const gFp = Boolean(g.hasFingerprint || g.biometric?.available);
          const gThumb = can ? (g.biometric?.thumbImage || null) : null;
          const gScanned = g.biometric?.scannedAt;
          return `
      <div class="cp-g">
        <div class="cp-gt">Guarantor ${n}: ${esc(dash(g.name))} ${gFp ? '<span class="badge-fp">Fingerprint</span>' : ''}</div>
        ${grid([
          ['Full name', g.name],
          ['Father name', g.fatherName],
          ['Mobile', g.mobile],
          ['CNIC', can ? g.cnic : 'Hidden'],
          ['Current address', g.currentAddress || g.address, true],
          ['Permanent address', g.permanentAddress, true],
        ])}
        <div class="cp-docs" style="margin-top:6px">
          ${docBox('CNIC Front', g.cnicFront)}
          ${docBox('CNIC Back', g.cnicBack)}
          ${docBox('Guarantor Photo', g.photo)}
        </div>
        <div class="cp-sigrow" style="margin-top:7px">
          <div>
            ${gThumb
              ? `<div class="cp-thumb">${img(gThumb)}</div>`
              : '<div class="cp-thumb blank">Ink thumb<br/>area</div>'}
            <div class="cp-cap">G${n} thumb</div>
            ${gScanned ? `<div class="cp-cap">${fmtDate(gScanned)}</div>` : ''}
          </div>
          <div class="cp-sig">Guarantor ${n} signature</div>
        </div>
      </div>`;
        })
        .join('')}`
    : '';

  const body = header(rightHead) + topCard + detailsBlock + docsBlock + biometricBlock + guarantorBlock + footer();
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(`Customer ${c.name || ''}`)}</title><style>${CSS}${CUSTOMER_CSS}</style></head><body>${body}</body></html>`;
};


export function tableDoc({ title, subtitle = '', columns, rows, totals }) {
  const val = (c, r) => (typeof c.value === 'function' ? c.value(r) : r[c.key]);
  return doc(
    title,
    header(
      `<div class="big">${esc(title)}</div><div>${esc(subtitle)}</div><div>Printed: ${fmtDateTime(new Date().toISOString())}</div>`
    ) +
    `<table><tr>${columns
      .map((c) => `<th${c.right ? ' class="r"' : ''}>${esc(c.header)}</th>`)
      .join('')}</tr>${rows
        .map(
          (r) =>
            `<tr>${columns
              .map((c) => `<td${c.right ? ' class="r"' : ''}>${esc(val(c, r))}</td>`)
              .join('')}</tr>`
        )
        .join('')}
    ${totals
      ? `<tr class="tot">${columns
        .map(
          (c, i) =>
            `<td${c.right ? ' class="r"' : ''}>${esc(totals[c.header] ?? (i === 0 ? 'Total' : ''))}</td>`
        )
        .join('')}</tr>`
      : ''
    }</table>` +
    footer()
  );
}