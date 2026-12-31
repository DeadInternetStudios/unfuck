import { db } from '../db.js';
import { sendJson, readBody, generateId } from '../utils.js';

export async function handleSignup(req, res) {
  const body = await readBody(req);
  console.log('📝 Signup attempt:', body.email);
  if (!body.email || !body.email.includes('@')) {
    sendJson(res, 400, { error: 'Please enter a valid email' });
    return;
  }
  if (!body.password || body.password.length < 8) {
    sendJson(res, 400, { error: 'Password must be at least 8 characters' });
    return;
  }
  const existing = db.users.find((u) => u.email === body.email);
  if (existing) {
    sendJson(res, 409, { error: 'That email is taken' });
    return;
  }
  // In production, you would hash this password
  const user = { id: db.nextUserId, email: body.email, password: body.password, name: body.name || 'New user' };
  db.nextUserId = db.nextUserId + 1;
  db.users.push(user);
  const token = generateId() + generateId();
  db.sessions.push({ token, userId: user.id });
  console.log('✅ Signup successful');
  sendJson(res, 201, { token, user: { id: user.id, email: user.email, name: user.name } });
}

export async function handleLogin(req, res) {
  const body = await readBody(req);
  console.log('🔐 Login attempt:', body.email);
  const user = db.users.find((u) => u.email === body.email && u.password === body.password);
  if (!user) {
    sendJson(res, 401, { error: 'Wrong email or password' });
    return;
  }
  const token = generateId() + generateId();
  db.sessions.push({ token, userId: user.id });
  console.log('✅ Login successful');
  sendJson(res, 200, { token, user: { id: user.id, email: user.email, name: user.name } });
}

export async function handleLogout(req, res) {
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
  db.sessions = db.sessions.filter((s) => s.token !== token);
  sendJson(res, 200, { ok: true });
}
