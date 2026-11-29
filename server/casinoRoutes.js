const crypto = require('crypto');
const express = require('express');
const { User, CasinoState } = require('./models');
const {
  DEFAULT_LANDMARKS_META,
  getMasterStampCatalog,
  getWindowLandmarksStatus,
  formatFriendTitle,
  calculateSlotOutcome
} = require('./eventEngine');
const {
  DEPOSIT_FEE_RATE,
  MAX_STATEMENT_ITEMS,
  clampCoins,
  clampBank,
  calculateSpinFee,
  buildTransaction,
  applyBalanceDelta,
  calculateDeposit,
  calculateWithdraw
} = require('./utils/economy');
const liveHub = require('./utils/liveHub');
const courtEngine = require('./utils/courtEngine');
const rpsEngine = require('./utils/rpsEngine');
const safeCrackerEngine = require('./utils/safeCrackerEngine');

const router = express.Router();

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

// 🤖 ข้อมูลประจำตัวของ "น้องคอร์นจ๊อบ" (บอทปลุกเว็บ & บอสมินิเกม)
const CRON_BOT_ID = 'bot_cronjob';
const CRON_BOT_PROFILE = {
  discordId: CRON_BOT_ID,
  accountType: 'bot',
  name: 'น้องคอร์นจ๊อบ',
  nickname: 'น้องคอร์นจ๊อบ',
  username: 'cronjob_bot',
  avatarUrl: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=NongCronJob&backgroundColor=fcefd6'
};
const CRON_SPIN_COOLDOWN_MS = 8 * 60 * 1000;
const SOUL_BOND_MAX_SHARE = 1200;

const spinCooldownMap = new Map();
const pinVerifyAttemptMap = new Map();
const registerRateMap = new Map();

// 🔒 คิวล็อกลำดับการเขียนยอดเงิน (ใช้ร่วมกันทั้งสล็อต, /cron-wake, ศาลคาเฟ่, เป่ายิ้งฉุบ และงัดตู้เซฟ เพื่อกัน Race Condition)
let spinQueueTail = Promise.resolve();
function runWithSpinLock(taskFn) {
  const next = spinQueueTail.then(taskFn, taskFn);
  spinQueueTail = next.catch(() => {});
  return next;
}

const toIsoOrNull = (val) => {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const setNoCacheHeaders = (res) =>
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
    'Surrogate-Control': 'no-store'
  });

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isBotAccount = (userDoc, userId = '') =>
  Boolean(
    userDoc?.accountType === 'bot' ||
      String(userId || userDoc?.discordId || '').startsWith('bot_')
  );

function isPinAuthorized(userDoc, rawPin) {
  if (!userDoc?.casinoPin || !/^\d{4}$/.test(String(userDoc.casinoPin).trim())) return true;
  return String(rawPin || '').trim() === String(userDoc.casinoPin).trim();
}

const clampSummons = (val) =>
  Math.max(0, Math.min(courtEngine.MAX_SUMMONS_CARDS, Math.floor(Number(val || 0))));

const isUserBusyInAnyMiniGame = (userId) =>
  Boolean(
    courtEngine.isUserInMatch(userId) ||
      rpsEngine.isUserInMatch(userId) ||
      safeCrackerEngine.isUserInSession(userId)
  );

// 🧮 อ่านประวัติสั้นๆ ของผู้เล่นเพื่อส่งให้ Soft Cooldown และอีเวนท์ย้อนเวลา (BR_39)
function extractSpinMeta(existingDoc) {
  const txs = Array.isArray(existingDoc?.transactions) ? existingDoc.transactions : [];
  const spinTxs = txs.filter((t) => t && !['DEPOSIT', 'WITHDRAW'].includes(t.type));

  let lastSpinDelta = 0;
  if (spinTxs.length > 0) {
    const latest = spinTxs[spinTxs.length - 1];
    lastSpinDelta = Number(latest.walletDelta || 0) + Number(latest.bankDelta || 0);
  }

  let recentBadStreak = 0;
  for (let i = spinTxs.length - 1; i >= 0 && i >= spinTxs.length - 4; i -= 1) {
    const net = Number(spinTxs[i].walletDelta || 0) + Number(spinTxs[i].bankDelta || 0);
    if (net < 0) recentBadStreak += 1;
    else break;
  }

  const ownedStampIds = Array.isArray(existingDoc?.collectedStamps)
    ? existingDoc.collectedStamps.filter((id) => id && !String(id).startsWith('ST_'))
    : [];

  return { lastSpinDelta, recentBadStreak, ownedStampIds };
}

