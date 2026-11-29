// server/utils/safeCrackerEngine.js
// 🔐 เครื่องยนต์มินิเกมงัดตู้เซฟสุลต่านจับจังหวะ 3 ชั้น (Risk-Reward • Hybrid Physics Anti-Cheat)

const crypto = require('crypto');
const liveHub = require('./liveHub');

const LAYERS_CONFIG = [
  { layer: 1, lootPct: 20, speedDegPerSec: 165, zoneWidthDeg: 64, direction: 1, label: 'ชั้นนอก (20%)' },
  { layer: 2, lootPct: 35, speedDegPerSec: 235, zoneWidthDeg: 44, direction: -1, label: 'ชั้นกลาง (35%)' },
  { layer: 3, lootPct: 55, speedDegPerSec: 315, zoneWidthDeg: 28, direction: 1, label: 'แกนนิรภัย (55%)' }
];

const FAIL_PENALTY_COINS = 250;     // ค่าปรับสัญญาณกันขโมยดัง (โอนให้สุลต่าน)
const MIN_LOOT_COINS = 60;          // ขั้นต่ำเมื่อปล้นสำเร็จ
const LAYER_TIMEOUT_MS = 15000;     // เวลางัดต่อชั้น 15 วินาที
const DECISION_TIMEOUT_MS = 18000;  // เวลาตัดสินใจ หนี/งัดต่อ 18 วินาที
const PENDING_HEIST_TTL_MS = 5 * 60 * 1000;

const activeSessions = new Map();   // sessionId -> session
const userToSession = new Map();    // userId -> sessionId
const pendingHeists = new Map();    // userId -> { target, expiresAtMs }
let settlementHandler = null;

function setSettlementHandler(fn) {
  settlementHandler = typeof fn === 'function' ? fn : null;
}

function normalizeAngle(deg) {
  return ((Number(deg || 0) % 360) + 360) % 360;
}

function angularDiff(a, b) {
  const d = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(d, 360 - d);
}

function isAngleInZone(angle, zoneStart, zoneWidth, graceDeg = 3.5) {
  const a = normalizeAngle(angle);
  const start = normalizeAngle(zoneStart - graceDeg);
  const totalSpan = Math.min(359, zoneWidth + graceDeg * 2);
  const delta = normalizeAngle(a - start);
  return delta <= totalSpan;
}

// 🎟️ ออกสิทธิ์งัดตู้เซฟชั่วคราวหลังปั่นเจอ STEAL_SULTAN (ยังไม่นับเวลาจนกว่าผู้เล่นจะเปิดหน้าต่าง)
function grantPendingHeist(userId, targetInfo) {
  if (!userId || !targetInfo?.userId) return;
  pendingHeists.set(String(userId), {
    target: {
      userId: String(targetInfo.userId),
      displayName: targetInfo.displayName || 'สุลต่านคาเฟ่',
      nickname: targetInfo.nickname || '',
      avatar: targetInfo.avatar || '',
      walletBalance: Math.max(0, Number(targetInfo.walletBalance || 0))
    },
    expiresAtMs: Date.now() + PENDING_HEIST_TTL_MS
  });
}

function getPendingHeist(userId) {
  if (!userId) return null;
  const entry = pendingHeists.get(String(userId));
  if (!entry) return null;
  if (entry.expiresAtMs <= Date.now()) {
    pendingHeists.delete(String(userId));
    return null;
  }
  return entry;
}

function consumePendingHeist(userId) {
  const entry = getPendingHeist(userId);
  if (!entry) return null;
  pendingHeists.delete(String(userId));
  return entry;
}

function restorePendingHeist(userId, targetInfo) {
  grantPendingHeist(userId, targetInfo);
}

function isUserInSession(userId) {
  if (!userId) return false;
  const sid = userToSession.get(String(userId));
  return Boolean(sid && activeSessions.has(sid));
}

function getBusyUserIds() {
  return Array.from(userToSession.keys());
}

function estimateLootForPct(sultanWallet, pct) {
  if (pct <= 0) return 0;
  const base = Math.max(0, Number(sultanWallet || 0));
  return Math.max(MIN_LOOT_COINS, Math.round((base * pct) / 100));
}

