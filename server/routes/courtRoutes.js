// server/routes/courtRoutes.js
// ⚖️ เส้นทางศาลคาเฟ่ (Courtroom Duel) & ระบบโอนเงินคำพิพากษา

const express = require('express');
const { User } = require('../models');
const {
  MAX_STATEMENT_ITEMS,
  buildTransaction,
  applyBalanceDelta
} = require('../utils/economy');
const liveHub = require('../utils/liveHub');
const courtEngine = require('../utils/courtEngine');
const {
  CRON_BOT_ID,
  runWithSpinLock,
  setNoCacheHeaders,
  isBotAccount,
  isPinAuthorized,
  clampSummons,
  isUserBusyInAnyMiniGame,
  ensureCronBotUser,
  formatPlayerDoc,
  buildPlayersRoster
} = require('./casinoContext');

const router = express.Router();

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

// 📋 รายชื่อเป้าหมายที่ออนไลน์อยู่ + บอสน้องคอร์นจ๊อบ (GET /api/casino/court/targets)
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

// 🔍 เช็กคดีค้างในศาล (GET /api/casino/court/active/:userId)
router.get('/court/active/:userId', (req, res) => {
  setNoCacheHeaders(res);
  const userId = String(req.params.userId || '').trim();
  const match = userId ? courtEngine.getActiveMatchForUser(userId) : null;
  res.status(200).json({ ok: true, match });
});

// 📨 ยื่นหมายศาลสั่งฟ้อง (POST /api/casino/court/challenge)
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

// ✅ กดยืนยันพร้อมขึ้นศาล (POST /api/casino/court/ready)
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

// 🖱️ ส่งคลิกรัวดันแถบสีแบบ Batch (POST /api/casino/court/tap)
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

module.exports = router;