// server/routes/safeRoutes.js
// 🔐 เส้นทางมินิเกมงัดตู้เซฟสุลต่าน 3 ชั้น (Cafe Safe Cracker) & ระบบปิดยอด

const express = require('express');
const { User } = require('../models');
const {
  MAX_STATEMENT_ITEMS,
  buildTransaction,
  applyBalanceDelta
} = require('../utils/economy');
const liveHub = require('../utils/liveHub');
const safeCrackerEngine = require('../utils/safeCrackerEngine');
const {
  DEFAULT_AVATAR,
  runWithSpinLock,
  setNoCacheHeaders,
  isBotAccount,
  isPinAuthorized,
  isUserBusyInAnyMiniGame,
  formatPlayerDoc
} = require('./casinoContext');

const router = express.Router();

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

// 🔍 เช็กตู้เซฟที่ค้างอยู่หรือสิทธิ์รอเปิด (GET /api/casino/safe/active/:userId)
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

// 🔓 เริ่มเปิดหน้าต่างงัดตู้เซฟ (POST /api/casino/safe/start)
router.post('/safe/start', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const { userId, pin } = req.body || {};
    const cleanUserId = String(userId || '').trim();

    if (!cleanUserId) {
      return res.status(400).json({ ok: false, error: 'ไม่พบรหัสผู้เล่นค่ะ' });
    }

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

// 🎯 กดหยุดเข็มในชั้นปัจจุบัน (POST /api/casino/safe/stop)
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

// 🔓 เสี่ยงงัดล็อกชั้นถัดไป (POST /api/casino/safe/next)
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

// 🏃 หอบเงินที่งัดได้หนีทันที (POST /api/casino/safe/cashout)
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

module.exports = router;