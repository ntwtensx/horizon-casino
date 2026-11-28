// server/utils/liveHub.js
// 📡 ศูนย์กระจายสัญญาณไลฟ์เรียลไทม์ผ่าน SSE (Server-Sent Events) สำหรับ Render

const clients = new Set();
let eventSeq = 0;

function writeRaw(res, text) {
  try {
    if (res.writableEnded || res.destroyed) return false;
    res.write(text);
    if (typeof res.flush === 'function') res.flush();
    return true;
  } catch {
    return false;
  }
}

function sendToClient(client, type, payload = {}) {
  eventSeq += 1;
  const body = JSON.stringify({
    type,
    seq: eventSeq,
    at: new Date().toISOString(),
    ...payload
  });
  const ok = writeRaw(client.res, `id: ${eventSeq}\ndata: ${body}\n\n`);
  if (!ok) removeClient(client);
}

function broadcast(type, payload = {}) {
  if (clients.size === 0) return;
  eventSeq += 1;
  const body = JSON.stringify({
    type,
    seq: eventSeq,
    at: new Date().toISOString(),
    ...payload
  });
  const packet = `id: ${eventSeq}\ndata: ${body}\n\n`;

  for (const client of Array.from(clients)) {
    const ok = writeRaw(client.res, packet);
    if (!ok) removeClient(client);
  }
}

function removeClient(client) {
  if (!clients.has(client)) return;
  clients.delete(client);
  if (client.heartbeat) {
    clearInterval(client.heartbeat);
    client.heartbeat = null;
  }
  broadcast('PRESENCE', { onlineCount: clients.size });
}

function addClient(req, res) {
  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  // บอกเบราว์เซอร์ให้ลองต่อใหม่อัตโนมัติภายใน 3 วินาทีหากเน็ตหลุด
  writeRaw(res, 'retry: 3000\n\n');

  const client = {
    res,
    connectedAt: Date.now(),
    heartbeat: null
  };

  clients.add(client);

  // ส่งข้อมูลยืนยันการเชื่อมต่อให้เครื่องนี้ทันที
  sendToClient(client, 'CONNECTED', { onlineCount: clients.size });

  // อัปเดตจำนวนคนออนไลน์ให้ทุกคนในร้าน
  broadcast('PRESENCE', { onlineCount: clients.size });

  // ส่ง Heartbeat comment ทุก 25 วินาทีเพื่อกัน Render/Proxy ตัดการเชื่อมต่อ
  client.heartbeat = setInterval(() => {
    const ok = writeRaw(res, `: ping ${Date.now()}\n\n`);
    if (!ok) removeClient(client);
  }, 25000);

  req.on('close', () => removeClient(client));
  req.on('error', () => removeClient(client));
}

function getOnlineCount() {
  return clients.size;
}

module.exports = {
  addClient,
  broadcast,
  getOnlineCount
};