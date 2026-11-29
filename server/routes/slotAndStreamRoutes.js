// server/routes/slotAndStreamRoutes.js
// 🎰 เส้นทางสล็อตหลัก, สัญญาณไลฟ์ SSE, โหลดข้อมูลเริ่มต้น และน้องคอร์นจ๊อบปลุกเว็บ

const express = require('express');
const { User } = require('../models');
const {
  getMasterStampCatalog,
  getWindowLandmarksStatus,
  formatFriendTitle,
  calculateSlotOutcome
} = require('../eventEngine');
const {
  DEPOSIT_FEE_RATE,
  MAX_STATEMENT_ITEMS,
  clampCoins,
  clampBank,
  calculateSpinFee,
  buildTransaction,
  applyBalanceDelta,
  calculateDeposit
} = require('../utils/economy');
const liveHub = require('../utils/liveHub');
const courtEngine = require('../utils/courtEngine');
const rpsEngine = require('../utils/rpsEngine');
const safeCrackerEngine = require('../utils/safeCrackerEngine');
const microEventEngine = require('../utils/microEventEngine');
const {
  DEFAULT_AVATAR,
  CRON_BOT_ID,
  CRON_BOT_PROFILE,
  CRON_SPIN_COOLDOWN_MS,
  SOUL_BOND_MAX_SHARE,
  runWithSpinLock,
  toIsoOrNull,
  setNoCacheHeaders,
  isBotAccount,
  isPinAuthorized,
  clampSummons,
  extractSpinMeta,
  ensureCronBotUser,
  loadWorldState,
  saveWorldState,
  formatPlayerDoc,
  buildPlayersRoster,
  appendEq
} = require('./casinoContext');

const router = express.Router();
const spinCooldownMap = new Map();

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
// ⚙️ แกนกลางปั่นสล็อต (รันภายใต้ Spin Lock + มินิเกม + ไมโครอีเวนท์ + SSE ทันที)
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

    // ⚖️ การ์ดหมายศาล (สูงสุด 3 ใบ • บอทไม่สะสม)
    const grantedSummons = !isBot ? Math.max(0, Math.floor(Number(outcome.grantCourtSummons || 0))) : 0;
    const finalSummons = !isBot ? clampSummons(currentSummons + grantedSummons) : 0;

    // ✊✌️✋ ออกตั๋วเป่ายิ้งฉุบสายฟ้า
    const triggerRpsShowdown = Boolean(!isBot && outcome.triggerRpsShowdown);
    if (triggerRpsShowdown) {
      rpsEngine.grantPendingTicket(userId);
    }

    // 🔐 ออกตั๋วงัดตู้เซฟสุลต่าน
    const triggerSafeCracker = Boolean(!isBot && outcome.triggerSafeCracker && outcome.safeTarget?.userId);
    if (triggerSafeCracker) {
      safeCrackerEngine.grantPendingHeist(userId, outcome.safeTarget);
    }

    // ⚡ ออกตั๋วไมโครอีเวนท์บนการ์ด (ตบยุง / ตู้กดน้ำปังย่า / แมวส้มเขี่ยแก้ว)
    const microEventKind = !isBot && outcome.microEventKind ? String(outcome.microEventKind) : '';
    const microEvent = microEventKind ? microEventEngine.createPendingMicro(userId, microEventKind) : null;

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
      triggerSafeCracker ||
      Boolean(microEvent)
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
      microEvent,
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
// ⏰ ระบบปลุกเว็บ + น้องคอร์นจ๊อบโยกสล็อตอัตโนมัติ (GET /api/casino/cron-wake)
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
// 📡 ดึงข้อมูลเริ่มต้น (GET /api/casino/init)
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
// 🎰 ปั่นสล็อต 3 ช่องสำหรับผู้เล่นทั่วไป (POST /api/casino/spin)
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