// server/utils/courtEngine.js
// ⚖️ เครื่องยนต์ศาลคาเฟ่เรียลไทม์ (Courtroom Duel Engine + Brutal CronJob Boss AI)

const crypto = require('crypto');
const liveHub = require('./liveHub');

const MAX_SUMMONS_CARDS = 3;
const DAMAGE_BASE = 100;
const DAMAGE_MIN = 150;
const DAMAGE_MAX = 3500;
const MULT_PER_CLICK = 0.03;
const PUSH_PER_CLICK = 3.0; // แถบ 0..100 (เริ่ม 50 • โจทก์ดันขึ้น 100 • จำเลยดันลง 0)
const SUDDEN_DEATH_WINDOW_MS = 5000;
const SUDDEN_DEATH_PUSH_MULT = 2.0;

const READY_TIMEOUT_MS = 25000;
const COUNTDOWN_MS = 3000;
const BATTLE_DURATION_MS = 20000;
const BATTLE_TICK_MS = 100;

const MAX_CPS_HUMAN = 14;
const AFK_DEFENDANT_FINE = 250;

const BOT_BURST_TAUNTS = [
  '⚡ น้องคอร์นจ๊อบเปิดโหมด OVERCLOCK 200%!',
  '🔨 คัดค้าน!! ยื่นหลักฐานสแปมศาลรัวๆ!',
  '🤖 ซีพียูร้อนจี๋! เร่งความเร็วนิ้วอัตโนมัติ!',
  '🔥 อย่าหวังว่าจะเอาเงินบอทไปง่ายๆ นะคะ!'
];

const activeMatches = new Map(); // matchId -> match
const userToMatch = new Map();   // userId -> matchId
let settlementHandler = null;

function setSettlementHandler(fn) {
  settlementHandler = typeof fn === 'function' ? fn : null;
}

function computeDamageStats(totalClicks) {
  const clicks = Math.max(0, Math.floor(Number(totalClicks || 0)));
  const multiplier = Number((1 + clicks * MULT_PER_CLICK).toFixed(2));
  const raw = Math.round((DAMAGE_BASE * multiplier + clicks * 8) / 2);
  const damage = Math.max(DAMAGE_MIN, Math.min(DAMAGE_MAX, raw));
  return { multiplier, damage };
}

function isUserInMatch(userId) {
  if (!userId) return false;
  const matchId = userToMatch.get(String(userId));
  return Boolean(matchId && activeMatches.has(matchId));
}

function getBusyUserIds() {
  return Array.from(userToMatch.keys());
}

function getActiveMatchForUser(userId) {
  if (!userId) return null;
  const matchId = userToMatch.get(String(userId));
  if (!matchId) return null;
  const match = activeMatches.get(matchId);
  return match ? serializeMatch(match) : null;
}

function serializeSide(side) {
  return {
    userId: side.userId,
    displayName: side.displayName,
    nickname: side.nickname || '',
    avatar: side.avatar,
    isBot: Boolean(side.isBot),
    ready: Boolean(side.ready),
    clicks: side.clicks
  };
}

function serializeMatch(match) {
  const now = Date.now();
  const totalClicks = match.plaintiff.clicks + match.defendant.clicks;
  const { multiplier, damage } = computeDamageStats(totalClicks);

  let remainingMs = 0;
  if (match.status === 'READY_WAIT') {
    remainingMs = Math.max(0, match.readyDeadlineMs - now);
  } else if (match.status === 'COUNTDOWN') {
    remainingMs = Math.max(0, match.battleStartMs - now);
  } else if (match.status === 'FIGHTING') {
    remainingMs = Math.max(0, match.battleEndMs - now);
  }

  return {
    matchId: match.matchId,
    status: match.status, // READY_WAIT | COUNTDOWN | FIGHTING | FINISHED
    serverNowMs: now,
    remainingMs,
    suddenDeath: match.status === 'FIGHTING' && remainingMs <= SUDDEN_DEATH_WINDOW_MS,
    bar: Number(match.bar.toFixed(2)), // 50 = กลาง, 100 = โจทก์ชนะน็อก, 0 = จำเลยชนะน็อก
    totalClicks,
    multiplier,
    currentDamage: match.finalVerdict ? match.finalVerdict.amount : damage,
    damageCap: DAMAGE_MAX,
    plaintiff: serializeSide(match.plaintiff),
    defendant: serializeSide(match.defendant),
    botSkillBanner: match.botSkillBanner || '',
    verdict: match.finalVerdict || null
  };
}

