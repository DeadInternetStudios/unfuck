import { formatMoney, calculateTotal, capitalize } from '../helpers/formatters.js';

export const type = 'text/markdown';

export function write(invoices) {
  let out = '| Client | Status | Total |\n|---|---|---|\n';
  for (const invoice of invoices) {
    out = out + '| ' + invoice.client + ' | ' + capitalize(invoice.status) + ' | ' + formatMoney(calculateTotal(invoice)) + ' |\n';
  }
  return out;
}
