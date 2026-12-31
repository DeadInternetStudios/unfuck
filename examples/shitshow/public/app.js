let token = '';

document.getElementById('login').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + token,
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json();
  if (!response.ok) {
    document.getElementById('login-error').textContent = data.error;
    return;
  }
  token = data.token;
  document.getElementById('login').hidden = true;
  document.getElementById('dashboard').hidden = false;
  loadStats();
  loadInvoices();
});

async function loadStats() {
  const response = await fetch('/api/stats', {
    method: 'GET',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + token,
    },
  });
  const data = await response.json();
  console.log('stats', data);
  document.getElementById('stats').textContent = data.count + ' invoices. Paid ' + data.paid + ', waiting for ' + data.unpaid + '.';
}

async function loadInvoices() {
  const response = await fetch('/api/invoices', {
    method: 'GET',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + token,
    },
  });
  const data = await response.json();
  console.log('invoices', data);
  const rows = document.getElementById('rows');
  rows.innerHTML = '';
  for (const invoice of data) {
    const row = document.createElement('tr');
    const client = document.createElement('td');
    client.textContent = invoice.client;
    row.appendChild(client);
    const status = document.createElement('td');
    status.textContent = invoice.label;
    row.appendChild(status);
    const total = document.createElement('td');
    total.textContent = invoice.total;
    row.appendChild(total);
    const action = document.createElement('td');
    if (invoice.status !== 'paid') {
      const button = document.createElement('button');
      button.textContent = 'Mark ' + invoice.client + ' paid';
      button.addEventListener('click', () => payInvoice(invoice.id));
      action.appendChild(button);
    }
    row.appendChild(action);
    rows.appendChild(row);
  }
}

async function payInvoice(id) {
  const response = await fetch('/api/invoices/' + id + '/pay', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + token,
    },
  });
  const data = await response.json();
  console.log('paid', data);
  loadStats();
  loadInvoices();
}

document.getElementById('new-invoice').addEventListener('submit', async (event) => {
  event.preventDefault();
  const client = document.getElementById('client').value;
  const amount = document.getElementById('amount').value;
  const discount = document.getElementById('discount').value;
  const response = await fetch('/api/invoices', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + token,
    },
    body: JSON.stringify({ client, amount, discount }),
  });
  const data = await response.json();
  if (!response.ok) {
    document.getElementById('invoice-error').textContent = data.error;
    return;
  }
  document.getElementById('invoice-error').textContent = '';
  loadStats();
  loadInvoices();
});
