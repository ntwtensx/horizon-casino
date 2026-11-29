// server/routes/accountBankRoutes.js
// 🏦 เส้นทางสมัครสมาชิก, รหัส PIN 4 หลัก, ธนาคารฝาก–ถอน และเดินบัญชี

const crypto = require('crypto');
const express = require('express');
const { User } = require('../models');
const {
  MAX_STATEMENT_ITEMS,
  clampBank,
  calculateDeposit,
  calculateWithdraw
} = require('../utils/economy');
const liveHub = require('../utils/liveHub');
const {
  toIsoOrNull,
  setNoCacheHeaders,
  escapeRegex,
  isBotAccount,
  isPinAuthorized,
  tryAssignDiscordPinRole,
  formatPlayerDoc
} = require('./casinoContext');

const router = express.Router();
const pinVerifyAttemptMap = new Map();
const registerRateMap = new Map();

// ✨ สมัครบัญชีผู้เล่นใหม่จากหน้าเว็บ (POST /api/casino/register)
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

// 🔐 ตั้งรหัส PIN 4 หลักใหม่ (POST /api/casino/set-pin)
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

// 🔑 ตรวจสอบรหัส PIN 4 หลัก (POST /api/casino/verify-pin)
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

// 🏦 ธนาคาร: ฝากเงินเข้าธนาคาร (POST /api/casino/bank/deposit)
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

// 🏧 ธนาคาร: ถอนเงินเข้ากระเป๋า (POST /api/casino/bank/withdraw)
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

// 📜 ตรวจสอบการเดินบัญชีล่าสุด 10 รายการ (GET /api/casino/transactions/:userId)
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

module.exports = router;