// src/app/demo-videos/page.jsx
"use client";

import { useMemo, useState, useCallback, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Play,
  Search,
  ListVideo,
  Clock,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  X,
  Film,
} from "lucide-react";

// ============================================================
// REAL VIDEOS – from your YouTube links
// ============================================================
const VIDEOS = [
  {
    id: "1",
    title: "Rent a Car Management Software – Complete Learning",
    description:
      "Full walkthrough of the entire Rent a Car Management System. Perfect starting point for new users.",
    youtubeId: "t_tZeEfcSu0",
    duration: "—",
    category: "Getting Started",
    tags: ["complete", "overview", "learning", "full"],
  },
  {
    id: "2",
    title: "How to Create an Account",
    description:
      "Step-by-step guide to create your account and get started with the Rent a Car Management Software.",
    youtubeId: "AlDU65hkWoI",
    duration: "—",
    category: "Getting Started",
    tags: ["signup", "account", "register", "onboarding"],
  },
  {
    id: "3",
    title: "How to Add Customers",
    description:
      "Learn how to add new customers, fill required details and manage customer records.",
    youtubeId: "miHqU11pXEw",
    duration: "—",
    category: "Customers",
    tags: ["customers", "add customer", "client"],
  },
  {
    id: "4",
    title: "How to Add Cars",
    description:
      "Add vehicles to your fleet, set rates, upload documents and control availability status.",
    youtubeId: "Hg5lxYvUJPs",
    duration: "—",
    category: "Cars",
    tags: ["cars", "fleet", "add car", "vehicle"],
  },
  {
    id: "5",
    title: "How to Add Drivers",
    description:
      "Create driver profiles and link them with bookings for better fleet operations.",
    youtubeId: "IjQuSiG-9mc",
    duration: "—",
    category: "Drivers",
    tags: ["drivers", "staff", "add driver"],
  },
  {
    id: "6",
    title: "How to Make a Booking",
    description:
      "Create a complete booking: select customer, car, dates, driver charges and confirm.",
    youtubeId: "ZjFmuqVSDB0",
    duration: "—",
    category: "Bookings",
    tags: ["booking", "new booking", "create booking"],
  },
  {
    id: "7",
    title: "How to Create Employees / Staff",
    description:
      "Add staff members, assign roles and control what each user can see and do.",
    youtubeId: "alLEUmXcoP8",
    duration: "—",
    category: "Staff",
    tags: ["staff", "employee", "permissions", "roles"],
  },
  {
    id: "8",
    title: "How to Add Expenses",
    description:
      "Record business expenses quickly and keep your income vs expense reports accurate.",
    youtubeId: "-B6qY6J6CDo",
    duration: "—",
    category: "Billing",
    tags: ["expenses", "cost", "income"],
  },
  {
    id: "9",
    title: "Customer Records & History",
    description:
      "View complete customer history, past bookings and manage customer data in one place.",
    youtubeId: "-IcL_nbMWwM",
    duration: "—",
    category: "Customers",
    tags: ["customer history", "records", "ledger"],
  },
  {
    id: "10",
    title: "Customer Billing & Payments",
    description:
      "Create invoices, record payments, track pending receivable and manage customer ledger.",
    youtubeId: "GNhNYw0WLiI",
    duration: "—",
    category: "Billing",
    tags: ["billing", "payments", "invoice", "ledger"],
  },
  {
    id: "11",
    title: "Car Issue & Return",
    description:
      "Issue a car to the customer and complete the return process with inspection and charges.",
    youtubeId: "doMoeFJIYe4",
    duration: "—",
    category: "Car Issue / Return",
    tags: ["issue", "return", "inspection"],
  },
  {
    id: "12",
    title: "How to Check Reports",
    description:
      "Generate booking, income, expense and utilization reports and export them easily.",
    youtubeId: "HFLtWbHyVvQ",
    duration: "—",
    category: "Reports",
    tags: ["reports", "analytics", "export"],
  },
  {
    id: "13",
    title: "View All Bookings of a Car",
    description:
      "See the complete booking history of any vehicle in your fleet.",
    youtubeId: "Q8JOt1OLFe4",
    duration: "—",
    category: "Cars",
    tags: ["car bookings", "history", "fleet"],
  },
  {
    id: "14",
    title: "Settings & Reminders",
    description:
      "Configure business settings, reminders, notifications and system preferences.",
    youtubeId: "5wf02za0UTg",
    duration: "—",
    category: "Settings",
    tags: ["settings", "reminders", "configuration"],
  },
  {
    id: "15",
    title: "Manage Documents",
    description:
      "Upload, view and manage important documents related to cars, customers and business.",
    youtubeId: "C1Ne0Dw98Ws",
    duration: "—",
    category: "Settings",
    tags: ["documents", "files", "upload"],
  },
];

