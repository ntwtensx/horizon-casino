// server/utils/rpsEngine.js
// ✊✌️✋ เครื่องยนต์เป่ายิ้งฉุบเดิมพันคาเฟ่ (Best of 3 • เสมอคูณ +25% • Countdown 3-2-1 ทุกรอบ • Lightning Clash Timing)

const crypto = require('crypto');
const liveHub = require('./liveHub');

const VALID_CHOICES = ['ROCK', 'SCISSORS', 'PAPER'];
const BASE_STAKE_PCT = 25;       // ฐานเดิมพันเริ่มต้น 25% ของทรัพย์สินรวมผู้แพ้
const TIE_MULT_STEP = 0.25;      // เสมอแต่ละครั้งเพิ่มตัวคูณ +0.25 (×1.25, ×1.50, ...)
const MAX_STAKE_PCT = 75;        // เพดานสูงสุด 75% ของทรัพย์สินรวม
const MIN_STAKE_COINS = 150;     // ขั้นต่ำกรณีผู้แพ้มีเงินน้อยหรือติดหนี้

const WINS_NEEDED = 2;           // ชนะ 2 ใน 3 ยก
const COUNTDOWN_DURATION_MS = 2100; // นับถอยหลัง 3 - 2 - 1 ก่อนเลือกทุกรอบ (700ms/เลข)
const PICK_DURATION_MS = 10000;  // เวลาเลือกต่อยก 10 วินาที
const REVEAL_DURATION_MS = 3400; // เวลาโชว์ยิงลำแสงปะทะและระเบิดแสง 3.4 วินาที
const PENDING_TICKET_TTL_MS = 5 * 60 * 1000;

const activeMatches = new Map();  // matchId -> match
const userToMatch = new Map();    // userId -> matchId
const pendingTickets = new Map(); // userId -> expiresAtMs
let settlementHandler = null;

function setSettlementHandler(fn) {
  settlementHandler = typeof fn === 'function' ? fn : null;
}

// 🎟️ ออกสิทธิ์ชั่วคราวให้ผู้เล่นที่เพิ่งปั่นเจอสล็อต ค้อน-กรรไกร-กระดาษ
function grantPendingTicket(userId) {
  if (!userId) return;
  pendingTickets.set(String(userId), Date.now() + PENDING_TICKET_TTL_MS);
}

function consumePendingTicket(userId) {
  if (!userId) return false;
  const key = String(userId);
  const exp = pendingTickets.get(key) || 0;
  pendingTickets.delete(key);
  return exp > Date.now();
}

function restorePendingTicket(userId) {
  if (!userId) return;
  pendingTickets.set(String(userId), Date.now() + PENDING_TICKET_TTL_MS);
}

function isUserInMatch(userId) {
  if (!userId) return false;
  const matchId = userToMatch.get(String(userId));
  return Boolean(matchId && activeMatches.has(matchId));
}

function getBusyUserIds() {
  return Array.from(userToMatch.keys());
}

function computeStakeStats(ties = 0) {
  const safeTies = Math.max(0, Math.floor(Number(ties || 0)));
  const multiplier = Number((1 + safeTies * TIE_MULT_STEP).toFixed(2));
  const stakePct = Math.min(MAX_STAKE_PCT, Math.round(BASE_STAKE_PCT * multiplier));
  return { multiplier, stakePct };
}

function judgeRound(c1, c2) {
  if (c1 === c2) return 'TIE';
  if (
    (c1 === 'ROCK' && c2 === 'SCISSORS') ||
    (c1 === 'SCISSORS' && c2 === 'PAPER') ||
    (c1 === 'PAPER' && c2 === 'ROCK')
  ) {
    return 'CHALLENGER';
  }
  return 'OPPONENT';
}

function pickRandomChoice() {
  return VALID_CHOICES[Math.floor(Math.random() * VALID_CHOICES.length)];
}

