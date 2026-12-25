import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  CheckCircle2,
  Globe,
  Receipt,
  ShieldAlert,
  Store,
} from 'lucide-react';
import { Badge } from '../ui';
import { useScrollReveal } from '../../hooks/useScrollReveal';

const FEATURES = [
  {
    id: 'inventory',
    label: 'Smart Inventory',
    route: 'stockwise.app/inventory',
    icon: Boxes,
    summary:
      'Keep every product and batch organized with automatic product codes, Indian retail categories, and live stock counts.',
    points: [
      {
        id: 1,
        title: 'Automatic product codes',
        text: 'Each new item receives a unique SW-XXXXXX code automatically.',
      },
      {
        id: 2,
        title: 'Searchable categories',
        text: 'Filter stock quickly across Groceries, Dairy Products, Snacks, and more.',
      },
      {
        id: 3,
        title: 'Batch-level stock view',
        text: 'Track remaining units and nearest expiry date for every item.',
      },
    ],
  },
  {
    id: 'pos',
    label: 'POS Billing',
    route: 'stockwise.app/pos',
    icon: Receipt,
    summary:
      'Bill customers at the shop counter in seconds while StockWise deducts the oldest eligible batches automatically.',
    points: [
      {
        id: 1,
        title: 'Fast product search',
        text: 'Add items to the customer cart by name or SW-code with live stock checks.',
      },
      {
        id: 2,
        title: 'Cash, UPI, Card & change',
        text: 'Record payment methods and calculate cash change automatically.',
      },
      {
        id: 3,
        title: 'Printable & PDF invoices',
        text: 'Generate unique INV-XXXXXX receipts ready to print or download.',
      },
    ],
  },
  {
    id: 'risk',
    label: 'Expiry Risk',
    route: 'stockwise.app/risk-analysis',
    icon: ShieldAlert,
    summary:
      'Spot slow-moving batches before they expire using rule-based demand estimates from your own sales history.',
    points: [
      {
        id: 1,
        title: 'Estimated vs realized loss',
        text: 'Separates predicted cost exposure from already-expired stock.',
      },
      {
        id: 2,
        title: 'Clear risk tags',
        text: 'Batches are flagged HIGH, MEDIUM, LOW, or EXPIRED with reasons.',
      },
      {
        id: 3,
        title: 'Preventive recommendations',
        text: 'Suggests selling first, discounting, or transferring eligible surplus.',
      },
    ],
  },
  {
    id: 'transfers',
    label: 'Stock Transfers',
    route: 'stockwise.app/transfers',
    icon: ArrowLeftRight,
    summary:
      'Share eligible surplus stock with partner shops or recovery organizations without risking double deductions.',
    points: [
      {
        id: 1,
        title: 'Safe surplus listings',
        text: 'Expired or recalled batches are blocked from entering the marketplace.',
      },
      {
        id: 2,
        title: 'Stock reservation on approval',
        text: 'Approving a request reserves units immediately to prevent overbooking.',
      },
      {
        id: 3,
        title: 'Dual handover confirmation',
        text: 'Stock deducts only after both sender and receiver confirm handover.',
      },
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics',
    route: 'stockwise.app/analytics',
    icon: BarChart3,
    summary:
      'Review real database-backed sales, inventory value, and recovered transfer value in Indian Rupees (₹).',
    points: [
      {
        id: 1,
        title: 'Live ₹ valuation',
        text: 'See active inventory cost, at-risk exposure, and recovered value.',
      },
      {
        id: 2,
        title: 'Flexible date filters',
        text: 'Inspect 7-day, 30-day, 90-day, or custom date ranges.',
      },
      {
        id: 3,
        title: 'CSV report export',
        text: 'Download completed transfer and sales summaries for accounting.',
      },
    ],
  },
  {
    id: 'multilingual',
    label: 'Languages & Alerts',
    route: 'stockwise.app/notifications',
    icon: Globe,
    summary:
      'Run your shop in English, हिन्दी, or मराठी while receiving real-time alerts for important stock and billing events.',
    points: [
      {
        id: 1,
        title: 'Three shop languages',
        text: 'Switch between English, हिन्दी, and मराठी with saved user preference.',
      },
      {
        id: 2,
        title: 'Header alert bell',
        text: 'Unread count and chronological dropdown for bills, stock, and transfers.',
      },
      {
        id: 3,
        title: 'Click-to-open history',
        text: 'Mark notifications read, delete old alerts, or jump straight to the record.',
      },
    ],
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: 1,
    heading: 'Add products',
    line1: 'Enter an item name, pick its category, and record batch cost and expiry.',
    line2: 'StockWise assigns a unique SW-code automatically so nothing gets mixed up.',
  },
  {
    num: 2,
    heading: 'Monitor stock',
    line1: 'Daily sales and POS bills update batch quantities in real time.',
    line2: 'When a batch nears expiry, StockWise sends a clear alert days ahead.',
  },
  {
    num: 3,
    heading: 'Transfer stock',
    line1: 'List eligible near-expiry surplus so nearby partner shops can request it.',
    line2: 'Stock moves only after both the sending and receiving shops confirm handover.',
  },
  {
    num: 4,
    heading: 'Review results',
    line1: 'Every completed sale and transfer is logged in your stock movement history.',
    line2: 'See exact units moved and recovered rupee value without manual spreadsheets.',
  },
];

function CalloutBadge({ num, active }) {
  return (
    <span
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
        active ? 'bg-sw-forest text-white' : 'bg-sw-mint text-sw-forest'
      }`}
    >
      {num}
    </span>
  );
}

/**
 * Redesigned Features (horizontal tabs + full-width browser frame + highlighted callouts)
 * and How It Works (one long shelf line with moving Toor Dal pouch).
 */
export function FeaturesSection() {
  const [activeId, setActiveId] = useState('inventory');
  const [highlightedPoint, setHighlightedPoint] = useState(1);
  const [sectionRef, isVisible] = useScrollReveal();

  const feature = FEATURES.find((f) => f.id === activeId) || FEATURES[0];

  const regionCls = (pointNum) =>
    highlightedPoint === pointNum
      ? 'ring-2 ring-sw-forest bg-sw-mint/45 border-sw-forest/40'
      : 'border-sw-border bg-white';

  return (
    <section
      id="features"
      ref={sectionRef}
      className="border-b-4 border-[#D6E1D7] bg-white py-16 sm:py-20"
    >
      <div
        className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 transition-all duration-500 motion-reduce:transition-none ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <h2 className="font-display text-2xl font-extrabold text-sw-charcoal sm:text-4xl">
          What you can do with StockWise
        </h2>

        {/* One horizontal tab row (scrollable on mobile) */}
        <div
          className="mt-6 flex gap-2 overflow-x-auto pb-2"
          role="tablist"
          aria-label="StockWise features"
        >
          {FEATURES.map((tab) => {
            const Icon = tab.icon;
            const selected = tab.id === activeId;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveId(tab.id);
                  setHighlightedPoint(1);
                }}
                className={`group inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm sm:text-base font-semibold transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest motion-reduce:transition-none motion-reduce:transform-none ${
                  selected
                    ? 'border-sw-forest bg-sw-forest text-white shadow-sm'
                    : 'border-sw-border bg-sw-bg text-sw-charcoal hover:bg-sw-mint'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Large full-width app screenshot inside simple browser frame */}
        <div
          className="mt-6 overflow-hidden rounded-2xl border border-sw-border bg-sw-bg shadow-card"
          role="tabpanel"
        >
          <div className="flex items-center justify-between gap-3 border-b border-sw-border bg-white px-4 py-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D6E1D7]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#D6E1D7]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#D6E1D7]" />
            </div>
            <div className="truncate rounded-lg border border-sw-border bg-sw-bg px-3 py-1 text-xs font-medium text-sw-muted">
              {feature.route}
            </div>
            <span className="rounded-md bg-sw-mint px-2.5 py-0.5 text-xs font-semibold text-sw-forest">
              Sample data
            </span>
          </div>

          {/* App Frame Body with 3 Highlightable Regions */}
          <div className="p-4 sm:p-6">
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-sw-border bg-white p-4 sm:p-6 lg:grid-cols-12">
              {/* Simulated Sidebar Strip */}
              <div className="hidden rounded-xl bg-sw-forest p-4 text-white lg:col-span-3 lg:flex lg:flex-col lg:justify-between">
                <div className="space-y-2 text-sm">
                  <p className="font-display font-extrabold text-base">StockWise</p>
                  <div className="space-y-1 pt-2 text-white/80">
                    <p className="rounded-lg bg-white/15 px-3 py-1.5 font-semibold text-white">
                      {feature.label}
                    </p>
                    <p className="px-3 py-1">My Stock</p>
                    <p className="px-3 py-1">Billing / POS</p>
                    <p className="px-3 py-1">Shop Transfers</p>
                  </div>
                </div>
                <p className="text-xs text-white/75">Bharat Kirana Store</p>
              </div>

              {/* Screen Main Area */}
              <div className="space-y-4 lg:col-span-9">
                {activeId === 'inventory' && (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(1)}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Auto Product Code
                          </span>
                          <CalloutBadge num={1} active={highlightedPoint === 1} />
                        </div>
                        <p className="mt-2 font-mono text-base font-bold text-sw-forest">
                          SW-000014
                        </p>
                      </div>
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(2)}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Category Filter
                          </span>
                          <CalloutBadge num={2} active={highlightedPoint === 2} />
                        </div>
                        <p className="mt-2 text-base font-medium text-sw-charcoal">
                          Groceries · Dairy Products · Snacks
                        </p>
                      </div>
                    </div>
                    <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(3)}`}>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-semibold text-sw-charcoal">
                          Batch Stock &amp; Expiry Table
                        </span>
                        <CalloutBadge num={3} active={highlightedPoint === 3} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sw-bg px-3.5 py-2.5 text-sm sm:text-base">
                        <span className="font-semibold">Toor Dal 1kg (SW-000014)</span>
                        <span className="text-sw-muted">24 pack</span>
                        <Badge variant="low">28d left</Badge>
                      </div>
                    </div>
                  </>
                )}

                {activeId === 'pos' && (
                  <>
                    <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(1)}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-sw-charcoal">
                          Search Products: &ldquo;Toor Dal&rdquo; · 24 pack in stock
                        </span>
                        <CalloutBadge num={1} active={highlightedPoint === 1} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(2)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Payment &amp; Change
                          </span>
                          <CalloutBadge num={2} active={highlightedPoint === 2} />
                        </div>
                        <p className="mt-2 text-base text-sw-charcoal">
                          Cash · Received ₹500 · Change <strong>₹170</strong>
                        </p>
                      </div>
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(3)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Generated Invoice
                          </span>
                          <CalloutBadge num={3} active={highlightedPoint === 3} />
                        </div>
                        <p className="mt-2 text-base font-bold text-sw-forest">
                          INV-000042 · Total ₹330 (PDF / Print)
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {activeId === 'risk' && (
                  <>
                    <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(1)}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-sw-charcoal">
                          Estimated Exposure: ₹2,400 · Realized Expired Loss: ₹0
                        </span>
                        <CalloutBadge num={1} active={highlightedPoint === 1} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(2)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Fresh Paneer 200g
                          </span>
                          <CalloutBadge num={2} active={highlightedPoint === 2} />
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <Badge variant="high">HIGH RISK</Badge>
                          <span className="text-sm text-sw-muted">3 days left</span>
                        </div>
                      </div>
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(3)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Recommended Action
                          </span>
                          <CalloutBadge num={3} active={highlightedPoint === 3} />
                        </div>
                        <p className="mt-2 text-base text-sw-charcoal">
                          Prioritize selling or list eligible surplus
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {activeId === 'transfers' && (
                  <>
                    <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(1)}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-sw-charcoal">
                          Surplus Listing: Chakki Atta 5kg (10 bags · Non-expired)
                        </span>
                        <CalloutBadge num={1} active={highlightedPoint === 1} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(2)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Reservation Status
                          </span>
                          <CalloutBadge num={2} active={highlightedPoint === 2} />
                        </div>
                        <p className="mt-2 text-base font-semibold text-sw-forest">
                          APPROVED · 10 bags reserved
                        </p>
                      </div>
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(3)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Handover Confirmation
                          </span>
                          <CalloutBadge num={3} active={highlightedPoint === 3} />
                        </div>
                        <p className="mt-2 text-base text-sw-charcoal">
                          Seller &amp; Receiver confirmed · Completed
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {activeId === 'analytics' && (
                  <>
                    <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(1)}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-sw-charcoal">
                          Inventory Value: ₹1,42,800 · Recovered: ₹18,450
                        </span>
                        <CalloutBadge num={1} active={highlightedPoint === 1} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(2)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Date Range Filter
                          </span>
                          <CalloutBadge num={2} active={highlightedPoint === 2} />
                        </div>
                        <p className="mt-2 text-base text-sw-charcoal">
                          Last 7d · Last 30d · Last 90d · Custom
                        </p>
                      </div>
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(3)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Export Report
                          </span>
                          <CalloutBadge num={3} active={highlightedPoint === 3} />
                        </div>
                        <p className="mt-2 text-base font-semibold text-sw-forest">
                          Download Transfers CSV (INR)
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {activeId === 'multilingual' && (
                  <>
                    <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(1)}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-sw-charcoal">
                          Language Selector: English · हिन्दी · मराठी
                        </span>
                        <CalloutBadge num={1} active={highlightedPoint === 1} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(2)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Header Bell Alerts
                          </span>
                          <CalloutBadge num={2} active={highlightedPoint === 2} />
                        </div>
                        <p className="mt-2 inline-flex items-center gap-2 text-base text-sw-charcoal">
                          <Bell className="h-4 w-4 text-sw-forest" />
                          <span>3 unread notifications</span>
                        </p>
                      </div>
                      <div className={`rounded-xl border p-3.5 transition-colors ${regionCls(3)}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-sw-charcoal">
                            Notification History
                          </span>
                          <CalloutBadge num={3} active={highlightedPoint === 3} />
                        </div>
                        <p className="mt-2 text-base text-sw-charcoal">
                          Mark read, delete, or open record
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* One sentence + Three interactive highlight points */}
        <div className="mt-8 space-y-6">
          <p className="max-w-3xl text-base leading-relaxed text-sw-charcoal sm:text-lg">
            {feature.summary}
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {feature.points.map((pt) => {
              const active = highlightedPoint === pt.id;
              return (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => setHighlightedPoint(pt.id)}
                  onMouseEnter={() => setHighlightedPoint(pt.id)}
                  onFocus={() => setHighlightedPoint(pt.id)}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest motion-reduce:transition-none motion-reduce:transform-none ${
                    active
                      ? 'border-sw-forest bg-sw-mint/60 shadow-card'
                      : 'border-sw-border bg-sw-bg hover:bg-sw-mint/30'
                  }`}
                >
                  <CalloutBadge num={pt.id} active={active} />
                  <div>
                    <p className="text-base font-bold text-sw-charcoal">{pt.title}</p>
                    <p className="mt-1 text-base leading-snug text-sw-muted">
                      {pt.text}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HowItWorksSection() {
  const [sectionRef, isVisible] = useScrollReveal();
  const renderStepVisual = (num) => {
    if (num === 1) {
      return (
        <div className="rounded-2xl border border-sw-border bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between border-b border-sw-border pb-2.5">
            <span className="text-sm font-bold text-sw-forest">
              Add New Item &amp; Batch
            </span>
            <span className="rounded bg-sw-mint px-2 py-0.5 text-xs font-medium text-sw-forest">
              Sample data
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-xs font-medium text-sw-muted">Product Name</p>
              <div className="mt-1 rounded-lg border border-sw-border bg-sw-bg px-3 py-2 font-semibold text-sw-charcoal">
                Toor Dal 1kg
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-sw-muted">Product Code</p>
              <div className="mt-1 rounded-lg border border-sw-border bg-sw-mint/50 px-3 py-2 font-mono font-bold text-sw-forest">
                SW-000014
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-sw-muted">Category &amp; Batch</p>
              <div className="mt-1 rounded-lg border border-sw-border bg-sw-bg px-3 py-2 text-sw-charcoal">
                Groceries · DAL-09 (30 pack)
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-sw-muted">Expiry Date</p>
              <div className="mt-1 rounded-lg border border-sw-border bg-sw-bg px-3 py-2 font-medium text-sw-forest">
                28 days from today
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (num === 2) {
      return (
        <div className="mx-auto max-w-sm rounded-3xl border-2 border-sw-charcoal/20 bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between border-b border-sw-border pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sw-forest">
              <Bell className="h-3.5 w-3.5" />
              StockWise Alert
            </span>
            <span className="rounded bg-sw-mint px-2 py-0.5 text-[11px] font-medium text-sw-forest">
              Sample data
            </span>
          </div>
          <div className="rounded-xl border border-[#D97706]/40 bg-[#FEF3C7] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#92400E]">
                Expiring soon: Toor Dal 1kg
              </span>
              <span className="rounded bg-white px-2 py-0.5 text-xs font-bold text-[#92400E]">
                5 days
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[#78350F]">
              Batch DAL-09 (10 pack) expires in 5 days. Prioritize selling or list
              eligible surplus.
            </p>
          </div>
        </div>
      );
    }

    if (num === 3) {
      return (
        <div className="rounded-2xl border border-sw-border bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between border-b border-sw-border pb-2.5">
            <span className="text-sm font-bold text-sw-forest">
              Stock Transfer Handover
            </span>
            <span className="rounded bg-sw-mint px-2 py-0.5 text-xs font-medium text-sw-forest">
              Sample data
            </span>
          </div>
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
            <div className="w-full rounded-xl border border-sw-border bg-sw-bg p-3 text-center sm:w-36">
              <Store className="mx-auto h-6 w-6 text-sw-forest" />
              <p className="mt-1 text-sm font-bold text-sw-charcoal">Sharma Kirana</p>
              <p className="text-xs text-sw-muted">Sender</p>
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="rounded-full bg-sw-forest px-3 py-1 text-xs font-bold text-white">
                10 units moving
              </span>
              <ArrowRight className="h-4 w-4 text-sw-forest rotate-90 sm:rotate-0" />
            </div>

            <div className="w-full rounded-xl border border-sw-border bg-sw-bg p-3 text-center sm:w-36">
              <Store className="mx-auto h-6 w-6 text-sw-forest" />
              <p className="mt-1 text-sm font-bold text-sw-charcoal">Patel Store</p>
              <p className="text-xs text-sw-muted">Receiver</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs font-semibold text-sw-forest">
            <div className="flex items-center gap-2 rounded-lg bg-sw-mint px-3 py-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Seller handover confirmed</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-sw-mint px-3 py-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Receiver handover confirmed</span>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-sm rounded-2xl border border-sw-border bg-white p-5 shadow-card font-mono text-sm">
        <div className="border-b border-dashed border-sw-border pb-3 text-center">
          <p className="font-sans text-sm font-bold text-sw-forest">
            StockWise Transfer Receipt
          </p>
          <p className="mt-0.5 font-sans text-xs text-sw-muted">Sample data</p>
        </div>
        <div className="space-y-2 py-3 text-xs sm:text-sm text-sw-charcoal">
          <div className="flex justify-between">
            <span>Item:</span>
            <span className="font-bold">Toor Dal 1kg</span>
          </div>
          <div className="flex justify-between">
            <span>Batch:</span>
            <span>DAL-09 (SW-000014)</span>
          </div>
          <div className="flex justify-between">
            <span>Units moved:</span>
            <span className="font-bold">10 pack</span>
          </div>
          <div className="flex justify-between">
            <span>Movement:</span>
            <span className="text-sw-forest font-bold">TRANSFER_OUT</span>
          </div>
        </div>
        <div className="flex justify-between border-t border-dashed border-sw-border pt-3 text-base font-bold text-sw-forest">
          <span>Recovered value</span>
          <span>₹1,450</span>
        </div>
      </div>
    );
  };

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="border-b-4 border-[#D6E1D7] bg-sw-bg py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2
          className={`font-display text-2xl font-extrabold text-sw-forest sm:text-4xl transition-all duration-500 motion-reduce:transition-none ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          How StockWise works
        </h2>

        {/* Vertical Timeline Container */}
        <div className="relative mt-12">
          {/* Thin green vertical spine: left on mobile, centered on desktop */}
          <div
            className={`absolute bottom-4 left-4 top-4 w-0.5 origin-top bg-[#166534]/30 transition-transform duration-700 motion-reduce:transition-none lg:left-1/2 lg:-translate-x-1/2 ${
              isVisible ? 'scale-y-100' : 'scale-y-0'
            }`}
            aria-hidden="true"
          />

          <div className="space-y-12 lg:space-y-16">
            {HOW_IT_WORKS_STEPS.map((step, idx) => {
              const visualFirstDesktop = idx % 2 === 1;
              return (
                <div
                  key={step.num}
                  style={{ transitionDelay: `${idx * 100}ms` }}
                  className={`relative grid grid-cols-1 items-center gap-6 pl-12 transition-all duration-500 motion-reduce:transition-none lg:grid-cols-12 lg:gap-12 lg:pl-0 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                >
                  {/* Numbered dot on the green vertical spine */}
                  <div
                    className="absolute left-0 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-sw-forest text-sm font-extrabold text-white ring-4 ring-sw-bg lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2"
                    aria-hidden="true"
                  >
                    {step.num}
                  </div>

                  {/* Text block (always first in DOM so mobile stacks visual underneath) */}
                  <div
                    className={`space-y-2.5 lg:col-span-5 ${
                      visualFirstDesktop ? 'lg:col-start-8 lg:order-2' : 'lg:col-start-1'
                    }`}
                  >
                    <h3 className="font-display text-[26px] font-extrabold leading-tight text-sw-forest">
                      {step.heading}
                    </h3>
                    <p className="text-[17px] leading-relaxed text-sw-charcoal">
                      {step.line1}
                    </p>
                    <p className="text-[17px] leading-relaxed text-sw-muted">
                      {step.line2}
                    </p>
                  </div>

                  {/* Visual block */}
                  <div
                    className={`lg:col-span-5 ${
                      visualFirstDesktop
                        ? 'lg:col-start-1 lg:row-start-1 lg:order-1'
                        : 'lg:col-start-8'
                    }`}
                  >
                    {renderStepVisual(step.num)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