const CATEGORIES = [
  "All",
  "Getting Started",
  "Bookings",
  "Cars",
  "Car Issue / Return",
  "Customers",
  "Billing",
  "Drivers",
  "Staff",
  "Reports",
  "Settings",
];

// ============================================================
// HELPERS
// ============================================================

function youtubeThumb(id, quality = "hqdefault") {
  return `https://i.ytimg.com/vi/${id}/${quality}.jpg`;
}

function youtubeEmbed(id) {
  return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
}

function youtubeWatch(id) {
  return `https://www.youtube.com/watch?v=${id}`;
}

// ============================================================
// PAGE
// ============================================================

export default function DemoVideosPage() {
  const [activeId, setActiveId] = useState(VIDEOS[0]?.id ?? null);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [showPlaylistMobile, setShowPlaylistMobile] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return VIDEOS.filter((v) => {
      const catOk = category === "All" || v.category === category;
      if (!catOk) return false;
      if (!q) return true;

      const hay = [v.title, v.description, v.category, ...(v.tags || [])]
        .join(" ")
        .toLowerCase();

      return hay.includes(q);
    });
  }, [category, query]);

  const active =
    filtered.find((v) => v.id === activeId) ||
    filtered[0] ||
    VIDEOS[0] ||
    null;

  // Keep selection valid when filters change
  useEffect(() => {
    if (!active) return;
    if (!filtered.some((v) => v.id === active.id) && filtered[0]) {
      setActiveId(filtered[0].id);
    }
  }, [filtered, active]);

  const selectVideo = useCallback((id) => {
    setActiveId(id);
    setShowPlaylistMobile(false);
  }, []);

  const categoryCounts = useMemo(() => {
    const map = { All: VIDEOS.length };
    for (const c of CATEGORIES) {
      if (c === "All") continue;
      map[c] = VIDEOS.filter((v) => v.category === c).length;
    }
    return map;
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--color-page)] text-[var(--color-heading)]">
      {/* ---------- TOP BAR ---------- */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-soft)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back to Login</span>
            </Link>

            <div className="hidden h-5 w-px bg-[var(--color-line)] sm:block" />

            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-[#e62117] text-white shadow-sm">
                <Play size={15} fill="currentColor" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-bold tracking-tight">Demo Videos</p>
                <p className="hidden text-[11px] text-[var(--color-muted)] sm:block">
                  Rent-a-Car Management System
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPlaylistMobile(true)}
              className="btn btn-neutral btn-sm lg:hidden"
            >
              <ListVideo size={15} />
              Playlist
            </button>

            <Link href="/signup" className="btn btn-primary btn-sm">
              Create account
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- MAIN ---------- */}
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7">
        {/* Search + category chips */}
        <div className="mb-6 space-y-4">
          <div className="relative max-w-lg">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-muted)]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search videos (booking, payment, cars, reports…)"
              className="input h-11 w-full rounded-xl border-[var(--color-line)] bg-white pl-10 pr-10 text-sm shadow-sm"
              aria-label="Search demo videos"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-soft)] hover:text-[var(--color-heading)]"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div
            className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin"
            role="tablist"
            aria-label="Video categories"
          >
            {CATEGORIES.map((c) => {
              const activeCat = category === c;
              const count = categoryCounts[c] ?? 0;
              return (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={activeCat}
                  onClick={() => setCategory(c)}
                  className={[
                    "chip shrink-0 transition",
                    activeCat
                      ? "chip-active shadow-sm"
                      : "hover:border-[var(--color-primary)]/40",
                  ].join(" ")}
                >
                  {c}
                  <span
                    className={[
                      "rounded-full px-1.5 text-[10px] font-bold",
                      activeCat ? "bg-white/25" : "bg-[var(--color-soft)]",
                    ].join(" ")}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Player + playlist */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
          {/* ===== PLAYER COLUMN ===== */}
          <section className="min-w-0 space-y-4">
            {active ? (
              <>
                <div className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-black shadow-[var(--shadow-card)]">
                  <div className="relative aspect-video w-full">
                    <iframe
                      key={active.youtubeId}
                      src={youtubeEmbed(active.youtubeId)}
                      title={active.title}
                      className="absolute inset-0 h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      loading="lazy"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--color-line)] bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="badge badge-info mb-2">
                        {active.category}
                      </span>
                      <h2 className="text-lg font-extrabold leading-snug tracking-tight sm:text-xl">
                        {active.title}
                      </h2>
                      <p className="mt-1.5 text-sm leading-6 text-[var(--color-muted)]">
                        {active.description}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <a
                        href={youtubeWatch(active.youtubeId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/10"
                      >
                        Open on YouTube
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-line)] bg-white text-center">
                <LayoutGrid
                  size={40}
                  className="mb-3 text-[var(--color-muted)]"
                />
                <p className="font-semibold">No videos match your filters</p>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Try another category or clear the search.
                </p>
                <button
                  type="button"
                  className="btn btn-neutral btn-sm mt-4"
                  onClick={() => {
                    setCategory("All");
                    setQuery("");
                  }}
                >
                  Reset filters
                </button>
              </div>
            )}
          </section>

          {/* ===== PLAYLIST (desktop) ===== */}
          <aside className="hidden lg:block">
            <PlaylistPanel
              videos={filtered}
              activeId={active?.id}
              onSelect={selectVideo}
              totalAll={VIDEOS.length}
            />
          </aside>
        </div>
      </main>

      {/* Mobile playlist drawer */}
      {showPlaylistMobile && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            aria-label="Close playlist"
            onClick={() => setShowPlaylistMobile(false)}
          />
          <div className="absolute bottom-0 left-0 right-0 max-h-[85dvh] overflow-hidden rounded-t-3xl bg-white shadow-2xl anim-pop">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Film size={18} className="text-[var(--color-primary)]" />
                <p className="font-bold">Playlist</p>
              </div>
              <button
                type="button"
                className="rounded-xl p-2 text-[var(--color-muted)] hover:bg-[var(--color-soft)]"
                onClick={() => setShowPlaylistMobile(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="max-h-[calc(85dvh-56px)] overflow-y-auto overscroll-contain p-3">
              <PlaylistPanel
                videos={filtered}
                activeId={active?.id}
                onSelect={selectVideo}
                totalAll={VIDEOS.length}
                compact
              />
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-[var(--color-line)] bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-center text-sm text-[var(--color-muted)] sm:flex-row sm:text-left sm:px-6">
          <p>
            Need an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              Start free trial
            </Link>
          </p>
          <p className="text-xs">
            © {new Date().getFullYear()} Rent-a-Car Management System
          </p>
        </div>
      </footer>
    </div>
  );
}

// ============================================================
// PLAYLIST PANEL
// ============================================================

function PlaylistPanel({
  videos,
  activeId,
  onSelect,
  totalAll,
  compact = false,
}) {
  return (
    <div
      className={[
        "overflow-hidden rounded-2xl border border-[var(--color-line)] bg-white shadow-[var(--shadow-card)]",
        compact ? "" : "sticky top-[4.5rem]",
      ].join(" ")}
    >
      <div className="flex items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-soft)]/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <ListVideo size={16} className="text-[var(--color-primary)]" />
          <span className="text-sm font-bold">Playlist</span>
        </div>
        <span className="text-xs font-medium text-[var(--color-muted)]">
          {videos.length}
          {videos.length !== totalAll ? ` of ${totalAll}` : ""} videos
        </span>
      </div>

      <ul className="max-h-[min(72vh,620px)] divide-y divide-[var(--color-line)] overflow-y-auto overscroll-contain">
        {videos.length === 0 ? (
          <li className="px-4 py-10 text-center text-sm text-[var(--color-muted)]">
            No videos in this filter.
          </li>
        ) : (
          videos.map((v, index) => {
            const isActive = v.id === activeId;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => onSelect(v.id)}
                  className={[
                    "group flex w-full gap-3 px-3 py-3 text-left transition",
                    isActive
                      ? "bg-[var(--color-primary)]/[0.08]"
                      : "hover:bg-[var(--color-soft)]",
                  ].join(" ")}
                >
                  {/* Index / playing indicator */}
                  <div className="flex w-5 shrink-0 flex-col items-center pt-0.5">
                    {isActive ? (
                      <span className="grid size-5 place-items-center rounded-full bg-[#e62117] text-white shadow-sm">
                        <Play size={10} fill="currentColor" />
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[var(--color-muted)] group-hover:text-[var(--color-heading)]">
                        {index + 1}
                      </span>
                    )}
                  </div>

                  {/* Thumbnail */}
                  <div className="relative h-[54px] w-[96px] shrink-0 overflow-hidden rounded-lg bg-slate-200 ring-1 ring-black/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={youtubeThumb(v.youtubeId)}
                      alt=""
                      className="h-full w-full object-cover transition group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
                  </div>

                  {/* Meta */}
                  <div className="min-w-0 flex-1">
                    <p
                      className={[
                        "line-clamp-2 text-[13px] font-semibold leading-snug",
                        isActive
                          ? "text-[var(--color-primary)]"
                          : "text-[var(--color-heading)]",
                      ].join(" ")}
                    >
                      {v.title}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-[var(--color-muted)]">
                      <span className="truncate">{v.category}</span>
                      {isActive && (
                        <>
                          <ChevronRight
                            size={10}
                            className="shrink-0 opacity-60"
                          />
                          <span className="font-semibold text-[#e62117]">
                            Playing
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}