function notifyParticipants(match, eventType = 'COURT_STATE') {
  const targets = [match.plaintiff.userId];
  if (!match.defendant.isBot) targets.push(match.defendant.userId);
  liveHub.sendToUsers(targets, eventType, { match: serializeMatch(match) });
}

function clearMatchTimers(match) {
  if (match.readyTimer) {
    clearTimeout(match.readyTimer);
    match.readyTimer = null;
  }
  if (match.botReadyTimer) {
    clearTimeout(match.botReadyTimer);
    match.botReadyTimer = null;
  }
  if (match.countdownTimer) {
    clearTimeout(match.countdownTimer);
    match.countdownTimer = null;
  }
  if (match.battleInterval) {
    clearInterval(match.battleInterval);
    match.battleInterval = null;
  }
}

async function finishMatch(match, { winnerRole, reasonCode, forcedAmount = null }) {
  if (!match || match.status === 'FINISHED' || match.settling) return;
  match.settling = true;
  clearMatchTimers(match);

  const totalClicks = match.plaintiff.clicks + match.defendant.clicks;
  const { multiplier, damage } = computeDamageStats(totalClicks);

  let amount = forcedAmount !== null ? Math.max(0, Math.round(forcedAmount)) : damage;
  if (winnerRole === 'DRAW') amount = 0;

  const winner =
    winnerRole === 'PLAINTIFF'
      ? match.plaintiff
      : winnerRole === 'DEFENDANT'
        ? match.defendant
        : null;
  const loser =
    winnerRole === 'PLAINTIFF'
      ? match.defendant
      : winnerRole === 'DEFENDANT'
        ? match.plaintiff
        : null;

  const verdict = {
    winnerRole, // PLAINTIFF | DEFENDANT | DRAW
    winnerId: winner?.userId || null,
    winnerName: winner ? winner.nickname || winner.displayName : '',
    loserId: loser?.userId || null,
    loserName: loser ? loser.nickname || loser.displayName : '',
    reasonCode, // KO | TIMEOUT | DRAW | DEFENDANT_AFK | PLAINTIFF_AFK
    amount,
    totalClicks,
    multiplier,
    settledAt: new Date().toISOString(),
    settlement: null
  };

  if (settlementHandler) {
    try {
      verdict.settlement = await settlementHandler(match, verdict);
    } catch (err) {
      console.error('[Court Settlement Error]:', err);
    }
  }

  match.status = 'FINISHED';
  match.finalVerdict = verdict;
  match.botSkillBanner = '';

  notifyParticipants(match, 'COURT_RESULT');

  // ปลดล็อกทั้ง 2 ฝั่งให้ออกจากสถานะติดคดีทันทีหลังประกาศผล
  userToMatch.delete(match.plaintiff.userId);
  userToMatch.delete(match.defendant.userId);

  setTimeout(() => {
    activeMatches.delete(match.matchId);
  }, 10000);
}

function startCountdown(match) {
  if (match.status !== 'READY_WAIT') return;
  clearMatchTimers(match);

  const now = Date.now();
  match.status = 'COUNTDOWN';
  match.battleStartMs = now + COUNTDOWN_MS;
  match.battleEndMs = match.battleStartMs + BATTLE_DURATION_MS;

  notifyParticipants(match, 'COURT_STATE');

  match.countdownTimer = setTimeout(() => {
    startFighting(match);
  }, COUNTDOWN_MS);
}

