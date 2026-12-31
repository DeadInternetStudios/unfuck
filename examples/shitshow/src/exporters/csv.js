import { formatMoney, calculateTotal } from '../helpers/formatters.js';

export const type = 'text/csv';

export function write(invoices) {
  let out = 'id,client,status,total\n';
  for (const invoice of invoices) {
    out = out + invoice.id + ',' + invoice.client + ',' + invoice.status + ',"' + formatMoney(calculateTotal(invoice)) + '"\n';
  }
  return out;
}
