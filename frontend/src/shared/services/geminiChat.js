/**
 * Adapted from UmucoCore.rw (frontend/src/services/geminiChat.js).
 * Uses the same backend endpoint (POST /api/ai/chat) with `domain: 'mining'`,
 * which switches the server to the Mining Guide system prompt.
 */
import { apiFetch } from '../config/api';

export class ChatError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export async function sendMessage(history, userMessage, language = 'en') {
  let res;
  try {
    res = await apiFetch('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message: userMessage, history, language, domain: 'mining' }),
    });
  } catch {
    throw new ChatError('network', 'Network error');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = res.status === 401 ? 'auth' : data.code || 'upstream';
    throw new ChatError(code, data.error || data.message || `Request failed (${res.status})`);
  }
  if (!data.reply) throw new ChatError('upstream', 'Empty response');
  return data.reply;
}
