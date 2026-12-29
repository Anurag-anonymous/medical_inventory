'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BadgeIndianRupee,
  Box,
  Building2,
  ChevronDown,
  CirclePlus,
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
  phone: '+91 98765 43210',
  email: 'billing@shreemedical.in',
  address: 'Shop 12, Main Market Road, Pune, Maharashtra - 411001',
  terms: 'Goods once sold will not be taken back or exchanged.\nPlease check medicines and expiry date at the time of purchase.\nSubject to Pune jurisdiction.',
};

const emptyCloudSettings = {
  name: '',
  gstin: '',
  phone: '',
  email: '',
  address: '',
  terms: 'Goods once sold will not be taken back or exchanged.',
};

const currency = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);

export default function PharmacyApp() {
  const [active, setActive] = useState<'dashboard' | 'inventory' | 'billing' | 'settings'>('dashboard');
  const [products, setProducts] = useState<Product[]>(sampleProducts);
  const [sales, setSales] = useState<Sale[]>(hasAmplifyBackend ? [] : [
    { id: 'INV-1001', date: '2026-12-28', customer: 'Walk-in Customer', total: 684.2, items: 3 },
  ]);
  const [settings, setSettings] = useState(defaultSettings);
  const [search, setSearch] = useState('');
  const [showProductModal, setShowProductModal] = useState(false);
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [customer, setCustomer] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [buyerType, setBuyerType] = useState<BuyerType>('walk-in');
  const [buyerBusiness, setBuyerBusiness] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [walkInAddress, setWalkInAddress] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [authLoading, setAuthLoading] = useState(hasAmplifyBackend);
  const [cloudReady, setCloudReady] = useState(!hasAmplifyBackend);
  const [authMessage, setAuthMessage] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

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
    if (savedSales) setSales(JSON.parse(savedSales));
    if (savedSettings) setSettings(JSON.parse(savedSettings));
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

  const subtotal = billItems.reduce((sum, item) => sum + item.rate * item.quantity, 0);
  const gst = billItems.reduce((sum, item) => sum + Math.round(item.rate * item.quantity * item.gst) / 100, 0);
  const total = subtotal + gst;
  const gstBreakdown = Array.from(new Set(billItems.map((item) => item.gst))).sort((a, b) => a - b).map((rate) => {
    const taxable = billItems.filter((item) => item.gst === rate).reduce((sum, item) => sum + item.rate * item.quantity, 0);
    const halfTax = taxable * rate / 200;
    return { rate, taxable, halfTax };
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
      company: String(data.get('company')),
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
    if (!hasAmplifyBackend) {
      localStorage.setItem('pharmacy-settings', JSON.stringify(settings));
      return;
    }
    setSavingSettings(true);
    try {
      await saveCloudSettings(settings);
      window.alert('Store settings saved.');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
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

  async function completeSale() {
    if (!billItems.length) return;
    const saleCustomer = buyerType === 'registered' ? (buyerBusiness || customer) : (walkInName || 'Walk-in Customer');
    try {
      if (hasAmplifyBackend) {
        const sale = await completeCloudSale({
          buyerType,
          customer: buyerType === 'walk-in' ? (walkInName || 'Walk-in Customer') : customer,
          businessName: buyerBusiness,
          buyerGstin,
          buyerAddress: buyerType === 'registered' ? buyerAddress : walkInAddress,
          subtotal,
          gst,
          items: billItems.map((item) => ({ productId: item.id, quantity: item.quantity })),
        });
        setSales((current) => [sale, ...current] as Sale[]);
        setProducts((current) => current.map((product) => {
          const sold = billItems.find((item) => item.id === product.id);
          return sold ? { ...product, stock: Math.max(0, product.stock - sold.quantity) } : product;
        }));
      } else {
        const id = `INV-${1001 + sales.length}`;
        setSales((current) => [{ id, date: new Date().toISOString().slice(0, 10), customer: saleCustomer, total, items: billItems.length }, ...current]);
        setProducts((current) => current.map((product) => {
          const sold = billItems.find((item) => item.id === product.id);
          return sold ? { ...product, stock: Math.max(0, product.stock - sold.quantity) } : product;
        }));
      }
      setTimeout(() => window.print(), 100);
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
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  return (
    <div className="app-shell">
      <aside className={mobileOpen ? 'sidebar open' : 'sidebar'}>
        <button className="brand" onClick={() => setActive('dashboard')}>
          <span className="brand-mark"><BadgeIndianRupee /></span>
          <span>Medi<span>Stock</span></span>
        </button>
        <nav>
          {navItems.map((item) => (
            <button key={item.id} className={active === item.id ? 'nav-item active' : 'nav-item'} onClick={() => { setActive(item.id); setMobileOpen(false); }}>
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

      <main className="main">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}>Menu</button>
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

        {active === 'billing' && (
          <section className="content billing-layout">
            <div className="billing-form">
              <div className="page-heading"><div><p className="eyebrow">Point of sale</p><h1>Create Bill</h1></div></div>
              <div className="card">
                <div className="form-row"><label>Buyer Type<select value={buyerType} onChange={(e) => setBuyerType(e.target.value as BuyerType)}><option value="walk-in">Walk-in Customer</option><option value="registered">Registered Buyer / Shop</option></select></label><label>Invoice No.<input value={`INV-${1001 + sales.length}`} readOnly /></label></div>
                {buyerType === 'registered' ? <div className="buyer-fields"><label>Shop / Business Name<input value={buyerBusiness} onChange={(e) => setBuyerBusiness(e.target.value)} placeholder="Registered shop name" /></label><label>Contact Person<input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Buyer name" /></label><label>Buyer GSTIN<input value={buyerGstin} onChange={(e) => setBuyerGstin(e.target.value)} placeholder="15 character GSTIN" /></label><label>Buyer Address<input value={buyerAddress} onChange={(e) => setBuyerAddress(e.target.value)} placeholder="Shop address" /></label><label>Buyer Phone<input value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} placeholder="Phone number" /></label></div> : <div className="buyer-fields walk-in-fields"><label>Customer Name<input value={walkInName} onChange={(e) => setWalkInName(e.target.value)} placeholder="Customer name" /></label><label>Customer Address<input value={walkInAddress} onChange={(e) => setWalkInAddress(e.target.value)} placeholder="Address" /></label><label>Customer Phone<input value={walkInPhone} onChange={(e) => setWalkInPhone(e.target.value)} placeholder="Phone number" /></label></div>}
                <div className="bill-search"><Search size={17} /><input placeholder="Search and add medicines..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <div className="product-picker">
                  {filteredProducts.slice(0, 5).map((p) => <button key={p.id} onClick={() => addToBill(p)}><span><strong>{p.name}</strong><small>{p.company} · {p.gst}% GST</small></span><b>{currency(p.mrp)}</b></button>)}
                </div>
              </div>
              <div className="card bill-lines">
                <h2>Bill Items</h2>
                {billItems.length === 0 ? <div className="empty-state"><ShoppingCart /><p>Add items to begin a bill</p></div> : billItems.map((item) => <div className="bill-line" key={item.id}><div><strong>{item.name}</strong><small>{item.batch} · {item.gst}% GST</small></div><div className="qty"><button onClick={() => setBillItems((c) => c.map((x) => x.id === item.id ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))}>−</button><span>{item.quantity}</span><button onClick={() => setBillItems((c) => c.map((x) => x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x))}>+</button></div><strong>{currency(item.rate * item.quantity)}</strong></div>)}
              </div>
            </div>

            <aside className="invoice-preview">
              <div className="invoice-actions"><button onClick={() => window.print()}><Printer size={17} /> Print Preview</button></div>
              <div id="printable-invoice" className={buyerType === 'registered' ? 'invoice registered-invoice' : 'invoice'}>
                {buyerType === 'registered' ? <>
                <div className="registered-parties">
                  <section className="registered-party seller-block"><strong className="party-label">Seller</strong><h2>{settings.name}</h2><p>{settings.address}</p><p>Phone: {settings.phone}</p><p>Email: {settings.email}</p><p><strong>GSTIN:</strong> {settings.gstin}</p></section>
                  <section className="registered-party buyer-block"><div className="buyer-heading"><strong className="party-label">Bill To</strong><div className="registered-title"><strong>GST INVOICE · CASH</strong><p>Invoice No.: INV-{1001 + sales.length}</p><p>Date: {new Date().toLocaleDateString('en-IN')}</p></div></div><h3>{buyerBusiness || customer || 'Registered Buyer'}</h3>{buyerBusiness && customer && <p>Contact: {customer}</p>}<p><strong>GSTIN:</strong> {buyerGstin || '—'}</p><p>{buyerAddress || 'Address not provided'}</p>{buyerPhone && <p><strong>Phone:</strong> {buyerPhone}</p>}</section>
                </div>
                <table className="registered-items"><thead><tr><th>Sn.</th><th>Qty</th><th>Pack</th><th>Product</th><th>Batch</th><th>Exp.</th><th>HSN</th><th>MRP</th><th>Rate</th><th>Dis.</th><th>SGST</th><th>CGST</th><th>Amount</th></tr></thead><tbody>
                  {billItems.map((item, index) => { const base = item.rate * item.quantity; const tax = base * item.gst / 100; const halfTax = tax / 2; return <tr key={item.id}><td>{index + 1}</td><td>{item.quantity}</td><td>—</td><td>{item.name}</td><td>{item.batch}</td><td>{item.expiry}</td><td>—</td><td>{item.mrp.toFixed(2)}</td><td>{item.rate.toFixed(2)}</td><td>0.00</td><td>{halfTax.toFixed(2)} ({item.gst / 2}%)</td><td>{halfTax.toFixed(2)} ({item.gst / 2}%)</td><td>{(base + tax).toFixed(2)}</td></tr>; })}
                </tbody></table>
                <div className="registered-summary"><div className="invoice-terms"><strong>Terms & Conditions</strong><p>{settings.terms}</p><p>Goods once sold will not be taken back or exchanged.</p></div><table className="registered-tax-summary"><thead><tr><th>GST</th><th>Taxable Value</th><th>SGST</th><th>CGST</th><th>Total</th></tr></thead><tbody>{gstBreakdown.map((row) => <tr key={row.rate}><td>{row.rate}%</td><td>{currency(row.taxable)}</td><td>{currency(row.halfTax)}</td><td>{currency(row.halfTax)}</td><td>{currency(row.halfTax * 2)}</td></tr>)}</tbody><tfoot><tr><th>Total</th><th>{currency(subtotal)}</th><th>{currency(gst / 2)}</th><th>{currency(gst / 2)}</th><th>{currency(gst)}</th></tr><tr><th colSpan={4}>Grand Total</th><th>{currency(total)}</th></tr></tfoot></table></div>
                <div className="registered-signoff"><span>Buyer Signature</span><span>For {settings.name}<br /><strong>Authorised Signatory</strong></span></div>
                </> : <>
                <div className="registered-parties walk-in-parties"><section className="registered-party seller-block"><strong className="party-label">Seller</strong><h2>{settings.name}</h2><p>{settings.address}</p><p>Phone: {settings.phone}</p><p>Email: {settings.email}</p><p><strong>GSTIN:</strong> {settings.gstin}</p></section><section className="registered-party buyer-block walk-in-customer"><div className="buyer-heading"><strong className="party-label">Customer</strong><div className="registered-title"><strong>GST INVOICE</strong><p>Invoice No.: INV-{1001 + sales.length}</p><p>Date: {new Date().toLocaleDateString('en-IN')}</p></div></div><p><strong>Name:</strong> {walkInName || 'Walk-in Customer'}</p><p><strong>Address:</strong> {walkInAddress || '—'}</p><p><strong>Phone:</strong> {walkInPhone || '—'}</p></section></div>
                <table><thead><tr><th>Item</th><th>Batch</th><th>Qty</th><th>Rate</th><th>GST</th><th>Amount</th></tr></thead><tbody>
                  {billItems.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.batch}</td><td>{item.quantity}</td><td>{item.rate.toFixed(2)}</td><td>{item.gst}%</td><td>{(item.rate * item.quantity).toFixed(2)}</td></tr>)}
                </tbody></table>
                <div className="invoice-totals"><div></div><div><p><span>Taxable Amount</span><b>{currency(subtotal)}</b></p><p><span>GST</span><b>{currency(gst)}</b></p><p className="grand-total"><span>Grand Total</span><b>{currency(total)}</b></p></div></div>
                <div className="invoice-footer"><strong>Terms & Conditions</strong><p>{settings.terms}</p><div className="signature">Authorised Signatory</div></div>
                </>}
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
                <label>Phone Number<input value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} /></label>
                <label>Email Address<input value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} /></label>
                <label className="full">Address<textarea value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></label>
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
              <label>Company<input name="company" required /></label><label>Batch Number<input name="batch" required /></label>
              <label>Expiry Month<input name="expiry" type="month" required /></label><label>Quantity<input name="stock" type="number" min="0" required /></label>
              <label>MRP (₹)<input name="mrp" type="number" min="0" step="0.01" required /></label><label>Rate (₹)<input name="rate" type="number" min="0" step="0.01" required /></label>
              <label>GST Rate<select name="gst"><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option></select></label>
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
