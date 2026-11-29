const API_BASE = String(
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || ''
).replace(/\/+$/, '');

async function requestJson(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && data.ok !== false) {
      return { ok: false, error: data.error || `เกิดข้อผิดพลาด (${res.status})` };
    }
    return data;
  } catch {
    return { ok: false, error: 'ไม่สามารถเชื่อมต่อระบบตู้เซฟได้ในขณะนี้ค่ะ' };
  }
}

export const safeApi = {
  getActive: (userId) =>
    requestJson(`/api/casino/safe/active/${encodeURIComponent(userId || '')}`),

  start: ({ userId, pin }) =>
    requestJson('/api/casino/safe/start', {
      method: 'POST',
      body: JSON.stringify({ userId, pin })
    }),

  stop: ({ userId, sessionId, stoppedAngle, elapsedMs }) =>
    requestJson('/api/casino/safe/stop', {
      method: 'POST',
      body: JSON.stringify({ userId, sessionId, stoppedAngle, elapsedMs })
    }),

  nextLayer: ({ userId, sessionId }) =>
    requestJson('/api/casino/safe/next', {
      method: 'POST',
      body: JSON.stringify({ userId, sessionId })
    }),

  cashOut: ({ userId, sessionId }) =>
    requestJson('/api/casino/safe/cashout', {
      method: 'POST',
      body: JSON.stringify({ userId, sessionId })
    })
};