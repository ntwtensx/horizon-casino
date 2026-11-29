// server/eventEngine.js
// 🎰 ตัวจ่ายงานหลักเครื่องยนต์สล็อตสายโหด (แยกโมดูลใน server/events/ แล้ว • รองรับหมายศาล + เป่ายิ้งฉุบ)

const {
  BASE_ECONOMIC_UNIT,
  SPKRAN_EMOJI,
  LANDMARK_TIER_RATES,
  DEFAULT_LANDMARKS_META,
  FLAVOR_MESSAGES
} = require('./events/absurdAndMeta');
const { DAILY_EXPENSE_TUPLE, DAILY_BOON_TUPLE } = require('./events/dailyEvents');
const { generateCafeMenuForOutcome } = require('./events/cafeMenuCatalog');
const { generateBrutalChaosEvent } = require('./events/brutalEvents');
const { applyTipJarSink } = require('./utils/economy');

const {
  ALL_STAMP_CATEGORIES,
  MASTER_STAMP_CATALOG,
  getMasterStampCatalog
} = require('./events/stampCatalog');
const {
  pickRandom,
  randInt,
  formatFriendTitle,
  calculateCafeAverageWealth,
  computeRiskRefBase,
  mutDelta,
  mutBankDelta,
  mutSetWallet,
  pack,
  compileCatalogTuple
} = require('./events/eventHelpers');
const { tryTriggerSpecialMiniGame } = require('./events/specialTriggers');
const { getWindowLandmarksStatus, generateWindowLandmarkEvent } = require('./events/landmarkEvents');
const {
  generateBrutalSocialLoanEvent,
  generateBankRaidAndHeistEvent
} = require('./events/socialAndHeistEvents');
const { generateMiracleChaosEvent } = require('./events/miracleEvents');

// 🏥 เครื่องยนต์ค่าใช้จ่ายชีวิตประจำวัน & พลิกวิกฤต (รองรับ Soft Cooldown)
const generateDailyExpenseEvent = (startBal, startBank, spinMeta = {}) => {
  const boonChance = Number(spinMeta?.recentBadStreak || 0) >= 2 ? 0.42 : 0.22;
  const isBoon = Math.random() < boonChance;
  const list = isBoon ? DAILY_BOON_TUPLE : DAILY_EXPENSE_TUPLE;
  const idx = Math.floor(Math.random() * list.length);
  return compileCatalogTuple(
    list[idx],
    startBal,
    startBank,
    isBoon,
    (isBoon ? 'BN_' : 'EX_') + String(idx + 1).padStart(2, '0')
  );
};

