export function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
}

export function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        resolve({});
      }
    });
  });
}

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

export function generateId() {
  return Math.random().toString(36).slice(2);
}

// export function formatMoneyOld(value) {
//   const fixed = value.toFixed(2);
//   const parts = fixed.split('.');
//   return '$' + parts.join('.');
// }
