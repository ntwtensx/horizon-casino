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
    return { ok: false, error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ศาลได้ในขณะนี้ค่ะ' };
  }
}

export const courtApi = {
  getTargets: (userId) =>
    requestJson(`/api/casino/court/targets?userId=${encodeURIComponent(userId || '')}`),

  getActive: (userId) =>
    requestJson(`/api/casino/court/active/${encodeURIComponent(userId || '')}`),

  challenge: ({ userId, pin, targetId }) =>
    requestJson('/api/casino/court/challenge', {
      method: 'POST',
      body: JSON.stringify({ userId, pin, targetId })
    }),

  ready: ({ userId, pin, matchId }) =>
    requestJson('/api/casino/court/ready', {
      method: 'POST',
      body: JSON.stringify({ userId, pin, matchId })
    }),

  tap: ({ userId, matchId, taps }) =>
    requestJson('/api/casino/court/tap', {
      method: 'POST',
      body: JSON.stringify({ userId, matchId, taps })
    })
};