function buildLayerState(layerIndex) {
  const cfg = LAYERS_CONFIG[layerIndex] || LAYERS_CONFIG[0];
  const startAngle = Math.floor(Math.random() * 360);
  // วางโซนเป้าหมายห่างจากจุดเริ่มเข็ม 125°–215° เพื่อให้เห็นเข็มวิ่งก่อนเสมอ
  const offsetAhead = 125 + Math.floor(Math.random() * 90);
  const zoneStart = normalizeAngle(startAngle + cfg.direction * offsetAhead);
  return {
    layer: cfg.layer,
    label: cfg.label,
    lootPct: cfg.lootPct,
    speedDegPerSec: cfg.speedDegPerSec,
    zoneWidthDeg: cfg.zoneWidthDeg,
    direction: cfg.direction,
    startAngle,
    zoneStart,
    stoppedAngle: null
  };
}

function serializeSession(session) {
  const now = Date.now();
  let remainingMs = 0;
  if (session.status === 'CRACKING') {
    remainingMs = Math.max(0, session.layerDeadlineMs - now);
  } else if (session.status === 'LAYER_CLEAR') {
    remainingMs = Math.max(0, session.decisionDeadlineMs - now);
  }

  const nextLayerCfg = LAYERS_CONFIG[session.clearedLayers] || null;
  const sultanWallet = Number(session.target.walletBalance || 0);

  return {
    sessionId: session.sessionId,
    status: session.status, // CRACKING | LAYER_CLEAR | FINISHED
    currentLayer: session.activeLayer.layer,
    totalLayers: LAYERS_CONFIG.length,
    clearedLayers: session.clearedLayers,
    lockedPct: session.lockedPct,
    estimatedLockedLoot: estimateLootForPct(sultanWallet, session.lockedPct),
    nextLayerPct: nextLayerCfg ? nextLayerCfg.lootPct : null,
    estimatedNextLoot: nextLayerCfg ? estimateLootForPct(sultanWallet, nextLayerCfg.lootPct) : null,
    failPenaltyCoins: FAIL_PENALTY_COINS,
    layerTimeoutMs: LAYER_TIMEOUT_MS,
    decisionTimeoutMs: DECISION_TIMEOUT_MS,
    serverNowMs: now,
    layerStartedAtMs: session.layerStartedAtMs,
    remainingMs,
    thief: {
      userId: session.thief.userId,
      displayName: session.thief.displayName,
      nickname: session.thief.nickname || '',
      avatar: session.thief.avatar
    },
    target: {
      userId: session.target.userId,
      displayName: session.target.displayName,
      nickname: session.target.nickname || '',
      avatar: session.target.avatar,
      walletBalance: sultanWallet
    },
    activeLayer: { ...session.activeLayer },
    history: session.history.map((h) => ({ ...h })),
    verdict: session.finalVerdict || null
  };
}

function getActiveSessionForUser(userId) {
  if (!userId) return null;
  const sid = userToSession.get(String(userId));
  if (!sid) return null;
  const session = activeSessions.get(sid);
  return session ? serializeSession(session) : null;
}

function clearSessionTimer(session) {
  if (session.timer) {
    clearTimeout(session.timer);
    session.timer = null;
  }
}

function notifyThief(session, eventType = 'SAFE_STATE') {
  liveHub.sendToUser(session.thief.userId, eventType, {
    session: serializeSession(session)
  });
}

async function finishSession(session, reasonCode) {
  if (!session || session.status === 'FINISHED' || session.settling) return;
  session.settling = true;
  clearSessionTimer(session);

  const succeeded = reasonCode === 'JACKPOT_CLEAR' || reasonCode === 'CASH_OUT' || reasonCode === 'AUTO_CASHOUT';
  const verdict = {
    succeeded,
    reasonCode, // JACKPOT_CLEAR | CASH_OUT | AUTO_CASHOUT | ALARM_MISSED | ALARM_TIMEOUT
    clearedLayers: session.clearedLayers,
    finalPct: succeeded ? session.lockedPct : 0,
    amount: 0,
    penalty: succeeded ? 0 : FAIL_PENALTY_COINS,
    thiefId: session.thief.userId,
    thiefName: session.thief.nickname || session.thief.displayName,
    targetId: session.target.userId,
    targetName: session.target.nickname || session.target.displayName,
    settledAt: new Date().toISOString(),
    settlement: null
  };

  if (settlementHandler) {
    try {
      const settled = await settlementHandler(session, verdict);
      if (settled) {
        verdict.amount = Number(settled.amount || 0);
        verdict.penalty = Number(settled.penalty || 0);
        verdict.settlement = settled;
      }
    } catch (err) {
      console.error('[SafeCracker Settlement Error]:', err);
    }
  }

  session.status = 'FINISHED';
  session.finalVerdict = verdict;
  notifyThief(session, 'SAFE_RESULT');

  userToSession.delete(session.thief.userId);
  setTimeout(() => {
    activeSessions.delete(session.sessionId);
  }, 10000);
}

