import { db } from '../db.js';
import { sendJson, formatMoney, calculateTotal } from '../utils.js';

export async function getStats(req, res) {
  // Check if the user is logged in
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    sendJson(res, 401, { error: 'Not logged in' });
    return;
  }
  const token = authHeader.replace('Bearer ', '');
  const session = db.sessions.find((s) => s.token === token);
  if (!session) {
    sendJson(res, 401, { error: 'Not logged in' });
    return;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    sendJson(res, 401, { error: 'Not logged in' });
    return;
  }
  console.log('✅ User authenticated:', user.email);
  const invoices = db.invoices.filter((invoice) => invoice.userId === user.id);
  let paid = 0;
  let unpaid = 0;
  for (const invoice of invoices) {
    if (invoice.status === 'paid') {
      paid = paid + calculateTotal(invoice);
    } else {
      unpaid = unpaid + calculateTotal(invoice);
    }
  }
  console.log('📊 Stats:', paid, unpaid);
  sendJson(res, 200, { count: invoices.length, paid: formatMoney(paid), unpaid: formatMoney(unpaid) });
}
