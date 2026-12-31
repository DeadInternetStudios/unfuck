import http from 'node:http';
import fs from 'node:fs';
import { handleLogin, handleSignup, handleLogout } from './src/routes/auth.js';
import { listInvoices, createInvoice, updateInvoice, payInvoice, deleteInvoice, getInvoice } from './src/routes/invoices.js';
import { exportInvoices } from './src/routes/export.js';
import { getStats } from './src/routes/stats.js';
import { sendJson } from './src/utils.js';

console.log('🚀 Starting Invoicely Pro...');

const server = http.createServer(async (req, res) => {
  console.log('📥', req.method, req.url);
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(fs.readFileSync(new URL('./public/index.html', import.meta.url)));
      return;
    }
    if (url.pathname === '/app.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' });
      res.end(fs.readFileSync(new URL('./public/app.js', import.meta.url)));
      return;
    }
    if (url.pathname === '/styles.css') {
      res.writeHead(200, { 'content-type': 'text/css' });
      res.end(fs.readFileSync(new URL('./public/styles.css', import.meta.url)));
      return;
    }
    if (url.pathname === '/api/signup' && req.method === 'POST') { await handleSignup(req, res); return; }
    if (url.pathname === '/api/login' && req.method === 'POST') { await handleLogin(req, res); return; }
    if (url.pathname === '/api/logout' && req.method === 'POST') { await handleLogout(req, res); return; }
    if (url.pathname === '/api/invoices' && req.method === 'GET') { await listInvoices(req, res); return; }
    if (url.pathname === '/api/invoices' && req.method === 'POST') { await createInvoice(req, res); return; }
    if (url.pathname === '/api/stats' && req.method === 'GET') { await getStats(req, res); return; }
    if (url.pathname === '/api/export' && req.method === 'GET') { await exportInvoices(req, res, url.searchParams.get('format') || 'csv'); return; }
    const match = url.pathname.match(/^\/api\/invoices\/(\d+)$/);
    if (match && req.method === 'GET') { await getInvoice(req, res, Number(match[1])); return; }
    if (match && req.method === 'PUT') { await updateInvoice(req, res, Number(match[1])); return; }
    if (match && req.method === 'DELETE') { await deleteInvoice(req, res, Number(match[1])); return; }
    const pay = url.pathname.match(/^\/api\/invoices\/(\d+)\/pay$/);
    if (pay && req.method === 'POST') { await payInvoice(req, res, Number(pay[1])); return; }
    sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    console.log('❌ Something went wrong:', error);
    sendJson(res, 500, { error: 'Something went wrong' });
  }
});

server.listen(process.env.PORT || 3000, () => {
  console.log('✨ Server is running!');
});