function startLayerTimer(session) {
  clearSessionTimer(session);
  const now = Date.now();
  session.status = 'CRACKING';
  session.layerStartedAtMs = now;
  session.layerDeadlineMs = now + LAYER_TIMEOUT_MS;

  session.timer = setTimeout(() => {
    if (session.status !== 'CRACKING') return;
    session.history.push({
      layer: session.activeLayer.layer,
      passed: false,
      reason: 'TIMEOUT',
      stoppedAngle: null
    });
    finishSession(session, 'ALARM_TIMEOUT');
  }, LAYER_TIMEOUT_MS);
}

function startDecisionTimer(session) {
  clearSessionTimer(session);
  const now = Date.now();
  session.status = 'LAYER_CLEAR';
  session.decisionDeadlineMs = now + DECISION_TIMEOUT_MS;

  session.timer = setTimeout(() => {
    if (session.status !== 'LAYER_CLEAR') return;
    finishSession(session, 'AUTO_CASHOUT');
  }, DECISION_TIMEOUT_MS);
}

function createSession({ thief, target }) {
  if (!thief?.userId || !target?.userId) {
    return { ok: false, error: 'ข้อมูลปฏิบัติการงัดตู้เซฟไม่ครบถ้วนค่ะ' };
  }
  if (thief.userId === target.userId) {
    return { ok: false, error: 'ไม่สามารถงัดตู้เซฟตัวเองได้ค่ะ!' };
  }
  if (isUserInSession(thief.userId)) {
    return { ok: false, error: 'คุณกำลังงัดตู้เซฟอีกใบอยู่ค่ะ' };
  }

  const sessionId = `safe_${crypto.randomBytes(6).toString('hex')}`;
  const session = {
    sessionId,
    status: 'CRACKING',
    clearedLayers: 0,
    lockedPct: 0,
    layerStartedAtMs: 0,
    layerDeadlineMs: 0,
    decisionDeadlineMs: 0,
    settling: false,
    finalVerdict: null,
    timer: null,
    thief: {
      userId: thief.userId,
      displayName: thief.displayName,
      nickname: thief.nickname || '',
      avatar: thief.avatar
    },
    target: {
      userId: target.userId,
      displayName: target.displayName,
      nickname: target.nickname || '',
      avatar: target.avatar,
      walletBalance: Math.max(0, Number(target.walletBalance || 0))
    },
    activeLayer: buildLayerState(0),
    history: []
  };

  activeSessions.set(sessionId, session);
  userToSession.set(session.thief.userId, sessionId);

  startLayerTimer(session);
  notifyThief(session, 'SAFE_STATE');

  return { ok: true, session: serializeSession(session) };
}

