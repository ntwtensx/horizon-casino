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
    return { ok: false, error: 'ไม่สามารถเชื่อมต่อโต๊ะเป่ายิ้งฉุบได้ในขณะนี้ค่ะ' };
  }
}

export const rpsApi = {
  getTargets: (userId) =>
    requestJson(`/api/casino/rps/targets?userId=${encodeURIComponent(userId || '')}`),

  getActive: (userId) =>
    requestJson(`/api/casino/rps/active/${encodeURIComponent(userId || '')}`),

  challenge: ({ userId, pin, targetId }) =>
    requestJson('/api/casino/rps/challenge', {
      method: 'POST',
      body: JSON.stringify({ userId, pin, targetId })
    }),

  pick: ({ userId, matchId, choice }) =>
    requestJson('/api/casino/rps/pick', {
      method: 'POST',
      body: JSON.stringify({ userId, matchId, choice })
    })
};