export const REQUIRED = ['vendor', 'invoiceNumber', 'invoiceDate', 'currency', 'subtotal', 'tax', 'total'];
const TEXT = ['vendor', 'invoiceNumber', 'poNumber'];
const DATES = ['invoiceDate', 'dueDate'];
const MONEY = ['subtotal', 'tax', 'total'];

export const toCents = (amount) => Math.round(amount * 100);

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Model output is untrusted input. Anything malformed becomes null, and null in
// a required field later puts the invoice on hold.
export function normaliseInvoice(raw = {}) {
  const invoice = {};
  for (const key of TEXT) {
    invoice[key] = typeof raw[key] === 'string' && raw[key].trim() ? raw[key].trim().slice(0, 200) : null;
  }
  for (const key of DATES) {
    invoice[key] = typeof raw[key] === 'string' && isRealDate(raw[key]) ? raw[key] : null;
  }
  for (const key of MONEY) {
    invoice[key] = typeof raw[key] === 'number' && Number.isFinite(raw[key]) && raw[key] >= 0 ? raw[key] : null;
  }
  const currency = typeof raw.currency === 'string' ? raw.currency.trim().toUpperCase() : '';
  invoice.currency = /^[A-Z]{3}$/.test(currency) ? currency : null;
  return invoice;
}

export const missingFields = (invoice) => REQUIRED.filter((key) => invoice[key] === null);

export function totalsMatch({ subtotal, tax, total }) {
  if ([subtotal, tax, total].includes(null)) return false;
  return toCents(subtotal) + toCents(tax) === toCents(total);
}