async function submitStop(sessionId, userId, { stoppedAngle, elapsedMs } = {}) {
  const session = activeSessions.get(sessionId);
  if (!session) return { ok: false, error: 'ไม่พบตู้เซฟนี้แล้วค่ะ' };
  if (session.thief.userId !== userId) {
    return { ok: false, error: 'คุณไม่ใช่เจ้าของปฏิบัติการนี้ค่ะ' };
  }
  if (session.status !== 'CRACKING') {
    return { ok: true, session: serializeSession(session) };
  }

  const serverElapsed = Math.max(0, Date.now() - session.layerStartedAtMs);
  if (serverElapsed < 120) {
    return { ok: false, error: 'รอให้เข็มเริ่มหมุนก่อนนะคะ!' };
  }

  const layer = session.activeLayer;
  const hasValidClientElapsed =
    typeof elapsedMs === 'number' &&
    Number.isFinite(elapsedMs) &&
    elapsedMs >= 100 &&
    elapsedMs <= LAYER_TIMEOUT_MS + 1000 &&
    Math.abs(elapsedMs - serverElapsed) <= 2200;

  const effectiveElapsed = hasValidClientElapsed ? elapsedMs : serverElapsed;
  const physicsAngle = normalizeAngle(
    layer.startAngle + layer.direction * layer.speedDegPerSec * (effectiveElapsed / 1000)
  );

  // ใช้มุมที่ผู้เล่นหยุดเห็นบนจอหากตรงกับฟิสิกส์ภายใน ±16° เพื่อความแม่นยำไร้ดีเลย์
  const finalAngle =
    typeof stoppedAngle === 'number' &&
    Number.isFinite(stoppedAngle) &&
    angularDiff(stoppedAngle, physicsAngle) <= 16
      ? normalizeAngle(stoppedAngle)
      : physicsAngle;

  layer.stoppedAngle = finalAngle;
  const hit = isAngleInZone(finalAngle, layer.zoneStart, layer.zoneWidthDeg, 3.5);

  session.history.push({
    layer: layer.layer,
    passed: hit,
    reason: hit ? 'HIT' : 'MISSED',
    stoppedAngle: finalAngle
  });

  if (!hit) {
    await finishSession(session, 'ALARM_MISSED');
    return { ok: true, hit: false, session: serializeSession(session) };
  }

  session.clearedLayers = layer.layer;
  session.lockedPct = layer.lootPct;

  // ผ่านครบทั้ง 3 ชั้น -> เซฟแตก! รับ 55% ทันที
  if (session.clearedLayers >= LAYERS_CONFIG.length) {
    await finishSession(session, 'JACKPOT_CLEAR');
    return { ok: true, hit: true, session: serializeSession(session) };
  }

  // ผ่านชั้น 1 หรือ 2 -> พักให้เลือกว่าจะหอบเงินหนีหรือเสี่ยงงัดชั้นถัดไป
  startDecisionTimer(session);
  notifyThief(session, 'SAFE_STATE');
  return { ok: true, hit: true, session: serializeSession(session) };
}

function advanceNextLayer(sessionId, userId) {
  const session = activeSessions.get(sessionId);
  if (!session) return { ok: false, error: 'ไม่พบตู้เซฟนี้แล้วค่ะ' };
  if (session.thief.userId !== userId) {
    return { ok: false, error: 'คุณไม่ใช่เจ้าของปฏิบัติการนี้ค่ะ' };
  }
  if (session.status !== 'LAYER_CLEAR') {
    return { ok: true, session: serializeSession(session) };
  }
  if (session.clearedLayers >= LAYERS_CONFIG.length) {
    return { ok: false, error: 'งัดครบทั้ง 3 ชั้นแล้วค่ะ' };
  }

  session.activeLayer = buildLayerState(session.clearedLayers);
  startLayerTimer(session);
  notifyThief(session, 'SAFE_STATE');

  return { ok: true, session: serializeSession(session) };
}

async function cashOut(sessionId, userId) {
  const session = activeSessions.get(sessionId);
  if (!session) return { ok: false, error: 'ไม่พบตู้เซฟนี้แล้วค่ะ' };
  if (session.thief.userId !== userId) {
    return { ok: false, error: 'คุณไม่ใช่เจ้าของปฏิบัติการนี้ค่ะ' };
  }
  if (session.status !== 'LAYER_CLEAR' || session.clearedLayers <= 0) {
    return { ok: false, error: 'ต้องงัดผ่านอย่างน้อย 1 ชั้นก่อนจึงจะหอบเงินหนีได้ค่ะ' };
  }

  await finishSession(session, 'CASH_OUT');
  return { ok: true, session: serializeSession(session) };
}

module.exports = {
  LAYERS_CONFIG,
  FAIL_PENALTY_COINS,
  MIN_LOOT_COINS,
  LAYER_TIMEOUT_MS,
  DECISION_TIMEOUT_MS,
  setSettlementHandler,
  grantPendingHeist,
  getPendingHeist,
  consumePendingHeist,
  restorePendingHeist,
  isUserInSession,
  getBusyUserIds,
  getActiveSessionForUser,
  createSession,
  submitStop,
  advanceNextLayer,
  cashOut
};