// 🎰 หมวดมาตรฐาน: แจ็กพอต / ดวงดี / ดวงเกลือ
const generateStandardRollEvent = (roll, startBal) => {
  const gainBase = startBal > 0 ? startBal : BASE_ECONOMIC_UNIT;

  if (roll < 93.5) {
    if (Math.random() < 0.6) {
      const s1 = randInt(6, 13) * 10;
      const s2 = randInt(6, 14) * 10;
      const mult = pickRandom([2, 2, 3, 4]);
      const rawSum = s1 + s2;
      const multVal = rawSum * mult;
      const boost = Math.min(1800, Math.round(gainBase * (mult >= 3 ? 0.30 : 0.18)));
      const netDelta = Math.round(multVal + boost);
      return pack(
        'JACKPOT',
        '🤑 แจ็กพอตแตกประจำคาเฟ่',
        `รวยฟ้าผ่า รับรางวัลทวีคูณ ${mult} เท่าตัว!`,
        pickRandom(FLAVOR_MESSAGES.JACKPOT),
        netDelta,
        `ช่องแรกได้ +${s1} รวมกับช่องสอง +${s2} ได้ ${rawSum} เหรียญ ➔ นำไป × ${mult} ได้ ${multVal.toLocaleString()} เหรียญ ➔ แถมเงินขวัญถุง +${boost.toLocaleString()} = ยอดได้รับสุทธิ +${netDelta.toLocaleString()} เหรียญทอง`,
        [
          ['🪙', `+${s1}`, 'เหรียญตั้งต้น', 'win'],
          ['💎', `+${s2}`, 'โบนัสเสริมดวง', 'win'],
          ['🚀', `×${mult}`, `ทวีคูณ ${mult} เท่าตัว!`, 'mult']
        ]
      );
    }
    const s1 = randInt(5, 10) * 10;
    const s2 = randInt(5, 10) * 10;
    const pct = pickRandom([40, 60, 80, 100]);
    const pctGain = Math.min(2400, Math.max(120, Math.round((gainBase * pct) / 100)));
    const netDelta = s1 + s2 + pctGain;
    return pack(
      'JACKPOT',
      '🤑 แจ็กพอตแตกประจำคาเฟ่',
      `รวยฟ้าผ่า รับปันผลกระเป๋าตังค์พุ่ง +${pct}%!`,
      pickRandom(FLAVOR_MESSAGES.JACKPOT),
      netDelta,
      `กระเป๋ามี ${startBal.toLocaleString()} เหรียญ ➔ ได้ปันผล +${pct}% เป็นเงิน +${pctGain.toLocaleString()} เหรียญ ➔ รวมกับ +${s1} และ +${s2} = ยอดได้รับสุทธิ +${netDelta.toLocaleString()} เหรียญทอง`,
      [
        ['🪙', `+${s1}`, 'เหรียญนำโชค', 'win'],
        ['👑', `+${s2}`, 'ถุงทองบาริสต้า', 'win'],
        ['📈', `+${pct}%`, `ปันผลกระเป๋า +${pct}%`, 'mult']
      ]
    );
  }

  if (roll < 97.5) {
    const s1 = randInt(4, 11) * 10;
    const s2 = randInt(4, 10) * 10;
    if (Math.random() < 0.55) {
      const pct = pickRandom([15, 20, 25, 35]);
      const pctBonus = Math.min(750, Math.max(40, Math.round((gainBase * pct) / 100)));
      const subTotal = s1 + s2;
      const netDelta = subTotal + pctBonus;
      return pack(
        'WIN',
        '🎉 ดวงดีมีกำไร',
        `รับทรัพย์เข้ากระเป๋าพร้อมโบนัสพิเศษ +${pct}%!`,
        pickRandom(FLAVOR_MESSAGES.WIN),
        netDelta,
        `ช่องแรกได้ +${s1} รวมกับช่องสอง +${s2} ได้ ${subTotal} เหรียญ ➔ บวกโบนัส +${pct}% (+${pctBonus.toLocaleString()}) = ยอดได้รับสุทธิ +${netDelta.toLocaleString()} เหรียญทอง`,
        [
          ['🪙', `+${s1}`, 'เหรียญทอง', 'win'],
          ['🍀', `+${s2}`, 'โชคช่วยสองชั้น', 'win'],
          ['✨', `+${pct}%`, `โบนัส +${pct}%`, 'win']
        ]
      );
    }
    const s3 = randInt(4, 11) * 10;
    const netDelta = s1 + s2 + s3;
    return pack(
      'WIN',
      '🎉 ดวงดีมีกำไร',
      'ปั่นเจอเหรียญทองคำครบทั้ง 3 ช่องรวด!',
      pickRandom(FLAVOR_MESSAGES.WIN),
      netDelta,
      `ช่องแรก +${s1} ➔ บวกช่องสอง +${s2} ➔ บวกทิป +${s3} = ยอดได้รับสุทธิ +${netDelta.toLocaleString()} เหรียญทอง`,
      [
        ['🪙', `+${s1}`, 'เหรียญทอง', 'win'],
        ['🪙', `+${s2}`, 'เหรียญทอง', 'win'],
        ['🍰', `+${s3}`, 'ทิปจากอเลสเทีย', 'win']
      ]
    );
  }

  if (Math.random() < 0.50) {
    const f1 = randInt(8, 20) * 10;
    const f2 = randInt(5, 15) * 10;
    return pack(
      'ZERO',
      '💨 ดวงเกลือเรียกพี่',
      'เกือบจะรวยแล้วแต่ดันหยุดเจอหลุมดำคูณศูนย์!',
      pickRandom(FLAVOR_MESSAGES.ZERO),
      0,
      `ช่องแรกได้ +${f1} รวมกับช่องสอง +${f2} ได้ ${f1 + f2} เหรียญ ➔ นำไป × 0 ได้ 0 เหรียญ = ยอดได้รับสุทธิ 0 เหรียญทอง`,
      [
        ['🪙', `+${f1}`, 'ทำท่าจะรวย...', 'win'],
        ['💎', `+${f2}`, 'เกือบได้จับเงินก้อน...', 'win'],
        ['🕳️', '×0', 'คูณศูนย์ โมฆะทันที!', 'zero']
      ]
    );
  }

  const emptyIcons = ['🍂', '💨', '🫧', '🧻', '🦴'];
  return pack(
    'ZERO',
    '💨 ดวงเกลือเรียกพี่',
    'แย่จังไม่มีอะไรซ่อนอยู่ในรอบนี้เลยค่ะ!',
    pickRandom(FLAVOR_MESSAGES.ZERO),
    0,
    'ออก 0 ทั้ง 3 ช่อง ไม่ได้รับเหรียญเพิ่มและไม่ถูกหักเงิน = ยอดได้รับสุทธิ 0 เหรียญทอง',
    [0, 1, 2].map(() => [pickRandom(emptyIcons), '0', 'ว่างเปล่า~', 'zero'])
  );
};

