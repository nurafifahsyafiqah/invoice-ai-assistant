import { missingFields, toCents, totalsMatch } from './invoice.js';

// Ordered from least to most strict. The order is what makes strictest() work.
export const ROUTES = ['auto_approve', 'manager', 'finance', 'director', 'hold'];

export const strictest = (...routes) =>
  routes.reduce((a, b) => (ROUTES.indexOf(b) > ROUTES.indexOf(a) ? b : a));

function routeForAmount(total) {
  const cents = toCents(total);
  if (cents <= 1_000_00) return 'auto_approve';
  if (cents <= 10_000_00) return 'manager';
  if (cents <= 50_000_00) return 'finance';
  return 'director';
}

// Company rules in plain code: same input, same answer, every time.
export function applyPolicy(invoice, { vendorApproved, isDuplicate }) {
  const holds = [];
  const missing = missingFields(invoice);
  if (missing.length) holds.push(`Missing: ${missing.join(', ')}`);
  else if (!totalsMatch(invoice)) holds.push('Subtotal plus tax does not equal the total');
  if (invoice.vendor && !vendorApproved) holds.push('Vendor is not on the approved list');
  if (isDuplicate) holds.push('This vendor and invoice number was already submitted');
  if (holds.length) return { route: 'hold', reasons: holds };

  let route = 'auto_approve';
  const reasons = [];
  if (invoice.currency === 'MYR') {
    route = routeForAmount(invoice.total);
    reasons.push(`Amount RM ${invoice.total.toFixed(2)} falls in the ${route} limit`);
  } else {
    route = 'finance';
    reasons.push(`Foreign currency (${invoice.currency}) needs at least finance approval`);
  }
  if (!invoice.poNumber) {
    route = strictest(route, 'manager');
    reasons.push('No purchase order, so at least manager approval');
  }
  return { route, reasons };
}