function runBrutalBotTick(match, now, remainingMs) {
  const bot = match.defendant;
  if (!bot.isBot) return;

  const isSuddenDeath = remainingMs <= SUDDEN_DEATH_WINDOW_MS;

  // เปิดสกิลบูสต์ทุก ~3.2 วินาที (แสดงแถบแจ้งเตือนให้ผู้เล่นใจสั่น)
  if (now >= match.botNextBurstAtMs) {
    match.botBurstUntilMs = now + 700;
    match.botNextBurstAtMs = now + 3000 + Math.floor(Math.random() * 900);
    match.botSkillBanner = BOT_BURST_TAUNTS[Math.floor(Math.random() * BOT_BURST_TAUNTS.length)];
  }
  const inBurst = now <= match.botBurstUntilMs;
  if (!inBurst && match.botSkillBanner) {
    match.botSkillBanner = '';
  }

  // ความเร็วพื้นฐานโหมดบอสโหด (~10.5 - 11.8 คลิก/วินาที)
  let cps = 10.6 + Math.random() * 1.2;

  // Rubber-band Overclock: ยิ่งโจทก์ดันนำ บอทยิ่งโกรธและเร่งสปีดไล่บี้
  if (match.bar > 54) cps += 1.45;
  if (match.bar > 72) cps += 0.85;
  if (inBurst) cps += 1.15;
  if (isSuddenDeath) cps += 0.65;

  // ถ้าบอทนำขาดมากๆ ผ่อนลงเสี้ยววินาทีให้ผู้เล่นมีลุ้นพลิกเกมบ้าง แต่ยังโหดอยู่
  if (match.bar < 20 && !isSuddenDeath) cps -= 0.7;

  // คุมเพดานไม่ให้เกินขีดจำกัดมนุษย์ (13.7 cps < 14 cps) เพื่อยังคงชนะได้ด้วยฝีมือรัวมือจริง
  const clampedCps = Math.max(9.5, Math.min(13.7, cps));
  match.botClickCarry += (clampedCps * BATTLE_TICK_MS) / 1000;

  const botClicksThisTick = Math.floor(match.botClickCarry);
  if (botClicksThisTick > 0) {
    match.botClickCarry -= botClicksThisTick;
    bot.clicks += botClicksThisTick;
    const pushFactor = isSuddenDeath ? PUSH_PER_CLICK * SUDDEN_DEATH_PUSH_MULT : PUSH_PER_CLICK;
    match.bar = Math.max(0, match.bar - botClicksThisTick * pushFactor);
  }
}

function startFighting(match) {
  if (match.status !== 'COUNTDOWN') return;
  const now = Date.now();
  match.status = 'FIGHTING';
  match.battleStartMs = now;
  match.battleEndMs = now + BATTLE_DURATION_MS;
  match.botClickCarry = 0;
  match.botNextBurstAtMs = now + 2200;
  match.botBurstUntilMs = 0;

  notifyParticipants(match, 'COURT_STATE');

  match.battleInterval = setInterval(() => {
    if (match.status !== 'FIGHTING') return;
    const tickNow = Date.now();
    const remainingMs = Math.max(0, match.battleEndMs - tickNow);

    if (match.defendant.isBot) {
      runBrutalBotTick(match, tickNow, remainingMs);
    }

    // เช็กน็อกเอาต์
    if (match.bar >= 100) {
      match.bar = 100;
      finishMatch(match, { winnerRole: 'PLAINTIFF', reasonCode: 'KO' });
      return;
    }
    if (match.bar <= 0) {
      match.bar = 0;
      finishMatch(match, { winnerRole: 'DEFENDANT', reasonCode: 'KO' });
      return;
    }

    // เช็กหมดเวลา 20 วินาที
    if (remainingMs <= 0) {
      if (match.bar > 50.01) {
        finishMatch(match, { winnerRole: 'PLAINTIFF', reasonCode: 'TIMEOUT' });
      } else if (match.bar < 49.99) {
        finishMatch(match, { winnerRole: 'DEFENDANT', reasonCode: 'TIMEOUT' });
      } else {
        finishMatch(match, { winnerRole: 'DRAW', reasonCode: 'DRAW', forcedAmount: 0 });
      }
      return;
    }

    notifyParticipants(match, 'COURT_STATE');
  }, BATTLE_TICK_MS);
}

