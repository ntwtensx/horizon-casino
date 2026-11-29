// server/events/eventHelpers.js
// 🧰 ชุดเครื่องมือกลางสำหรับสร้างผลลัพธ์สล็อตและคำนวณฐานความเสี่ยง

const { BASE_ECONOMIC_UNIT, SPKRAN_EMOJI } = require('./absurdAndMeta');
const { stampLookupMap } = require('./stampCatalog');

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// 🏷️ จัดรูปแบบชื่อเพื่อน ("คุณ...")
const formatFriendTitle = (p) => {
  if (!p) return 'เพื่อนปริศนา';
  if (p.nickname && p.nickname.trim() !== '') return `คุณ${p.nickname.trim().replace(/^คุณ\s*/, '')}`;
  return `คุณ${p.displayName || p.username || 'สมาชิกคาเฟ่'}`;
};

// 🧮 ค่าเฉลี่ยทรัพย์สินคนทั้งคาเฟ่ (คิดรวมกระเป๋า + ธนาคาร)
const calculateCafeAverageWealth = (roster = []) => {
  if (!Array.isArray(roster) || roster.length === 0) return BASE_ECONOMIC_UNIT;
  const pos = roster
    .map((p) => Number(p.walletBalance || 0) + Math.max(0, Number(p.bankBalance || 0)))
    .filter((b) => b > 0);
  if (pos.length === 0) return BASE_ECONOMIC_UNIT;
  return Math.min(8500, Math.max(BASE_ECONOMIC_UNIT, Math.round(pos.reduce((a, v) => a + v, 0) / pos.length)));
};

// ⚖️ ฐานคำนวณความเสี่ยง: นับรวมเงินฝากธนาคาร 60%
const computeRiskRefBase = (walletBal = 0, bankBal = 0) => {
  const w = Number(walletBal || 0);
  const b = Math.max(0, Number(bankBal || 0));
  const effective = (w > 0 ? w : 0) + Math.round(b * 0.60);
  if (effective > 0) return Math.max(BASE_ECONOMIC_UNIT, effective);
  return Math.max(BASE_ECONOMIC_UNIT, Math.min(1400, Math.round(Math.abs(w) * 0.5)));
};

// ✨ จัดรูปแบบข้อความอธิบายให้ขึ้นต้นด้วยอีโมจิและปิดท้ายด้วย ✦~
const formatDesc = (rawText) => {
  if (!rawText) return `${SPKRAN_EMOJI} ลุ้นระทึกไปกับวงล้อโชคชะตาประจำคาเฟ่ค่ะ ✦~`;
  const clean = String(rawText)
    .trim()
    .replace(/^"+|"+$/g, '')
    .replace(/^(?:<a:spkran:1513650594546712706>\s*)+/, '')
    .replace(/(?:~✦|✦~|~|!)+$/g, '')
    .trim();
  return `${SPKRAN_EMOJI} ${clean} ✦~`;
};

const slot = (icon, label, sub, tone) => ({ icon, label, sub, tone });

// 💸 ตัวช่วยสร้างคำสั่งแก้ไขยอดเพื่อน (รองรับ DELTA / BANK_DELTA / SET)
const mutDelta = (p, delta, reason, walletOnly = false, txType = '') => ({
  userId: p.userId,
  fallbackName: p.displayName,
  mode: 'DELTA',
  delta: Math.round(Number(delta || 0)),
  walletOnly: Boolean(walletOnly),
  txType: txType || (delta >= 0 ? 'FRIEND_IN' : 'FRIEND_OUT'),
  reason: reason || 'รายการจากอีเวนท์คาเฟ่'
});

const mutBankDelta = (p, delta, reason, txType = '') => ({
  userId: p.userId,
  fallbackName: p.displayName,
  mode: 'BANK_DELTA',
  delta: Math.round(Number(delta || 0)),
  walletOnly: false,
  txType: txType || (delta >= 0 ? 'FRIEND_IN' : 'FRIEND_OUT'),
  reason: reason || 'รายการตู้เซฟจากอีเวนท์คาเฟ่'
});

const mutSetWallet = (p, newWalletBalance, reason, txType = 'FRIEND_SWAP') => ({
  userId: p.userId,
  fallbackName: p.displayName,
  mode: 'SET',
  newBalance: Math.round(Number(newWalletBalance || 0)),
  walletOnly: true,
  txType,
  reason: reason || 'สลับยอดกระเป๋าตังค์'
});

// 🧩 ประกอบซองผลลัพธ์ 3 ช่อง + แสตมป์
const pack = (
  outcomeType,
  categoryHeader,
  headline,
  message,
  delta,
  equationText,
  slots,
  friendMutations,
  extraFlags = {}
) => {
  const normalizedSlots = (slots || []).map((s) => (Array.isArray(s) ? slot(s[0], s[1], s[2], s[3]) : s));
  const stampId = extraFlags.stampId || '';
  const stampInfo = stampId && stampLookupMap.has(stampId) ? stampLookupMap.get(stampId) : null;
  return {
    outcomeType,
    categoryHeader,
    headline,
    message: formatDesc(message),
    delta,
    equationText,
    slots: normalizedSlots,
    ...(friendMutations ? { friendMutations } : {}),
    ...extraFlags,
    stampId,
    stampInfo
  };
};

