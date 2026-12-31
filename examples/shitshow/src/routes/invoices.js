import { db } from '../db.js';
import { sendJson, readBody, formatMoney, calculateTotal, capitalize } from '../utils.js';

export async function listInvoices(req, res) {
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
  const result = [];
  for (const invoice of invoices) {
    result.push({
      id: invoice.id,
      client: invoice.client,
      amount: invoice.amount,
      discount: invoice.discount || 0,
      status: invoice.status,
      total: formatMoney(calculateTotal(invoice)),
      label: capitalize(invoice.status),
    });
  }
  console.log('📋 Returning invoices:', result.length);
  sendJson(res, 200, result);
}

export async function getInvoice(req, res, id) {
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
  const invoice = db.invoices.find((i) => i.id === id);
  if (!invoice) {
    sendJson(res, 404, { error: 'Invoice not found' });
    return;
  }
  if (invoice.userId !== user.id) {
    sendJson(res, 403, { error: 'That is not your invoice' });
    return;
  }
  sendJson(res, 200, {
    id: invoice.id,
    client: invoice.client,
    amount: invoice.amount,
    discount: invoice.discount || 0,
    status: invoice.status,
    total: formatMoney(calculateTotal(invoice)),
    label: capitalize(invoice.status),
  });
}

export async function createInvoice(req, res) {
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
  const body = await readBody(req);
  // Validate the input
  const errors = [];
  if (!body.client || body.client.trim() === '') {
    errors.push('Client is required');
  }
  if (!body.amount || isNaN(Number(body.amount))) {
    errors.push('Amount is required');
  }
  if (Number(body.amount) <= 0) {
    errors.push('Amount must be more than zero');
  }
  if (body.discount && (Number(body.discount) < 0 || Number(body.discount) > 100)) {
    errors.push('Discount must be between 0 and 100');
  }
  if (errors.length > 0) {
    sendJson(res, 400, { error: errors.join(', ') });
    return;
  }
  const invoice = {
    id: db.nextInvoiceId,
    userId: user.id,
    client: body.client.trim(),
    amount: Number(body.amount),
    discount: Number(body.discount || 0),
    status: 'draft',
  };
  db.nextInvoiceId = db.nextInvoiceId + 1;
  db.invoices.push(invoice);
  console.log('✅ Invoice created:', invoice.id);
  sendJson(res, 201, {
    id: invoice.id,
    client: invoice.client,
    amount: invoice.amount,
    discount: invoice.discount || 0,
    status: invoice.status,
    total: formatMoney(calculateTotal(invoice)),
    label: capitalize(invoice.status),
  });
}

export async function updateInvoice(req, res, id) {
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
  const invoice = db.invoices.find((i) => i.id === id);
  if (!invoice) {
    sendJson(res, 404, { error: 'Invoice not found' });
    return;
  }
  if (invoice.userId !== user.id) {
    sendJson(res, 403, { error: 'That is not your invoice' });
    return;
  }
  const body = await readBody(req);
  // Validate the input
  const errors = [];
  if (!body.client || body.client.trim() === '') {
    errors.push('Client is required');
  }
  if (!body.amount || isNaN(Number(body.amount))) {
    errors.push('Amount is required');
  }
  if (Number(body.amount) <= 0) {
    errors.push('Amount must be more than zero');
  }
  if (body.discount && (Number(body.discount) < 0 || Number(body.discount) > 100)) {
    errors.push('Discount must be between 0 and 100');
  }
  if (errors.length > 0) {
    sendJson(res, 400, { error: errors.join(', ') });
    return;
  }
  if (invoice.status === 'paid') {
    sendJson(res, 409, { error: 'A paid invoice cannot be changed' });
    return;
  }
  invoice.client = body.client.trim();
  invoice.amount = Number(body.amount);
  invoice.discount = Number(body.discount || 0);
  console.log('✅ Invoice updated:', invoice.id);
  sendJson(res, 200, {
    id: invoice.id,
    client: invoice.client,
    amount: invoice.amount,
    discount: invoice.discount || 0,
    status: invoice.status,
    total: formatMoney(calculateTotal(invoice)),
    label: capitalize(invoice.status),
  });
}

export async function payInvoice(req, res, id) {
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
  const invoice = db.invoices.find((i) => i.id === id);
  if (!invoice) {
    sendJson(res, 404, { error: 'Invoice not found' });
    return;
  }
  if (invoice.userId !== user.id) {
    sendJson(res, 403, { error: 'That is not your invoice' });
    return;
  }
  invoice.status = 'paid';
  console.log('💰 Invoice paid:', invoice.id);
  sendJson(res, 200, {
    id: invoice.id,
    client: invoice.client,
    amount: invoice.amount,
    discount: invoice.discount || 0,
    status: invoice.status,
    total: formatMoney(calculateTotal(invoice)),
    label: capitalize(invoice.status),
  });
}

export async function deleteInvoice(req, res, id) {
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
  const invoice = db.invoices.find((i) => i.id === id);
  if (!invoice) {
    sendJson(res, 404, { error: 'Invoice not found' });
    return;
  }
  if (invoice.userId !== user.id) {
    sendJson(res, 403, { error: 'That is not your invoice' });
    return;
  }
  db.invoices = db.invoices.filter((i) => i.id !== id);
  console.log('🗑️ Invoice deleted:', id);
  sendJson(res, 200, { ok: true });
}