async function tryAssignDiscordPinRole(userId) {
  if (!userId || String(userId).startsWith('web_') || String(userId).startsWith('bot_')) return;
  const token = process.env.DISCORD_BOT_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID;
  const roleId = process.env.CASINO_PIN_ROLE_ID || '1565847680893063278';
  if (!token || !guildId || !roleId) return;

  try {
    await fetch(
      `https://discord.com/api/v10/guilds/${guildId}/members/${userId}/roles/${roleId}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bot ${token}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (err) {
    console.warn('[Discord Role Sync Skipped]:', err.message);
  }
}

async function ensureCronBotUser() {
  let doc = await User.findOne({ discordId: CRON_BOT_ID }).lean();
  if (!doc) {
    const created = await User.create({
      ...CRON_BOT_PROFILE,
      walletBalance: 500,
      bankBalance: 0,
      casinoPin: '',
      scratchCount: 0,
      courtSummonsCount: 0,
      collectedStamps: [],
      transactions: [
        buildTransaction({
          type: 'SPIN_WIN',
          title: '🤖 น้องคอร์นจ๊อบเข้าประจำการปลุกคาเฟ่ (ทุนตั้งต้น)',
          walletDelta: 500,
          bankDelta: 0,
          walletAfter: 500,
          bankAfter: 0
        })
      ]
    });
    doc = created.toObject();
  }
  return doc;
}

async function loadWorldState() {
  let doc = await CasinoState.findOne({ key: 'global' }).lean();
  if (!doc) {
    const initialLandmarks = DEFAULT_LANDMARKS_META.map((m) => ({
      id: m.id,
      ownerId: null,
      ownerName: '',
      tier: 0,
      curtainClosed: false
    }));
    const created = await CasinoState.create({
      key: 'global',
      landmarks: initialLandmarks,
      lostWallets: [],
      timeCapsule: null,
      cursedTipJar: 400,
      soulBonds: {}
    });
    doc = created.toObject();
  }

  const existingMap = new Map((doc.landmarks || []).map((l) => [l.id, l]));
  const normalizedLandmarks = DEFAULT_LANDMARKS_META.map((meta) => {
    const saved = existingMap.get(meta.id);
    return {
      ...meta,
      ownerId: saved?.ownerId || null,
      ownerName: saved?.ownerName || '',
      tier: Number(saved?.tier || 0),
      curtainClosed: Boolean(saved?.curtainClosed)
    };
  });

  return {
    landmarks: normalizedLandmarks,
    lostWallets: Array.isArray(doc.lostWallets) ? [...doc.lostWallets] : [],
    timeCapsule: doc.timeCapsule ? { ...doc.timeCapsule } : null,
    cursedTipJar: typeof doc.cursedTipJar === 'number' ? doc.cursedTipJar : 400,
    soulBonds: doc.soulBonds && typeof doc.soulBonds === 'object' ? { ...doc.soulBonds } : {}
  };
}

async function saveWorldState(stateObj) {
  const leanLandmarks = stateObj.landmarks.map((lm) => ({
    id: lm.id,
    ownerId: lm.ownerId || null,
    ownerName: lm.ownerName || '',
    tier: Number(lm.tier || 0),
    curtainClosed: Boolean(lm.curtainClosed)
  }));

  await CasinoState.findOneAndUpdate(
    { key: 'global' },
    {
      $set: {
        landmarks: leanLandmarks,
        lostWallets: (stateObj.lostWallets || []).slice(-30),
        timeCapsule: stateObj.timeCapsule || null,
        cursedTipJar: Number(stateObj.cursedTipJar || 400),
        soulBonds: stateObj.soulBonds || {}
      }
    },
    { upsert: true }
  );
}

function formatPlayerDoc(u) {
  const hasSavedPin = Boolean(u.casinoPin && /^\d{4}$/.test(String(u.casinoPin).trim()));
  const cleanStamps = Array.isArray(u.collectedStamps)
    ? u.collectedStamps.filter((id) => id && !String(id).startsWith('ST_'))
    : [];
  const displayName =
    (u.name && u.name.trim()) ||
    (u.nickname && u.nickname.trim()) ||
    (u.username && u.username.trim()) ||
    'สมาชิกคาเฟ่';
  const accountType =
    u.accountType ||
    (String(u.discordId || '').startsWith('bot_')
      ? 'bot'
      : String(u.discordId || '').startsWith('web_')
        ? 'web'
        : 'discord');

  return {
    userId: u.discordId,
    accountType,
    username: (u.username || '').trim() || 'member',
    displayName,
    nickname: (u.nickname || '').trim(),
    avatar: (u.avatarUrl && u.avatarUrl.trim()) || DEFAULT_AVATAR,
    walletBalance: typeof u.walletBalance === 'number' ? u.walletBalance : 0,
    bankBalance: clampBank(u.bankBalance || 0),
    scratchCount: Number(u.scratchCount || 0),
    courtSummonsCount: accountType === 'bot' ? 0 : clampSummons(u.courtSummonsCount),
    lastScratchAt: toIsoOrNull(u.lastScratchAt),
    hasPin: accountType === 'bot' ? true : hasSavedPin,
    collectedStamps: cleanStamps
  };
}

async function buildPlayersRoster() {
  const dbUsers = await User.find({}).select('-transactions').lean();
  const players = dbUsers.filter((u) => u && u.discordId).map(formatPlayerDoc);
  return players.sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
}

const appendEq = (outcome, suffix) => {
  if (!suffix) return;
  const base = String(outcome.equationText || '').trim();
  outcome.equationText = base ? `${base}${suffix}` : suffix.replace(/^\s*(?:➔|•)\s*/, '');
};

// ==========================================
// ⚖️ ผูกตัวปิดบัญชีโอนเงินจริงเมื่อศาลพิพากษาเสร็จสิ้น
// ==========================================
courtEngine.setSettlementHandler(async (match, verdict) => {
  return runWithSpinLock(async () => {
    const plaintiffLabel = match.plaintiff.nickname || match.plaintiff.displayName;
    const defendantLabel = match.defendant.nickname || match.defendant.displayName;

    if (verdict.winnerRole === 'DRAW' || !verdict.winnerId || !verdict.loserId || verdict.amount <= 0) {
      liveHub.broadcast('COURT_SETTLED', {
        matchId: match.matchId,
        winnerRole: 'DRAW',
        reasonCode: verdict.reasonCode,
        amount: 0,
        totalClicks: verdict.totalClicks,
        multiplier: verdict.multiplier,
        plaintiff: {
          userId: match.plaintiff.userId,
          displayName: plaintiffLabel,
          avatar: match.plaintiff.avatar
        },
        defendant: {
          userId: match.defendant.userId,
          displayName: defendantLabel,
          avatar: match.defendant.avatar,
          isBot: Boolean(match.defendant.isBot)
        },
        updates: []
      });
      return { updates: [] };
    }

    const [winnerDoc, loserDoc] = await Promise.all([
      User.findOne({ discordId: verdict.winnerId }).lean(),
      User.findOne({ discordId: verdict.loserId }).lean()
    ]);

    if (!winnerDoc || !loserDoc) {
      return { updates: [] };
    }

    const amount = Math.max(0, Math.round(verdict.amount));
    const winnerLabel = verdict.winnerName || formatPlayerDoc(winnerDoc).displayName;
    const loserLabel = verdict.loserName || formatPlayerDoc(loserDoc).displayName;

    const loserCalc = applyBalanceDelta({
      walletBalance: loserDoc.walletBalance,
      bankBalance: loserDoc.bankBalance,
      delta: -amount,
      walletOnly: false
    });
    const winnerCalc = applyBalanceDelta({
      walletBalance: winnerDoc.walletBalance,
      bankBalance: winnerDoc.bankBalance,
      delta: amount,
      walletOnly: true
    });

    const isAfkFine = verdict.reasonCode === 'DEFENDANT_AFK';
    const winnerTxTitle = isAfkFine
      ? `⚖️ ชนะคดีชั้นศาล (${loserLabel} ขาดนัดไม่กดพร้อม)`
      : `⚖️ ชนะคดีชั้นศาลกับ ${loserLabel} (×${verdict.multiplier} • ${verdict.totalClicks} คลิก)`;
    const loserTxTitle = isAfkFine
      ? `⚖️ โดนปรับขาดนัดพิจารณาคดีให้ ${winnerLabel}`
      : `⚖️ แพ้คดีชั้นศาลให้ ${winnerLabel} (×${verdict.multiplier} • ${verdict.totalClicks} คลิก)`;

    const winnerTx = buildTransaction({
      type: 'FRIEND_IN',
      title: winnerTxTitle,
      walletDelta: winnerCalc.walletDelta,
      bankDelta: winnerCalc.bankDelta,
      walletAfter: winnerCalc.newWallet,
      bankAfter: winnerCalc.newBank
    });

    const loserTx = buildTransaction({
      type: 'FRIEND_OUT',
      title: loserTxTitle,
      walletDelta: loserCalc.walletDelta,
      bankDelta: loserCalc.bankDelta,
      walletAfter: loserCalc.newWallet,
      bankAfter: loserCalc.newBank
    });

    await User.bulkWrite(
      [
        {
          updateOne: {
            filter: { discordId: verdict.winnerId },
            update: {
              $set: { walletBalance: winnerCalc.newWallet, bankBalance: winnerCalc.newBank },
              $push: { transactions: { $each: [winnerTx], $slice: -MAX_STATEMENT_ITEMS } }
            }
          }
        },
        {
          updateOne: {
            filter: { discordId: verdict.loserId },
            update: {
              $set: { walletBalance: loserCalc.newWallet, bankBalance: loserCalc.newBank },
              $push: { transactions: { $each: [loserTx], $slice: -MAX_STATEMENT_ITEMS } }
            }
          }
        }
      ],
      { ordered: false }
    );

    const winnerUpdate = {
      userId: verdict.winnerId,
      role: verdict.winnerRole,
      walletBalance: winnerCalc.newWallet,
      bankBalance: winnerCalc.newBank,
      walletDelta: winnerCalc.walletDelta,
      bankDelta: winnerCalc.bankDelta,
      reason: winnerTxTitle
    };
    const loserUpdate = {
      userId: verdict.loserId,
      role: verdict.winnerRole === 'PLAINTIFF' ? 'DEFENDANT' : 'PLAINTIFF',
      walletBalance: loserCalc.newWallet,
      bankBalance: loserCalc.newBank,
      walletDelta: loserCalc.walletDelta,
      bankDelta: loserCalc.bankDelta,
      reason: loserTxTitle
    };

    liveHub.broadcast('COURT_SETTLED', {
      matchId: match.matchId,
      winnerRole: verdict.winnerRole,
      winnerId: verdict.winnerId,
      winnerName: winnerLabel,
      loserId: verdict.loserId,
      loserName: loserLabel,
      reasonCode: verdict.reasonCode,
      amount,
      totalClicks: verdict.totalClicks,
      multiplier: verdict.multiplier,
      plaintiff: {
        userId: match.plaintiff.userId,
        displayName: plaintiffLabel,
        avatar: match.plaintiff.avatar
      },
      defendant: {
        userId: match.defendant.userId,
        displayName: defendantLabel,
        avatar: match.defendant.avatar,
        isBot: Boolean(match.defendant.isBot)
      },
      updates: [winnerUpdate, loserUpdate]
    });

    return {
      winner: winnerUpdate,
      loser: loserUpdate,
      updates: [winnerUpdate, loserUpdate]
    };
  });
});

// ==========================================
// ✊✌️✋ ผูกตัวปิดบัญชีโอนเงินจริงเมื่อเป่ายิ้งฉุบจบเกม (หัก 25%–75% จากทรัพย์สินทั้งหมดของผู้แพ้)
// ==========================================
rpsEngine.setSettlementHandler(async (match, verdict) => {
  return runWithSpinLock(async () => {
    const [winnerDoc, loserDoc] = await Promise.all([
      User.findOne({ discordId: verdict.winnerId }).lean(),
      User.findOne({ discordId: verdict.loserId }).lean()
    ]);

    if (!winnerDoc || !loserDoc) {
      return { amount: 0, updates: [] };
    }

    const stakePct = Math.max(
      rpsEngine.BASE_STAKE_PCT,
      Math.min(rpsEngine.MAX_STAKE_PCT, Math.round(Number(verdict.stakePct || rpsEngine.BASE_STAKE_PCT)))
    );

    const loserPositiveWallet = Math.max(0, Number(loserDoc.walletBalance || 0));
    const loserBank = clampBank(loserDoc.bankBalance || 0);
    const loserTotalWealth = loserPositiveWallet + loserBank;
    const rawAmount = Math.round((loserTotalWealth * stakePct) / 100);
    const amount = Math.max(rpsEngine.MIN_STAKE_COINS, rawAmount);

    const winnerLabel = verdict.winnerName || formatPlayerDoc(winnerDoc).displayName;
    const loserLabel = verdict.loserName || formatPlayerDoc(loserDoc).displayName;
    const challengerLabel = match.challenger.nickname || match.challenger.displayName;
    const opponentLabel = match.opponent.nickname || match.opponent.displayName;

    const loserCalc = applyBalanceDelta({
      walletBalance: loserDoc.walletBalance,
      bankBalance: loserDoc.bankBalance,
      delta: -amount,
      walletOnly: false
    });
    const winnerCalc = applyBalanceDelta({
      walletBalance: winnerDoc.walletBalance,
      bankBalance: winnerDoc.bankBalance,
      delta: amount,
      walletOnly: true
    });

    const tieSuffix = verdict.ties > 0 ? ` • เสมอ ${verdict.ties} ครั้ง ×${verdict.multiplier}` : '';
    const winnerTxTitle = `✊ ชนะเป่ายิ้งฉุบ ${loserLabel} (ยึด ${stakePct}%${tieSuffix})`;
    const loserTxTitle = `✌️ แพ้เป่ายิ้งฉุบ ${winnerLabel} (เสีย ${stakePct}%${tieSuffix})`;

    const winnerTx = buildTransaction({
      type: 'FRIEND_IN',
      title: winnerTxTitle,
      walletDelta: winnerCalc.walletDelta,
      bankDelta: winnerCalc.bankDelta,
      walletAfter: winnerCalc.newWallet,
      bankAfter: winnerCalc.newBank
    });

    const loserTx = buildTransaction({
      type: 'FRIEND_OUT',
      title: loserTxTitle,
      walletDelta: loserCalc.walletDelta,
      bankDelta: loserCalc.bankDelta,
      walletAfter: loserCalc.newWallet,
      bankAfter: loserCalc.newBank
    });

    await User.bulkWrite(
      [
        {
          updateOne: {
            filter: { discordId: verdict.winnerId },
            update: {
              $set: { walletBalance: winnerCalc.newWallet, bankBalance: winnerCalc.newBank },
              $push: { transactions: { $each: [winnerTx], $slice: -MAX_STATEMENT_ITEMS } }
            }
          }
        },
        {
          updateOne: {
            filter: { discordId: verdict.loserId },
            update: {
              $set: { walletBalance: loserCalc.newWallet, bankBalance: loserCalc.newBank },
              $push: { transactions: { $each: [loserTx], $slice: -MAX_STATEMENT_ITEMS } }
            }
          }
        }
      ],
      { ordered: false }
    );

    const winnerUpdate = {
      userId: verdict.winnerId,
      role: verdict.winnerRole,
      walletBalance: winnerCalc.newWallet,
      bankBalance: winnerCalc.newBank,
      walletDelta: winnerCalc.walletDelta,
      bankDelta: winnerCalc.bankDelta,
      reason: winnerTxTitle
    };
    const loserUpdate = {
      userId: verdict.loserId,
      role: verdict.winnerRole === 'CHALLENGER' ? 'OPPONENT' : 'CHALLENGER',
      walletBalance: loserCalc.newWallet,
      bankBalance: loserCalc.newBank,
      walletDelta: loserCalc.walletDelta,
      bankDelta: loserCalc.bankDelta,
      reason: loserTxTitle
    };

    liveHub.broadcast('RPS_SETTLED', {
      matchId: match.matchId,
      winnerRole: verdict.winnerRole,
      winnerId: verdict.winnerId,
      winnerName: winnerLabel,
      loserId: verdict.loserId,
      loserName: loserLabel,
      challengerScore: verdict.challengerScore,
      opponentScore: verdict.opponentScore,
      ties: verdict.ties,
      multiplier: verdict.multiplier,
      stakePct,
      amount,
      challenger: {
        userId: match.challenger.userId,
        displayName: challengerLabel,
        avatar: match.challenger.avatar
      },
      opponent: {
        userId: match.opponent.userId,
        displayName: opponentLabel,
        avatar: match.opponent.avatar,
        isBot: Boolean(match.opponent.isBot)
      },
      updates: [winnerUpdate, loserUpdate]
    });

    return {
      amount,
      stakePct,
      loserTotalWealth,
      winner: winnerUpdate,
      loser: loserUpdate,
      updates: [winnerUpdate, loserUpdate]
    };
  });
});

// ==========================================
// 🔐 ผูกตัวปิดบัญชีโอนเงินจริงเมื่องัดตู้เซฟสุลต่านจบ (20%/35%/55% หรือปรับ -250 เหรียญ)
// ==========================================
safeCrackerEngine.setSettlementHandler(async (session, verdict) => {
  return runWithSpinLock(async () => {
    const [thiefDoc, targetDoc] = await Promise.all([
      User.findOne({ discordId: verdict.thiefId }).lean(),
      User.findOne({ discordId: verdict.targetId }).lean()
    ]);

    if (!thiefDoc || !targetDoc) {
      return { amount: 0, penalty: 0, updates: [] };
    }

    const thiefLabel = verdict.thiefName || formatPlayerDoc(thiefDoc).displayName;
    const targetLabel = verdict.targetName || formatPlayerDoc(targetDoc).displayName;

    let amount = 0;
    let penalty = 0;
    let thiefCalc;
    let targetCalc;
    let thiefTxTitle;
    let targetTxTitle;

    if (verdict.succeeded) {
      const targetWallet = Math.max(0, Number(targetDoc.walletBalance || 0));
      const pct = Math.max(0, Math.min(55, Math.round(Number(verdict.finalPct || 20))));
      amount = Math.max(safeCrackerEngine.MIN_LOOT_COINS, Math.round((targetWallet * pct) / 100));

      // ดึงจากกระเป๋าสุลต่าน (ไม่แตะเงินฝากธนาคารเหมือนกติกา STEAL_SULTAN เดิม)
      targetCalc = applyBalanceDelta({
        walletBalance: targetDoc.walletBalance,
        bankBalance: targetDoc.bankBalance,
        delta: -amount,
        walletOnly: true
      });
      thiefCalc = applyBalanceDelta({
        walletBalance: thiefDoc.walletBalance,
        bankBalance: thiefDoc.bankBalance,
        delta: amount,
        walletOnly: true
      });

      const layerTag = verdict.clearedLayers >= 3 ? 'เซฟแตก 3/3 ชั้น!' : `งัดผ่าน ${verdict.clearedLayers}/3 ชั้น`;
      thiefTxTitle = `🔐 งัดตู้เซฟสุลต่าน ${targetLabel} สำเร็จ (${pct}% • ${layerTag})`;
      targetTxTitle = `🥷 โดน ${thiefLabel} งัดตู้เซฟฉกกระเป๋าไป ${pct}% (${layerTag})`;
    } else {
      penalty = safeCrackerEngine.FAIL_PENALTY_COINS;
      // พลาดสัญญาณกันขโมยดัง: หักค่าปรับจากผู้ปล้นแบบ Waterfall โอนเป็นค่าทำขวัญให้สุลต่าน
      thiefCalc = applyBalanceDelta({
        walletBalance: thiefDoc.walletBalance,
        bankBalance: thiefDoc.bankBalance,
        delta: -penalty,
        walletOnly: false
      });
      targetCalc = applyBalanceDelta({
        walletBalance: targetDoc.walletBalance,
        bankBalance: targetDoc.bankBalance,
        delta: penalty,
        walletOnly: true
      });

      const failTag = verdict.reasonCode === 'ALARM_TIMEOUT' ? 'หมดเวลา' : 'กดพลาดโดนเลเซอร์';
      thiefTxTitle = `🚨 งัดตู้เซฟ ${targetLabel} พลาด (${failTag}) โดนปรับค่าทำขวัญ`;
      targetTxTitle = `🚨 จับ ${thiefLabel} แอบงัดตู้เซฟได้! รับค่าทำขวัญ +${penalty.toLocaleString()}`;
    }

    const thiefTx = buildTransaction({
      type: verdict.succeeded ? 'FRIEND_IN' : 'FRIEND_OUT',
      title: thiefTxTitle,
      walletDelta: thiefCalc.walletDelta,
      bankDelta: thiefCalc.bankDelta,
      walletAfter: thiefCalc.newWallet,
      bankAfter: thiefCalc.newBank
    });

    const targetTx = buildTransaction({
      type: verdict.succeeded ? 'FRIEND_OUT' : 'FRIEND_IN',
      title: targetTxTitle,
      walletDelta: targetCalc.walletDelta,
      bankDelta: targetCalc.bankDelta,
      walletAfter: targetCalc.newWallet,
      bankAfter: targetCalc.newBank
    });

    await User.bulkWrite(
      [
        {
          updateOne: {
            filter: { discordId: verdict.thiefId },
            update: {
              $set: { walletBalance: thiefCalc.newWallet, bankBalance: thiefCalc.newBank },
              $push: { transactions: { $each: [thiefTx], $slice: -MAX_STATEMENT_ITEMS } }
            }
          }
        },
        {
          updateOne: {
            filter: { discordId: verdict.targetId },
            update: {
              $set: { walletBalance: targetCalc.newWallet, bankBalance: targetCalc.newBank },
              $push: { transactions: { $each: [targetTx], $slice: -MAX_STATEMENT_ITEMS } }
            }
          }
        }
      ],
      { ordered: false }
    );

    const thiefUpdate = {
      userId: verdict.thiefId,
      role: 'THIEF',
      walletBalance: thiefCalc.newWallet,
      bankBalance: thiefCalc.newBank,
      walletDelta: thiefCalc.walletDelta,
      bankDelta: thiefCalc.bankDelta,
      reason: thiefTxTitle
    };
    const targetUpdate = {
      userId: verdict.targetId,
      role: 'TARGET',
      walletBalance: targetCalc.newWallet,
      bankBalance: targetCalc.newBank,
      walletDelta: targetCalc.walletDelta,
      bankDelta: targetCalc.bankDelta,
      reason: targetTxTitle
    };

    liveHub.broadcast('SAFE_SETTLED', {
      sessionId: session.sessionId,
      succeeded: verdict.succeeded,
      reasonCode: verdict.reasonCode,
      clearedLayers: verdict.clearedLayers,
      finalPct: verdict.finalPct,
      amount,
      penalty,
      thief: {
        userId: session.thief.userId,
        displayName: thiefLabel,
        avatar: session.thief.avatar
      },
      target: {
        userId: session.target.userId,
        displayName: targetLabel,
        avatar: session.target.avatar
      },
      updates: [thiefUpdate, targetUpdate]
    });

    return {
      amount,
      penalty,
      thief: thiefUpdate,
      target: targetUpdate,
      updates: [thiefUpdate, targetUpdate]
    };
  });
});

// ==========================================
// 📡 เส้นทางไลฟ์เรียลไทม์ SSE + Presence (GET /api/casino/stream?userId=...)
// ==========================================
router.get('/stream', (req, res) => {
  const userId = String(req.query.userId || '').trim();
  liveHub.addClient(req, res, userId, (client) => {
    if (userId) {
      const existingCourt = courtEngine.getActiveMatchForUser(userId);
      if (existingCourt) {
        liveHub.sendToClient(client, 'COURT_STATE', { match: existingCourt });
      }
      const existingRps = rpsEngine.getActiveMatchForUser(userId);
      if (existingRps) {
        liveHub.sendToClient(client, 'RPS_STATE', { match: existingRps });
      }
      const existingSafe = safeCrackerEngine.getActiveSessionForUser(userId);
      if (existingSafe) {
        liveHub.sendToClient(client, 'SAFE_STATE', { session: existingSafe });
      }
    }
  });
});

// ==========================================
// ⚙️ แกนกลางปั่นสล็อต (รันภายใต้ Spin Lock + หมายศาล + เป่ายิ้งฉุบ + งัดตู้เซฟ + SSE ทันที)
// ==========================================
async function executeSlotSpin({ userId, existingDoc, isBot = false }) {
  return runWithSpinLock(async () => {
    const [freshUserDoc, roster, worldState] = await Promise.all([
      User.findOne({ discordId: userId }).lean(),
      buildPlayersRoster(),
      loadWorldState()
    ]);

    const sourceDoc = freshUserDoc || existingDoc;
    const currentPlayer = roster.find((p) => p.userId === userId) || formatPlayerDoc(sourceDoc);
    const currentWallet = Number(currentPlayer?.walletBalance ?? sourceDoc.walletBalance ?? 0);
    const currentBank = clampBank(currentPlayer?.bankBalance ?? sourceDoc.bankBalance ?? 0);
    const currentSummons = isBot ? 0 : clampSummons(currentPlayer?.courtSummonsCount ?? sourceDoc.courtSummonsCount);
    const spinMeta = extractSpinMeta(sourceDoc);

    // 🎟️ 1. หักค่าตั๋วโยกสล็อตแบบขั้นบันได (ไม่แสดงในสมการคำนวณดวง)
    const spinFee = calculateSpinFee(currentWallet, currentBank);
    const feeCalc =
      spinFee > 0
        ? applyBalanceDelta({
            walletBalance: currentWallet,
            bankBalance: currentBank,
            delta: -spinFee,
            walletOnly: false
          })
        : { newWallet: currentWallet, newBank: currentBank, usedBank: 0 };

    const adjustedRoster = roster.map((p) =>
      p.userId === userId
        ? { ...p, walletBalance: feeCalc.newWallet, bankBalance: feeCalc.newBank, courtSummonsCount: currentSummons }
        : p
    );

    // 🎰 2. สุ่มผลสล็อต 3 ช่อง
    const outcome = calculateSlotOutcome(feeCalc.newWallet, userId, adjustedRoster, worldState, spinMeta);

    // ⚖️ คำนวณการ์ดหมายศาลที่ได้รับเพิ่ม (สูงสุด 3 ใบ • บอทไม่สะสมการ์ด)
    const grantedSummons = !isBot ? Math.max(0, Math.floor(Number(outcome.grantCourtSummons || 0))) : 0;
    const finalSummons = !isBot ? clampSummons(currentSummons + grantedSummons) : 0;

    // ✊✌️✋ ออกตั๋วสิทธิ์เลือกคู่ท้าชิงเป่ายิ้งฉุบทันทีเมื่อปั่นเจอสล็อต ค้อน-กรรไกร-กระดาษ
    const triggerRpsShowdown = Boolean(!isBot && outcome.triggerRpsShowdown);
    if (triggerRpsShowdown) {
      rpsEngine.grantPendingTicket(userId);
    }

    // 🔐 ออกตั๋วสิทธิ์งัดตู้เซฟสุลต่านเมื่อปั่นเจอ STEAL_SULTAN
    const triggerSafeCracker = Boolean(!isBot && outcome.triggerSafeCracker && outcome.safeTarget?.userId);
    if (triggerSafeCracker) {
      safeCrackerEngine.grantPendingHeist(userId, outcome.safeTarget);
    }

    // 💸 3. คำนวณการเปลี่ยนยอด 2 บัญชี
    const balCalc = applyBalanceDelta({
      walletBalance: feeCalc.newWallet,
      bankBalance: feeCalc.newBank,
      delta: Number(outcome.delta || 0),
      walletOnly: Boolean(outcome.walletOnly),
      seizeBank: Boolean(outcome.seizeBank),
      bankDirect: Boolean(outcome.bankDirect)
    });

    const finalWallet = balCalc.newWallet;
    const finalBank =
      typeof outcome.extraBankDelta === 'number' && outcome.extraBankDelta !== 0
        ? clampBank(balCalc.newBank + Math.round(outcome.extraBankDelta))
        : balCalc.newBank;

    let totalWalletDelta = finalWallet - currentWallet;
    let totalBankDelta = finalBank - currentBank;
    const outcomeWalletDelta = finalWallet - feeCalc.newWallet;
    const outcomeBankDelta = finalBank - feeCalc.newBank;
    const totalUsedBank = Number(feeCalc.usedBank || 0) + Number(balCalc.usedBank || 0);

    if (balCalc.usedBank > 0 && !outcome.seizeBank && !outcome.bankDirect) {
      appendEq(
        outcome,
        ` ➔ (เงินกระเป๋าไม่พอ ระบบดึงจากธนาคารมาช่วยจ่าย -${balCalc.usedBank.toLocaleString()} เหรียญ)`
      );
    }

    if (spinFee > 0) {
      const prevSink = outcome.sinkInfo || { tipPct: 0, toTipJar: 0, burned: 0 };
      outcome.sinkInfo = {
        ...prevSink,
        burned: Number(prevSink.burned || 0) + spinFee
      };
    }

    const validStampId =
      outcome.stampId && !String(outcome.stampId).startsWith('ST_') ? String(outcome.stampId) : '';

    const netPlayerChange = totalWalletDelta + totalBankDelta;
    const playerTxType =
      outcome.txType || (netPlayerChange > 0 ? 'SPIN_WIN' : netPlayerChange < 0 ? 'SPIN_LOSS' : 'SPIN_ZERO');

    const baseTitle = outcome.headline || outcome.categoryHeader || '🎰 ผลลัพธ์สล็อตคาเฟ่';
    const txTitle =
      outcome.outcomeType === 'ZERO' && spinFee > 0
        ? `${baseTitle} (หักค่าตั๋ว -${spinFee.toLocaleString()})`
        : baseTitle;

    const spunAt = new Date();

    const playerTx = buildTransaction({
      type: playerTxType,
      title: txTitle,
      walletDelta: totalWalletDelta,
      bankDelta: totalBankDelta,
      walletAfter: finalWallet,
      bankAfter: finalBank,
      burned: Number(outcome.sinkInfo?.burned || 0)
    });

    const updateQuery = {
      $set: {
        walletBalance: finalWallet,
        bankBalance: finalBank,
        lastScratchAt: spunAt,
        ...(grantedSummons > 0 ? { courtSummonsCount: finalSummons } : {})
      },
      $inc: { scratchCount: 1 },
      ...(validStampId ? { $addToSet: { collectedStamps: validStampId } } : {}),
      ...(netPlayerChange !== 0 ||
      outcome.seizeBank ||
      totalBankDelta !== 0 ||
      grantedSummons > 0 ||
      triggerRpsShowdown ||
      triggerSafeCracker
        ? { $push: { transactions: { $each: [playerTx], $slice: -MAX_STATEMENT_ITEMS } } }
        : {})
    };

    let updatedUser = await User.findOneAndUpdate({ discordId: userId }, updateQuery, { new: true });

    // 🏦 นิสัยน้องคอร์นจ๊อบ: ถ้ารวยเกิน 2,500 เหรียญในกระเป๋า มีโอกาส 35% แวะฝากธนาคาร 40% เอง
    let botAutoDeposit = null;
    if (isBot && updatedUser && updatedUser.walletBalance >= 2500 && Math.random() < 0.35) {
      const depAmount = Math.floor(updatedUser.walletBalance * 0.4);
      const depCalc = calculateDeposit(updatedUser.walletBalance, updatedUser.bankBalance, depAmount);
      if (depCalc.ok) {
        updatedUser = await User.findOneAndUpdate(
          { discordId: userId },
          {
            $set: { walletBalance: depCalc.newWallet, bankBalance: depCalc.newBank },
            $push: { transactions: { $each: [depCalc.tx], $slice: -MAX_STATEMENT_ITEMS } }
          },
          { new: true }
        );
        botAutoDeposit = { amount: depCalc.amount, credited: depCalc.credited, fee: depCalc.fee };
        totalWalletDelta = updatedUser.walletBalance - currentWallet;
        totalBankDelta = clampBank(updatedUser.bankBalance) - currentBank;
      }
    }

    const mutationsList = Array.isArray(outcome.friendMutations) ? [...outcome.friendMutations] : [];

    // ⛓️ โซ่ล่ามชะตาทำงาน 1 ครั้งในรอบปั่นถัดไปแล้วสลายตัว (จำกัดเพดาน ±1,200)
    if (worldState.soulBonds && worldState.soulBonds[userId] && !outcome.isNewSoulBond) {
      const partnerId = worldState.soulBonds[userId];
      delete worldState.soulBonds[userId];
      delete worldState.soulBonds[partnerId];

      if (!mutationsList.some((m) => m.userId === partnerId) && outcome.delta !== 0) {
        const partnerEntry = roster.find((p) => p.userId === partnerId);
        const rawShared = Math.round(Number(outcome.delta || 0) * 0.5);
        const sharedDelta = Math.max(-SOUL_BOND_MAX_SHARE, Math.min(SOUL_BOND_MAX_SHARE, rawShared));
        if (partnerEntry && sharedDelta !== 0) {
          const myTitle = formatFriendTitle(currentPlayer);
          mutationsList.push({
            userId: partnerId,
            fallbackName: partnerEntry.displayName,
            mode: 'DELTA',
            delta: sharedDelta,
            walletOnly: false,
            txType: sharedDelta >= 0 ? 'FRIEND_IN' : 'FRIEND_OUT',
            reason: `⛓️ โซ่ล่ามชะตากับ ${myTitle} ทำงาน (รับผล 50%)`
          });
          appendEq(
            outcome,
            ` ➔ โซ่ล่ามชะตาทำงาน 1 ครั้ง สะเทือนถึง ${formatFriendTitle(partnerEntry)} รับผล ${sharedDelta > 0 ? '+' : ''}${sharedDelta.toLocaleString()} เหรียญ แล้วด้ายแดงก็ขาดลง!`
          );
        }
      }
    }

    // 🧾 รวมคำสั่งแก้ไขยอดต่อเพื่อน 1 คนก่อนเขียนลง DB + เก็บส่วนต่างและเหตุผลเพื่อแจ้งเตือนสด
    const affectedFriends = [];
    if (mutationsList.length > 0) {
      const rosterMap = new Map(roster.map((p) => [p.userId, p]));
      const aggregatedMap = new Map();

      for (const m of mutationsList) {
        if (!m || !m.userId || m.userId === userId) continue;

        let stateEntry = aggregatedMap.get(m.userId);
        if (!stateEntry) {
          const target = rosterMap.get(m.userId);
          const initWallet = Number(target?.walletBalance || 0);
          const initBank = clampBank(target?.bankBalance || 0);
          stateEntry = {
            initialWallet: initWallet,
            initialBank: initBank,
            wallet: initWallet,
            bank: initBank,
            txs: []
          };
          aggregatedMap.set(m.userId, stateEntry);
        }

        let fCalc;
        if (m.mode === 'SET') {
          const safeWallet = clampCoins(m.newBalance);
          fCalc = {
            newWallet: safeWallet,
            newBank: stateEntry.bank,
            walletDelta: safeWallet - stateEntry.wallet,
            bankDelta: 0
          };
        } else if (m.mode === 'BANK_DELTA') {
          const dBank = Math.round(Number(m.delta || 0));
          if (dBank >= 0) {
            const nextBank = clampBank(stateEntry.bank + dBank);
            fCalc = {
              newWallet: stateEntry.wallet,
              newBank: nextBank,
              walletDelta: 0,
              bankDelta: nextBank - stateEntry.bank
            };
          } else {
            fCalc = applyBalanceDelta({
              walletBalance: stateEntry.wallet,
              bankBalance: stateEntry.bank,
              delta: dBank,
              bankDirect: true
            });
          }
        } else {
          fCalc = applyBalanceDelta({
            walletBalance: stateEntry.wallet,
            bankBalance: stateEntry.bank,
            delta: Number(m.delta || 0),
            walletOnly: Boolean(m.walletOnly)
          });
        }

        stateEntry.wallet = fCalc.newWallet;
        stateEntry.bank = fCalc.newBank;
        stateEntry.txs.push(
          buildTransaction({
            type: m.txType || (fCalc.walletDelta + fCalc.bankDelta >= 0 ? 'FRIEND_IN' : 'FRIEND_OUT'),
            title: m.reason || 'รายการจากเพื่อนในคาเฟ่',
            walletDelta: fCalc.walletDelta,
            bankDelta: fCalc.bankDelta,
            walletAfter: fCalc.newWallet,
            bankAfter: fCalc.newBank
          })
        );
      }

      const bulkOps = [];
      for (const [targetId, entry] of aggregatedMap.entries()) {
        const wDiff = entry.wallet - entry.initialWallet;
        const bDiff = entry.bank - entry.initialBank;
        const primaryReason = entry.txs[entry.txs.length - 1]?.title || 'มีการเปลี่ยนแปลงยอดจากเพื่อนในคาเฟ่';

        affectedFriends.push({
          userId: targetId,
          newBalance: entry.wallet,
          newBankBalance: entry.bank,
          walletDelta: wDiff,
          bankDelta: bDiff,
          reason: primaryReason
        });

        bulkOps.push({
          updateOne: {
            filter: { discordId: targetId },
            update: {
              $set: { walletBalance: entry.wallet, bankBalance: entry.bank },
              $push: { transactions: { $each: entry.txs, $slice: -MAX_STATEMENT_ITEMS } }
            }
          }
        });
      }

      if (bulkOps.length > 0) {
        await User.bulkWrite(bulkOps, { ordered: false });
      }
    }

    await saveWorldState(worldState);

    const cleanUserStamps = Array.isArray(updatedUser?.collectedStamps)
      ? updatedUser.collectedStamps.filter((id) => id && !String(id).startsWith('ST_'))
      : [];

    const lastScratchAtIso = toIsoOrNull(updatedUser?.lastScratchAt) || spunAt.toISOString();
    const updatedLandmarks = getWindowLandmarksStatus(worldState.landmarks, roster);
    const savedSummonsCount = isBot ? 0 : clampSummons(updatedUser?.courtSummonsCount);

    // 📡 กระจายสัญญาณสด SSE ให้ผู้เล่นทุกคนที่เปิดเว็บอยู่ทันที
    liveHub.broadcast('SPIN_RESULT', {
      actor: {
        userId,
        displayName: currentPlayer.displayName,
        nickname: currentPlayer.nickname || '',
        avatar: currentPlayer.avatar || DEFAULT_AVATAR,
        accountType: currentPlayer.accountType || (isBot ? 'bot' : 'discord'),
        walletBalance: updatedUser.walletBalance,
        bankBalance: clampBank(updatedUser.bankBalance),
        scratchCount: updatedUser.scratchCount,
        courtSummonsCount: savedSummonsCount,
        lastScratchAt: lastScratchAtIso,
        collectedStamps: cleanUserStamps
      },
      actorDelta: {
        walletDelta: totalWalletDelta,
        bankDelta: totalBankDelta
      },
      event: {
        categoryHeader: outcome.categoryHeader || '',
        headline: outcome.headline || '',
        outcomeType: outcome.outcomeType || 'ZERO',
        stampId: validStampId || null,
        icon: outcome.slots?.[2]?.icon || outcome.slots?.[0]?.icon || '🎰'
      },
      affectedFriends,
      landmarks: updatedLandmarks,
      tipJar: worldState.cursedTipJar
    });

    return {
      ok: true,
      userId,
      previousBalance: currentWallet,
      balanceAfterFee: feeCalc.newWallet,
      newBalance: updatedUser.walletBalance,
      previousBankBalance: currentBank,
      bankAfterFee: feeCalc.newBank,
      newBankBalance: clampBank(updatedUser.bankBalance),
      walletDelta: totalWalletDelta,
      bankDelta: totalBankDelta,
      outcomeWalletDelta,
      outcomeBankDelta,
      usedBank: totalUsedBank,
      spinFee,
      scratchCount: updatedUser.scratchCount,
      courtSummonsCount: savedSummonsCount,
      grantedSummons,
      triggerRpsShowdown,
      triggerSafeCracker,
      safeTarget: triggerSafeCracker ? outcome.safeTarget : null,
      lastScratchAt: lastScratchAtIso,
      outcome,
      unlockedStampId: validStampId || null,
      collectedStamps: cleanUserStamps,
      transactions: [...(updatedUser.transactions || [])].reverse(),
      affectedFriends,
      landmarks: updatedLandmarks,
      tipJar: worldState.cursedTipJar,
      ...(botAutoDeposit ? { botAutoDeposit } : {})
    };
  });
}

// ==========================================
// ⏰ 0. ระบบปลุกเว็บ + น้องคอร์นจ๊อบโยกสล็อตอัตโนมัติ (GET /api/casino/cron-wake)
// ==========================================
router.get('/cron-wake', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const requiredSecret = String(process.env.CRON_SECRET || '').trim();
    if (requiredSecret && String(req.query.key || '').trim() !== requiredSecret) {
      return res.status(403).json({ ok: false, error: 'CRON_SECRET ไม่ถูกต้องค่ะ' });
    }

    const botDoc = await ensureCronBotUser();

    const lastSpinMs = botDoc.lastScratchAt ? new Date(botDoc.lastScratchAt).getTime() : 0;
    const elapsedMs = Date.now() - lastSpinMs;
    if (lastSpinMs > 0 && elapsedMs < CRON_SPIN_COOLDOWN_MS) {
      const waitSec = Math.ceil((CRON_SPIN_COOLDOWN_MS - elapsedMs) / 1000);
      return res.status(200).json({
        ok: true,
        awake: true,
        spun: false,
        botName: CRON_BOT_PROFILE.name,
        message: `เว็บตื่นแล้วค่ะ! น้องคอร์นจ๊อบเพิ่งโยกไปเมื่อสักครู่ (พักจิบกาแฟอีก ${waitSec} วินาที)`,
        nextSpinInSec: waitSec,
        lastScratchAt: toIsoOrNull(botDoc.lastScratchAt),
        walletBalance: botDoc.walletBalance,
        bankBalance: clampBank(botDoc.bankBalance),
        scratchCount: Number(botDoc.scratchCount || 0)
      });
    }

    const spinPayload = await executeSlotSpin({
      userId: CRON_BOT_ID,
      existingDoc: botDoc,
      isBot: true
    });

    console.log(
      `🤖 [Cron-Wake] น้องคอร์นจ๊อบโยกรอบที่ #${spinPayload.scratchCount}: ${spinPayload.outcome.headline} (Wallet: ${spinPayload.newBalance}, Bank: ${spinPayload.newBankBalance})`
    );

    res.status(200).json({
      ok: true,
      awake: true,
      spun: true,
      botName: CRON_BOT_PROFILE.name,
      spinNumber: spinPayload.scratchCount,
      lastScratchAt: spinPayload.lastScratchAt,
      event: {
        category: spinPayload.outcome.categoryHeader,
        headline: spinPayload.outcome.headline,
        delta: spinPayload.outcome.delta,
        walletDelta: spinPayload.walletDelta,
        bankDelta: spinPayload.bankDelta
      },
      walletBalance: spinPayload.newBalance,
      bankBalance: spinPayload.newBankBalance,
      collectedStampsCount: spinPayload.collectedStamps.length,
      affectedFriendsCount: spinPayload.affectedFriends.length,
      botAutoDeposit: spinPayload.botAutoDeposit || null
    });
  } catch (err) {
    console.error('[Cron-Wake Error]:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==========================================
// 📡 1. ดึงข้อมูลเริ่มต้น (GET /api/casino/init)
// ==========================================
router.get('/init', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const [players, worldState] = await Promise.all([buildPlayersRoster(), loadWorldState()]);
    res.status(200).json({
      ok: true,
      players,
      landmarks: getWindowLandmarksStatus(worldState.landmarks, players),
      tipJar: worldState.cursedTipJar,
      depositFeePct: Math.round(DEPOSIT_FEE_RATE * 100),
      stampCatalog: getMasterStampCatalog(),
      onlineCount: liveHub.getOnlineCount(),
      onlineUserIds: liveHub.getOnlineUserIds(),
      busyCourtUserIds: courtEngine.getBusyUserIds(),
      busyRpsUserIds: rpsEngine.getBusyUserIds(),
      busySafeUserIds: safeCrackerEngine.getBusyUserIds()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==========================================
// ⚖️ 1.5 เส้นทางศาลคาเฟ่ (Courtroom Duel APIs)
// ==========================================

router.get('/court/targets', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const requesterId = String(req.query.userId || '').trim();
    const [botDoc, roster] = await Promise.all([ensureCronBotUser(), buildPlayersRoster()]);

    const onlineSet = new Set(liveHub.getOnlineUserIds());
    const onlineHumans = roster
      .filter((p) => p.accountType !== 'bot' && p.userId !== requesterId && onlineSet.has(p.userId))
      .map((p) => ({
        ...p,
        isBot: false,
        inMatch: isUserBusyInAnyMiniGame(p.userId)
      }));

    const botFormatted = formatPlayerDoc(botDoc);
    const botTarget = {
      ...botFormatted,
      isBot: true,
      inMatch: isUserBusyInAnyMiniGame(CRON_BOT_ID),
      bossTag: 'บอส AI โหดพิเศษ (Overclock)'
    };

    const me = requesterId ? roster.find((p) => p.userId === requesterId) : null;

    res.status(200).json({
      ok: true,
      courtSummonsCount: me ? clampSummons(me.courtSummonsCount) : 0,
      maxCards: courtEngine.MAX_SUMMONS_CARDS,
      damageCap: courtEngine.DAMAGE_MAX,
      onlineTargets: onlineHumans,
      bossTarget: botTarget,
      activeMatch: requesterId ? courtEngine.getActiveMatchForUser(requesterId) : null
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/court/active/:userId', (req, res) => {
  setNoCacheHeaders(res);
  const userId = String(req.params.userId || '').trim();
  const match = userId ? courtEngine.getActiveMatchForUser(userId) : null;
  res.status(200).json({ ok: true, match });
});

router.post('/court/challenge', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin, targetId } = req.body || {};
    const cleanUserId = String(userId || '').trim();
    const cleanTargetId = String(targetId || '').trim();

    if (!cleanUserId || !cleanTargetId) {
      return res.status(400).json({ ok: false, error: 'กรุณาเลือกเป้าหมายที่จะยื่นฟ้องค่ะ' });
    }
    if (cleanUserId === cleanTargetId) {
      return res.status(400).json({ ok: false, error: 'ไม่สามารถยื่นฟ้องตัวเองได้ค่ะ!' });
    }

    const plaintiffDoc = await User.findOne({ discordId: cleanUserId }).lean();
    if (!plaintiffDoc) {
      return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีผู้ยื่นฟ้องค่ะ' });
    }
    if (isBotAccount(plaintiffDoc, cleanUserId)) {
      return res.status(403).json({ ok: false, error: 'บอทไม่สามารถกดยื่นฟ้องเองได้ค่ะ' });
    }
    if (!isPinAuthorized(plaintiffDoc, pin)) {
      return res.status(403).json({ ok: false, error: 'รหัสผ่าน 4 หลักไม่ถูกต้อง กรุณายืนยันตัวตนใหม่ค่ะ 🔒' });
    }
    if (isUserBusyInAnyMiniGame(cleanUserId)) {
      return res.status(409).json({ ok: false, error: 'คุณกำลังติดดวลมินิเกมอยู่ในห้องอื่นค่ะ' });
    }
    if (isUserBusyInAnyMiniGame(cleanTargetId)) {
      return res.status(409).json({ ok: false, error: 'เป้าหมายกำลังดวลมินิเกมอยู่ในห้องอื่น กรุณารอสักครู่ค่ะ' });
    }

    let defendantDoc = null;
    let targetIsBot = false;

    if (cleanTargetId === CRON_BOT_ID) {
      defendantDoc = await ensureCronBotUser();
      targetIsBot = true;
    } else {
      if (!liveHub.isUserOnline(cleanTargetId)) {
        return res.status(409).json({
          ok: false,
          error: 'เป้าหมายเพิ่งออฟไลน์ออกจากหน้าเว็บไปแล้ว กรุณาเลือกคนที่ออนไลน์อยู่ค่ะ'
        });
      }
      defendantDoc = await User.findOne({ discordId: cleanTargetId }).lean();
      if (!defendantDoc) {
        return res.status(404).json({ ok: false, error: 'ไม่พบข้อมูลจำเลยในระบบค่ะ' });
      }
      targetIsBot = isBotAccount(defendantDoc, cleanTargetId);
    }

    const deductedPlaintiff = await User.findOneAndUpdate(
      { discordId: cleanUserId, courtSummonsCount: { $gte: 1 } },
      { $inc: { courtSummonsCount: -1 } },
      { new: true }
    ).lean();

    if (!deductedPlaintiff) {
      return res.status(400).json({
        ok: false,
        error: 'คุณไม่มีการ์ดหมายศาลเหลืออยู่แล้วค่ะ! ปั่นสล็อตหาการ์ดใหม่ก่อนนะคะ'
      });
    }

    const pFormatted = formatPlayerDoc(deductedPlaintiff);
    const dFormatted = formatPlayerDoc(defendantDoc);

    const created = courtEngine.createMatch({
      plaintiff: {
        userId: pFormatted.userId,
        displayName: pFormatted.displayName,
        nickname: pFormatted.nickname,
        avatar: pFormatted.avatar,
        isBot: false
      },
      defendant: {
        userId: dFormatted.userId,
        displayName: dFormatted.displayName,
        nickname: dFormatted.nickname,
        avatar: dFormatted.avatar,
        isBot: targetIsBot
      }
    });

    if (!created.ok) {
      await User.findOneAndUpdate(
        { discordId: cleanUserId },
        { $inc: { courtSummonsCount: 1 } }
      );
      return res.status(409).json({ ok: false, error: created.error });
    }

    res.status(200).json({
      ok: true,
      match: created.match,
      courtSummonsCount: clampSummons(deductedPlaintiff.courtSummonsCount)
    });
  } catch (err) {
    console.error('[Court Challenge Error]:', err);
    res.status(500).json({ ok: false, error: 'ไม่สามารถเปิดห้องพิจารณาคดีได้ในขณะนี้ค่ะ' });
  }
});

router.post('/court/ready', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin, matchId } = req.body || {};
    const cleanUserId = String(userId || '').trim();
    const cleanMatchId = String(matchId || '').trim();

    if (!cleanUserId || !cleanMatchId) {
      return res.status(400).json({ ok: false, error: 'ข้อมูลไม่ครบถ้วนค่ะ' });
    }

    const userDoc = await User.findOne({ discordId: cleanUserId }).select('casinoPin accountType').lean();
    if (!userDoc || !isPinAuthorized(userDoc, pin)) {
      return res.status(403).json({ ok: false, error: 'ยืนยันตัวตนไม่ผ่านค่ะ 🔒' });
    }

    const result = courtEngine.markReady(cleanMatchId, cleanUserId);
    if (!result.ok) return res.status(400).json(result);

    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/court/tap', (req, res) => {
  setNoCacheHeaders(res);
  const { userId, matchId, taps } = req.body || {};
  const cleanUserId = String(userId || '').trim();
  const cleanMatchId = String(matchId || '').trim();

  if (!cleanUserId || !cleanMatchId) {
    return res.status(400).json({ ok: false, error: 'ข้อมูลไม่ครบถ้วนค่ะ' });
  }

  const result = courtEngine.submitTaps(cleanMatchId, cleanUserId, taps);
  res.status(result.ok ? 200 : 400).json(result);
});

// ==========================================
// ✊✌️✋ 1.6 เส้นทางเป่ายิ้งฉุบเดิมพันคาเฟ่ (Cafe RPS Showdown APIs)
// ==========================================

router.get('/rps/targets', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const requesterId = String(req.query.userId || '').trim();
    const [botDoc, roster] = await Promise.all([ensureCronBotUser(), buildPlayersRoster()]);

    const onlineSet = new Set(liveHub.getOnlineUserIds());
    const onlineHumans = roster
      .filter((p) => p.accountType !== 'bot' && p.userId !== requesterId && onlineSet.has(p.userId))
      .map((p) => ({
        ...p,
        isBot: false,
        inMatch: isUserBusyInAnyMiniGame(p.userId)
      }));

    const botFormatted = formatPlayerDoc(botDoc);
    const botTarget = {
      ...botFormatted,
      isBot: true,
      inMatch: isUserBusyInAnyMiniGame(CRON_BOT_ID),
      bossTag: 'AI อ่านทาง (Adaptive)'
    };

    res.status(200).json({
      ok: true,
      baseStakePct: rpsEngine.BASE_STAKE_PCT,
      maxStakePct: rpsEngine.MAX_STAKE_PCT,
      minStakeCoins: rpsEngine.MIN_STAKE_COINS,
      onlineTargets: onlineHumans,
      bossTarget: botTarget,
      activeMatch: requesterId ? rpsEngine.getActiveMatchForUser(requesterId) : null
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/rps/active/:userId', (req, res) => {
  setNoCacheHeaders(res);
  const userId = String(req.params.userId || '').trim();
  const match = userId ? rpsEngine.getActiveMatchForUser(userId) : null;
  res.status(200).json({ ok: true, match });
});

router.post('/rps/challenge', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin, targetId } = req.body || {};
    const cleanUserId = String(userId || '').trim();
    const cleanTargetId = String(targetId || '').trim();

    if (!cleanUserId || !cleanTargetId) {
      return res.status(400).json({ ok: false, error: 'กรุณาเลือกผู้ท้าชิงเป่ายิ้งฉุบค่ะ' });
    }
    if (cleanUserId === cleanTargetId) {
      return res.status(400).json({ ok: false, error: 'ไม่สามารถเป่ายิ้งฉุบกับตัวเองได้ค่ะ!' });
    }

    const challengerDoc = await User.findOne({ discordId: cleanUserId }).lean();
    if (!challengerDoc) {
      return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีผู้ท้าชิงค่ะ' });
    }
    if (isBotAccount(challengerDoc, cleanUserId)) {
      return res.status(403).json({ ok: false, error: 'บอทไม่สามารถกดเปิดโต๊ะเองได้ค่ะ' });
    }
    if (!isPinAuthorized(challengerDoc, pin)) {
      return res.status(403).json({ ok: false, error: 'รหัสผ่าน 4 หลักไม่ถูกต้อง กรุณายืนยันตัวตนใหม่ค่ะ 🔒' });
    }
    if (isUserBusyInAnyMiniGame(cleanUserId)) {
      return res.status(409).json({ ok: false, error: 'คุณกำลังติดดวลมินิเกมอยู่ในห้องอื่นค่ะ' });
    }
    if (isUserBusyInAnyMiniGame(cleanTargetId)) {
      return res.status(409).json({ ok: false, error: 'เป้าหมายกำลังติดดวลมินิเกมอยู่ กรุณาเลือกคนอื่นค่ะ' });
    }

    let opponentDoc = null;
    let targetIsBot = false;

    if (cleanTargetId === CRON_BOT_ID) {
      opponentDoc = await ensureCronBotUser();
      targetIsBot = true;
    } else {
      if (!liveHub.isUserOnline(cleanTargetId)) {
        return res.status(409).json({
          ok: false,
          error: 'เป้าหมายเพิ่งออฟไลน์ไปแล้ว กรุณาเลือกคนที่กำลังออนไลน์อยู่ค่ะ'
        });
      }
      opponentDoc = await User.findOne({ discordId: cleanTargetId }).lean();
      if (!opponentDoc) {
        return res.status(404).json({ ok: false, error: 'ไม่พบข้อมูลคู่ท้าชิงในระบบค่ะ' });
      }
      targetIsBot = isBotAccount(opponentDoc, cleanTargetId);
    }

    const hasTicket = rpsEngine.consumePendingTicket(cleanUserId);
    if (!hasTicket) {
      return res.status(400).json({
        ok: false,
        error: 'สิทธิ์เปิดโต๊ะเป่ายิ้งฉุบหมดเวลาหรือถูกใช้ไปแล้วค่ะ!'
      });
    }

    const cFormatted = formatPlayerDoc(challengerDoc);
    const oFormatted = formatPlayerDoc(opponentDoc);

    const created = rpsEngine.createMatch({
      challenger: {
        userId: cFormatted.userId,
        displayName: cFormatted.displayName,
        nickname: cFormatted.nickname,
        avatar: cFormatted.avatar,
        isBot: false
      },
      opponent: {
        userId: oFormatted.userId,
        displayName: oFormatted.displayName,
        nickname: oFormatted.nickname,
        avatar: oFormatted.avatar,
        isBot: targetIsBot
      }
    });

    if (!created.ok) {
      rpsEngine.restorePendingTicket(cleanUserId);
      return res.status(409).json({ ok: false, error: created.error });
    }

    res.status(200).json({
      ok: true,
      match: created.match
    });
  } catch (err) {
    console.error('[RPS Challenge Error]:', err);
    res.status(500).json({ ok: false, error: 'ไม่สามารถเปิดโต๊ะเป่ายิ้งฉุบได้ในขณะนี้ค่ะ' });
  }
});

