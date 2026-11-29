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
    return { ok: false, error: 'ไม่สามารถเชื่อมต่อระบบไมโครอีเวนท์ได้ในขณะนี้ค่ะ' };
  }
}

export const microApi = {
  resolve: ({ userId, pin, microId, payload }) =>
    requestJson('/api/casino/micro/resolve', {
      method: 'POST',
      body: JSON.stringify({ userId, pin, microId, payload })
    })
};