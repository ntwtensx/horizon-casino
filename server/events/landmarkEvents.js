// server/events/landmarkEvents.js
// 🏰 เครื่องยนต์ตลาดหุ้น "แลนด์มาร์กริมหน้าต่างคาเฟ่ 5 โซน"

const { LANDMARK_TIER_RATES, DEFAULT_LANDMARKS_META } = require('./absurdAndMeta');
const {
  pickRandom,
  formatFriendTitle,
  calculateCafeAverageWealth,
  mutDelta,
  pack
} = require('./eventHelpers');

// 📡 สรุปสถานะแลนด์มาร์ก 5 โซนสำหรับหน้าเว็บ
const getWindowLandmarksStatus = (landmarks = [], roster = []) => {
  const source =
    Array.isArray(landmarks) && landmarks.length > 0
      ? landmarks
      : DEFAULT_LANDMARKS_META.map((m) => ({
          ...m,
          ownerId: null,
          ownerName: '',
          tier: 0,
          curtainClosed: false
        }));

  return source.map((lm) => {
    let resolvedOwnerName = lm.ownerName || '';
    if (lm.ownerId && Array.isArray(roster) && roster.length > 0) {
      const ownerObj = roster.find((p) => p.userId === lm.ownerId);
      if (ownerObj) {
        resolvedOwnerName = formatFriendTitle(ownerObj);
        lm.ownerName = resolvedOwnerName;
      }
    }
    const isOwned = Boolean(lm.ownerId && lm.tier > 0);
    return {
      id: lm.id,
      icon: lm.icon,
      name: lm.name,
      owned: isOwned,
      ownerId: lm.ownerId || null,
      ownerName: isOwned ? resolvedOwnerName || 'ผู้ถือหุ้นลึกลับ' : '',
      tier: isOwned ? lm.tier : 0,
      pct: isOwned ? LANDMARK_TIER_RATES[lm.tier] || 17 : 0,
      curtainClosed: Boolean(lm.curtainClosed)
    };
  });
};