router.post('/rps/pick', (req, res) => {
  setNoCacheHeaders(res);
  const { userId, matchId, choice } = req.body || {};
  const cleanUserId = String(userId || '').trim();
  const cleanMatchId = String(matchId || '').trim();

  if (!cleanUserId || !cleanMatchId) {
    return res.status(400).json({ ok: false, error: 'ข้อมูลไม่ครบถ้วนค่ะ' });
  }

  const result = rpsEngine.submitPick(cleanMatchId, cleanUserId, choice);
  res.status(result.ok ? 200 : 400).json(result);
});

// ==========================================
// 🔐 1.7 เส้นทางมินิเกมงัดตู้เซฟสุลต่าน 3 ชั้น (Cafe Safe Cracker APIs)
// ==========================================

// 🔍 เช็กว่ามีตู้เซฟที่กำลังงัดค้างอยู่หรือมีสิทธิ์รอเปิดหรือไม่
router.get('/safe/active/:userId', (req, res) => {
  setNoCacheHeaders(res);
  const userId = String(req.params.userId || '').trim();
  const session = userId ? safeCrackerEngine.getActiveSessionForUser(userId) : null;
  const pendingEntry = userId ? safeCrackerEngine.getPendingHeist(userId) : null;
  res.status(200).json({
    ok: true,
    session,
    hasPendingHeist: Boolean(pendingEntry),
    pendingTarget: pendingEntry ? pendingEntry.target : null
  });
});

