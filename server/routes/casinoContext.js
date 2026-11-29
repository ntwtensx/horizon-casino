// server/routes/casinoContext.js
// 🔒 ศูนย์กลางคิวล็อกยอดเงิน & ฟังก์ชันพื้นฐานที่ใช้ร่วมกันทุก Route ของ Horizon Casino

const { User, CasinoState } = require('../models');
const { DEFAULT_LANDMARKS_META } = require('../eventEngine');
const { clampBank, buildTransaction } = require('../utils/economy');
const courtEngine = require('../utils/courtEngine');
const rpsEngine = require('../utils/rpsEngine');
const safeCrackerEngine = require('../utils/safeCrackerEngine');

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

// 🔒 คิวล็อกลำดับการเขียนยอดเงิน (Singleton ใช้ร่วมกันทั้งสล็อต, /cron-wake, ศาล, เป่ายิ้งฉุบ, งัดเซฟ และไมโครอีเวนท์)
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

module.exports = {
  DEFAULT_AVATAR,
  CRON_BOT_ID,
  CRON_BOT_PROFILE,
  CRON_SPIN_COOLDOWN_MS,
  SOUL_BOND_MAX_SHARE,
  runWithSpinLock,
  toIsoOrNull,
  setNoCacheHeaders,
  escapeRegex,
  isBotAccount,
  isPinAuthorized,
  clampSummons,
  isUserBusyInAnyMiniGame,
  extractSpinMeta,
  tryAssignDiscordPinRole,
  ensureCronBotUser,
  loadWorldState,
  saveWorldState,
  formatPlayerDoc,
  buildPlayersRoster,
  appendEq
};