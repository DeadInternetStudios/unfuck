// Improved utility functions
export function formatMoney(value) {
  return '$' + (Math.round(value * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function calculateTotal(invoice) {
  const discount = invoice.discount || 0;
  return invoice.amount - (invoice.amount * discount) / 100;
}

export function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function generateId() {
  return Math.random().toString(36).slice(2);
}