// 🔓 เริ่มเปิดหน้าต่างงัดตู้เซฟ (ใช้สิทธิ์หลังหน่วง 2.8 วิ ➔ เริ่มหมุนเข็มชั้นที่ 1 ทันที)
router.post('/safe/start', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin } = req.body || {};
    const cleanUserId = String(userId || '').trim();

    if (!cleanUserId) {
      return res.status(400).json({ ok: false, error: 'ไม่พบรหัสผู้เล่นค่ะ' });
    }

    // หากมีห้องงัดค้างอยู่แล้ว ส่งคืนห้องเดิมเลย (กันกดเปิดซ้ำ)
    const existing = safeCrackerEngine.getActiveSessionForUser(cleanUserId);
    if (existing) {
      return res.status(200).json({ ok: true, session: existing });
    }

    const thiefDoc = await User.findOne({ discordId: cleanUserId }).lean();
    if (!thiefDoc) {
      return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีผู้เล่นค่ะ' });
    }
    if (isBotAccount(thiefDoc, cleanUserId)) {
      return res.status(403).json({ ok: false, error: 'บอทไม่สามารถเล่นมินิเกมงัดตู้เซฟเองได้ค่ะ' });
    }
    if (!isPinAuthorized(thiefDoc, pin)) {
      return res.status(403).json({ ok: false, error: 'รหัสผ่าน 4 หลักไม่ถูกต้อง กรุณายืนยันตัวตนใหม่ค่ะ 🔒' });
    }
    if (isUserBusyInAnyMiniGame(cleanUserId)) {
      return res.status(409).json({ ok: false, error: 'คุณกำลังติดดวลมินิเกมอยู่ในห้องอื่นค่ะ' });
    }

    const pending = safeCrackerEngine.consumePendingHeist(cleanUserId);
    if (!pending || !pending.target?.userId) {
      return res.status(400).json({
        ok: false,
        error: 'สิทธิ์งัดตู้เซฟสุลต่านหมดเวลาหรือถูกใช้ไปแล้วค่ะ!'
      });
    }

    // อ่านยอดกระเป๋าสุลต่านล่าสุดจากฐานข้อมูลเพื่อแสดงยอดปล้นตรงความจริง
    const targetDoc = await User.findOne({ discordId: pending.target.userId }).lean();
    const thiefFormatted = formatPlayerDoc(thiefDoc);
    const targetFormatted = targetDoc ? formatPlayerDoc(targetDoc) : pending.target;

    const created = safeCrackerEngine.createSession({
      thief: {
        userId: thiefFormatted.userId,
        displayName: thiefFormatted.displayName,
        nickname: thiefFormatted.nickname,
        avatar: thiefFormatted.avatar
      },
      target: {
        userId: targetFormatted.userId,
        displayName: targetFormatted.displayName,
        nickname: targetFormatted.nickname || '',
        avatar: targetFormatted.avatar || DEFAULT_AVATAR,
        walletBalance: Math.max(0, Number(targetFormatted.walletBalance || 0))
      }
    });

    if (!created.ok) {
      safeCrackerEngine.restorePendingHeist(cleanUserId, pending.target);
      return res.status(409).json({ ok: false, error: created.error });
    }

    res.status(200).json({
      ok: true,
      session: created.session
    });
  } catch (err) {
    console.error('[SafeCracker Start Error]:', err);
    res.status(500).json({ ok: false, error: 'ไม่สามารถเปิดตู้เซฟได้ในขณะนี้ค่ะ' });
  }
});

