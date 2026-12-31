import { db } from '../db.js';

// Old login, kept just in case
export function loginUser(email, password) {
  for (let i = 0; i < db.users.length; i++) {
    const user = db.users[i];
    if (user.email === email) {
      if (user.password === password) {
        return user;
      }
    }
  }
  return null;
}

export function checkSession(token) {
  for (let i = 0; i < db.sessions.length; i++) {
    if (db.sessions[i].token === token) {
      return true;
    }
  }
  return false;
}