// 🎰 เครื่องยนต์หลัก: สุ่มผลสล็อต 3 ช่อง
const calculateSlotOutcome = (
  currentBalance = 0,
  activePlayerId = '',
  roster = [],
  worldState = null,
  spinMeta = {}
) => {
  const state = worldState || {
    landmarks: DEFAULT_LANDMARKS_META.map((m) => ({
      ...m,
      ownerId: null,
      ownerName: '',
      tier: 0,
      curtainClosed: false
    })),
    lostWallets: [],
    timeCapsule: null,
    cursedTipJar: 400,
    soulBonds: {}
  };

  const activePlayerObj = roster.find((p) => p.userId === activePlayerId);
  const startBal = Number(currentBalance || 0);
  const startBank = Math.max(0, Number(activePlayerObj?.bankBalance || 0));
  const roll = Math.random() * 100;

  const brutalCtx = {
    pack,
    formatFriendTitle,
    computeRiskRefBase,
    calculateCafeAverageWealth,
    mutDelta,
    mutBankDelta,
    mutSetWallet,
    LANDMARK_TIER_RATES
  };

  // 1. เช็กอีเวนท์มินิเกมพิเศษก่อน (หมายศาล 8%/4%/1% • เป่ายิ้งฉุบ 5.5% • ข้ามบอท)
  let result = tryTriggerSpecialMiniGame(activePlayerObj, activePlayerId);

  // 2. หากไม่ติดมินิเกมพิเศษ สุ่มเข้าหมวดปกติทั้ง 200+ แบบ
  if (!result) {
    if (roll < 18) {
      result = generateBrutalChaosEvent({
        startBal,
        startBank,
        activePlayerId,
        roster,
        worldState: state,
        spinMeta,
        ctx: brutalCtx
      });
    } else if (roll < 37) {
      result = generateWindowLandmarkEvent(startBal, startBank, activePlayerId, roster, state);
    } else if (roll < 51) {
      result = generateBrutalSocialLoanEvent(startBal, startBank, activePlayerId, roster, state);
    } else if (roll < 66) {
      result = generateMiracleChaosEvent(startBal, startBank, activePlayerId, roster, state);
    } else if (roll < 82) {
      result = generateDailyExpenseEvent(startBal, startBank, spinMeta);
    } else if (roll < 90) {
      result =
        Number(spinMeta?.recentBadStreak || 0) >= 3
          ? generateBrutalChaosEvent({
              startBal,
              startBank,
              activePlayerId,
              roster,
              worldState: state,
              spinMeta,
              ctx: brutalCtx
            })
          : generateBankRaidAndHeistEvent(startBal, startBank, activePlayerId, roster);
    } else {
      result = generateStandardRollEvent(roll, startBal);
    }
  }

  // 🔥 กลไกลดเงินเฟ้อ
  if (
    result &&
    result.delta < 0 &&
    !result.skipTipJarSink &&
    (!result.friendMutations || result.friendMutations.length === 0)
  ) {
    result.sinkInfo = applyTipJarSink(Math.abs(result.delta), state);
  } else if (result && result.burnedExtra > 0) {
    result.sinkInfo = { tipPct: 0, toTipJar: 0, burned: result.burnedExtra };
  }

  // ☕ แนบเซ็ตเมนูคาเฟ่ 3 ช่อง
  if (result) {
    result.cafeMenu = generateCafeMenuForOutcome(result);
  }

  return result;
};

module.exports = {
  BASE_ECONOMIC_UNIT,
  SPKRAN_EMOJI,
  DEFAULT_LANDMARKS_META,
  MASTER_STAMP_CATALOG,
  STAMP_CATEGORIES: ALL_STAMP_CATEGORIES,
  getMasterStampCatalog,
  getWindowLandmarksStatus,
  formatFriendTitle,
  calculateSlotOutcome
};