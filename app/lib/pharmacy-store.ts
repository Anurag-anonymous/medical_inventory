export type ProductRecord = {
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

export type StoreSettingsRecord = {
  name: string;
  gstin: string;
  license_no: string;
  phone: string;
  email: string;
  address: string;
  bank_name: string;
  bank_account: string;
  bank_ifsc: string;
  signature_image: string;
  terms: string;
};

export type SaleRecord = {
  id: string;
  date: string;
  customer: string;
  total: number;
  items: number;
};

function throwIfError(error: { message?: string } | null) {
  if (error) throw new Error(error.message || 'Database request failed.');
}

function number(value: unknown) {
  return Number(value ?? 0);
}

function mapProduct(row: Record<string, unknown>): ProductRecord {
  return {
    id: number(row.id),
    name: String(row.name),
    category: String(row.category),
    company: String(row.company),
    batch: String(row.batch),
    expiry: String(row.expiry),
    mrp: number(row.mrp),
    rate: number(row.rate),
    gst: number(row.gst),
    stock: number(row.stock),
  };
}

function mapSale(row: Record<string, unknown>): SaleRecord {
  return {
    id: String(row.invoice_no),
    date: String(row.sold_at).slice(0, 10),
    customer: String(row.buyer_type) === 'registered'
      ? String(row.business_name || row.customer)
      : 'Walk-in Customer',
    total: number(row.total),
    items: number(row.item_count),
  };
}

export async function loadCloudData() {
  const client = (await import('./backend')).backend();
  const [productResult, saleResult, settingsResult] = await Promise.all([
    client.from('products').select('*').order('id'),
    client.from('sales').select('*').order('sold_at', { ascending: false }),
    client.from('store_settings').select('*').limit(1),
  ]);

  throwIfError(productResult.error);
  throwIfError(saleResult.error);
  throwIfError(settingsResult.error);

  return {
    products: (productResult.data ?? []).map((row: Record<string, unknown>) => mapProduct(row)),
    sales: (saleResult.data ?? []).map((row: Record<string, unknown>) => mapSale(row)),
    settings: settingsResult.data?.[0] ? {
      name: String(settingsResult.data[0].name),
      gstin: String(settingsResult.data[0].gstin),
      license_no: String(settingsResult.data[0].license_no ?? ''),
      phone: String(settingsResult.data[0].phone),
      email: String(settingsResult.data[0].email),
      address: String(settingsResult.data[0].address),
      bank_name: String(settingsResult.data[0].bank_name ?? ''),
      bank_account: String(settingsResult.data[0].bank_account ?? ''),
      bank_ifsc: String(settingsResult.data[0].bank_ifsc ?? ''),
      signature_image: String(settingsResult.data[0].signature_image ?? ''),
      terms: String(settingsResult.data[0].terms),
    } : null,
  };
}

export async function insertCloudProducts(products: Omit<ProductRecord, 'id'>[]) {
  const client = (await import('./backend')).backend();
  const rows = products.map((product) => ({
    name: product.name,
    category: product.category,
    company: product.company,
    batch: product.batch,
    expiry: product.expiry,
    mrp: product.mrp,
    rate: product.rate,
    gst: product.gst,
    stock: product.stock,
  }));
  const { data, error } = await client.from('products').insert(rows).select('*');
  throwIfError(error);
  return (data ?? []).map((row: Record<string, unknown>) => mapProduct(row));
}

export async function insertCloudProduct(product: Omit<ProductRecord, 'id'>) {
  const rows = await insertCloudProducts([product]);
  if (!rows[0]) throw new Error('The product was not returned by the database.');
  return rows[0];
}

export async function deleteCloudProduct(id: number) {
  const client = (await import('./backend')).backend();
  const { error } = await client.from('products').delete().eq('id', id);
  throwIfError(error);
}

export async function saveCloudSettings(settings: StoreSettingsRecord) {
  const client = (await import('./backend')).backend();
  const { data, error } = await client.from('store_settings').select('id').limit(1);
  throwIfError(error);

  if (data?.[0]) {
    const result = await client.from('store_settings').update(settings).eq('id', data[0].id);
    throwIfError(result.error);
  } else {
    const result = await client.from('store_settings').insert(settings);
    throwIfError(result.error);
  }
}

export async function completeCloudSale(input: {
  buyerType: 'walk-in' | 'registered';
  customer: string;
  businessName: string;
  buyerGstin: string;
  buyerLicenseNo: string;
  buyerAddress: string;
  addLess: number;
  subtotal: number;
  gst: number;
  items: Array<{ productId: number; quantity: number; gst: number }>;
}) {
  const client = (await import('./backend')).backend();
  const { data, error } = await client.rpc('complete_sale', {
    p_buyer_type: input.buyerType,
    p_customer: input.customer,
    p_business_name: input.businessName,
    p_buyer_gstin: input.buyerGstin,
    p_buyer_license: input.buyerLicenseNo,
    p_buyer_address: input.buyerAddress,
    p_add_less: input.addLess,
    p_items: input.items.map((item) => ({ product_id: item.productId, quantity: item.quantity, gst: item.gst })),
  });
  throwIfError(error);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('The database did not return the completed invoice.');
  return mapSale(row as Record<string, unknown>);
}