// 🎯 กดหยุดเข็มในชั้นปัจจุบัน (ตรวจฟิสิกส์ + ปิดยอดทันทีหากพลาดหรือผ่านครบ 3 ชั้น)
router.post('/safe/stop', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, sessionId, stoppedAngle, elapsedMs } = req.body || {};
    const cleanUserId = String(userId || '').trim();
    const cleanSessionId = String(sessionId || '').trim();

    if (!cleanUserId || !cleanSessionId) {
      return res.status(400).json({ ok: false, error: 'ข้อมูลไม่ครบถ้วนค่ะ' });
    }

    const result = await safeCrackerEngine.submitStop(cleanSessionId, cleanUserId, {
      stoppedAngle: typeof stoppedAngle === 'number' ? stoppedAngle : Number(stoppedAngle),
      elapsedMs: typeof elapsedMs === 'number' ? elapsedMs : Number(elapsedMs)
    });
    res.status(result.ok ? 200 : 400).json(result);
  } catch (err) {
    console.error('[SafeCracker Stop Error]:', err);
    res.status(500).json({ ok: false, error: 'เกิดข้อผิดพลาดระหว่างปลดล็อกตู้เซฟค่ะ' });
  }
});

// 🔓 เสี่ยงงัดล็อกชั้นถัดไป (ชั้น 2 หรือชั้น 3)
router.post('/safe/next', (req, res) => {
  setNoCacheHeaders(res);
  const { userId, sessionId } = req.body || {};
  const cleanUserId = String(userId || '').trim();
  const cleanSessionId = String(sessionId || '').trim();

  if (!cleanUserId || !cleanSessionId) {
    return res.status(400).json({ ok: false, error: 'ข้อมูลไม่ครบถ้วนค่ะ' });
  }

  const result = safeCrackerEngine.advanceNextLayer(cleanSessionId, cleanUserId);
  res.status(result.ok ? 200 : 400).json(result);
});

