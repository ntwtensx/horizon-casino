// server/routes/microRoutes.js
// ⚡ เส้นทางปิดผล 3 ไมโครอีเวนท์บนการ์ดสล็อต (ตบยุง • ตู้กดน้ำปังย่า • แมวส้มเขี่ยแก้ว)

const express = require('express');
const { User } = require('../models');
const {
  MAX_STATEMENT_ITEMS,
  clampBank,
  buildTransaction,
  applyBalanceDelta,
  applyTipJarSink
} = require('../utils/economy');
const liveHub = require('../utils/liveHub');
const microEventEngine = require('../utils/microEventEngine');
const {
  DEFAULT_AVATAR,
  runWithSpinLock,
  setNoCacheHeaders,
  isBotAccount,
  isPinAuthorized,
  loadWorldState,
  saveWorldState,
  formatPlayerDoc
} = require('./casinoContext');

const router = express.Router();

// ⚡ บันทึกผลไมโครอีเวนท์ (POST /api/casino/micro/resolve)
router.post('/micro/resolve', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const body = req.body || {};
    const cleanUserId = String(body.userId || '').trim();
    const cleanMicroId = String(body.microId || '').trim();

    if (!cleanUserId || !cleanMicroId) {
      return res.status(400).json({ ok: false, error: 'ข้อมูลไมโครอีเวนท์ไม่ครบถ้วนค่ะ' });
    }

    const preDoc = await User.findOne({ discordId: cleanUserId }).select('casinoPin accountType').lean();
    if (!preDoc) {
      return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีสมาชิกนี้ค่ะ' });
    }
    if (isBotAccount(preDoc, cleanUserId)) {
      return res.status(403).json({ ok: false, error: 'บอทไม่สามารถกดเล่นไมโครอีเวนท์ได้ค่ะ' });
    }
    if (!isPinAuthorized(preDoc, body.pin)) {
      return res.status(403).json({ ok: false, error: 'รหัสผ่าน 4 หลักไม่ถูกต้อง กรุณายืนยันตัวตนใหม่ค่ะ 🔒' });
    }

    const evalPayload = body.payload && typeof body.payload === 'object' ? body.payload : body;
    const evalRes = microEventEngine.consumeAndEvaluate(cleanMicroId, cleanUserId, evalPayload);
    if (!evalRes.ok) {
      return res.status(400).json(evalRes);
    }

    const settled = await runWithSpinLock(async () => {
      const [freshUser, worldState] = await Promise.all([
        User.findOne({ discordId: cleanUserId }).lean(),
        loadWorldState()
      ]);

      if (!freshUser) {
        return { ok: false, error: 'ไม่พบบัญชีสมาชิกนี้ค่ะ' };
      }

      const delta = Math.round(Number(evalRes.delta || 0));
      const balCalc = applyBalanceDelta({
        walletBalance: freshUser.walletBalance,
        bankBalance: freshUser.bankBalance,
        delta,
        walletOnly: delta >= 0
      });

      let sinkInfo = null;
      if (delta < 0) {
        sinkInfo = applyTipJarSink(Math.abs(delta), worldState);
        await saveWorldState(worldState);
      }

      const tx = buildTransaction({
        type: delta >= 0 ? 'SPIN_WIN' : 'SPIN_LOSS',
        title: evalRes.headline || evalRes.badge || '⚡ ผลไมโครอีเวนท์คาเฟ่',
        walletDelta: balCalc.walletDelta,
        bankDelta: balCalc.bankDelta,
        walletAfter: balCalc.newWallet,
        bankAfter: balCalc.newBank,
        burned: Number(sinkInfo?.burned || 0)
      });

      const updatedUser = await User.findOneAndUpdate(
        { discordId: cleanUserId },
        {
          $set: { walletBalance: balCalc.newWallet, bankBalance: balCalc.newBank },
          $push: { transactions: { $each: [tx], $slice: -MAX_STATEMENT_ITEMS } }
        },
        { new: true }
      ).lean();

      const formatted = formatPlayerDoc(updatedUser);
      const bankAfter = clampBank(updatedUser.bankBalance);

      liveHub.broadcast('MICRO_RESOLVED', {
        userId: cleanUserId,
        displayName: formatted.nickname || formatted.displayName,
        avatar: formatted.avatar || DEFAULT_AVATAR,
        kind: evalRes.kind,
        grade: evalRes.grade,
        badge: evalRes.badge,
        headline: evalRes.headline,
        delta,
        walletDelta: balCalc.walletDelta,
        bankDelta: balCalc.bankDelta,
        walletBalance: updatedUser.walletBalance,
        bankBalance: bankAfter,
        tipJar: worldState.cursedTipJar
      });

      return {
        ok: true,
        result: evalRes,
        walletBalance: updatedUser.walletBalance,
        bankBalance: bankAfter,
        walletDelta: balCalc.walletDelta,
        bankDelta: balCalc.bankDelta,
        usedBank: balCalc.usedBank,
        tipJar: worldState.cursedTipJar,
        sinkInfo
      };
    });

    if (!settled.ok) {
      return res.status(404).json(settled);
    }

    res.status(200).json(settled);
  } catch (err) {
    console.error('[Micro Resolve Error]:', err);
    res.status(500).json({ ok: false, error: 'ไม่สามารถบันทึกผลไมโครอีเวนท์ได้ในขณะนี้ค่ะ' });
  }
});

module.exports = router;