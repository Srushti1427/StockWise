import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Banknote,
  BarChart3,
  CreditCard,
  History,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Smartphone,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Pagination,
  Select,
  StatCard,
  StatCardSkeleton,
  Table,
  TableSkeleton,
  Toast,
} from '../components/ui';
import InvoiceModal from '../components/pos/InvoiceModal';
import {
  createPosBill,
  getPosBillById,
  getPosStats,
  listPosBills,
  searchPosProducts,
} from '../services/posService';
import { formatINR } from '../utils/currency';
import { getFriendlyErrorMessage } from '../utils/friendlyError';
import { printInvoice } from '../utils/invoicePrint';

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

const PAYMENT_OPTIONS = [
  { value: 'CASH', icon: Banknote, labelKey: 'pos.cash' },
  { value: 'UPI', icon: Smartphone, labelKey: 'pos.upi' },
  { value: 'CARD', icon: CreditCard, labelKey: 'pos.card' },
  { value: 'OTHER', icon: Wallet, labelKey: 'pos.other' },
];

/**
 * Full-featured Point of Sale (POS) Billing System integrated with StockWise FEFO inventory.
 */
function PosBillingPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('counter');

  // Product search & autocomplete
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchWrapRef = useRef(null);

  // Cart & billing state
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [discountType, setDiscountType] = useState('NONE');
  const [discountValue, setDiscountValue] = useState('');
  const [taxRate, setTaxRate] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountReceived, setAmountReceived] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => makeIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [stockWarning, setStockWarning] = useState('');
  const [toast, setToast] = useState({ visible: false, title: '', message: '' });

  // Active invoice modal
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  // Previous bills tab state
  const [billsState, setBillsState] = useState({
    loading: false,
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [billsSearch, setBillsSearch] = useState('');
  const [billsPaymentFilter, setBillsPaymentFilter] = useState('all');
  const [billsPage, setBillsPage] = useState(1);

  // Reporting tab state
  const [statsState, setStatsState] = useState({
    loading: false,
    data: null,
  });

  const loadProducts = useCallback(async (q = '') => {
    setProductsLoading(true);
    try {
      const res = await searchPosProducts(q);
      setProducts(res.data.products || []);
    } catch {
      // Keep current list on transient search error
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts(searchQuery);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, loadProducts]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadBills = useCallback(async () => {
    setBillsState((p) => ({ ...p, loading: true }));
    try {
      const res = await listPosBills({
        page: billsPage,
        limit: 10,
        search: billsSearch,
        paymentMethod: billsPaymentFilter,
      });
      setBillsState({
        loading: false,
        items: res.data.items || [],
        pagination: res.data.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      setBillsState((p) => ({ ...p, loading: false }));
      setError(getFriendlyErrorMessage(err, t));
    }
  }, [billsPage, billsSearch, billsPaymentFilter, t]);

  const loadStats = useCallback(async () => {
    setStatsState((p) => ({ ...p, loading: true }));
    try {
      const res = await getPosStats();
      setStatsState({ loading: false, data: res.data });
    } catch (err) {
      setStatsState((p) => ({ ...p, loading: false }));
      setError(getFriendlyErrorMessage(err, t));
    }
  }, [t]);

  useEffect(() => {
    if (activeTab === 'history') {
      loadBills();
    } else if (activeTab === 'reports') {
      loadStats();
    }
  }, [activeTab, loadBills, loadStats]);

  // Reset idempotencyKey whenever cart items change so a new checkout gets a fresh key
  const resetBillKey = () => setIdempotencyKey(makeIdempotencyKey());

  const addToCart = (product) => {
    setError('');
    setStockWarning('');
    if (product.availableStock <= 0) {
      setStockWarning(
        t('pos.insufficientStock', { available: 0, unit: product.unit })
      );
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product._id);
      if (existing) {
        if (existing.quantity + 1 > product.availableStock) {
          setStockWarning(
            t('pos.insufficientStock', {
              available: product.availableStock,
              unit: product.unit,
            })
          );
          return prev;
        }
        resetBillKey();
        return prev.map((item) =>
          item.productId === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      resetBillKey();
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          sku: product.sku,
          unit: product.unit,
          unitPrice: Number(product.sellingPrice || 0),
          availableStock: product.availableStock,
          quantity: 1,
        },
      ];
    });
    setDropdownOpen(false);
  };

  const updateCartQuantity = (productId, nextQty) => {
    setStockWarning('');
    setError('');
    const qtyNum = Math.floor(Number(nextQty));
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      removeFromCart(productId);
      return;
    }

    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        if (qtyNum > item.availableStock) {
          setStockWarning(
            t('pos.insufficientStock', {
              available: item.availableStock,
              unit: item.unit,
            })
          );
          return { ...item, quantity: item.availableStock };
        }
        return { ...item, quantity: qtyNum };
      })
    );
    resetBillKey();
  };

  const removeFromCart = (productId) => {
    setStockWarning('');
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    resetBillKey();
  };

  const clearCart = () => {
    setCart([]);
    setCustomerName('');
    setCustomerMobile('');
    setDiscountType('NONE');
    setDiscountValue('');
    setAmountReceived('');
    setStockWarning('');
    setError('');
    resetBillKey();
  };

  // Live numeric calculations (never formatted strings)
  const totals = useMemo(() => {
    const subtotal = round2(
      cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
    );
    const rawDiscount = Math.max(0, Number(discountValue || 0));
    let discountAmount = 0;
    if (discountType === 'PERCENT') {
      discountAmount = round2((subtotal * Math.min(100, rawDiscount)) / 100);
    } else if (discountType === 'AMOUNT') {
      discountAmount = round2(Math.min(subtotal, rawDiscount));
    }

    const taxableAmount = round2(Math.max(0, subtotal - discountAmount));
    const parsedTaxRate = Math.min(100, Math.max(0, Number(taxRate || 0)));
    const taxAmount = round2((taxableAmount * parsedTaxRate) / 100);
    const totalAmount = round2(taxableAmount + taxAmount);

    const cashReceivedNum =
      amountReceived !== '' ? Math.max(0, Number(amountReceived)) : totalAmount;
    const changeAmount =
      paymentMethod === 'CASH'
        ? round2(Math.max(0, cashReceivedNum - totalAmount))
        : 0;
    const cashInsufficient =
      paymentMethod === 'CASH' &&
      amountReceived !== '' &&
      cashReceivedNum < totalAmount;

    return {
      subtotal,
      discountAmount,
      taxRate: parsedTaxRate,
      taxAmount,
      totalAmount,
      cashReceivedNum,
      changeAmount,
      cashInsufficient,
    };
  }, [cart, discountType, discountValue, taxRate, paymentMethod, amountReceived]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0 || totals.cashInsufficient) return;

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
        customer: {
          name: customerName.trim(),
          mobile: customerMobile.trim(),
        },
        discountType,
        discountValue: Number(discountValue || 0),
        taxRate: totals.taxRate,
        paymentMethod,
        amountReceived:
          paymentMethod === 'CASH' && amountReceived !== ''
            ? Number(amountReceived)
            : totals.totalAmount,
        idempotencyKey,
      };

      const res = await createPosBill(payload);
      const createdInvoice = res.data.invoice;

      setSelectedInvoice(createdInvoice);
      setInvoiceModalOpen(true);
      printInvoice(createdInvoice, t);
      setToast({
        visible: true,
        title: t('pos.billSuccessTitle'),
        message: t('pos.billSuccessMsg', { invoice: createdInvoice.invoiceNumber }),
      });

      clearCart();
      loadProducts(searchQuery);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBillById = async (invoiceId) => {
    try {
      const res = await getPosBillById(invoiceId);
      setSelectedInvoice(res.data.invoice);
      setInvoiceModalOpen(true);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, t));
    }
  };

  const billColumns = [
    {
      key: 'invoiceNumber',
      label: t('pos.invoiceNumber'),
      render: (row) => (
        <span className="font-bold text-sw-forest">{row.invoiceNumber}</span>
      ),
    },
    {
      key: 'billedAt',
      label: t('pos.invoiceDate'),
      render: (row) => (
        <span className="text-xs sm:text-sm">
          {new Date(row.billedAt || row.createdAt).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'customer',
      label: t('pos.customerLabel'),
      render: (row) => (
        <div>
          <p className="font-medium text-sw-charcoal">
            {row.customer?.name || t('pos.walkIn')}
          </p>
          {row.customer?.mobile && (
            <p className="text-xs text-sw-muted">{row.customer.mobile}</p>
          )}
        </div>
      ),
    },
    {
      key: 'paymentMethod',
      label: t('pos.paymentSection'),
      render: (row) => <Badge variant="mint">{row.paymentMethod}</Badge>,
    },
    {
      key: 'totalAmount',
      label: t('pos.amountCol'),
      render: (row) => (
        <span className="font-bold text-sw-forest">
          {formatINR(row.totalAmount)}
        </span>
      ),
    },
    {
      key: 'action',
      label: '',
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSelectedInvoice(row);
            setInvoiceModalOpen(true);
          }}
        >
          {t('pos.viewInvoice')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {toast.visible && (
        <Toast
          visible={toast.visible}
          variant="success"
          title={toast.title}
          message={toast.message}
          onClose={() => setToast((p) => ({ ...p, visible: false }))}
        />
      )}

      {/* Top Mode Switcher */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button
          variant={activeTab === 'counter' ? 'primary' : 'outline'}
          leftIcon={<Receipt className="h-4 w-4" />}
          onClick={() => setActiveTab('counter')}
        >
          {t('pos.counterTab')}
        </Button>
        <Button
          variant={activeTab === 'history' ? 'primary' : 'outline'}
          leftIcon={<History className="h-4 w-4" />}
          onClick={() => setActiveTab('history')}
        >
          {t('pos.historyTab')}
        </Button>
        <Button
          variant={activeTab === 'reports' ? 'primary' : 'outline'}
          leftIcon={<BarChart3 className="h-4 w-4" />}
          onClick={() => setActiveTab('reports')}
        >
          {t('pos.reportsTab')}
        </Button>
      </div>

      {/* TAB 1: BILLING COUNTER */}
      {activeTab === 'counter' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print:hidden">
          {/* Left: Product Search & Quick Tap Grid */}
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5 text-sw-forest" />
                  {t('pos.searchLabel')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div ref={searchWrapRef} className="relative">
                  <Input
                    value={searchQuery}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setDropdownOpen(true);
                    }}
                    placeholder={t('pos.searchPlaceholder')}
                    aria-label={t('pos.searchLabel')}
                  />

                  {dropdownOpen && searchQuery.trim() !== '' && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-sw-border bg-white shadow-lg">
                      {products.length === 0 ? (
                        <p className="px-4 py-3 text-sm text-sw-muted">
                          {t('pos.noProductsFound')}
                        </p>
                      ) : (
                        products.map((product) => (
                          <button
                            key={product._id}
                            type="button"
                            disabled={product.availableStock <= 0}
                            onClick={() => addToCart(product)}
                            className="flex w-full items-center justify-between gap-3 border-b border-sw-border/50 px-4 py-2.5 text-left transition-colors last:border-b-0 hover:bg-sw-mint/50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-sw-charcoal">
                                {product.name}
                              </p>
                              <p className="text-xs text-sw-muted">
                                {product.sku} ·{' '}
                                {product.availableStock > 0
                                  ? t('pos.inStockCount', {
                                    count: product.availableStock,
                                    unit: product.unit,
                                  })
                                  : t('pos.outOfStock')}
                              </p>
                            </div>
                            <span className="shrink-0 font-bold text-sw-forest">
                              {formatINR(product.sellingPrice)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Product Quick Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {productsLoading && products.length === 0 ? (
                <div className="sm:col-span-2">
                  <TableSkeleton rows={3} />
                </div>
              ) : products.length === 0 ? (
                <div className="sm:col-span-2">
                  <EmptyState
                    icon={Search}
                    title={t('pos.noProductsFound')}
                    description={t('pos.searchPlaceholder')}
                  />
                </div>
              ) : (
                products.map((product) => {
                  const outOfStock = product.availableStock <= 0;
                  return (
                    <Card
                      key={product._id}
                      hoverable={!outOfStock}
                      className={outOfStock ? 'opacity-70' : ''}
                    >
                      <CardContent className="flex items-center justify-between gap-3 p-4">
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-bold text-sw-charcoal">
                            {product.name}
                          </p>
                          <p className="text-xs font-medium text-sw-muted">
                            {product.sku}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="text-sm font-extrabold text-sw-forest">
                              {formatINR(product.sellingPrice)}
                            </span>
                            <Badge variant={outOfStock ? 'high' : 'low'}>
                              {outOfStock
                                ? t('pos.outOfStock')
                                : t('pos.inStockCount', {
                                  count: product.availableStock,
                                  unit: product.unit,
                                })}
                            </Badge>
                          </div>
                        </div>

                        <Button
                          variant="primary"
                          size="sm"
                          disabled={outOfStock}
                          leftIcon={<Plus className="h-4 w-4" />}
                          onClick={() => addToCart(product)}
                        >
                          {t('pos.addToCart')}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Shopping Cart, Customer Details & Payment */}
          <div className="lg:col-span-5">
            <Card className="sticky top-20">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5 text-sw-forest" />
                    {t('pos.cartTitle')}
                  </CardTitle>
                  <CardDescription>
                    {t('pos.itemsInCart', { count: cart.length })}
                  </CardDescription>
                </div>
                {cart.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearCart}>
                    {t('pos.clearCart')}
                  </Button>
                )}
              </CardHeader>

              <CardContent>
                <form onSubmit={handleCheckout} className="space-y-4">
                  {(error || stockWarning) && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3 text-xs sm:text-sm text-sw-danger"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error || stockWarning}</span>
                    </div>
                  )}

                  {cart.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-sw-border bg-sw-bg/60 p-6 text-center text-sm text-sw-muted">
                      {t('pos.cartEmpty')}
                    </div>
                  ) : (
                    <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div
                          key={item.productId}
                          className="rounded-xl border border-sw-border bg-sw-bg/40 p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-sw-charcoal">
                                {item.name}
                              </p>
                              <p className="text-xs text-sw-muted">
                                {item.sku} · {formatINR(item.unitPrice)} / {item.unit}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.productId)}
                              aria-label={t('common.cancel')}
                              className="rounded-lg p-1.5 text-sw-muted hover:bg-sw-danger/10 hover:text-sw-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQuantity(item.productId, item.quantity - 1)
                                }
                                className="flex h-9 w-9 items-center justify-center rounded-xl border border-sw-border bg-white text-sw-charcoal hover:bg-sw-mint"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              <input
                                type="number"
                                min="1"
                                max={item.availableStock}
                                value={item.quantity}
                                onChange={(e) =>
                                  updateCartQuantity(item.productId, e.target.value)
                                }
                                className="h-9 w-14 rounded-xl border border-sw-border bg-white text-center text-sm font-bold text-sw-charcoal"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQuantity(item.productId, item.quantity + 1)
                                }
                                className="flex h-9 w-9 items-center justify-center rounded-xl border border-sw-border bg-white text-sw-charcoal hover:bg-sw-mint"
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>

                            <span className="text-sm font-extrabold text-sw-forest">
                              {formatINR(item.quantity * item.unitPrice)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Optional Walk-in Customer */}
                  <div className="space-y-2.5 border-t border-sw-border pt-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sw-muted">
                      <User className="h-3.5 w-3.5" />
                      {t('pos.customerSection')}
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <Input
                        label={t('pos.customerName')}
                        placeholder={t('pos.customerNamePlaceholder')}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                      />
                      <Input
                        label={t('pos.customerMobile')}
                        placeholder={t('pos.customerMobilePlaceholder')}
                        value={customerMobile}
                        onChange={(e) => setCustomerMobile(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Discount & Configurable Tax */}
                  <div className="grid grid-cols-1 gap-2.5 border-t border-sw-border pt-3 sm:grid-cols-3">
                    <Select
                      label={t('pos.discountLabel')}
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      options={[
                        { value: 'NONE', label: t('pos.discountNone') },
                        { value: 'PERCENT', label: t('pos.discountPercent') },
                        { value: 'AMOUNT', label: t('pos.discountAmount') },
                      ]}
                    />
                    <Input
                      label={discountType === 'PERCENT' ? '%' : '₹'}
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={discountType === 'NONE'}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                    />
                    <Input
                      label={t('pos.taxLabel')}
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                    />
                  </div>
                  <p className="-mt-2 text-[11px] text-sw-muted">{t('pos.taxNote')}</p>

                  {/* Payment Method */}
                  <div className="space-y-2 border-t border-sw-border pt-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-sw-muted">
                      {t('pos.paymentSection')}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {PAYMENT_OPTIONS.map(({ value, icon: Icon, labelKey }) => {
                        const selected = paymentMethod === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setPaymentMethod(value)}
                            className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition-colors ${selected
                                ? 'border-sw-forest bg-sw-forest text-white'
                                : 'border-sw-border bg-white text-sw-charcoal hover:bg-sw-mint/50'
                              }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{t(labelKey)}</span>
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === 'CASH' && (
                      <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                        <Input
                          label={t('pos.amountReceived')}
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder={String(totals.totalAmount)}
                          value={amountReceived}
                          onChange={(e) => setAmountReceived(e.target.value)}
                        />
                        <div className="flex flex-col justify-center rounded-xl bg-sw-mint/60 px-3.5 py-2">
                          <span className="text-xs text-sw-muted">
                            {t('pos.changeReturned')}
                          </span>
                          <span className="text-base font-extrabold text-sw-forest">
                            {formatINR(totals.changeAmount)}
                          </span>
                        </div>
                      </div>
                    )}
                    {totals.cashInsufficient && (
                      <p className="text-xs font-medium text-sw-danger">
                        {t('pos.cashTooLow')}
                      </p>
                    )}
                  </div>

                  {/* Summary Totals */}
                  <div className="space-y-1.5 rounded-2xl bg-sw-bg p-3.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-sw-muted">{t('pos.subtotalLabel')}</span>
                      <span>{formatINR(totals.subtotal)}</span>
                    </div>
                    {totals.discountAmount > 0 && (
                      <div className="flex justify-between text-sw-forest">
                        <span>{t('pos.discountLabel')}</span>
                        <span>-{formatINR(totals.discountAmount)}</span>
                      </div>
                    )}
                    {totals.taxAmount > 0 && (
                      <div className="flex justify-between">
                        <span className="text-sw-muted">
                          {t('pos.taxLabel')} ({totals.taxRate}%)
                        </span>
                        <span>{formatINR(totals.taxAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-sw-border pt-2 text-base font-extrabold text-sw-forest">
                      <span>{t('pos.payableTotal')}</span>
                      <span>{formatINR(totals.totalAmount)}</span>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    size="lg"
                    loading={submitting}
                    disabled={cart.length === 0 || totals.cashInsufficient}
                  >
                    {t('pos.completeBillBtn')}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: PREVIOUS BILLS */}
      {activeTab === 'history' && (
        <Card className="print:hidden">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-sw-forest" />
              {t('pos.historyTab')}
            </CardTitle>
            <div className="flex flex-wrap gap-2.5">
              <Input
                placeholder={t('pos.searchBillsPlaceholder')}
                value={billsSearch}
                onChange={(e) => {
                  setBillsSearch(e.target.value);
                  setBillsPage(1);
                }}
                containerClassName="w-60"
              />
              <Select
                value={billsPaymentFilter}
                onChange={(e) => {
                  setBillsPaymentFilter(e.target.value);
                  setBillsPage(1);
                }}
                containerClassName="w-40"
                options={[
                  { value: 'all', label: t('pos.allPayments') },
                  { value: 'CASH', label: t('pos.cash') },
                  { value: 'UPI', label: t('pos.upi') },
                  { value: 'CARD', label: t('pos.card') },
                  { value: 'OTHER', label: t('pos.other') },
                ]}
              />
            </div>
          </CardHeader>
          <CardContent>
            {billsState.loading ? (
              <TableSkeleton rows={5} />
            ) : (
              <>
                <Table
                  columns={billColumns}
                  data={billsState.items}
                  keyField="_id"
                  emptyState={
                    <EmptyState
                      icon={Receipt}
                      title={t('pos.noBillsYet')}
                      description={t('pos.noBillsDesc')}
                    />
                  }
                />
                <Pagination
                  currentPage={billsState.pagination.page}
                  totalPages={billsState.pagination.totalPages}
                  totalItems={billsState.pagination.total}
                  onPageChange={setBillsPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: BILLING REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6 print:hidden">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {statsState.loading ? (
              Array.from({ length: 3 }).map((_, idx) => <StatCardSkeleton key={idx} />)
            ) : (
              <>
                <StatCard
                  title={t('pos.salesToday')}
                  value={formatINR(statsState.data?.totalSalesToday || 0)}
                  subtitle={t('pos.transactionsToday', {
                    count: statsState.data?.totalTransactionsToday || 0,
                  })}
                  icon={Receipt}
                  tone="forest"
                />
                <StatCard
                  title={t('pos.totalTransactions')}
                  value={String(statsState.data?.totalTransactions || 0)}
                  subtitle={t('pos.allTimeBills')}
                  icon={ShoppingCart}
                  tone="sage"
                />
                <StatCard
                  title={t('pos.totalRevenue')}
                  value={formatINR(statsState.data?.totalRevenue || 0)}
                  subtitle={t('pos.allTimeBills')}
                  icon={BarChart3}
                  tone="orange"
                />
              </>
            )}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('pos.bestSelling')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {(statsState.data?.bestSellingProducts || []).length === 0 ? (
                  <p className="text-sm text-sw-muted">{t('pos.noStatsYet')}</p>
                ) : (
                  statsState.data.bestSellingProducts.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between rounded-xl border border-sw-border/70 px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-sw-charcoal">{p.productName}</p>
                        <p className="text-xs text-sw-muted">
                          {p.productCode} ·{' '}
                          {t('pos.soldUnits', { count: p.totalQuantity, unit: p.unit })}
                        </p>
                      </div>
                      <span className="font-bold text-sw-forest">
                        {formatINR(p.totalRevenue)}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('pos.recentTransactions')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {(statsState.data?.recentTransactions || []).length === 0 ? (
                  <p className="text-sm text-sw-muted">{t('pos.noStatsYet')}</p>
                ) : (
                  statsState.data.recentTransactions.map((tx) => (
                    <button
                      key={tx._id}
                      type="button"
                      onClick={() => handleOpenBillById(tx._id)}
                      className="flex w-full items-center justify-between rounded-xl border border-sw-border/70 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-sw-mint/40"
                    >
                      <div>
                        <p className="font-bold text-sw-forest">{tx.invoiceNumber}</p>
                        <p className="text-xs text-sw-muted">
                          {tx.customer?.name || t('pos.walkIn')} · {tx.paymentMethod}
                        </p>
                      </div>
                      <span className="font-bold text-sw-charcoal">
                        {formatINR(tx.totalAmount)}
                      </span>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <InvoiceModal
        invoice={selectedInvoice}
        isOpen={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        onNewBill={() => {
          setInvoiceModalOpen(false);
          setActiveTab('counter');
        }}
      />
    </div>
  );
}

export default PosBillingPage;

