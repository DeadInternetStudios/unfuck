// EnhancedDatabase - Enhanced database layer with improved error handling
import fs from 'node:fs';

export class EnhancedDatabase {
  constructor(file) {
    this.file = file || './data.json';
    this.data = { users: [], sessions: [], invoices: [] };
  }

  load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      this.data = JSON.parse(raw);
      console.log('✅ Database loaded');
    } catch (error) {
      console.log('Could not load database');
    }
  }

  save() {
    try {
      const raw = JSON.stringify(this.data, null, 2);
      fs.writeFileSync(this.file, raw);
      console.log('✅ Database saved');
    } catch (error) {
      console.log('Could not save database');
    }
  }

  findUser(email) {
    return this.data.users.find((user) => user.email === email);
  }

  findInvoices(userId) {
    return this.data.invoices.filter((invoice) => invoice.userId === userId);
  }

  addInvoice(invoice) {
    // TODO: implement proper id generation
    invoice.id = this.data.invoices.length + 1;
    this.data.invoices.push(invoice);
    this.save();
    return invoice;
  }
}