// 👛 บันทึกกระเป๋าตังค์ที่หล่นหายลง worldState (เก็บสูงสุด 30 ใบ)
const recordLostWallet = (worldState, ownerName, amount, lostReason = 'ทำหล่นไว้หน้าร้าน') => {
  if (!worldState || amount <= 0) return;
  if (!Array.isArray(worldState.lostWallets)) worldState.lostWallets = [];
  worldState.lostWallets.push({
    ownerName: ownerName || 'เศรษฐีปริศนา',
    amount: Math.round(amount),
    lostReason,
    lostAt: Date.now()
  });
  if (worldState.lostWallets.length > 30) worldState.lostWallets.shift();
};

// ⚙️ คอมไพเลอร์ตาราง Tuple (ค่าใช้จ่าย & พลิกวิกฤตประจำวัน)
const compileCatalogTuple = (t, startBal, startBank, isBoon, stampId = '') => {
  const [min, max, [i1, l1, s1], [i2, l2, s2], [i3, s3], catHdr, headline, msg, reason, calcMode = 'FLAT'] = t;
  const refBase = computeRiskRefBase(startBal, startBank);

  if (calcMode === 'DIV' && !isBoon) {
    const div = randInt(min, max);
    const cutAmt = Math.max(50, Math.round(refBase * (1 - 1 / div)));
    return pack(
      'DIVIDER',
      catHdr,
      headline,
      msg,
      -cutAmt,
      `ฐานทรัพย์สินประเมิน ${refBase.toLocaleString()} ➔ ${reason} ถูกผ่าหาร ÷ ${div} หักไป -${cutAmt.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${cutAmt.toLocaleString()} เหรียญทอง`,
      [
        [i1, l1, s1, 'zero'],
        [i2, l2, s2, 'tax'],
        [i3, `÷${div}`, s3, 'divide']
      ],
      undefined,
      { stampId }
    );
  }
  if (calcMode === 'MULT' && isBoon) {
    const mult = randInt(min, max);
    const gainBase = startBal > 0 ? startBal : BASE_ECONOMIC_UNIT;
    const gainAmt = Math.min(3200, Math.max(220, Math.round(gainBase * (mult - 1))));
    return pack(
      'MIRACLE',
      catHdr,
      headline,
      msg,
      gainAmt,
      `กระเป๋ามี ${startBal.toLocaleString()} ➔ ${reason} รับตัวคูณ ×${mult} เพิ่มเงิน +${gainAmt.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${gainAmt.toLocaleString()} เหรียญทอง`,
      [
        [i1, l1, s1, 'zero'],
        [i2, l2, s2, 'miracle'],
        [i3, `×${mult}`, s3, 'miracle']
      ],
      undefined,
      { stampId }
    );
  }
  if (calcMode === 'PCT') {
    const pct = Math.round(randInt(min, max) / 5) * 5;
    if (isBoon) {
      const gainBase = startBal > 0 ? startBal : BASE_ECONOMIC_UNIT;
      const amt = Math.min(2600, Math.max(40, Math.round((gainBase * pct) / 100)));
      return pack(
        'MIRACLE',
        catHdr,
        headline,
        msg,
        amt,
        `กระเป๋ามี ${startBal.toLocaleString()} ➔ ${reason} ได้รับโบนัส +${pct}% เป็นเงิน +${amt.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${amt.toLocaleString()} เหรียญทอง`,
        [
          [i1, l1, s1, 'zero'],
          [i2, l2, s2, 'miracle'],
          [i3, `+${pct}%`, s3, 'miracle']
        ],
        undefined,
        { stampId }
      );
    }
    const amt = Math.max(45, Math.round((refBase * pct) / 100));
    return pack(
      amt >= 250 ? 'DIVIDER' : 'TAX',
      catHdr,
      headline,
      msg,
      -amt,
      `ฐานทรัพย์สินประเมิน ${refBase.toLocaleString()} ➔ ${reason} ถูกหักไป -${pct}% เป็นเงิน -${amt.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${amt.toLocaleString()} เหรียญทอง`,
      [
        [i1, l1, s1, 'zero'],
        [i2, l2, s2, 'tax'],
        [i3, `-${pct}%`, s3, amt >= 250 ? 'divide' : 'tax']
      ],
      undefined,
      { stampId }
    );
  }

  let val = randInt(min, max);
  if (val >= 30) val = Math.round(val / 5) * 5;
  if (isBoon) {
    return pack(
      'MIRACLE',
      catHdr,
      headline,
      msg,
      val,
      `กระเป๋ามี ${startBal.toLocaleString()} ➔ ${reason} ได้รับเงิน +${val.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${val.toLocaleString()} เหรียญทอง`,
      [
        [i1, l1, s1, 'zero'],
        [i2, l2, s2, 'miracle'],
        [i3, `+${val.toLocaleString()}`, s3, 'miracle']
      ],
      undefined,
      { stampId }
    );
  }
  const scaledLoss = Math.round((val * 1.2) / 5) * 5;
  return pack(
    scaledLoss >= 250 ? 'DIVIDER' : 'TAX',
    catHdr,
    headline,
    msg,
    -scaledLoss,
    `กระเป๋ามี ${startBal.toLocaleString()} ➔ ${reason} ต้องควักจ่าย -${scaledLoss.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${scaledLoss.toLocaleString()} เหรียญทอง`,
    [
      [i1, l1, s1, 'zero'],
      [i2, l2, s2, 'tax'],
      [i3, `-${scaledLoss.toLocaleString()}`, s3, scaledLoss >= 250 ? 'divide' : 'tax']
    ],
    undefined,
    { stampId }
  );
};

module.exports = {
  pickRandom,
  randInt,
  formatFriendTitle,
  calculateCafeAverageWealth,
  computeRiskRefBase,
  formatDesc,
  slot,
  mutDelta,
  mutBankDelta,
  mutSetWallet,
  pack,
  recordLostWallet,
  compileCatalogTuple
};