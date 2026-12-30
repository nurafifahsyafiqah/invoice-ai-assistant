const key = (value) => (value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Approved vendors plus the invoices seen so far. In memory: a restart clears it.
export function createRegistry(approvedVendors) {
  const vendors = new Set(approvedVendors.map(key));
  const seen = new Set();
  const id = (invoice) => `${key(invoice.vendor)}|${key(invoice.invoiceNumber)}`;
  return {
    isApprovedVendor: (name) => vendors.has(key(name)),
    isDuplicate: (invoice) => Boolean(invoice.vendor && invoice.invoiceNumber) && seen.has(id(invoice)),
    remember: (invoice) => {
      if (invoice.vendor && invoice.invoiceNumber) seen.add(id(invoice));
    },
  };
}