const generateWindowLandmarkEvent = (startBal, startBank, activePlayerId, roster, worldState) => {
  const activePlayerObj = roster.find((p) => p.userId === activePlayerId);
  const myTitle = formatFriendTitle(activePlayerObj);
  const otherPlayers = roster.filter((p) => p.userId !== activePlayerId);
  const cafeAvg = calculateCafeAverageWealth(roster);

  const lm = pickRandom(worldState.landmarks);
  const lmFullTitle = `${lm.icon} ${lm.name}`;
  let currentOwnerObj = lm.ownerId ? roster.find((p) => p.userId === lm.ownerId) : null;
  if (lm.ownerId && !currentOwnerObj && lm.ownerId !== activePlayerId) {
    currentOwnerObj = {
      userId: lm.ownerId,
      displayName: lm.ownerName || 'ผู้ถือหุ้น',
      walletBalance: cafeAvg,
      bankBalance: 0
    };
  }

  // 🟢 กรณีที่ 1: โต๊ะริมหน้าต่างโซนนี้ยังไม่มีผู้ถือครอง
  if (!lm.ownerId || lm.tier <= 0) {
    lm.ownerId = activePlayerId;
    lm.ownerName = myTitle;
    lm.tier = 1;
    lm.curtainClosed = false;
    const rate1 = LANDMARK_TIER_RATES[1];
    return pack(
      'MIRACLE',
      `🏰 คำเชิญถือหุ้นพิเศษริมหน้าต่าง ${lmFullTitle}`,
      `ได้รับสิทธิ์เป็นผู้ถือครองหุ้น "${lmFullTitle}" ขั้นที่ 1 (${rate1}%) ฟรีทันที!`,
      `ดวงมหาเศรษฐีพุ่งชนเต็มๆ ค่ะ! อเลสเทียมอบซองคำเชิญถือหุ้นพิเศษให้คุณขึ้นเป็นเจ้าของโต๊ะริมหน้าต่างโซน "${lmFullTitle}" ขั้นที่ 1 แบบฟรีๆ ต่อจากนี้ถ้ามีใครแวะมานั่งจิบกาแฟชมวิวโต๊ะนี้ เตรียมรับส่วนแบ่ง ${rate1}% เข้ากระเป๋าได้เลยนะคะ`,
      0,
      `โต๊ะริมหน้าต่างโซน ${lmFullTitle} ยังไม่มีเจ้าของ ➔ ปั่นสล็อตเจอซองคำเชิญถือหุ้นพอดี ได้ขึ้นเป็นผู้ถือครองหุ้นขั้นที่ 1 (${rate1}%) ฟรีเลย! = ยอดได้รับสุทธิ 0 เหรียญทอง`,
      [
        [lm.icon, lm.name, 'โต๊ะนี้ยังไม่มีเจ้าของ', 'win'],
        ['📜', 'คำเชิญถือหุ้น!', 'รับสิทธิ์ถือครองฟรี', 'miracle'],
        ['👑', `ถือหุ้น ${rate1}%`, 'ขั้นที่ 1 • รอรับปันผล!', 'miracle']
      ],
      undefined,
      { stampId: `LM_OWN_${lm.id}`, txType: 'LANDMARK' }
    );
  }

  // 🟡 กรณีที่ 2: ผู้เล่นที่ปั่นสล็อต คือ "เจ้าของหุ้นโซนนี้เอง"
  if (lm.ownerId === activePlayerId) {
    const currentRate = LANDMARK_TIER_RATES[lm.tier] || 17;
    const ownerRoll = Math.random();

    if (ownerRoll < 0.32) {
      const maintCost = Math.max(90, Math.round((cafeAvg * (currentRate * 0.55)) / 100));
      return pack(
        maintCost >= 280 ? 'DIVIDER' : 'TAX',
        `🧰 บิลค่าบำรุงรักษาแลนด์มาร์ก ${lmFullTitle}`,
        `ถึงรอบจ่ายค่าทำสวนและภาษีที่ดิน "${lmFullTitle}" -${maintCost.toLocaleString()} เหรียญ!`,
        `ถือหุ้นโต๊ะสวยก็มีภาระค่าดูแลนะคะ! อเลสเทียยื่นบิลค่าเช็ดกระจก รดน้ำต้นไม้ และภาษีที่ดินริมหน้าต่างโซน "${lmFullTitle}" ขั้นที่ ${lm.tier} ให้คุณจ่ายทันที ไม่งั้นเดี๋ยววิวจะรกค่ะ`,
        -maintCost,
        `คุณเป็นเจ้าของโต๊ะ ${lmFullTitle} ขั้นที่ ${lm.tier} (${currentRate}%) ➔ จ่ายค่าบำรุงรักษาประจำรอบ -${maintCost.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${maintCost.toLocaleString()} เหรียญทอง`,
        [
          [lm.icon, `ขั้นที่ ${lm.tier} (${currentRate}%)`, 'เจ้าของต้องดูแลวิว', 'zero'],
          ['🧰', 'บิลค่าบำรุงรักษา!', 'เช็ดกระจก & ภาษีที่ดิน', 'tax'],
          ['💸', `-${maintCost.toLocaleString()}`, 'จ่ายค่าดูแลโต๊ะสวย!', 'divide']
        ],
        undefined,
        { stampId: 'BR_01', txType: 'LANDMARK' }
      );
    }

    if (ownerRoll < 0.76) {
      if (lm.tier < 3) {
        const oldTier = lm.tier;
        const oldRate = LANDMARK_TIER_RATES[oldTier];
        lm.tier += 1;
        lm.ownerName = myTitle;
        lm.curtainClosed = false;
        const newRate = LANDMARK_TIER_RATES[lm.tier];
        return pack(
          'JACKPOT',
          `📈 เลื่อนขั้นหุ้นแลนด์มาร์ก ${lmFullTitle}`,
          `อัปเกรดหุ้น "${lmFullTitle}" จากขั้นที่ ${oldTier} (${oldRate}%) ➔ ขั้นที่ ${lm.tier} (${newRate}%) สำเร็จ!`,
          `คุณปั่นสล็อตเจอโฉนดโต๊ะริมหน้าต่างโซน "${lmFullTitle}" ของตัวเองซ้ำอีกครั้ง! อเลสเทียเลยช่วยจัดสวนแต่งวิวใหม่ให้หรูกว่าเดิม เลื่อนขั้นหุ้นของคุณพุ่งขึ้นเป็นขั้นที่ ${lm.tier} รอเก็บค่าริมหน้าต่างได้สูงถึง ${newRate}% เลยค่ะ`,
          0,
          `คุณถือหุ้นโต๊ะ ${lmFullTitle} ขั้นที่ ${oldTier} (${oldRate}%) อยู่แล้ว ➔ ปั่นเจอโต๊ะเดิมของตัวเอง เลยได้เลื่อนขั้นหุ้นขึ้นเป็นขั้นที่ ${lm.tier} (${newRate}%) ทันที! = ยอดได้รับสุทธิ 0 เหรียญทอง`,
          [
            [lm.icon, `เดิม ${oldRate}%`, `หุ้นขั้นที่ ${oldTier} ของคุณ`, 'win'],
            ['📈', 'เลื่อนขั้นหุ้น!', `อัปเกรดสู่ขั้นที่ ${lm.tier}`, 'mult'],
            ['👑', `พุ่งเป็น ${newRate}%!`, `เก็บค่าชมวิว ${newRate}%!`, 'miracle']
          ],
          undefined,
          { stampId: 'LM_ACT_UPGRADE', txType: 'LANDMARK' }
        );
      }
      const dividend = Math.min(2600, Math.max(180, Math.round((cafeAvg * 50) / 100)));
      return pack(
        'JACKPOT',
        `🥂 ปันผลผู้ถือหุ้นใหญ่ริมหน้าต่าง ${lmFullTitle}`,
        `หุ้น "${lmFullTitle}" อยู่ขั้นสูงสุด (68%) แล้ว รับเงินปันผลพิเศษ +${dividend.toLocaleString()} เหรียญ!`,
        `โต๊ะริมหน้าต่างโซน "${lmFullTitle}" ของคุณอัปเกรดเต็มขั้น 68% จนสวยที่สุดในคาเฟ่ไปแล้วค่ะ! อเลสเทียเลยจ่ายเช็คเงินปันผลผู้ถือหุ้นใหญ่เข้ากระเป๋าคุณทันทีเลยค่ะ`,
        dividend,
        `โต๊ะ ${lmFullTitle} ของคุณอยู่ขั้นที่ 3 (68%) สูงสุดแล้ว ➔ รับเงินปันผลหุ้นใหญ่ +${dividend.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${dividend.toLocaleString()} เหรียญทอง`,
        [
          [lm.icon, 'ขั้นสูงสุด 68%', lm.name, 'mult'],
          ['🥂', 'ปันผลหุ้นใหญ่!', `ยอดเฉลี่ยร้าน ${cafeAvg.toLocaleString()}`, 'miracle'],
          ['💰', `+${dividend.toLocaleString()}`, 'รับปันผลเข้ากระเป๋า!', 'miracle']
        ],
        undefined,
        { stampId: 'LM_ACT_DIVIDEND', txType: 'LANDMARK' }
      );
    }

    if (ownerRoll < 0.88 && otherPlayers.length > 0) {
      const luckyFriend = pickRandom(otherPlayers);
      const fTitle = formatFriendTitle(luckyFriend);
      const keptTier = lm.tier;
      lm.ownerId = luckyFriend.userId;
      lm.ownerName = fTitle;
      lm.curtainClosed = false;
      return pack(
        'ZERO',
        `🎁 อีเวนต์อยู่ๆ ก็ไม่อยากได้หุ้น ${lmFullTitle}`,
        `อยู่ๆ ก็ไม่อยากได้หุ้น "${lmFullTitle}" (${currentRate}%) จึงเซ็นมอบให้ "${fTitle}" ฟรีทันที!`,
        `อารมณ์ติสต์เข้าสิงกะทันหันค่ะ! คุณนั่งมองวิว "${lmFullTitle}" แล้วบ่นพึมพำว่า อยู่ๆ ก็ไม่อยากได้หุ้นโต๊ะนี้แล้วอะ เลยเซ็นโอนใบหุ้นขั้นที่ ${keptTier} (${currentRate}%) ยกให้ "${fTitle}" ไปถือครองกินปันผลต่อแบบฟรีๆ เลยค่ะ`,
        0,
        `คุณถือหุ้นโต๊ะ ${lmFullTitle} ขั้นที่ ${keptTier} (${currentRate}%) ➔ เซ็นยกหุ้นให้ ${fTitle} ไปดูแลต่อฟรีๆ! = ยอดได้รับสุทธิ 0 เหรียญทอง`,
        [
          [lm.icon, `หุ้น ${currentRate}%`, 'ของเดิมของคุณ', 'zero'],
          ['🤪', 'ไม่อยากได้แล้ว!', 'เซ็นยกให้เพื่อนฟรีๆ', 'tax'],
          ['🎁', `มอบให้ ${fTitle}`, 'รับส้มหล่นไปเต็มๆ!', 'miracle']
        ],
        undefined,
        { stampId: 'LM_ACT_GIFT', txType: 'LANDMARK' }
      );
    }

    const payout = Math.min(2200, Math.max(150, Math.round(((cafeAvg * currentRate) / 100) * 1.3)));
    const soldTier = lm.tier;
    lm.ownerId = null;
    lm.ownerName = '';
    lm.tier = 0;
    lm.curtainClosed = false;
    return pack(
      'MIRACLE',
      `🔨 ขายทอดตลาดหุ้นริมหน้าต่าง ${lmFullTitle}`,
      `ขายทอดตลาดหุ้น "${lmFullTitle}" (${currentRate}%) รับเงินสด +${payout.toLocaleString()} เหรียญ!`,
      `อยู่ๆ คุณก็นึกอยากถือเงินสดมากกว่าถือหุ้น เลยขายทอดตลาดหุ้นโต๊ะริมหน้าต่างโซน "${lmFullTitle}" ขั้นที่ ${soldTier} (${currentRate}%) คืนให้ทางร้าน! ส่วนโต๊ะนี้ก็ว่างลงรอคนดวงดีมาจับจองต่อค่ะ`,
      payout,
      `ขายทอดตลาดหุ้นโต๊ะ ${lmFullTitle} ขั้นที่ ${soldTier} (${currentRate}%) ➔ รับเงินสด +${payout.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${payout.toLocaleString()} เหรียญทอง`,
      [
        [lm.icon, `หุ้นขั้น ${soldTier} (${currentRate}%)`, 'อยู่ๆ ก็ไม่อยากถือไว้', 'win'],
        ['🔨', 'ขายทอดตลาด!', 'จะมีใครมาจับจองต่อนะ', 'miracle'],
        ['🤑', `+${payout.toLocaleString()}`, `รับเงินสดตาม ${currentRate}%!`, 'miracle']
      ],
      undefined,
      { stampId: 'LM_ACT_SELL', txType: 'LANDMARK' }
    );
  }

  // 🔴 กรณีที่ 3: โต๊ะริมหน้าต่างโซนนี้มีเจ้าของอยู่แล้ว และคนอื่นปั่นมาเจอ
  const ownerTitle = currentOwnerObj ? formatFriendTitle(currentOwnerObj) : lm.ownerName || 'ผู้ถือหุ้น';
  const baseRate = LANDMARK_TIER_RATES[lm.tier] || 17;
  const ownedCountByHolder = worldState.landmarks.filter((x) => x.ownerId === lm.ownerId && x.tier > 0).length;
  const monopolyBonusPct = ownedCountByHolder >= 3 ? 15 : 0;
  const effectiveTollRate = baseRate + monopolyBonusPct;

  if (lm.curtainClosed) {
    lm.curtainClosed = false;
    return pack(
      'ZERO',
      `🪟 ผ้าม่านริมหน้าต่างปิดอยู่ ${lmFullTitle}`,
      `แวะนั่งโต๊ะ "${lmFullTitle}" ของ "${ownerTitle}" แต่ผ้าม่านปิดอยู่ เลยไม่ต้องเสียค่านั่งชมวิวค่ะ!`,
      `คุณเดินไปนั่งที่โต๊ะริมหน้าต่างโซน "${lmFullTitle}" ของ "${ownerTitle}" แต่โชคดีมากที่มีคนแอบรูดผ้าม่านทึบแสงปิดไว้ตั้งแต่รอบก่อน คุณเลยรอดค่าริมหน้าต่าง ${effectiveTollRate}% หวุดหวิด แถมช่วยเปิดผ้าม่านรับลมคืนให้เรียบร้อยค่ะ`,
      0,
      `แวะนั่งโต๊ะ ${lmFullTitle} ของ ${ownerTitle} ➔ โชคดีผ้าม่านปิดอยู่เลยรอดค่าชมวิวฟรี! = ยอดได้รับสุทธิ 0 เหรียญทอง`,
      [
        [lm.icon, lm.name, `โต๊ะของ ${ownerTitle}`, 'zero'],
        ['🪟', 'ผ้าม่านปิดอยู่!', 'มองไม่เห็นวิวข้างนอก', 'win'],
        ['✨', 'ฟรี 0 เหรียญ!', 'รอดค่าชมวิวหวุดหวิด!', 'zero']
      ],
      undefined,
      { stampId: 'LM_ACT_CURTAIN', txType: 'LANDMARK' }
    );
  }

  const actionRoll = Math.random() * 100;

  if (actionRoll < 52) {
    const tollAmt = Math.max(55, Math.round((cafeAvg * effectiveTollRate) / 100));
    const ownerNet = Math.max(10, Math.round(tollAmt * 0.90));
    const burnedTax = tollAmt - ownerNet;
    const mutList = currentOwnerObj
      ? [mutDelta(currentOwnerObj, ownerNet, `😍 รับค่าชมวิว ${lmFullTitle} จาก ${myTitle} (หักภาษีร้าน 10%)`, false, 'LANDMARK')]
      : [];
    const synergyNote =
      monopolyBonusPct > 0 ? ` (รวมโบนัสเจ้าพ่อถือครอง ${ownedCountByHolder} โต๊ะ +${monopolyBonusPct}%)` : '';
    return pack(
      tollAmt >= 250 ? 'DIVIDER' : 'TAX',
      `😍 โต๊ะวิวนี้สวยจังอยากนั่งจังเลย ${lmFullTitle}`,
      `แวะนั่งชมวิว "${lmFullTitle}" จ่ายค่าริมหน้าต่าง ${effectiveTollRate}% ให้ "${ownerTitle}"!`,
      `โต๊ะริมหน้าต่างโซน "${lmFullTitle}" (${lm.viewDesc}) สวยสะกดใจจนคุณอดใจไม่ไหว! เลยต้องควักจ่ายค่าริมหน้าต่างขั้นที่ ${lm.tier} คิดเป็น ${effectiveTollRate}% จากยอดเฉลี่ยของคนในร้าน โอนให้ "${ownerTitle}" ทันทีเลยค่ะ`,
      -tollAmt,
      `แวะนั่งชมวิวโต๊ะ ${lmFullTitle} ของ ${ownerTitle} (ขั้นที่ ${lm.tier}) ➔ จ่ายค่าริมหน้าต่าง -${effectiveTollRate}%${synergyNote} เป็นเงิน -${tollAmt.toLocaleString()} เหรียญ (โอนให้ ${ownerTitle} +${ownerNet.toLocaleString()} • ภาษีร้านเผาทิ้ง ${burnedTax.toLocaleString()}) = ยอดหักสุทธิ -${tollAmt.toLocaleString()} เหรียญทอง`,
      [
        [lm.icon, 'วิวสวยจังเลย~', `โต๊ะของ ${ownerTitle}`, 'zero'],
        ['🪑', `ขั้นที่ ${lm.tier} (${effectiveTollRate}%)`, `เฉลี่ยร้าน ${cafeAvg.toLocaleString()}`, 'tax'],
        ['💸', `-${tollAmt.toLocaleString()}`, `จ่ายให้ ${ownerTitle}!`, 'divide']
      ],
      mutList,
      { stampId: 'LM_ACT_TOLL', txType: 'LANDMARK', burnedExtra: burnedTax }
    );
  }

  if (actionRoll < 62) {
    const seizedTier = lm.tier;
    lm.ownerId = activePlayerId;
    lm.ownerName = myTitle;
    return pack(
      'MIRACLE',
      `⚖️ ฟ้องร้องขอเป็นผู้ถือครอง ${lmFullTitle}`,
      `ชนะคดีฟ้องร้อง! ยึดหุ้น "${lmFullTitle}" ขั้นที่ ${seizedTier} (${baseRate}%) มาจาก "${ownerTitle}" สำเร็จ!`,
      `คุณยื่นคำร้องต่อศาลปกครองคาเฟ่ว่า "${ownerTitle}" นั่งจิบกาแฟบังวิวริมหน้าต่างโซน "${lmFullTitle}" นานเกินไป! อเลสเทียพิจารณาแล้วสั่งโอนย้ายหุ้นขั้นที่ ${seizedTier} (${baseRate}%) ทั้งก้อนมาให้คุณทันทีเลยค่ะ`,
      0,
      `ยื่นฟ้องร้องขอเป็นผู้ถือครองโต๊ะ ${lmFullTitle} จาก ${ownerTitle} ➔ ชนะคดี! ได้รับโอนหุ้นขั้นที่ ${seizedTier} (${baseRate}%) ทันที! = ยอดได้รับสุทธิ 0 เหรียญทอง`,
      [
        ['⚖️', 'ยื่นฟ้องศาลคาเฟ่!', `ฟ้อง ${ownerTitle}`, 'win'],
        ['🔨', 'ชนะคดีเฉยเลย!', 'โอนย้ายหุ้นทั้งก้อน', 'miracle'],
        [lm.icon, `ยึดหุ้น ${baseRate}%!`, `คุณเป็นเจ้าของขั้นที่ ${seizedTier}!`, 'miracle']
      ],
      undefined,
      { stampId: 'LM_ACT_SUE_TAKE', txType: 'LANDMARK' }
    );
  }

  if (actionRoll < 72) {
    const halfRate = baseRate / 2;
    const fineAmt = Math.max(40, Math.round((cafeAvg * halfRate) / 100));
    const oldTier = lm.tier;
    const mutList = currentOwnerObj
      ? [mutDelta(currentOwnerObj, -fineAmt, `💢 โดน ${myTitle} ฟ้องปลดแลนด์มาร์ก ${lmFullTitle}`, false, 'LANDMARK')]
      : [];
    lm.ownerId = null;
    lm.ownerName = '';
    lm.tier = 0;
    lm.curtainClosed = false;
    return pack(
      'MIRACLE',
      `💢 ฟ้องร้องไม่ชอบขี้หน้าผู้ถือครอง ${lmFullTitle}`,
      `ฟ้องปลด "${ownerTitle}" พ้นสภาพผู้ถือหุ้น "${lmFullTitle}" แถมริบค่าปรับมา +${fineAmt.toLocaleString()} เหรียญ!`,
      `คุณเห็น "${ownerTitle}" นั่งเก๊กจิบกาแฟอยู่ริมหน้าต่างแล้วหมั่นไส้ เลยยื่นฟ้องอเลสเทีย! อเลสเทียสั่งปลด "${ownerTitle}" พ้นสภาพเจ้าของโต๊ะทันที แถมปรับเงินครึ่งขั้น (${halfRate}%) มาจ่ายเป็นค่าทำขวัญให้คุณด้วยค่ะ`,
      fineAmt,
      `ยื่นฟ้องปลด ${ownerTitle} เจ้าของโต๊ะ ${lmFullTitle} ขั้นที่ ${oldTier} (${baseRate}%) ➔ ริบค่าปรับครึ่งขั้น (${halfRate}%) มาให้คุณ +${fineAmt.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${fineAmt.toLocaleString()} เหรียญทอง`,
      [
        ['💢', `หมั่นไส้ ${ownerTitle}!`, `หุ้นขั้นที่ ${oldTier} (${baseRate}%)`, 'tax'],
        ['🚫', 'โดนปลดพ้นสภาพ!', 'โต๊ะนี้ว่างแล้วนะ', 'miracle'],
        ['🤑', `+${fineAmt.toLocaleString()}`, `รับค่าปรับครึ่งขั้น (${halfRate}%)!`, 'miracle']
      ],
      mutList,
      { stampId: 'LM_ACT_SUE_KICK', txType: 'LANDMARK' }
    );
  }

  if (actionRoll < 83) {
    const halfRate = baseRate * 0.65;
    const buyoutCost = Math.max(50, Math.round((cafeAvg * halfRate) / 100));
    const newTier = Math.min(3, lm.tier + 1);
    const newRate = LANDMARK_TIER_RATES[newTier];
    const mutList = currentOwnerObj
      ? [mutDelta(currentOwnerObj, buyoutCost, `💼 ${myTitle} ทุ่มซื้อทับแลนด์มาร์ก ${lmFullTitle}`, false, 'LANDMARK')]
      : [];
    lm.ownerId = activePlayerId;
    lm.ownerName = myTitle;
    lm.tier = newTier;
    lm.curtainClosed = false;
    return pack(
      'MIRACLE',
      `💼 ซื้อทับเทคโอเวอร์แลนด์มาร์ก ${lmFullTitle}`,
      `ทุ่มเงินซื้อทับ "${lmFullTitle}" จาก "${ownerTitle}" พร้อมอัปเกรดหุ้นเป็นขั้นที่ ${newTier} (${newRate}%)!`,
      `วิถีนักลงทุนสายเปย์! คุณวางถุงเหรียญทองจำนวน ${buyoutCost.toLocaleString()} เหรียญ ซื้อทับสิทธิ์โซน "${lmFullTitle}" มาจาก "${ownerTitle}" แบบดื้อๆ พร้อมสั่งอัปเกรดหุ้นขึ้นเป็นขั้นที่ ${newTier} (${newRate}%) ทันทีค่ะ`,
      -buyoutCost,
      `ควักเงินซื้อทับสิทธิ์จำนวน -${buyoutCost.toLocaleString()} เหรียญ จ่ายให้ ${ownerTitle} ➔ ยึดครองโต๊ะ ${lmFullTitle} พร้อมอัปเกรดหุ้นเป็น ${newRate}%! = ยอดหักสุทธิ -${buyoutCost.toLocaleString()} เหรียญทอง`,
      [
        ['💼', 'ทุ่มซื้อทับ!', `จ่ายให้ ${ownerTitle}`, 'tax'],
        ['💸', `-${buyoutCost.toLocaleString()}`, 'ค่าเทคโอเวอร์โต๊ะสวย', 'win'],
        [lm.icon, `ยึดเป็น ${newRate}%!`, `อัปเกรดสู่ขั้นที่ ${newTier}!`, 'miracle']
      ],
      mutList,
      { stampId: 'LM_ACT_TAKEOVER', txType: 'LANDMARK' }
    );
  }

  if (actionRoll < 89) {
    const compAmt = Math.max(40, Math.round((cafeAvg * 18) / 100));
    const oldTier = lm.tier;
    if (lm.tier > 1) lm.tier -= 1;
    else {
      lm.ownerId = null;
      lm.ownerName = '';
      lm.tier = 0;
    }
    const afterLabel =
      lm.tier > 0 ? `ลดเหลือขั้น ${lm.tier} (${LANDMARK_TIER_RATES[lm.tier]}%)` : 'หลุดมือไร้เจ้าของเลย!';
    const mutList = currentOwnerObj
      ? [mutDelta(currentOwnerObj, -compAmt, `🌪️ จ่ายค่าปลอบขวัญภัยพิบัติ ${lmFullTitle} ให้ ${myTitle}`, false, 'LANDMARK')]
      : [];
    return pack(
      'MIRACLE',
      `🌪️ ภัยพิบัติริมหน้าต่าง ${lmFullTitle}`,
      `${lm.disasterTitle} หุ้นของ "${ownerTitle}" ลดขั้น แถมต้องจ่ายค่าทำขวัญให้คุณ!`,
      `เกิดเรื่องวุ่นวายนอกกระจกร้านค่ะ! ${lm.disasterTitle} ผู้ถือหุ้นอย่าง "${ownerTitle}" เลยโดนลดขั้นหุ้นลง แถมต้องควักจ่ายค่าปลอบขวัญ 18% ให้คุณทันทีค่ะ`,
      compAmt,
      `เกิดเรื่องวุ่นวายที่โต๊ะ ${lmFullTitle} ของ ${ownerTitle} (เดิมขั้น ${oldTier}) ➔ หุ้น${afterLabel} และหักเงิน ${ownerTitle} มาจ่ายค่าปลอบขวัญให้คุณ +${compAmt.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${compAmt.toLocaleString()} เหรียญทอง`,
      [
        [lm.disasterIcon, 'วิวพังพินาศ!', lm.name, 'tax'],
        ['📉', afterLabel, `หุ้นของ ${ownerTitle} ร่วง`, 'divide'],
        ['🩹', `+${compAmt.toLocaleString()}`, 'รับค่าปลอบขวัญ 18%!', 'miracle']
      ],
      mutList,
      { stampId: `LM_DIS_${lm.id}`, txType: 'LANDMARK' }
    );
  }

  if (actionRoll < 93) {
    const sponsorBonus = Math.min(1800, Math.max(50, Math.round((cafeAvg * baseRate) / 100)));
    const mutList = currentOwnerObj
      ? [mutDelta(currentOwnerObj, sponsorBonus, `📸 รับค่าสปอนเซอร์รีวิว ${lmFullTitle} ร่วมกับ ${myTitle}`, false, 'LANDMARK')]
      : [];
    return pack(
      'MIRACLE',
      `📸 รีวิวริมหน้าต่างไวรัลทะลุล้านวิว ${lmFullTitle}`,
      `ถ่ายรูปเช็กอินที่ "${lmFullTitle}" จนไวรัล! รับเงินสปอนเซอร์ +${sponsorBonus.toLocaleString()} เหรียญ ทั้งคุณและ "${ownerTitle}"!`,
      `คุณหยิบมือถือขึ้นมาถ่ายรูปแก้วกาแฟคู่กับวิว "${lmFullTitle}" ของ "${ownerTitle}" ลงโซเชียลจนยอดวิวทะลุล้าน! แบรนด์ขนมเลยจ่ายค่าสปอนเซอร์ให้ทั้งคู่รับทรัพย์แบบแฮปปี้สุดๆ เลยค่ะ`,
      sponsorBonus,
      `ถ่ายรูปเช็กอินที่โต๊ะ ${lmFullTitle} จนไวรัล ➔ ทั้งคุณและเจ้าของโต๊ะ ${ownerTitle} ได้รับสปอนเซอร์คนละ +${sponsorBonus.toLocaleString()} เหรียญ! = ยอดได้รับสุทธิ +${sponsorBonus.toLocaleString()} เหรียญทอง`,
      [
        ['📸', 'ถ่ายรูปเช็กอิน!', lmFullTitle, 'win'],
        ['🔥', 'ไวรัลล้านวิว!', `${ownerTitle} ได้ด้วย`, 'miracle'],
        ['🥂', `+${sponsorBonus.toLocaleString()}`, `รับโบนัส ${baseRate}% ทั้งคู่!`, 'miracle']
      ],
      mutList,
      { stampId: 'LM_ACT_VIRAL', txType: 'LANDMARK' }
    );
  }

  if (actionRoll < 97) {
    const halfRate = baseRate / 2;
    const sneakyLoot = Math.max(30, Math.round((cafeAvg * halfRate) / 100));
    const mutList = currentOwnerObj
      ? [mutDelta(currentOwnerObj, -sneakyLoot, `🕵️ โดน ${myTitle} แอบฉกเหรียญที่โต๊ะ ${lmFullTitle}`, false, 'LANDMARK')]
      : [];
    return pack(
      'WIN',
      `🕵️ แอบชะโงกหน้าดูวิวฟรี ${lmFullTitle}`,
      `ไม่ยอมจ่ายค่านั่งโต๊ะ "${lmFullTitle}" แถมแอบจิ๊กเงินจากโต๊ะของ "${ownerTitle}" มา +${sneakyLoot.toLocaleString()} เหรียญ!`,
      `คุณทำเนียนยืนพิงเสาแอบชะโงกหน้าดูวิว "${lmFullTitle}" ฟรีๆ พอ "${ownerTitle}" เผลอหันไปคุยกับบาริสต้า คุณก็แอบฉกเหรียญทอนบนโต๊ะของเขามาครึ่งขั้นหุ้น (${halfRate}%) วิ่งหนีกลับโต๊ะตัวเองแบบเนียนกริบค่ะ`,
      sneakyLoot,
      `แอบยืนดูวิว ${lmFullTitle} ฟรี ➔ แอบจิ๊กเงินครึ่งขั้นหุ้น (${halfRate}%) จาก ${ownerTitle} มา +${sneakyLoot.toLocaleString()} เหรียญ! = ยอดได้รับสุทธิ +${sneakyLoot.toLocaleString()} เหรียญทอง`,
      [
        ['🕵️', 'ยืนชะโงกดูฟรี!', 'ไม่ยอมนั่งเก้าอี้', 'win'],
        [lm.icon, `ของ ${ownerTitle}`, 'เจ้าของเผลอพอดี!', 'miracle'],
        ['🥷', `+${sneakyLoot.toLocaleString()}`, `ฉกมาฟรีๆ ${halfRate}%!`, 'win']
      ],
      mutList,
      { stampId: 'LM_ACT_PEEK', txType: 'LANDMARK' }
    );
  }

  const cleanReward = Math.max(35, Math.round((cafeAvg * 17) / 100));
  lm.curtainClosed = true;
  const mutList = currentOwnerObj
    ? [mutDelta(currentOwnerObj, -cleanReward, `🕊️ จ่ายค่าเช็ดกระจก ${lmFullTitle} ให้ ${myTitle}`, false, 'LANDMARK')]
    : [];
  return pack(
    'WIN',
    `🕊️ นกพิราบปล่อยระเบิดใส่กระจก ${lmFullTitle}`,
    `นกพิราบขี้ใส่กระจก "${lmFullTitle}"! คุณช่วยเช็ดและรูดม่านปิด รับค่าจ้างจาก "${ownerTitle}" +${cleanReward.toLocaleString()} เหรียญ!`,
    `เจ้านกพิราบตัวอ้วนบินมาปล่อยระเบิดใส่กระจกโซน "${lmFullTitle}" ของ "${ownerTitle}" เต็มรัก! อเลสเทียเลยหักเงินผู้ถือหุ้น 17% มาจ่ายเป็นค่าแรงให้คุณช่วยเช็ดกระจก พร้อมรูดผ้าม่านปิดพักวิวไว้ 1 รอบค่ะ`,
    cleanReward,
    `นกพิราบขี้ใส่กระจกโต๊ะ ${lmFullTitle} ➔ หักค่าจ้างเช็ดกระจก 17% จาก ${ownerTitle} มาให้คุณ +${cleanReward.toLocaleString()} เหรียญ! = ยอดได้รับสุทธิ +${cleanReward.toLocaleString()} เหรียญทอง`,
    [
      ['🕊️', 'นกปล่อยระเบิด!', `กระจก ${lm.name} เลอะ`, 'tax'],
      ['🪟', 'รูดผ้าม่านปิดไว้!', 'พักชมวิวชั่วคราว', 'win'],
      ['🧽', `+${cleanReward.toLocaleString()}`, `รับค่าเช็ดกระจกจาก ${ownerTitle}!`, 'miracle']
    ],
    mutList,
    { stampId: 'LM_ACT_PIGEON', txType: 'LANDMARK' }
  );
};

module.exports = {
  getWindowLandmarksStatus,
  generateWindowLandmarkEvent
};