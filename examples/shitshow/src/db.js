// Simple in-memory database for now
// In a real app, you would use a real database like PostgreSQL
export const db = {
  users: [
    { id: 1, email: 'demo@example.com', password: 'demo1234', name: 'Demo' },
    { id: 2, email: 'other@example.com', password: 'other1234', name: 'Other' },
  ],
  sessions: [],
  invoices: [
    { id: 1, userId: 1, client: 'Acme', amount: 1200, discount: 0, status: 'paid' },
    { id: 2, userId: 1, client: 'Globex', amount: 19.99, discount: 15, status: 'sent' },
    { id: 3, userId: 2, client: 'Initech', amount: 500, discount: 10, status: 'sent' },
  ],
  nextInvoiceId: 4,
  nextUserId: 3,
};