// 🤖 AI น้องคอร์นจ๊อบ: อ่านทาง 2 ตาล่าสุดของฝั่งตรงข้าม
function pickAdaptiveBotChoice(humanHistory = []) {
  const counterOf = { ROCK: 'PAPER', PAPER: 'SCISSORS', SCISSORS: 'ROCK' };
  if (humanHistory.length >= 1 && Math.random() < 0.45) {
    const last = humanHistory[humanHistory.length - 1];
    return counterOf[last] || pickRandomChoice();
  }
  return pickRandomChoice();
}

// 🔒 ซ่อนตัวเลือกของอีกฝั่งระหว่าง status === 'PICKING' และ 'COUNTDOWN'
function serializeMatchForViewer(match, viewerId = '') {
  const now = Date.now();
  const { multiplier, stakePct } = computeStakeStats(match.ties);
  const revealHands = match.status === 'REVEALING' || match.status === 'FINISHED';

  let remainingMs = 0;
  if (match.status === 'COUNTDOWN') {
    remainingMs = Math.max(0, match.countdownEndMs - now);
  } else if (match.status === 'PICKING') {
    remainingMs = Math.max(0, match.pickDeadlineMs - now);
  } else if (match.status === 'REVEALING') {
    remainingMs = Math.max(0, match.revealEndMs - now);
  }

  const formatSide = (side) => ({
    userId: side.userId,
    displayName: side.displayName,
    nickname: side.nickname || '',
    avatar: side.avatar,
    isBot: Boolean(side.isBot),
    score: side.score,
    picked: Boolean(side.currentChoice),
    choice: revealHands || side.userId === viewerId ? side.currentChoice : null
  });

  return {
    matchId: match.matchId,
    status: match.status, // COUNTDOWN | PICKING | REVEALING | FINISHED
    round: match.round,
    ties: match.ties,
    winsNeeded: WINS_NEEDED,
    multiplier,
    stakePct,
    minStakeCoins: MIN_STAKE_COINS,
    countdownDurationMs: COUNTDOWN_DURATION_MS,
    pickDurationMs: PICK_DURATION_MS,
    revealDurationMs: REVEAL_DURATION_MS,
    serverNowMs: now,
    remainingMs,
    lastRoundOutcome: match.lastRoundOutcome || null, // CHALLENGER | OPPONENT | TIE
    challenger: formatSide(match.challenger),
    opponent: formatSide(match.opponent),
    verdict: match.finalVerdict || null
  };
}

function getActiveMatchForUser(userId) {
  if (!userId) return null;
  const matchId = userToMatch.get(String(userId));
  if (!matchId) return null;
  const match = activeMatches.get(matchId);
  return match ? serializeMatchForViewer(match, String(userId)) : null;
}

function notifyParticipants(match, eventType = 'RPS_STATE') {
  liveHub.sendToUser(match.challenger.userId, eventType, {
    match: serializeMatchForViewer(match, match.challenger.userId)
  });
  if (!match.opponent.isBot) {
    liveHub.sendToUser(match.opponent.userId, eventType, {
      match: serializeMatchForViewer(match, match.opponent.userId)
    });
  }
}

function clearMatchTimers(match) {
  if (match.countdownTimer) {
    clearTimeout(match.countdownTimer);
    match.countdownTimer = null;
  }
  if (match.pickTimer) {
    clearTimeout(match.pickTimer);
    match.pickTimer = null;
  }
  if (match.botPickTimer) {
    clearTimeout(match.botPickTimer);
    match.botPickTimer = null;
  }
  if (match.revealTimer) {
    clearTimeout(match.revealTimer);
    match.revealTimer = null;
  }
}