// 🏃 หอบเงินที่งัดได้หนีทันที (รับ 20% หรือ 35% เข้ากระเป๋า)
router.post('/safe/cashout', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, sessionId } = req.body || {};
    const cleanUserId = String(userId || '').trim();
    const cleanSessionId = String(sessionId || '').trim();

    if (!cleanUserId || !cleanSessionId) {
      return res.status(400).json({ ok: false, error: 'ข้อมูลไม่ครบถ้วนค่ะ' });
    }

    const result = await safeCrackerEngine.cashOut(cleanSessionId, cleanUserId);
    res.status(result.ok ? 200 : 400).json(result);
  } catch (err) {
    console.error('[SafeCracker Cashout Error]:', err);
    res.status(500).json({ ok: false, error: 'ไม่สามารถปิดงานหอบเงินหนีได้ในขณะนี้ค่ะ' });
  }
});

// ==========================================
// ✨ 2. สมัครบัญชีผู้เล่นใหม่จากหน้าเว็บ (POST /api/casino/register)
// ==========================================
router.post('/register', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const clientIp =
      String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown')
        .split(',')[0]
        .trim();

    const now = Date.now();
    const recentHits = (registerRateMap.get(clientIp) || []).filter((ts) => now - ts < 60 * 60 * 1000);
    if (recentHits.length >= 6) {
      return res.status(429).json({
        ok: false,
        error: 'มีการสมัครสมาชิกถี่เกินไป กรุณารอสักครู่แล้วลองใหม่นะคะ'
      });
    }

    const { displayName, pin, confirmPin, avatarUrl } = req.body || {};
    const cleanName = String(displayName || '').trim().replace(/\s+/g, ' ');
    const cleanPin = String(pin || '').trim();
    const cleanConfirm = String(confirmPin || '').trim();

    if (cleanName.length < 2 || cleanName.length > 24) {
      return res.status(400).json({ ok: false, error: 'กรุณาตั้งชื่อความยาว 2 ถึง 24 ตัวอักษรค่ะ' });
    }

    if (!/^\d{4}$/.test(cleanPin) || cleanPin !== cleanConfirm) {
      return res.status(400).json({ ok: false, error: 'กรุณาตั้งรหัส PIN ตัวเลข 4 หลักและยืนยันให้ตรงกันค่ะ' });
    }

    const dupRegex = new RegExp(`^${escapeRegex(cleanName)}$`, 'i');
    const duplicate = await User.findOne({
      $or: [{ name: dupRegex }, { nickname: dupRegex }]
    })
      .select('discordId')
      .lean();

    if (duplicate) {
      return res.status(409).json({
        ok: false,
        error: `ชื่อ "${cleanName}" มีสมาชิกใช้งานแล้ว กรุณาใช้ชื่ออื่นนะคะ`
      });
    }

    const safeAvatar =
      typeof avatarUrl === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(avatarUrl.trim())
        ? avatarUrl.trim().slice(0, 300)
        : `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(cleanName)}&backgroundColor=f3e7d8`;

    const webId = `web_${crypto.randomBytes(6).toString('hex')}`;
    const webHandle = `guest_${crypto.randomBytes(3).toString('hex')}`;

    const createdDoc = await User.create({
      discordId: webId,
      accountType: 'web',
      name: cleanName,
      nickname: cleanName,
      username: webHandle,
      avatarUrl: safeAvatar,
      walletBalance: 0,
      bankBalance: 0,
      casinoPin: cleanPin,
      scratchCount: 0,
      courtSummonsCount: 0,
      collectedStamps: [],
      transactions: []
    });

    recentHits.push(now);
    registerRateMap.set(clientIp, recentHits);

    const formattedPlayer = formatPlayerDoc(createdDoc.toObject());
    liveHub.broadcast('PLAYER_REGISTERED', { player: formattedPlayer });

    res.status(201).json({
      ok: true,
      player: formattedPlayer
    });
  } catch (err) {
    console.error('[Casino Web Register Error]:', err);
    res.status(500).json({ ok: false, error: 'ไม่สามารถสร้างบัญชีได้ในขณะนี้ กรุณาลองใหม่ค่ะ' });
  }
});

