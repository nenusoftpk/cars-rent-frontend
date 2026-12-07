'use client';
import { useCallback, useState } from 'react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import { carInspectionApi } from '@/redux/api/carInspectionApi';
import { printHtml, handoverDoc, returnDoc } from '@/lib/printTemplates';

// Adds the saved checklist / condition / notes of the issue and return inspections to the booking
const withExtras = (base, insp) => {
  if (!base && !insp) return base;
  const out = { ...(base || {}) };
  if (Array.isArray(insp?.checklist) && insp.checklist.length) out.checklist = insp.checklist;
  if (insp?.condition) out.condition = insp.condition;
  if (insp?.notes) out.notes = insp.notes;
  return out;
};

const findInsp = (data, type) => {
  if (!data) return null;
  if (Array.isArray(data)) return data.find((i) => i.type === type) || null;
  if (type === 'issue') return data.issue || null;
  return data.returnInfo || data.return || null;
};

/**
 * Print the Handover / Return form WITH the full checklist.
 * Loads the saved inspections of the booking first, then opens the print preview.
 */
export function useInspectionPrint() {
  const dispatch = useDispatch();
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (b, makeDoc, title) => {
      if (!b) return;
      setBusy(true);
      let full = b;
      try {
        const data = await dispatch(
          carInspectionApi.endpoints.getBookingInspections.initiate(b.id, {
            forceRefetch: true,
            subscribe: false,
          })
        ).unwrap();
        full = {
          ...b,
          issue: withExtras(b.issue, findInsp(data, 'issue')),
          returnInfo: withExtras(b.returnInfo, findInsp(data, 'return')),
        };
      } catch {
        toast.warning('Could not load the full checklist. Printing the details that are available.');
      }
      try {
        printHtml(makeDoc(full), title);
      } finally {
        setBusy(false);
      }
    },
    [dispatch]
  );

  const printHandover = useCallback((b) => run(b, handoverDoc, 'Handover'), [run]);
  const printReturn = useCallback((b) => run(b, returnDoc, 'Return'), [run]);

  return { printHandover, printReturn, busy };
}