'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BadgeIndianRupee,
  Box,
  Building2,
  ChevronDown,
  CirclePlus,
  FileSearch,
  LayoutDashboard,
  PackagePlus,
  Printer,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { backend, hasAmplifyBackend } from '@/lib/backend';
import {
  completeCloudSale,
  deleteCloudProduct,
  insertCloudProduct,
  loadCloudData,
  saveCloudSettings,
  searchCloudInvoices,
  type InvoiceSearchRecord,
} from '@/lib/pharmacy-store';

type Product = {
  id: number;
  name: string;
  category: string;
  company: string;
  batch: string;
  expiry: string;
  mrp: number;
  rate: number;
  gst: number;
  stock: number;
};

type BillItem = Product & { quantity: number };
type BuyerType = 'walk-in' | 'registered';
type Sale = { id: string; date: string; customer: string; total: number; items: number };

function nextInvoiceNumber(sales: Sale[], buyerType: BuyerType) {
  const highest = sales.reduce((max, sale) => {
    const match = sale.id.match(/^(?:SSMS|INV)-(\d+)/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1000);
  const now = new Date();
  const monthYear = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getFullYear()).slice(-2)}`;
  return `SSMS-${highest + 1}${buyerType === 'walk-in' ? 'C' : 'R'}${monthYear}`;
}

const sampleProducts: Product[] = [
  { id: 1, name: 'Dolo 650 Tablet', category: 'Tablet', company: 'Micro Labs', batch: 'DL65024', expiry: '2027-08', mrp: 33.1, rate: 29.8, gst: 12, stock: 240 },
  { id: 2, name: 'Azithral 500 Tablet', category: 'Antibiotic', company: 'Alembic', batch: 'AZ50021', expiry: '2027-05', mrp: 119.5, rate: 107.55, gst: 12, stock: 86 },
  { id: 3, name: 'Crocin Advance', category: 'Tablet', company: 'GSK', batch: 'CR24118', expiry: '2027-11', mrp: 28.2, rate: 25.38, gst: 12, stock: 142 },
  { id: 4, name: 'Cetaphil Moisturising Lotion', category: 'Personal Care', company: 'Galderma', batch: 'CT04125', expiry: '2028-01', mrp: 749, rate: 674.1, gst: 18, stock: 28 },
  { id: 5, name: 'ORS Powder 21g', category: 'Sachet', company: 'Abbott', batch: 'ORS3225', expiry: '2026-10', mrp: 15, rate: 13.5, gst: 5, stock: 315 },
];

const defaultSettings = {
  name: 'Shree Medical & General Store',
  gstin: '27ABCDE1234F1Z5',
  license_no: '',
  retail_license_no: '',
  wholesale_license_no: '',
  phone: '+91 98765 43210',
  email: 'billing@shreemedical.in',
  address: 'Shop 12, Main Market Road, Pune, Maharashtra - 411001',
  bank_name: '',
  bank_account: '',
  bank_ifsc: '',
  signature_image: '',
  terms: 'Goods once sold will not be taken back or exchanged.\nPlease check medicines and expiry date at the time of purchase.\nSubject to Aligarh jurisdiction only.',
};

const emptyCloudSettings = {
  name: '',
  gstin: '',
  license_no: '',
  retail_license_no: '',
  wholesale_license_no: '',
  phone: '',
  email: '',
  address: '',
  bank_name: '',
  bank_account: '',
  bank_ifsc: '',
  signature_image: '',
  terms: 'Goods once sold will not be taken back or exchanged.\nSubject to Aligarh jurisdiction only.',
};

const currency = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);

function numberToWords(num: number): string {
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const numToWords = (n: number): string => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 ? ' ' + a[n % 10] : '');
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + numToWords(n % 100) : '');
    if (n < 100000) return numToWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + numToWords(n % 1000) : '');
    if (n < 10000000) return numToWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + numToWords(n % 100000) : '');
    return numToWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + numToWords(n % 10000000) : '');
  };

  if (num === 0) return 'Zero Rupees Only';
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  let words = numToWords(rupees) + ' Rupees';
  if (paise) words += ' and ' + numToWords(paise) + ' Paise';
  return words + ' Only';
}

export default function PharmacyApp() {
  const [active, setActive] = useState<'dashboard' | 'inventory' | 'billing' | 'invoices' | 'settings'>('dashboard');
  const [products, setProducts] = useState<Product[]>(sampleProducts);
  const [sales, setSales] = useState<Sale[]>(hasAmplifyBackend ? [] : [
    { id: 'SSMS-1001', date: '2026-12-28', customer: 'Walk-in Customer', total: 684.2, items: 3 },
  ]);
  const [completedInvoiceNo, setCompletedInvoiceNo] = useState<string | null>(null);
  const [settings, setSettings] = useState(defaultSettings);
  const [search, setSearch] = useState('');
  const [showProductModal, setShowProductModal] = useState(false);
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [customer, setCustomer] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [buyerType, setBuyerType] = useState<BuyerType>('walk-in');
  const [buyerBusiness, setBuyerBusiness] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [buyerLicenseNo, setBuyerLicenseNo] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [walkInAddress, setWalkInAddress] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [addLess, setAddLess] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [authLoading, setAuthLoading] = useState(hasAmplifyBackend);
  const [cloudReady, setCloudReady] = useState(!hasAmplifyBackend);
  const [authMessage, setAuthMessage] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoiceSearchResults, setInvoiceSearchResults] = useState<InvoiceSearchRecord[]>([]);
  const [invoiceSearchLoading, setInvoiceSearchLoading] = useState(false);
  const [invoiceSearchError, setInvoiceSearchError] = useState('');
  const [expandedInvoiceNo, setExpandedInvoiceNo] = useState<string | null>(null);

  async function hydrateCloudData() {
    const data = await loadCloudData();
    const nextProducts = data.products as Product[];
    if (data.settings) {
      setSettings(data.settings);
    } else {
      setSettings(emptyCloudSettings);
    }
    setProducts(nextProducts);
    setSales(data.sales as Sale[]);
    setCloudReady(true);
  }

  useEffect(() => {
    if (hasAmplifyBackend) {
      backend().auth.getSession().then(async ({ data, error }) => {
        if (error) setAuthMessage(error.message);
        const email = data.session?.user?.email ?? null;
        setAuthEmail(email);
        if (email) {
          try {
            await hydrateCloudData();
          } catch (loadError) {
            setAuthMessage(loadError instanceof Error ? loadError.message : 'Could not load pharmacy data.');
          }
        }
        setAuthLoading(false);
      }).catch((error: unknown) => {
        setAuthMessage(error instanceof Error ? error.message : 'Could not connect to the sign-in service.');
        setAuthLoading(false);
      });
      return;
    }

    const saved = localStorage.getItem('pharmacy-products');
    const savedSales = localStorage.getItem('pharmacy-sales');
    const savedSettings = localStorage.getItem('pharmacy-settings');
    if (saved) setProducts(JSON.parse(saved));
    if (savedSales) setSales((JSON.parse(savedSales) as Sale[]).map((sale) => ({ ...sale, id: sale.id.replace(/^INV-/, 'SSMS-') })));
    if (savedSettings) {
      const storedSettings = JSON.parse(savedSettings);
      setSettings({
        ...defaultSettings,
        ...storedSettings,
        retail_license_no: String(storedSettings.retail_license_no ?? storedSettings.license_no ?? ''),
        wholesale_license_no: String(storedSettings.wholesale_license_no ?? storedSettings.license_no ?? ''),
        terms: String(storedSettings.terms || defaultSettings.terms).replace(/Pune jurisdiction/gi, 'Aligarh jurisdiction only'),
      });
    }
  }, []);

  useEffect(() => {
    if (hasAmplifyBackend) return;
    localStorage.setItem('pharmacy-products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    if (hasAmplifyBackend) return;
    localStorage.setItem('pharmacy-sales', JSON.stringify(sales));
  }, [sales]);

  useEffect(() => {
    if (hasAmplifyBackend) return;
    localStorage.setItem('pharmacy-settings', JSON.stringify(settings));
  }, [settings]);

  const filteredProducts = useMemo(
    () => products.filter((p) => `${p.name} ${p.company} ${p.batch}`.toLowerCase().includes(search.toLowerCase())),
    [products, search]
  );

  const billedUnitPrice = (item: BillItem) => buyerType === 'walk-in' ? item.mrp : item.rate;
  const subtotal = billItems.reduce((sum, item) => sum + billedUnitPrice(item) * item.quantity, 0);
  const effectiveDiscount = Math.min(Math.max(Math.round(discount * 100) / 100, 0), subtotal);
  const lineDiscounts = new Map<number, number>();
  let discountRemaining = effectiveDiscount;
  billItems.forEach((item, index) => {
    const lineBase = billedUnitPrice(item) * item.quantity;
    const allocated = index === billItems.length - 1
      ? discountRemaining
      : Math.min(discountRemaining, subtotal > 0 ? Math.round(effectiveDiscount * lineBase / subtotal * 100) / 100 : 0);
    lineDiscounts.set(item.id, allocated);
    discountRemaining = Math.max(0, Math.round((discountRemaining - allocated) * 100) / 100);
  });
  const lineDiscount = (item: BillItem) => lineDiscounts.get(item.id) ?? 0;
  const lineTax = (item: BillItem) => buyerType === 'walk-in' ? 0 : Math.round((billedUnitPrice(item) * item.quantity - lineDiscount(item)) * item.gst) / 100;
  const gst = billItems.reduce((sum, item) => sum + lineTax(item), 0);
  const effectiveAddLess = buyerType === 'walk-in' ? 0 : addLess;
  const beforeRoundOff = subtotal - effectiveDiscount + gst + effectiveAddLess;
  const roundOff = buyerType === 'walk-in' ? 0 : Math.round(beforeRoundOff) - beforeRoundOff;
  const total = beforeRoundOff + roundOff;
  const displayedInvoiceNo = completedInvoiceNo ?? (hasAmplifyBackend ? 'Assigned on save' : nextInvoiceNumber(sales, buyerType));
  const gstBreakdown = [5, 12, 18, 28].map((rate) => {
    const slabItems = billItems.filter((item) => item.gst === rate);
    const taxable = slabItems.reduce((sum, item) => sum + billedUnitPrice(item) * item.quantity, 0);
    const slabDiscount = slabItems.reduce((sum, item) => sum + lineDiscount(item), 0);
    const tax = slabItems.reduce((sum, item) => sum + lineTax(item), 0);
    const quantity = slabItems.reduce((sum, item) => sum + item.quantity, 0);
    return { rate, taxable, quantity, discount: slabDiscount, halfTax: tax / 2, tax };
  });
  const lowStock = products.filter((p) => p.stock <= 50).length;

  async function addProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const mrp = Number(data.get('mrp'));
    const rate = Number(data.get('rate'));
    const gst = Number(data.get('gst'));
    const product: Omit<Product, 'id'> = {
      name: String(data.get('name')),
      category: String(data.get('category')),
      company: String(data.get('company') ?? '').trim(),
      batch: String(data.get('batch')),
      expiry: String(data.get('expiry')),
      mrp,
      rate,
      gst,
      stock: Number(data.get('stock')),
    };
    try {
      const savedProduct = hasAmplifyBackend ? await insertCloudProduct(product) as Product : { ...product, id: Date.now() };
      setProducts((current) => [savedProduct, ...current]);
      form.reset();
      setShowProductModal(false);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not save product.');
    }
  }

  async function removeProduct(id: number) {
    try {
      if (hasAmplifyBackend) await deleteCloudProduct(id);
      setProducts((current) => current.filter((product) => product.id !== id));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not delete product.');
    }
  }

  async function saveSettings() {
    const settingsToSave = { ...settings, license_no: settings.wholesale_license_no || settings.retail_license_no };
    if (!hasAmplifyBackend) {
      setSettings(settingsToSave);
      localStorage.setItem('pharmacy-settings', JSON.stringify(settingsToSave));
      return;
    }
    setSavingSettings(true);
    try {
      await saveCloudSettings(settingsToSave);
      setSettings(settingsToSave);
      window.alert('Store settings saved.');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function searchInvoices(query: string) {
    setInvoiceSearchLoading(true);
    setInvoiceSearchError('');
    setExpandedInvoiceNo(null);
    try {
      if (hasAmplifyBackend) {
        setInvoiceSearchResults(await searchCloudInvoices(query));
      } else {
        const needle = query.trim().toLowerCase();
        setInvoiceSearchResults([...sales]
          .filter((sale) => !needle || `${sale.id} ${sale.customer}`.toLowerCase().includes(needle))
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((sale) => ({ id: sale.id, date: sale.date, buyerType: 'walk-in', customer: sale.customer, businessName: '', buyerGstin: '', buyerLicense: '', buyerAddress: '', buyerPhone: '', subtotal: sale.total, discount: 0, gst: 0, total: sale.total, addLess: 0, roundOff: 0, itemCount: sale.items, items: [] })));
      }
    } catch (error) {
      setInvoiceSearchError(error instanceof Error ? error.message : 'Could not search invoices.');
      setInvoiceSearchResults([]);
    } finally {
      setInvoiceSearchLoading(false);
    }
  }

  async function runInvoiceSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await searchInvoices(invoiceSearchQuery);
  }

  function setSignatureImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      window.alert('Choose a PNG, JPG, or WebP image for the signature.');
      event.target.value = '';
      return;
    }
    if (file.size > 512 * 1024) {
      window.alert('Please choose a signature image smaller than 512 KB.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setSettings((current) => ({ ...current, signature_image: String(reader.result || '') }));
    reader.onerror = () => window.alert('Could not read the signature image.');
    reader.readAsDataURL(file);
  }

  function addToBill(product: Product) {
    setBillItems((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...current, { ...product, quantity: 1 }];
    });
  }

  function decrementBillItem(productId: number) {
    setBillItems((current) => current.flatMap((item) => {
      if (item.id !== productId) return [item];
      if (item.quantity <= 1) return [];
      return [{ ...item, quantity: item.quantity - 1 }];
    }));
  }

  async function completeSale() {
    if (!billItems.length) return;
    const saleCustomer = buyerType === 'registered' ? (buyerBusiness || customer) : (walkInName || 'Walk-in Customer');
    try {
      if (hasAmplifyBackend) {
        const sale = await completeCloudSale({
          buyerType,
          customer: buyerType === 'walk-in' ? (walkInName || 'Walk-in Customer') : customer,
          businessName: buyerBusiness,
          buyerGstin: buyerType === 'registered' ? buyerGstin : '',
          buyerLicenseNo: buyerType === 'registered' ? buyerLicenseNo : '',
          buyerAddress: buyerType === 'registered' ? buyerAddress : walkInAddress,
          buyerPhone: buyerType === 'registered' ? buyerPhone : walkInPhone,
          addLess: effectiveAddLess,
          discount: effectiveDiscount,
          subtotal,
          gst,
          items: billItems.map((item) => ({ productId: item.id, quantity: item.quantity, gst: item.gst })),
        });
        setCompletedInvoiceNo(sale.id);
        setSales((current) => [sale, ...current] as Sale[]);
        setProducts((current) => current.map((product) => {
          const sold = billItems.find((item) => item.id === product.id);
          return sold ? { ...product, stock: Math.max(0, product.stock - sold.quantity) } : product;
        }));
      } else {
        const id = nextInvoiceNumber(sales, buyerType);
        setCompletedInvoiceNo(id);
        setSales((current) => [{ id, date: new Date().toISOString().slice(0, 10), customer: saleCustomer, total, items: billItems.length }, ...current]);
        setProducts((current) => current.map((product) => {
          const sold = billItems.find((item) => item.id === product.id);
          return sold ? { ...product, stock: Math.max(0, product.stock - sold.quantity) } : product;
        }));
      }
      setTimeout(() => {
        window.print();
        setCompletedInvoiceNo(null);
      }, 100);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not complete sale.');
    }
  }

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthMessage('');
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    setAuthLoading(true);
    try {
      if (authMode === 'sign-up') {
        const { data, error } = await backend().auth.signUp.email({ email, password, name: email.split('@')[0] });
        if (error) throw error;
        if (!data.session) {
          setAuthMessage('Check your email to verify the account, then sign in.');
          setAuthMode('sign-in');
        } else {
          setAuthEmail(data.user?.email ?? email);
          await hydrateCloudData();
        }
      } else {
        const { data, error } = await backend().auth.signIn.email({ email, password });
        if (error) throw error;
        setAuthEmail(data.user?.email ?? email);
        await hydrateCloudData();
      }
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function signOut() {
    await backend().auth.signOut();
    setAuthEmail(null);
    setCloudReady(false);
  }

  if (hasAmplifyBackend && authLoading) {
    return <div className="auth-shell"><div className="auth-card"><div className="brand-mark"><BadgeIndianRupee /></div><h1>Loading MediStock</h1><p>Connecting to your secure pharmacy account…</p></div></div>;
  }

  if (hasAmplifyBackend && !authEmail) {
    return <div className="auth-shell"><form className="auth-card" onSubmit={submitAuth}><div className="brand-mark"><BadgeIndianRupee /></div><p className="eyebrow">MediStock</p><h1>{authMode === 'sign-in' ? 'Sign in to your store' : 'Create your store account'}</h1><p>Products, bills, and settings are stored securely in your Amplify database.</p><label>Email<input name="email" type="email" autoComplete="email" required /></label><label>Password<input name="password" type="password" autoComplete={authMode === 'sign-in' ? 'current-password' : 'new-password'} minLength={12} required /></label>{authMessage && <p className="auth-message">{authMessage}</p>}<button className="primary-button" type="submit">{authMode === 'sign-in' ? 'Sign In' : 'Create Account'}</button><button className="auth-switch" type="button" onClick={() => { setAuthMessage(''); setAuthMode(authMode === 'sign-in' ? 'sign-up' : 'sign-in'); }}>{authMode === 'sign-in' ? 'First time here? Create your account' : 'Already have an account? Sign in'}</button></form></div>;
  }

  if (hasAmplifyBackend && !cloudReady) {
    return <div className="auth-shell"><div className="auth-card"><h1>Loading your store</h1><p>{authMessage || 'Fetching products and invoices…'}</p>{authMessage && <button className="auth-switch" onClick={signOut}>Sign out</button>}</div></div>;
  }

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'inventory' as const, label: 'Inventory', icon: Box },
    { id: 'billing' as const, label: 'Billing', icon: ShoppingCart },
    { id: 'invoices' as const, label: 'Invoice Search', icon: FileSearch },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  return (
    <div className="app-shell">
      <aside id="app-sidebar" className={mobileOpen ? 'sidebar open' : 'sidebar'}>
        <button className="brand" onClick={() => setActive('dashboard')}>
          <span className="brand-mark"><BadgeIndianRupee /></span>
          <span>Medi<span>Stock</span></span>
        </button>
        <nav>
          {navItems.map((item) => (
            <button key={item.id} className={active === item.id ? 'nav-item active' : 'nav-item'} onClick={() => { setActive(item.id); setMobileOpen(false); if (item.id === 'invoices') { setInvoiceSearchQuery(''); void searchInvoices(''); } }}>
              <item.icon size={19} /> {item.label}
            </button>
          ))}
        </nav>
        <div className="shop-profile">
          <span className="avatar"><Building2 size={18} /></span>
          <div><strong>{settings.name}</strong><small>Medical Store</small></div>
          <ChevronDown size={16} />
        </div>
      </aside>
      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="mobile-menu" aria-controls="app-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? 'Close' : 'Menu'}</button>
          <div className="search-box">
            <Search size={17} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search medicines, batch or company..." />
          </div>
          <div className="top-actions">
            <button className="icon-button" title="Inventory" onClick={() => setActive('inventory')}><Archive size={18} /></button>
            {hasAmplifyBackend && authEmail && <button className="auth-user" onClick={signOut}>{authEmail} · Sign out</button>}
            <button className="primary-button" onClick={() => setActive('billing')}><CirclePlus size={18} /> New Bill</button>
          </div>
        </header>

        {active === 'dashboard' && (
          <section className="content">
            <div className="page-heading"><div><p className="eyebrow">Overview</p><h1>Good morning!</h1></div><span className="date-pill">28 Dec 2026</span></div>
            <div className="stat-grid">
              <StatCard label="Today's Sales" value={currency(sales.reduce((n, s) => n + s.total, 0))} note="+12.5% this week" tone="blue" icon={BadgeIndianRupee} />
              <StatCard label="Total Products" value={String(products.length)} note="Across 6 categories" tone="green" icon={PackagePlus} />
              <StatCard label="Low Stock" value={String(lowStock)} note="Requires attention" tone="orange" icon={Archive} />
              <StatCard label="Bills Generated" value={String(sales.length)} note="This month" tone="purple" icon={ShoppingCart} />
            </div>
            <div className="dashboard-grid">
              <div className="card">
                <div className="card-heading"><div><h2>Recent Sales</h2><p>Latest billing transactions</p></div><button onClick={() => setActive('billing')}>View all</button></div>
                <table><thead><tr><th>Invoice</th><th>Customer</th><th>Items</th><th>Amount</th></tr></thead><tbody>
                  {sales.map((sale) => <tr key={sale.id}><td><strong>{sale.id}</strong></td><td>{sale.customer}</td><td>{sale.items}</td><td><strong>{currency(sale.total)}</strong></td></tr>)}
                </tbody></table>
              </div>
              <div className="card">
                <div className="card-heading"><div><h2>Low Stock Alert</h2><p>Products below minimum level</p></div></div>
                <div className="stock-list">
                  {products.filter((p) => p.stock <= 50).map((p) => <div className="stock-row" key={p.id}><span className="medicine-icon"><PackagePlus size={17} /></span><div><strong>{p.name}</strong><small>{p.company}</small></div><span className="stock-badge">{p.stock} left</span></div>)}
                </div>
              </div>
            </div>
          </section>
        )}

        {active === 'inventory' && (
          <section className="content">
            <div className="page-heading"><div><p className="eyebrow">Stock management</p><h1>Inventory</h1></div><button className="primary-button" onClick={() => setShowProductModal(true)}><PackagePlus size={18} /> Add Product</button></div>
            <div className="card inventory-card">
              <table><thead><tr><th>Medicine</th><th>Category</th><th>Batch / Expiry</th><th>MRP</th><th>GST</th><th>Stock</th><th></th></tr></thead><tbody>
                {filteredProducts.map((p) => <tr key={p.id}><td><div className="medicine-cell"><span className="medicine-icon"><PackagePlus size={17} /></span><div><strong>{p.name}</strong><small>{p.company}</small></div></div></td><td>{p.category}</td><td><strong>{p.batch}</strong><small>{p.expiry}</small></td><td>{currency(p.mrp)}</td><td>{p.gst}%</td><td><span className={p.stock <= 50 ? 'stock-badge danger' : 'stock-badge'}>{p.stock} units</span></td><td><button className="trash-button" onClick={() => removeProduct(p.id)}><Trash2 size={16} /></button></td></tr>)}
              </tbody></table>
            </div>
          </section>
        )}

        {active === 'invoices' && (
          <section className="content">
            <div className="page-heading"><div><p className="eyebrow">Sales history</p><h1>Invoice Search</h1></div></div>
            <div className="card invoice-search-card">
              <form className="invoice-search-form" onSubmit={runInvoiceSearch}>
                <label htmlFor="invoice-search-query">Invoice number or buyer / business name</label>
                <div><input id="invoice-search-query" value={invoiceSearchQuery} onChange={(event) => setInvoiceSearchQuery(event.target.value)} placeholder="e.g. SSMS-1001 or shop name" /><button className="primary-button" type="submit" disabled={invoiceSearchLoading}><Search size={17} />{invoiceSearchLoading ? 'Searching…' : 'Search'}</button></div>
                <small>Leave the search blank to load all invoices in your store.</small>
              </form>
              <h2 className="invoice-search-section-title">Recent invoices <small>Newest first</small></h2>
              {invoiceSearchError && <p className="invoice-search-error">{invoiceSearchError}</p>}
              {!invoiceSearchLoading && !invoiceSearchError && invoiceSearchResults.length === 0 && <p className="invoice-search-empty">No invoices found. Search by invoice number or buyer name to find matching bills.</p>}
              <div className="invoice-search-results">
                {invoiceSearchResults.map((invoice) => {
                  const expanded = expandedInvoiceNo === invoice.id;
                  return <article className="invoice-search-result" key={invoice.id}>
                    <button className="invoice-search-result-heading" type="button" aria-expanded={expanded} onClick={() => setExpandedInvoiceNo(expanded ? null : invoice.id)}>
                      <span><strong>{invoice.id}</strong><small>{invoice.businessName || invoice.customer || 'Walk-in Customer'} · {invoice.date}</small></span>
                      <span><strong>{currency(invoice.total)}</strong><small>{invoice.itemCount} item{invoice.itemCount === 1 ? '' : 's'}</small></span>
                    </button>
                    {expanded && <div className="invoice-search-detail">
                      <div className="invoice-search-parties">
                        <section><strong>{settings.name}</strong><span>{settings.address}</span><span>Phone: {settings.phone}</span><span>Email: {settings.email}</span><span>GST No.: {settings.gstin || '—'}</span><span>{invoice.buyerType === 'registered' ? 'Wholesale' : 'Retail'} License No.: {invoice.buyerType === 'registered' ? settings.wholesale_license_no || '—' : settings.retail_license_no || '—'}</span></section>
                        <section><strong>{invoice.buyerType === 'registered' ? invoice.businessName || invoice.customer : invoice.customer || 'Walk-in Customer'}</strong>{invoice.buyerType === 'registered' && invoice.businessName && invoice.customer && <span>Contact: {invoice.customer}</span>}<span>{invoice.buyerAddress || 'Address not recorded'}</span>{invoice.buyerPhone && <span>Phone: {invoice.buyerPhone}</span>}{invoice.buyerType === 'registered' && <><span>GST No.: {invoice.buyerGstin || '—'}</span><span>License No.: {invoice.buyerLicense || '—'}</span></>}</section>
                      </div>
                      <p className="invoice-search-date"><strong>Invoice No.:</strong> {invoice.id} <strong>Date:</strong> {invoice.date}</p>
                      <div className="invoice-search-lines-wrap"><table className="invoice-search-lines"><thead><tr><th>Product</th><th>Batch</th><th>Expiry</th><th>Qty</th><th>MRP</th>{invoice.buyerType === 'registered' && <th>Rate</th>}<th>Disc.</th>{invoice.buyerType === 'registered' && <th>GST</th>}<th>Amount</th></tr></thead><tbody>{invoice.items.map((item, index) => <tr key={`${invoice.id}-${index}`}><td>{item.name}</td><td>{item.batch}</td><td>{item.expiry}</td><td>{item.quantity}</td><td>{currency(item.mrp)}</td>{invoice.buyerType === 'registered' && <td>{currency(item.rate)}</td>}<td>{currency(item.discount)}</td>{invoice.buyerType === 'registered' && <td>{item.gst}%</td>}<td>{currency(item.total)}</td></tr>)}</tbody></table>{invoice.items.length === 0 && <p className="invoice-search-empty">No item detail is available for this invoice.</p>}</div>
                      <div className="invoice-search-totals"><span>Subtotal <strong>{currency(invoice.subtotal)}</strong></span><span>Discount <strong>{currency(invoice.discount)}</strong></span>{invoice.buyerType === 'registered' && <><span>SGST <strong>{currency(invoice.gst / 2)}</strong></span><span>CGST <strong>{currency(invoice.gst / 2)}</strong></span><span>Add / Less <strong>{currency(invoice.addLess)}</strong></span><span>Round Off <strong>{currency(invoice.roundOff)}</strong></span></>}<span className="invoice-search-grand-total">Grand Total <strong>{currency(invoice.total)}</strong></span></div>
                      <div className="invoice-search-footer"><strong>Rs. {numberToWords(invoice.total).replace(/ Rupees Only$/, ' only')}</strong><span>{settings.terms}</span><span>{[settings.bank_name, settings.bank_account ? `A/C NO. ${settings.bank_account}` : '', settings.bank_ifsc ? `IFSC CODE: ${settings.bank_ifsc}` : ''].filter(Boolean).join(' · ')}</span></div>
                    </div>}
                  </article>;
                })}
              </div>
            </div>
          </section>
        )}

        {active === 'billing' && (
          <section className="content billing-layout">
            <div className="billing-form">
              <div className="page-heading"><div><p className="eyebrow">Point of sale</p><h1>Create Bill</h1></div></div>
              <div className="card">
                <div className="form-row"><label>Buyer Type<select value={buyerType} onChange={(e) => setBuyerType(e.target.value as BuyerType)}><option value="walk-in">Walk-in Customer</option><option value="registered">Registered Buyer / Shop</option></select></label><label>Invoice No.<input value={displayedInvoiceNo} readOnly /></label></div>
                {buyerType === 'registered' ? <div className="buyer-fields"><label>Shop / Business Name<input value={buyerBusiness} onChange={(e) => setBuyerBusiness(e.target.value)} placeholder="Registered shop name" /></label><label>Contact Person<input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Buyer name" /></label><label>Buyer GSTIN<input value={buyerGstin} onChange={(e) => setBuyerGstin(e.target.value)} placeholder="15 character GSTIN" /></label><label>Buyer License No.<input value={buyerLicenseNo} onChange={(e) => setBuyerLicenseNo(e.target.value)} placeholder="Drug license number" /></label><label>Buyer Address<input value={buyerAddress} onChange={(e) => setBuyerAddress(e.target.value)} placeholder="Shop address" /></label><label>Buyer Phone<input value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} placeholder="Phone number" /></label></div> : <div className="buyer-fields walk-in-fields"><label>Customer Name<input value={walkInName} onChange={(e) => setWalkInName(e.target.value)} placeholder="Customer name" /></label><label>Customer Address<input value={walkInAddress} onChange={(e) => setWalkInAddress(e.target.value)} placeholder="Address" /></label><label>Customer Phone<input value={walkInPhone} onChange={(e) => setWalkInPhone(e.target.value)} placeholder="Phone number" /></label></div>}
                <div className="bill-search"><Search size={17} /><input placeholder="Search and add medicines..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <div className="product-picker">
                  {filteredProducts.slice(0, 5).map((p) => <button key={p.id} onClick={() => addToBill(p)}><span><strong>{p.name}</strong><small>{p.company} · {p.gst}% GST</small></span><b>{currency(buyerType === 'walk-in' ? p.mrp : p.rate)}</b></button>)}
                </div>
              </div>
              <div className="card bill-lines">
                <h2>Bill Items</h2>
                <div className="billing-adjustments">
                  <label>Discount amount<input type="number" inputMode="decimal" min="0" max={subtotal} step="0.01" value={effectiveDiscount} onChange={(event) => setDiscount(Math.min(Math.max(Number(event.target.value) || 0, 0), subtotal))} /></label>
                  {buyerType === 'registered' && <label>Add / Less amount<input type="number" inputMode="decimal" step="0.01" value={addLess} onChange={(event) => setAddLess(Number(event.target.value) || 0)} /></label>}
                </div>
                {billItems.length === 0 ? <div className="empty-state"><ShoppingCart /><p>Add items to begin a bill</p></div> : billItems.map((item) => <div className="bill-line" key={item.id}><div><strong>{item.name}</strong><small>{item.batch}</small>{buyerType === 'registered' && <label className="bill-gst-control">GST Rate<select value={item.gst} onChange={(e) => setBillItems((current) => current.map((line) => line.id === item.id ? { ...line, gst: Number(e.target.value) } : line))}><option value={5}>5%</option><option value={12}>12%</option><option value={18}>18%</option><option value={28}>28%</option></select></label>}</div><div className="qty"><button onClick={() => decrementBillItem(item.id)} aria-label={`Remove one ${item.name} from bill`}>−</button><span>{item.quantity}</span><button onClick={() => setBillItems((c) => c.map((x) => x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x))}>+</button></div><strong>{currency(billedUnitPrice(item) * item.quantity - lineDiscount(item) + lineTax(item))}</strong></div>)}
              </div>
            </div>

            <aside className="invoice-preview">
              <div className="invoice-actions"><button onClick={() => window.print()}><Printer size={17} /> Print Preview</button></div>
              <div id="printable-invoice" className="invoice registered-invoice">
                <div className="invoice-header-parties">
                  <section className="invoice-header-seller">
                    <h2>{settings.name}</h2>
                    <p>{settings.address}</p>
                    <p>Phone: {settings.phone}</p>
                    <p>Email: {settings.email}</p>
                  </section>
                  <section className="invoice-header-buyer">
                    {buyerType === 'registered' ? (
                      <>
                        <h3>{buyerBusiness || customer || 'Registered Buyer'}</h3>
                        {buyerBusiness && customer && <p>Contact: {customer}</p>}
                        <p>{buyerAddress || 'Address not provided'}</p>
                        {buyerPhone && <p>Phone: {buyerPhone}</p>}
                        <p><strong>GST No.:</strong> {buyerGstin || '—'}</p>
                        <p><strong>License No.:</strong> {buyerLicenseNo || '—'}</p>
                      </>
                    ) : (
                      <>
                        <h3>{walkInName || 'Walk-in Customer'}</h3>
                        <p>{walkInAddress || '—'}</p>
                        <p>Phone: {walkInPhone || '—'}</p>
                      </>
                    )}
                  </section>
                </div>
                <div className="invoice-header-meta">
                  <div className="invoice-seller-identifiers"><p><strong>{buyerType === 'registered' ? 'Wholesale' : 'Retail'} License No.:</strong> {(buyerType === 'registered' ? settings.wholesale_license_no : settings.retail_license_no) || '—'}</p><p><strong>GST No.:</strong> {settings.gstin || '—'}</p></div>
                  <div className="invoice-document-title"><strong>GST INVOICE</strong><strong>CASH</strong></div>
                  <div className="invoice-reference"><p><strong>Invoice No.:</strong> {displayedInvoiceNo}</p><p><strong>Date:</strong> {new Date().toLocaleDateString('en-IN')}</p></div>
                </div>

                <div className="invoice-products-area">
                <table className="registered-items">
                  <thead>
                    <tr>
                      <th>Sn.</th>
                      <th>Pack</th>
                      <th>Product</th>
                      <th>Batch</th>
                      <th>Exp.</th>
                      <th>Qty</th>
                      <th>MRP</th>
                      {buyerType === 'registered' && <th>Rate</th>}
                      <th>Dis.</th>
                      {buyerType === 'registered' && <><th>GST</th><th>Net Rate</th></>}
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {billItems.map((item, index) => {
                      const unitPrice = billedUnitPrice(item);
                      const discountAmount = lineDiscount(item);
                      const amount = unitPrice * item.quantity - discountAmount + lineTax(item);
                      const netRate = item.quantity ? (unitPrice * item.quantity - discountAmount) / item.quantity : unitPrice;
                      return (
                        <tr key={item.id}>
                          <td>{index + 1}</td>
                          <td>—</td>
                          <td style={{ textAlign: 'left' }}>{item.name}</td>
                          <td>{item.batch}</td>
                          <td>{item.expiry}</td>
                          <td>{item.quantity}</td>
                          <td>{item.mrp.toFixed(2)}</td>
                          {buyerType === 'registered' && <td>{item.rate.toFixed(2)}</td>}
                          <td>{discountAmount.toFixed(2)}</td>
                          {buyerType === 'registered' && <><td>{item.gst}%</td><td>{netRate.toFixed(2)}</td></>}
                          <td>{amount.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>

                <div className={`invoice-summary-layout ${buyerType === 'walk-in' ? 'walk-in-invoice-summary' : ''}`}>
                  {buyerType === 'registered' && <table className="gst-slab-summary">
                    <thead><tr><th>CLASS</th><th>TXBLE</th><th>QTY.</th><th>DISC.</th><th>SGST</th><th>CGST</th><th>TOTAL GST</th></tr></thead>
                    <tbody>{gstBreakdown.map((row) => <tr key={row.rate}><td>GST {row.rate}.00</td><td>{row.taxable.toFixed(2)}</td><td>{row.quantity.toFixed(2)}</td><td>{row.discount.toFixed(2)}</td><td>{row.halfTax.toFixed(2)}</td><td>{row.halfTax.toFixed(2)}</td><td>{row.tax.toFixed(2)}</td></tr>)}</tbody>
                    <tfoot><tr><th>TOTAL</th><th>{subtotal.toFixed(2)}</th><th>{billItems.reduce((sum, item) => sum + item.quantity, 0).toFixed(2)}</th><th>{effectiveDiscount.toFixed(2)}</th><th>{(gst / 2).toFixed(2)}</th><th>{(gst / 2).toFixed(2)}</th><th>{gst.toFixed(2)}</th></tr></tfoot>
                  </table>}
                  <table className="invoice-total-list"><tbody>
                    <tr><th>SUB TOTAL</th><td>{currency(subtotal)}</td></tr>
                    <tr><th>DISCOUNT</th><td>{currency(effectiveDiscount)}</td></tr>
                    {buyerType === 'registered' && <><tr><th>SGST PAYBLE</th><td>{currency(gst / 2)}</td></tr><tr><th>CGST PAYBLE</th><td>{currency(gst / 2)}</td></tr></>}
                    {buyerType === 'registered' && <><tr><th>ADD/LESS</th><td>{currency(effectiveAddLess)}</td></tr><tr><th>ROUND OFF</th><td>{currency(roundOff)}</td></tr></>}
                    <tr className="invoice-grand-total"><th>GRAND TOTAL</th><td>{currency(total)}</td></tr>
                  </tbody></table>
                  <div className="amount-words-total"><strong>Rs. {numberToWords(total).replace(/ Rupees Only$/, ' only')}</strong></div>
                </div>

                <div className={`invoice-total-strip ${buyerType === 'walk-in' ? 'walk-in-total-strip' : ''}`}>
                  <div><span>SUB TOTAL</span><strong>{currency(subtotal)}</strong></div>
                  <div><span>DISCOUNT</span><strong>{currency(effectiveDiscount)}</strong></div>
                  {buyerType === 'registered' && <><div><span>SGST PAYABLE</span><strong>{currency(gst / 2)}</strong></div><div><span>CGST PAYABLE</span><strong>{currency(gst / 2)}</strong></div></>}
                  {buyerType === 'registered' && <><div><span>ADD/LESS</span><strong>{currency(effectiveAddLess)}</strong></div><div><span>ROUND OFF</span><strong>{currency(roundOff)}</strong></div></>}
                  <div className="invoice-grand-total"><span>GRAND TOTAL</span><strong>{currency(total)}</strong></div>
                  <div className="amount-words-total"><strong>Amount in words:</strong> {numberToWords(total)}</div>
                </div>

                <div className="registered-summary">
                  <div className="invoice-terms">
                    <strong>Terms &amp; Conditions</strong>
                    <p>{settings.terms}</p>
                  </div>

                  <div>
                    <table className="registered-tax-summary">
                      <thead>
                        <tr>
                          <th>GST</th>
                          <th>Taxable Value</th>
                          <th>SGST</th>
                          <th>CGST</th>
                          <th>Total Tax</th>
                        </tr>
                      </thead>
                      <tbody>
                        {gstBreakdown.map((row) => (
                          <tr key={row.rate}>
                            <td>{row.rate}%</td>
                            <td>{currency(row.taxable)}</td>
                            <td>{currency(row.halfTax)}</td>
                            <td>{currency(row.halfTax)}</td>
                            <td>{currency(row.halfTax * 2)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th>SUB TOTAL</th>
                          <th>{currency(subtotal)}</th>
                          <th colSpan={2}></th>
                          <th></th>
                        </tr>
                        <tr>
                          <th>SGST PAYABLE</th>
                          <th colSpan={4}>{currency(gst / 2)}</th>
                        </tr>
                        <tr>
                          <th>CGST PAYABLE</th>
                          <th colSpan={4}>{currency(gst / 2)}</th>
                        </tr>
                        <tr>
                          <th>ADDLESS</th>
                          <th colSpan={4}>₹0.00</th>
                        </tr>
                        <tr>
                          <th>ROUND OFF</th>
                          <th colSpan={4}>₹0.00</th>
                        </tr>
                        <tr>
                          <th>GRAND TOTAL</th>
                          <th colSpan={4}>{currency(total)}</th>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <div className="invoice-bottom-row">
                  <section className="invoice-bottom-terms">
                    <strong>Terms &amp; Conditions</strong>
                    <p>{settings.terms}</p>
                  </section>
                  <section className="invoice-bank-details">
                    {settings.bank_name && <strong>{settings.bank_name}</strong>}
                    {settings.bank_account && <p>A/C NO. {settings.bank_account}</p>}
                    {settings.bank_ifsc && <p>IFSC CODE: {settings.bank_ifsc}</p>}
                  </section>
                  <section className="invoice-signature">
                    <strong>For {settings.name}</strong>
                    <div className="invoice-signature-image">{settings.signature_image && <img src={settings.signature_image} alt="Authorised signature" />}</div>
                    <strong className="invoice-signature-label">Authorised Signatory</strong>
                  </section>
                </div>
              </div>
              <div className="checkout-bar"><div><small>Amount payable</small><strong>{currency(total)}</strong></div><button className="primary-button" disabled={!billItems.length} onClick={completeSale}>Complete & Print</button></div>
            </aside>
          </section>
        )}

        {active === 'settings' && (
          <section className="content">
            <div className="page-heading"><div><p className="eyebrow">Business profile</p><h1>Store Settings</h1></div></div>
            <div className="card settings-card">
              <div className="settings-grid">
                <label>Business Name<input value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} /></label>
                <label>GSTIN<input value={settings.gstin} onChange={(e) => setSettings({ ...settings, gstin: e.target.value })} /></label>
                <label>Retail License Number<input value={settings.retail_license_no} onChange={(e) => setSettings({ ...settings, retail_license_no: e.target.value })} /></label>
                <label>Wholesale License Number<input value={settings.wholesale_license_no} onChange={(e) => setSettings({ ...settings, wholesale_license_no: e.target.value })} /></label>
                <label>Phone Number<input value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} /></label>
                <label>Email Address<input value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} /></label>
                <label className="full">Address<textarea value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></label>
                <label>Bank Name<input value={settings.bank_name} onChange={(e) => setSettings({ ...settings, bank_name: e.target.value })} /></label>
                <label>Bank Account Number<input value={settings.bank_account} onChange={(e) => setSettings({ ...settings, bank_account: e.target.value })} /></label>
                <label>Bank IFSC Code<input value={settings.bank_ifsc} onChange={(e) => setSettings({ ...settings, bank_ifsc: e.target.value })} /></label>
                <label className="full">Signature Image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={setSignatureImage} /><small>Use a clear PNG, JPG, or WebP signature image, up to 512 KB.</small></label>
                {settings.signature_image && <div className="settings-signature-preview full"><img src={settings.signature_image} alt="Signature preview" /><button type="button" onClick={() => setSettings({ ...settings, signature_image: '' })}>Remove signature</button></div>}
                <label className="full">Terms & Conditions<textarea rows={5} value={settings.terms} onChange={(e) => setSettings({ ...settings, terms: e.target.value })} /></label>
              </div>
              <button className="primary-button" onClick={saveSettings} disabled={savingSettings}>{savingSettings ? 'Saving…' : 'Save Settings'}</button>
            </div>
          </section>
        )}
      </main>

      {showProductModal && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setShowProductModal(false)}>
          <form className="modal" onSubmit={addProduct}>
            <div className="card-heading"><div><h2>Add New Product</h2><p>Enter the medicine details</p></div><button type="button" onClick={() => setShowProductModal(false)}>×</button></div>
            <div className="settings-grid">
              <label>Medicine Name<input name="name" required /></label>
              <label>Category
                <select name="category" required defaultValue="">
                  <option value="" disabled>Select category</option>
                  <option value="Drops">Drops</option>
                  <option value="Tablets">Tablets</option>
                  <option value="Capsules">Capsules</option>
                  <option value="Syrup">Syrup</option>
                  <option value="Others">Others</option>
                </select>
              </label>
              <label>Company <small>(optional)</small><input name="company" /></label><label>Batch Number<input name="batch" required /></label>
              <label>Expiry Month<input name="expiry" type="month" required /></label><label>Quantity<input name="stock" type="number" min="0" required /></label>
              <label>MRP (₹)<input name="mrp" type="number" min="0" step="0.01" required /></label><label>Rate (₹)<input name="rate" type="number" min="0" step="0.01" required /></label>
              <label>GST Rate<select name="gst"><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select></label>
            </div>
            <div className="modal-actions"><button type="button" onClick={() => setShowProductModal(false)}>Cancel</button><button className="primary-button" type="submit">Add Product</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, note, tone, icon: Icon }: { label: string; value: string; note: string; tone: string; icon: typeof Box }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20} /></div><div><p>{label}</p><strong>{value}</strong><small>{note}</small></div></div>;
}