// ==========================================
// 🔐 3. ตั้งรหัส PIN 4 หลักใหม่ (POST /api/casino/set-pin)
// ==========================================
router.post('/set-pin', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin, confirmPin } = req.body || {};
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ ok: false, error: 'ไม่พบรหัสผู้ใช้ค่ะ' });
    }

    const existingDoc = await User.findOne({ discordId: userId }).lean();
    if (!existingDoc) {
      return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีสมาชิกนี้ในฐานข้อมูลค่ะ' });
    }
    if (isBotAccount(existingDoc, userId)) {
      return res.status(403).json({ ok: false, error: 'น้องคอร์นจ๊อบเป็นบอทปลุกเว็บอัตโนมัติ ห้ามตั้งรหัสแทนนะคะ 🤖' });
    }

    const cleanPin = String(pin || '').trim();
    if (!/^\d{4}$/.test(cleanPin) || cleanPin !== String(confirmPin || '').trim()) {
      return res.status(400).json({ ok: false, error: 'รหัสผ่านตัวเลข 4 หลักไม่ถูกต้องหรือไม่ตรงกันค่ะ' });
    }

    if (existingDoc.casinoPin && /^\d{4}$/.test(String(existingDoc.casinoPin).trim())) {
      return res.status(409).json({ ok: false, error: 'บัญชีนี้ตั้งรหัสผ่าน 4 หลักไว้แล้วค่ะ!' });
    }

    await User.findOneAndUpdate({ discordId: userId }, { $set: { casinoPin: cleanPin } });
    tryAssignDiscordPinRole(userId);

    res.status(200).json({ ok: true, userId, hasPin: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'เกิดข้อผิดพลาดในการบันทึกรหัสค่ะ' });
  }
});