function createMatch({ plaintiff, defendant }) {
  if (!plaintiff?.userId || !defendant?.userId) {
    return { ok: false, error: 'ข้อมูลคู่กรณีไม่ครบถ้วนค่ะ' };
  }
  if (plaintiff.userId === defendant.userId) {
    return { ok: false, error: 'ไม่สามารถยื่นฟ้องตัวเองได้ค่ะ!' };
  }
  if (isUserInMatch(plaintiff.userId)) {
    return { ok: false, error: 'คุณกำลังติดคดีอยู่ในศาลอีกห้องค่ะ' };
  }
  if (isUserInMatch(defendant.userId)) {
    return { ok: false, error: 'เป้าหมายกำลังติดคดีอยู่ในศาลอื่น กรุณารอสักครู่นะคะ' };
  }

  const now = Date.now();
  const matchId = `court_${crypto.randomBytes(6).toString('hex')}`;

  const match = {
    matchId,
    status: 'READY_WAIT',
    createdAtMs: now,
    readyDeadlineMs: now + READY_TIMEOUT_MS,
    battleStartMs: 0,
    battleEndMs: 0,
    bar: 50,
    botClickCarry: 0,
    botNextBurstAtMs: 0,
    botBurstUntilMs: 0,
    botSkillBanner: '',
    settling: false,
    finalVerdict: null,
    readyTimer: null,
    botReadyTimer: null,
    countdownTimer: null,
    battleInterval: null,
    plaintiff: {
      userId: plaintiff.userId,
      displayName: plaintiff.displayName,
      nickname: plaintiff.nickname || '',
      avatar: plaintiff.avatar,
      isBot: false,
      ready: false,
      clicks: 0,
      clickTimestamps: []
    },
    defendant: {
      userId: defendant.userId,
      displayName: defendant.displayName,
      nickname: defendant.nickname || '',
      avatar: defendant.avatar,
      isBot: Boolean(defendant.isBot),
      ready: false,
      clicks: 0,
      clickTimestamps: []
    }
  };

  activeMatches.set(matchId, match);
  userToMatch.set(match.plaintiff.userId, matchId);
  userToMatch.set(match.defendant.userId, matchId);

  // นาฬิกาจับเวลา AFK 25 วินาทีในขั้นกดพร้อม
  match.readyTimer = setTimeout(() => {
    if (match.status !== 'READY_WAIT') return;
    if (match.plaintiff.ready && !match.defendant.ready) {
      finishMatch(match, {
        winnerRole: 'PLAINTIFF',
        reasonCode: 'DEFENDANT_AFK',
        forcedAmount: AFK_DEFENDANT_FINE
      });
    } else if (!match.plaintiff.ready && match.defendant.ready) {
      finishMatch(match, {
        winnerRole: 'DRAW',
        reasonCode: 'PLAINTIFF_AFK',
        forcedAmount: 0
      });
    } else {
      finishMatch(match, {
        winnerRole: 'DRAW',
        reasonCode: 'PLAINTIFF_AFK',
        forcedAmount: 0
      });
    }
  }, READY_TIMEOUT_MS);

  // ถ้ายื่นฟ้องน้องคอร์นจ๊อบ น้องจะกดพร้อมรับคำท้าเองภายใน 1.2 วินาที
  if (match.defendant.isBot) {
    match.botReadyTimer = setTimeout(() => {
      if (match.status !== 'READY_WAIT') return;
      match.defendant.ready = true;
      match.botSkillBanner = '🤖 น้องคอร์นจ๊อบรับหมายศาลแล้ว! พร้อมขยี้โจทก์ค่ะ!';
      if (match.plaintiff.ready) {
        startCountdown(match);
      } else {
        notifyParticipants(match, 'COURT_STATE');
      }
    }, 1200);
  }

  notifyParticipants(match, 'COURT_STATE');

  return { ok: true, match: serializeMatch(match) };
}

