import { randomUUID } from 'node:crypto';
import { HttpError, readJson, sendJson } from '../utils/http.js';

const roles = ['Super Admin', 'Admin', 'Manager', 'Staff'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizeEmail = value => value.trim().toLowerCase();

function validateNewAccount(input) {
  if (typeof input.name !== 'string' || input.name.trim().length < 2 || input.name.trim().length > 100) {
    throw new HttpError(400, 'Name must contain 2–100 characters');
  }
  if (typeof input.email !== 'string' || input.email.length > 254 || !emailPattern.test(input.email.trim())) {
    throw new HttpError(400, 'Enter a valid email address');
  }
  if (!roles.includes(input.role)) throw new HttpError(400, 'Choose a supported account role');
  if (typeof input.active !== 'boolean') throw new HttpError(400, 'Choose whether the account is active');
  return { name: input.name.trim(), email: normalizeEmail(input.email), role: input.role, active: input.active };
}

function activeSuperAdmins(accounts) {
  return accounts.filter(account => account.role === 'Super Admin' && account.active).length;
}

export async function handleAccounts(request, response, store, id) {
  if (request.method === 'GET' && !id) return sendJson(response, 200, store.read().accounts);
  if (request.method === 'POST' && !id) {
    const account = { id: randomUUID(), ...validateNewAccount(await readJson(request)) };
    const created = await store.update(data => {
      if (data.accounts.some(item => normalizeEmail(item.email) === account.email)) {
        throw new HttpError(409, 'An account with this email already exists');
      }
      data.accounts.push(account);
      return account;
    });
    return sendJson(response, 201, created);
  }
  if (id && request.method === 'PATCH') {
    const input = await readJson(request);
    if (Object.keys(input).some(key => !['name', 'email', 'role', 'active'].includes(key))) {
      throw new HttpError(400, 'Unsupported account field');
    }
    const updated = await store.update(data => {
      const index = data.accounts.findIndex(account => account.id === id);
      if (index < 0) throw new HttpError(404, 'Account not found');
      const current = data.accounts[index];
      const next = validateNewAccount({ ...current, ...input });
      if (data.accounts.some((account, itemIndex) => itemIndex !== index && normalizeEmail(account.email) === next.email)) {
        throw new HttpError(409, 'An account with this email already exists');
      }
      if (current.role === 'Super Admin' && current.active && (next.role !== 'Super Admin' || !next.active)
        && activeSuperAdmins(data.accounts) <= 1) {
        throw new HttpError(409, 'The last active Super Admin cannot be suspended or changed to another role');
      }
      data.accounts[index] = { id, ...next };
      return data.accounts[index];
    });
    return sendJson(response, 200, updated);
  }
  if (id && request.method === 'DELETE') {
    await store.update(data => {
      const index = data.accounts.findIndex(account => account.id === id);
      if (index < 0) throw new HttpError(404, 'Account not found');
      const account = data.accounts[index];
      if (account.role === 'Super Admin' && account.active && activeSuperAdmins(data.accounts) <= 1) {
        throw new HttpError(409, 'The last active Super Admin cannot be removed');
      }
      data.accounts.splice(index, 1);
    });
    return sendJson(response, 200, { ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}