async function finishMatch(match, winnerRole) {
  if (!match || match.status === 'FINISHED' || match.settling) return;
  match.settling = true;
  clearMatchTimers(match);

  const { multiplier, stakePct } = computeStakeStats(match.ties);
  const winner = winnerRole === 'CHALLENGER' ? match.challenger : match.opponent;
  const loser = winnerRole === 'CHALLENGER' ? match.opponent : match.challenger;

  const verdict = {
    winnerRole,
    winnerId: winner.userId,
    winnerName: winner.nickname || winner.displayName,
    loserId: loser.userId,
    loserName: loser.nickname || loser.displayName,
    challengerScore: match.challenger.score,
    opponentScore: match.opponent.score,
    ties: match.ties,
    multiplier,
    stakePct,
    amount: 0,
    settledAt: new Date().toISOString(),
    settlement: null
  };

  if (settlementHandler) {
    try {
      const settled = await settlementHandler(match, verdict);
      if (settled) {
        verdict.amount = Number(settled.amount || 0);
        verdict.settlement = settled;
      }
    } catch (err) {
      console.error('[RPS Settlement Error]:', err);
    }
  }

  match.status = 'FINISHED';
  match.finalVerdict = verdict;
  notifyParticipants(match, 'RPS_RESULT');

  userToMatch.delete(match.challenger.userId);
  userToMatch.delete(match.opponent.userId);

  setTimeout(() => {
    activeMatches.delete(match.matchId);
  }, 10000);
}

function resolveCurrentRound(match) {
  if (match.status !== 'PICKING') return;
  clearMatchTimers(match);

  // หากหมดเวลาแล้วยังไม่เลือก ให้สุ่มให้ทันที
  if (!match.challenger.currentChoice) match.challenger.currentChoice = pickRandomChoice();
  if (!match.opponent.currentChoice) match.opponent.currentChoice = pickRandomChoice();

  match.humanHistory.push(match.challenger.currentChoice);

  const outcome = judgeRound(match.challenger.currentChoice, match.opponent.currentChoice);
  match.lastRoundOutcome = outcome;

  if (outcome === 'CHALLENGER') {
    match.challenger.score += 1;
  } else if (outcome === 'OPPONENT') {
    match.opponent.score += 1;
  } else {
    match.ties += 1; // เสมอ -> เดิมพันพุ่ง +25%!
  }

  const now = Date.now();
  match.status = 'REVEALING';
  match.revealEndMs = now + REVEAL_DURATION_MS;
  notifyParticipants(match, 'RPS_STATE');

  match.revealTimer = setTimeout(() => {
    if (match.challenger.score >= WINS_NEEDED) {
      finishMatch(match, 'CHALLENGER');
    } else if (match.opponent.score >= WINS_NEEDED) {
      finishMatch(match, 'OPPONENT');
    } else {
      match.round += 1;
      startRoundCountdown(match);
    }
  }, REVEAL_DURATION_MS);
}

function startPickingRound(match) {
  clearMatchTimers(match);

  const now = Date.now();
  match.status = 'PICKING';
  match.pickDeadlineMs = now + PICK_DURATION_MS;
  match.challenger.currentChoice = null;
  match.opponent.currentChoice = null;

  notifyParticipants(match, 'RPS_STATE');

  // นับเวลา 10 วิต่อยก
  match.pickTimer = setTimeout(() => {
    resolveCurrentRound(match);
  }, PICK_DURATION_MS);

  // ถ้ายกนี้สู้กับน้องคอร์นจ๊อบ ให้น้องสุ่มเลือกภายใน 0.9 - 1.9 วินาที (เพื่อให้เห็นประกายชาร์จสายฟ้าชัดเจน)
  if (match.opponent.isBot) {
    const botDelay = 900 + Math.floor(Math.random() * 1000);
    match.botPickTimer = setTimeout(() => {
      if (match.status !== 'PICKING' || match.opponent.currentChoice) return;
      match.opponent.currentChoice = pickAdaptiveBotChoice(match.humanHistory);
      if (match.challenger.currentChoice) {
        resolveCurrentRound(match);
      } else {
        notifyParticipants(match, 'RPS_STATE');
      }
    }, botDelay);
  }
}

// ⚡ นับถอยหลัง 3 - 2 - 1 ก่อนเปิดให้เลือกทุกรอบ
function startRoundCountdown(match) {
  clearMatchTimers(match);

  const now = Date.now();
  match.status = 'COUNTDOWN';
  match.countdownEndMs = now + COUNTDOWN_DURATION_MS;
  match.challenger.currentChoice = null;
  match.opponent.currentChoice = null;

  notifyParticipants(match, 'RPS_STATE');

  match.countdownTimer = setTimeout(() => {
    startPickingRound(match);
  }, COUNTDOWN_DURATION_MS);
}

