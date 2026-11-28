// server/utils/liveHub.js
// 📡 ศูนย์กระจายสัญญาณไลฟ์เรียลไทม์ผ่าน SSE + ระบบติดตามคนออนไลน์ (Presence) สำหรับ Render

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

function getOnlineUserIds() {
  const ids = new Set();
  for (const client of clients) {
    if (client.userId && !client.userId.startsWith('bot_')) {
      ids.add(client.userId);
    }
  }
  return Array.from(ids);
}

function isUserOnline(userId) {
  if (!userId) return false;
  const target = String(userId).trim();
  for (const client of clients) {
    if (client.userId === target) return true;
  }
  return false;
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

function sendToUser(userId, type, payload = {}) {
  if (!userId) return;
  const target = String(userId).trim();
  eventSeq += 1;
  const body = JSON.stringify({
    type,
    seq: eventSeq,
    at: new Date().toISOString(),
    ...payload
  });
  const packet = `id: ${eventSeq}\ndata: ${body}\n\n`;

  for (const client of Array.from(clients)) {
    if (client.userId === target) {
      const ok = writeRaw(client.res, packet);
      if (!ok) removeClient(client);
    }
  }
}

function sendToUsers(userIds = [], type, payload = {}) {
  const targetSet = new Set((userIds || []).map((id) => String(id || '').trim()).filter(Boolean));
  if (targetSet.size === 0) return;

  eventSeq += 1;
  const body = JSON.stringify({
    type,
    seq: eventSeq,
    at: new Date().toISOString(),
    ...payload
  });
  const packet = `id: ${eventSeq}\ndata: ${body}\n\n`;

  for (const client of Array.from(clients)) {
    if (client.userId && targetSet.has(client.userId)) {
      const ok = writeRaw(client.res, packet);
      if (!ok) removeClient(client);
    }
  }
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
  broadcast('PRESENCE', {
    onlineCount: clients.size,
    onlineUserIds: getOnlineUserIds()
  });
}

function addClient(req, res, userId = '', onConnected = null) {
  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  writeRaw(res, 'retry: 3000\n\n');

  const cleanUserId = String(userId || '').trim();
  const client = {
    res,
    userId: cleanUserId,
    connectedAt: Date.now(),
    heartbeat: null
  };

  clients.add(client);

  const onlineUserIds = getOnlineUserIds();
  sendToClient(client, 'CONNECTED', {
    onlineCount: clients.size,
    onlineUserIds
  });

  broadcast('PRESENCE', {
    onlineCount: clients.size,
    onlineUserIds
  });

  if (typeof onConnected === 'function') {
    try {
      onConnected(client);
    } catch {
      // ป้องกัน error กระทบการเปิดสาย
    }
  }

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
  sendToClient,
  sendToUser,
  sendToUsers,
  getOnlineCount,
  getOnlineUserIds,
  isUserOnline
};