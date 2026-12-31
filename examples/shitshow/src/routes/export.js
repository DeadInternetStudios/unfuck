import { db } from '../db.js';
import { sendJson } from '../utils.js';

export async function exportInvoices(req, res, format) {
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
  if (!/^[a-z]+$/.test(format)) {
    sendJson(res, 400, { error: 'Unknown format' });
    return;
  }
  let writer;
  try {
    writer = await import('../exporters/' + format + '.js');
  } catch (error) {
    sendJson(res, 400, { error: 'Unknown format' });
    return;
  }
  res.writeHead(200, { 'content-type': writer.type });
  res.end(writer.write(invoices));
}