function createMatch({ challenger, opponent }) {
  if (!challenger?.userId || !opponent?.userId) {
    return { ok: false, error: 'ข้อมูลคู่กรณีไม่ครบถ้วนค่ะ' };
  }
  if (challenger.userId === opponent.userId) {
    return { ok: false, error: 'ไม่สามารถเป่ายิ้งฉุบกับตัวเองได้ค่ะ!' };
  }
  if (isUserInMatch(challenger.userId)) {
    return { ok: false, error: 'คุณกำลังติดโต๊ะเป่ายิ้งฉุบอยู่อีกห้องค่ะ' };
  }
  if (isUserInMatch(opponent.userId)) {
    return { ok: false, error: 'เป้าหมายกำลังดวลเป่ายิ้งฉุบอยู่ กรุณารอสักครู่ค่ะ' };
  }

  const matchId = `rps_${crypto.randomBytes(6).toString('hex')}`;
  const match = {
    matchId,
    status: 'COUNTDOWN',
    round: 1,
    ties: 0,
    countdownEndMs: 0,
    pickDeadlineMs: 0,
    revealEndMs: 0,
    lastRoundOutcome: null,
    humanHistory: [],
    settling: false,
    finalVerdict: null,
    countdownTimer: null,
    pickTimer: null,
    botPickTimer: null,
    revealTimer: null,
    challenger: {
      userId: challenger.userId,
      displayName: challenger.displayName,
      nickname: challenger.nickname || '',
      avatar: challenger.avatar,
      isBot: false,
      score: 0,
      currentChoice: null
    },
    opponent: {
      userId: opponent.userId,
      displayName: opponent.displayName,
      nickname: opponent.nickname || '',
      avatar: opponent.avatar,
      isBot: Boolean(opponent.isBot),
      score: 0,
      currentChoice: null
    }
  };

  activeMatches.set(matchId, match);
  userToMatch.set(match.challenger.userId, matchId);
  userToMatch.set(match.opponent.userId, matchId);

  startRoundCountdown(match);

  return { ok: true, match: serializeMatchForViewer(match, challenger.userId) };
}

function submitPick(matchId, userId, rawChoice) {
  const match = activeMatches.get(matchId);
  if (!match) return { ok: false, error: 'ไม่พบโต๊ะเป่ายิ้งฉุบนี้แล้วค่ะ' };
  if (match.status !== 'PICKING') {
    return { ok: true, match: serializeMatchForViewer(match, userId) };
  }

  const choice = String(rawChoice || '').toUpperCase().trim();
  if (!VALID_CHOICES.includes(choice)) {
    return { ok: false, error: 'กรุณาเลือก ค้อน กรรไกร หรือ กระดาษ ค่ะ' };
  }

  const isChallenger = match.challenger.userId === userId;
  const isOpponent = match.opponent.userId === userId;
  if (!isChallenger && !isOpponent) {
    return { ok: false, error: 'คุณไม่ได้เป็นคู่กรณีในโต๊ะนี้ค่ะ' };
  }

  const side = isChallenger ? match.challenger : match.opponent;
  if (!side.currentChoice) {
    side.currentChoice = choice;
  }

  if (match.challenger.currentChoice && match.opponent.currentChoice) {
    resolveCurrentRound(match);
  } else {
    notifyParticipants(match, 'RPS_STATE');
  }

  return { ok: true, match: serializeMatchForViewer(match, userId) };
}

module.exports = {
  BASE_STAKE_PCT,
  MAX_STAKE_PCT,
  MIN_STAKE_COINS,
  COUNTDOWN_DURATION_MS,
  PICK_DURATION_MS,
  REVEAL_DURATION_MS,
  setSettlementHandler,
  grantPendingTicket,
  consumePendingTicket,
  restorePendingTicket,
  isUserInMatch,
  getBusyUserIds,
  getActiveMatchForUser,
  computeStakeStats,
  createMatch,
  submitPick
};