// ==========================================
// 🔑 4. ตรวจสอบรหัส PIN 4 หลัก (POST /api/casino/verify-pin)
// ==========================================
router.post('/verify-pin', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin } = req.body || {};
    if (!userId || !pin) return res.status(400).json({ ok: false, valid: false });
    if (String(userId).startsWith('bot_')) return res.status(403).json({ ok: false, valid: false });

    const now = Date.now();
    if (now - (pinVerifyAttemptMap.get(userId) || 0) < 400) {
      return res.status(429).json({ ok: false, valid: false });
    }
    pinVerifyAttemptMap.set(userId, now);

    const cleanPin = String(pin).trim();
    if (!/^\d{4}$/.test(cleanPin)) return res.status(200).json({ ok: true, valid: false });

    const userDoc = await User.findOne({ discordId: userId }).select('casinoPin accountType').lean();
    if (isBotAccount(userDoc, userId)) return res.status(403).json({ ok: false, valid: false });

    const isValid = Boolean(userDoc?.casinoPin && String(userDoc.casinoPin).trim() === cleanPin);
    res.status(200).json({ ok: true, valid: isValid });
  } catch (err) {
    res.status(500).json({ ok: false, valid: false, error: err.message });
  }
});

// ==========================================
// 🏦 5. ธนาคาร: ฝากเงินเข้าธนาคาร (POST /api/casino/bank/deposit)
// ==========================================
router.post('/bank/deposit', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin, amount } = req.body || {};
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการค่ะ' });
    }

    const userDoc = await User.findOne({ discordId: userId }).lean();
    if (!userDoc) return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีสมาชิกนี้ค่ะ' });
    if (isBotAccount(userDoc, userId)) {
      return res.status(403).json({ ok: false, error: 'ไม่สามารถทำรายการแทนบัญชีบอทได้ค่ะ 🤖' });
    }
    if (!isPinAuthorized(userDoc, pin)) {
      return res.status(403).json({ ok: false, error: 'รหัสผ่าน 4 หลักไม่ถูกต้อง กรุณายืนยันตัวตนใหม่ค่ะ 🔒' });
    }

    const calc = calculateDeposit(userDoc.walletBalance, userDoc.bankBalance, amount);
    if (!calc.ok) return res.status(400).json({ ok: false, error: calc.error });

    const updated = await User.findOneAndUpdate(
      { discordId: userId },
      {
        $set: { walletBalance: calc.newWallet, bankBalance: calc.newBank },
        $push: { transactions: { $each: [calc.tx], $slice: -MAX_STATEMENT_ITEMS } }
      },
      { new: true }
    ).lean();

    const bankAfter = clampBank(updated.bankBalance);
    liveHub.broadcast('BANK_UPDATE', {
      userId,
      walletBalance: updated.walletBalance,
      bankBalance: bankAfter,
      action: 'DEPOSIT',
      amount: calc.amount
    });

    res.status(200).json({
      ok: true,
      userId,
      walletBalance: updated.walletBalance,
      bankBalance: bankAfter,
      fee: calc.fee,
      credited: calc.credited,
      transactions: [...(updated.transactions || [])].reverse()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'ไม่สามารถฝากเงินได้ในขณะนี้ค่ะ' });
  }
});

// ==========================================
// 🏧 6. ธนาคาร: ถอนเงินเข้ากระเป๋า (POST /api/casino/bank/withdraw)
// ==========================================
router.post('/bank/withdraw', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin, amount } = req.body || {};
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการค่ะ' });
    }

    const userDoc = await User.findOne({ discordId: userId }).lean();
    if (!userDoc) return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีสมาชิกนี้ค่ะ' });
    if (isBotAccount(userDoc, userId)) {
      return res.status(403).json({ ok: false, error: 'ไม่สามารถทำรายการแทนบัญชีบอทได้ค่ะ 🤖' });
    }
    if (!isPinAuthorized(userDoc, pin)) {
      return res.status(403).json({ ok: false, error: 'รหัสผ่าน 4 หลักไม่ถูกต้อง กรุณายืนยันตัวตนใหม่ค่ะ 🔒' });
    }

    const calc = calculateWithdraw(userDoc.walletBalance, userDoc.bankBalance, amount);
    if (!calc.ok) return res.status(400).json({ ok: false, error: calc.error });

    const updated = await User.findOneAndUpdate(
      { discordId: userId },
      {
        $set: { walletBalance: calc.newWallet, bankBalance: calc.newBank },
        $push: { transactions: { $each: [calc.tx], $slice: -MAX_STATEMENT_ITEMS } }
      },
      { new: true }
    ).lean();

    const bankAfter = clampBank(updated.bankBalance);
    liveHub.broadcast('BANK_UPDATE', {
      userId,
      walletBalance: updated.walletBalance,
      bankBalance: bankAfter,
      action: 'WITHDRAW',
      amount: calc.amount
    });

    res.status(200).json({
      ok: true,
      userId,
      walletBalance: updated.walletBalance,
      bankBalance: bankAfter,
      withdrawn: calc.amount,
      transactions: [...(updated.transactions || [])].reverse()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'ไม่สามารถถอนเงินได้ในขณะนี้ค่ะ' });
  }
});

// ==========================================
// 📜 7. ตรวจสอบการเดินบัญชีล่าสุด 10 รายการ (GET /api/casino/transactions/:userId)
// ==========================================
router.get('/transactions/:userId', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const userId = String(req.params.userId || '').trim();
    if (!userId) return res.status(400).json({ ok: false, error: 'ไม่พบรหัสผู้ใช้ค่ะ' });

    const userDoc = await User.findOne({ discordId: userId })
      .select('walletBalance bankBalance transactions lastScratchAt')
      .lean();
    if (!userDoc) return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีสมาชิกนี้ค่ะ' });

    const list = Array.isArray(userDoc.transactions) ? [...userDoc.transactions].reverse() : [];
    res.status(200).json({
      ok: true,
      userId,
      walletBalance: Number(userDoc.walletBalance || 0),
      bankBalance: clampBank(userDoc.bankBalance || 0),
      lastScratchAt: toIsoOrNull(userDoc.lastScratchAt),
      transactions: list.slice(0, MAX_STATEMENT_ITEMS)
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'ไม่สามารถโหลดรายการเดินบัญชีได้ค่ะ' });
  }
});

// ==========================================
// 🎰 8. ปั่นสล็อต 3 ช่องสำหรับผู้เล่นทั่วไป (POST /api/casino/spin)
// ==========================================
router.post('/spin', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin } = req.body || {};
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ ok: false, error: 'กรุณาเลือกรายชื่อก่อนโยกคันโยกสล็อตค่ะ' });
    }

    const now = Date.now();
    if (now - (spinCooldownMap.get(userId) || 0) < 2200) {
      return res.status(429).json({ ok: false, error: 'ใจเย็นๆ นะคะ~ รอให้วงล้อสล็อตพักหายใจสักครู่ค่ะ!' });
    }

    const existingDoc = await User.findOne({ discordId: userId }).lean();
    if (!existingDoc) {
      return res.status(404).json({ ok: false, error: 'ไม่พบข้อมูลบัญชีสมาชิกนี้ค่ะ' });
    }
    if (isBotAccount(existingDoc, userId)) {
      return res.status(403).json({ ok: false, error: 'น้องคอร์นจ๊อบจะโยกสล็อตเองอัตโนมัติทุกครั้งที่มาปลุกเว็บค่ะ 🤖' });
    }
    if (!isPinAuthorized(existingDoc, pin)) {
      return res.status(403).json({ ok: false, error: 'รหัสผ่าน 4 หลักไม่ถูกต้อง กรุณายืนยันตัวตนใหม่ค่ะ 🔒' });
    }

    spinCooldownMap.set(userId, now);

    const payload = await executeSlotSpin({ userId, existingDoc, isBot: false });
    res.status(200).json(payload);
  } catch (err) {
    console.error('[Casino Spin Error]:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;