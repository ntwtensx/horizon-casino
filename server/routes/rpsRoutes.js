// server/routes/rpsRoutes.js
// ✊✌️✋ เส้นทางเป่ายิ้งฉุบสายฟ้าคาเฟ่ (Cafe RPS Showdown) & ระบบปิดยอด 25%–75%

const express = require('express');
const { User } = require('../models');
const {
  MAX_STATEMENT_ITEMS,
  clampBank,
  buildTransaction,
  applyBalanceDelta
} = require('../utils/economy');
const liveHub = require('../utils/liveHub');
const rpsEngine = require('../utils/rpsEngine');
const {
  CRON_BOT_ID,
  runWithSpinLock,
  setNoCacheHeaders,
  isBotAccount,
  isPinAuthorized,
  isUserBusyInAnyMiniGame,
  ensureCronBotUser,
  formatPlayerDoc,
  buildPlayersRoster
} = require('./casinoContext');

const router = express.Router();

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

// 📋 รายชื่อเป้าหมายที่ออนไลน์อยู่ + น้องคอร์นจ๊อบ (GET /api/casino/rps/targets)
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

// 🔍 เช็กโต๊ะเป่ายิ้งฉุบที่ค้างอยู่ (GET /api/casino/rps/active/:userId)
router.get('/rps/active/:userId', (req, res) => {
  setNoCacheHeaders(res);
  const userId = String(req.params.userId || '').trim();
  const match = userId ? rpsEngine.getActiveMatchForUser(userId) : null;
  res.status(200).json({ ok: true, match });
});

// 🥊 เปิดโต๊ะท้าดวลเป่ายิ้งฉุบ (POST /api/casino/rps/challenge)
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

// ✋ ส่งตัวเลือก ค้อน / กรรไกร / กระดาษ (POST /api/casino/rps/pick)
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

module.exports = router;