function markReady(matchId, userId) {
  const match = activeMatches.get(matchId);
  if (!match) return { ok: false, error: 'ไม่พบห้องพิจารณาคดีนี้แล้วค่ะ' };
  if (match.status !== 'READY_WAIT') {
    return { ok: true, match: serializeMatch(match) };
  }

  if (match.plaintiff.userId === userId) {
    match.plaintiff.ready = true;
  } else if (match.defendant.userId === userId) {
    match.defendant.ready = true;
  } else {
    return { ok: false, error: 'คุณไม่ได้เป็นคู่กรณีในคดีนี้ค่ะ' };
  }

  if (match.plaintiff.ready && match.defendant.ready) {
    startCountdown(match);
  } else {
    notifyParticipants(match, 'COURT_STATE');
  }

  return { ok: true, match: serializeMatch(match) };
}

function submitTaps(matchId, userId, rawTaps = 1) {
  const match = activeMatches.get(matchId);
  if (!match) return { ok: false, error: 'คดีนี้จบลงแล้วค่ะ' };
  if (match.status !== 'FIGHTING') {
    return { ok: true, accepted: 0, match: serializeMatch(match) };
  }

  const isPlaintiff = match.plaintiff.userId === userId;
  const isDefendant = match.defendant.userId === userId;
  if (!isPlaintiff && !isDefendant) {
    return { ok: false, error: 'คุณไม่ได้เป็นคู่กรณีในคดีนี้ค่ะ' };
  }

  const side = isPlaintiff ? match.plaintiff : match.defendant;
  const now = Date.now();
  const cutoff = now - 1000;
  while (side.clickTimestamps.length > 0 && side.clickTimestamps[0] < cutoff) {
    side.clickTimestamps.shift();
  }

  // กัน Autoclicker: จำกัดไม่เกิน 14 คลิกต่อวินาทีแบบหน้าต่างเลื่อน
  const requested = Math.max(0, Math.min(8, Math.floor(Number(rawTaps || 0))));
  const allowance = Math.max(0, MAX_CPS_HUMAN - side.clickTimestamps.length);
  const accepted = Math.min(requested, allowance);

  if (accepted > 0) {
    for (let i = 0; i < accepted; i += 1) {
      side.clickTimestamps.push(now);
    }
    side.clicks += accepted;

    const remainingMs = Math.max(0, match.battleEndMs - now);
    const pushFactor =
      remainingMs <= SUDDEN_DEATH_WINDOW_MS ? PUSH_PER_CLICK * SUDDEN_DEATH_PUSH_MULT : PUSH_PER_CLICK;
    const deltaBar = accepted * pushFactor;

    match.bar = isPlaintiff
      ? Math.min(100, match.bar + deltaBar)
      : Math.max(0, match.bar - deltaBar);

    if (match.bar >= 100) {
      finishMatch(match, { winnerRole: 'PLAINTIFF', reasonCode: 'KO' });
      return { ok: true, accepted, match: serializeMatch(match) };
    }
    if (match.bar <= 0) {
      finishMatch(match, { winnerRole: 'DEFENDANT', reasonCode: 'KO' });
      return { ok: true, accepted, match: serializeMatch(match) };
    }
  }

  return { ok: true, accepted, match: serializeMatch(match) };
}

module.exports = {
  MAX_SUMMONS_CARDS,
  DAMAGE_MIN,
  DAMAGE_MAX,
  AFK_DEFENDANT_FINE,
  setSettlementHandler,
  computeDamageStats,
  isUserInMatch,
  getBusyUserIds,
  getActiveMatchForUser,
  createMatch,
  markReady,
  submitTaps
};