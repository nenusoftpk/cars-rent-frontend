/**
 * src/redux/api/commissionApi.js
 *
 * Commission Ledger + Owner Payouts
 * - All endpoints are admin-only (backend enforces isAdmin)
 * - Online-only (financial side-effects, no offline support needed)
 * - Same hooks / argument shapes pattern as bookingApi & carApi
 */

import { baseApi, clean } from "./baseApi";
import { unwrap } from "./bookingApi";

// ======================================================
// CACHE TAGS
// ======================================================

const COMMISSION_TAGS = [
  "Ledger",
  "Reports",
  "Dashboard",
  "Profits",
  "Cars",
  "Bookings",
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const idOf = (v) => (v && typeof v === "object" ? v.id || v._id : v) || "";

const money = (v) => Math.round((Number(v) || 0) * 100) / 100;

/** backend ledger → UI shape */
export function mapLedger(l) {
  if (!l) return l;
  return {
    ...l,
    id: l.id || l._id,
    bookingId: idOf(l.bookingId),
    carId: idOf(l.carId),
    ownerName: l.ownerName ?? l.carOwner?.name ?? "",
    ownerMobile: l.ownerMobile ?? l.carOwner?.mobile ?? "",
    ownerAddress: l.ownerAddress ?? l.carOwner?.address ?? "",
    eligibleRentalIncome: money(l.eligibleRentalIncome),
    eligibleExpenses: money(l.eligibleExpenses),
    netProfit: money(l.netProfit),
    businessShare: money(l.businessShare),
    ownerShare: money(l.ownerShare),
    ownerPaid: money(l.ownerPaid),
    ownerRemaining: money(l.ownerRemaining),
    status: l.status || "pending",
    finalizedAt: l.finalizedAt || l.createdAt,
  };
}

/** backend payout → UI shape */
export function mapPayout(p) {
  if (!p) return p;
  return {
    ...p,
    id: p.id || p._id,
    carId: p.carId ? idOf(p.carId) : null,
    ownerName: p.ownerName ?? p.carOwner?.name ?? "",
    ownerMobile: p.ownerMobile ?? p.carOwner?.mobile ?? "",
    amount: money(p.amount),
    method: p.method || "cash",
    paymentDate: p.paymentDate || p.createdAt,
    allocations: (p.allocations || []).map((a) => ({
      ledgerId: idOf(a.ledgerId),
      amount: money(a.amount),
    })),
    status: p.status || "completed",
  };
}

/** list params used by UI → backend query */
function mapLedgerParams(p = {}) {
  const q = { ...p };
  if (q.pageSize !== undefined) {
    q.limit = q.pageSize;
    delete q.pageSize;
  }
  return clean(q);
}

// ======================================================
// COMMISSION API
// ======================================================

export const commissionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // --------------------------------------------------
    // LIST COMMISSION LEDGER
    // GET /commissions
    // --------------------------------------------------
    getCommissions: builder.query({
      query: (params = {}) => ({
        url: "/commissions",
        params: mapLedgerParams(params),
      }),
      transformResponse: (res) => {
        const body = unwrap(res) || res || {};
        const items = (body.items || []).map(mapLedger);
        const p = body.pagination || {};
        return {
          items,
          pagination: p,
          page: body.page ?? p.page ?? 1,
          pageSize: body.pageSize ?? p.limit ?? items.length,
          total: body.total ?? p.total ?? items.length,
          totalPages: body.totalPages ?? p.totalPages ?? 1,
          summary: body.summary || {
            totalOwnerShare: 0,
            totalBusinessShare: 0,
            totalOwnerPaid: 0,
            totalOwnerRemaining: 0,
            count: 0,
          },
        };
      },
      providesTags: ["Ledger", "Reports"],
    }),

    // --------------------------------------------------
    // SINGLE LEDGER + related payouts
    // GET /commissions/:id
    // --------------------------------------------------
    getCommission: builder.query({
      query: (id) => `/commissions/${id}`,
      transformResponse: (res) => {
        const x = unwrap(res) || {};
        return {
          ...mapLedger(x),
          payouts: (x.payouts || []).map(mapPayout),
        };
      },
      providesTags: (result, error, id) => [
        { type: "Ledger", id },
        "Ledger",
      ],
    }),

    // --------------------------------------------------
    // COMMISSION SUMMARY / DASHBOARD
    // GET /commissions/summary
    // --------------------------------------------------
    getCommissionSummary: builder.query({
      query: (params = {}) => ({
        url: "/commissions/summary",
        params: clean(params),
      }),
      transformResponse: (res) => {
        const s = unwrap(res) || {};
        return {
          period: s.period || { from: null, to: null },
          businessCommissionEarned: money(s.businessCommissionEarned),
          ownerCommissionTotal: money(s.ownerCommissionTotal),
          ownerAmountPaid: money(s.ownerAmountPaid),
          ownerAmountRemaining: money(s.ownerAmountRemaining),
          totalLedgerRecords: s.totalLedgerRecords || 0,
          pendingCount: s.pendingCount || 0,
          partiallyPaidCount: s.partiallyPaidCount || 0,
          paidCount: s.paidCount || 0,
          totalPaidOutToOwners: money(s.totalPaidOutToOwners),
          payoutCount: s.payoutCount || 0,
        };
      },
      providesTags: ["Ledger", "Reports", "Dashboard"],
    }),

    // --------------------------------------------------
    // OWNER OUTSTANDING BALANCE
    // GET /commissions/owner-balance
    // --------------------------------------------------
    getOwnerBalance: builder.query({
      query: (params = {}) => ({
        url: "/commissions/owner-balance",
        params: clean(params),
      }),
      transformResponse: (res) => {
        const body = unwrap(res) || {};
        return {
          totalRemaining: money(body.totalRemaining),
          totalOwnerShare: money(body.totalOwnerShare),
          totalPaid: money(body.totalPaid),
          owners: (body.owners || []).map((o) => ({
            ...o,
            remaining: money(o.remaining),
            paid: money(o.paid),
            share: money(o.share),
            items: (o.items || []).map(mapLedger),
          })),
          items: (body.items || []).map(mapLedger),
        };
      },
      providesTags: ["Ledger", "Reports"],
    }),

    // --------------------------------------------------
    // LIST OWNER PAYOUTS
    // GET /commissions/payouts
    // --------------------------------------------------
    getOwnerPayouts: builder.query({
      query: (params = {}) => ({
        url: "/commissions/payouts",
        params: mapLedgerParams(params),
      }),
      transformResponse: (res) => {
        const body = unwrap(res) || res || {};
        const items = (body.items || []).map(mapPayout);
        const p = body.pagination || {};
        return {
          items,
          pagination: p,
          page: body.page ?? p.page ?? 1,
          pageSize: body.pageSize ?? p.limit ?? items.length,
          total: body.total ?? p.total ?? items.length,
          totalPages: body.totalPages ?? p.totalPages ?? 1,
        };
      },
      providesTags: ["Ledger", "Reports"],
    }),

    // --------------------------------------------------
    // CREATE OWNER PAYOUT
    // POST /commissions/payouts
    // --------------------------------------------------
    createOwnerPayout: builder.mutation({
      query: (body) => ({
        url: "/commissions/payouts",
        method: "POST",
        body: {
          allocations: (body.allocations || []).map((a) => ({
            ledgerId: a.ledgerId,
            amount: Number(a.amount),
          })),
          method: body.method || "cash",
          paymentDate: body.paymentDate || undefined,
          reference: body.reference || "",
          notes: body.notes || "",
          idempotencyKey: body.idempotencyKey, // required by backend
          carId: body.carId || undefined,
        },
      }),
      transformResponse: (res) => mapPayout(unwrap(res)),
      invalidatesTags: COMMISSION_TAGS,
    }),

    // --------------------------------------------------
    // VOID OWNER PAYOUT
    // PATCH /commissions/payouts/:id/void
    // --------------------------------------------------
    voidOwnerPayout: builder.mutation({
      query: ({ id, reason }) => ({
        url: `/commissions/payouts/${id}/void`,
        method: "PATCH",
        body: { reason: reason || "Voided by admin" },
      }),
      transformResponse: (res) => mapPayout(unwrap(res)),
      invalidatesTags: COMMISSION_TAGS,
    }),
  }),

  overrideExisting: false,
});

// ======================================================
// HOOKS
// ======================================================

export const {
  useGetCommissionsQuery,
  useLazyGetCommissionsQuery,
  useGetCommissionQuery,
  useLazyGetCommissionQuery,
  useGetCommissionSummaryQuery,
  useLazyGetCommissionSummaryQuery,
  useGetOwnerBalanceQuery,
  useLazyGetOwnerBalanceQuery,
  useGetOwnerPayoutsQuery,
  useLazyGetOwnerPayoutsQuery,
  useCreateOwnerPayoutMutation,
  useVoidOwnerPayoutMutation,
} = commissionApi;