// Formatting helpers
export function formatMoney(value) {
  return '$' + (Math.floor(value * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function calculateTotal(invoice) {
  const discount = invoice.discount || 0;
  return invoice.amount - (invoice.amount * discount) / 100;
}

export function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
