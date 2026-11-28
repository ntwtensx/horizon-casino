// server/events/brutalEvents.js
// 🔥 ชุดอีเวนท์ดุดัน 30 แบบใหม่ (BR_13 – BR_42) + สารบัญแสตมป์หมวด CHAOS ทั้งหมด 42 ดวง (12 เดิม + 30 ใหม่)
// รวมกับของเดิม 158 ดวง = 200 ดวงพอดิบพอดี!

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// หมวดแสตมป์ใหม่ที่ 6
// หมวดแสตมป์ใหม่ที่ 6
const CHAOS_CATEGORY_META = {
  id: 'CHAOS',
  label: 'ตลาดมืดคาเฟ่',
  shortLabel: 'ตลาดมืด',
  icon: '🗝️'
};

// สารบัญแสตมป์หมวด CHAOS ครบทั้ง 42 ดวง (BR_01–BR_12 = เก็บตก 12 อีเวนท์โหดเดิม, BR_13–BR_42 = 30 อีเวนท์ใหม่)
const BRUTAL_STAMPS = [
  // === 12 อีเวนท์โหดเดิมที่เพิ่งติดแสตมป์ (BR_01 – BR_12) ===
  ['BR_01', '🧰', 'บิลค่าบำรุงรักษาแลนด์มาร์ก', 'ถือหุ้นโต๊ะสวยก็มีภาระ จ่ายค่าเช็ดกระจกและภาษีที่ดินริมหน้าต่าง', 'tax'],
  ['BR_02', '🤝', 'ยืมเงินเพื่อนสายโหด', 'กอดขาเพื่อนกลางร้านจนยอมโอนให้ยืมก้อนโต (หักนายหน้า 15%)', 'win'],
  ['BR_03', '💸', 'เพื่อนยืมเงินสายโหด', 'ใจอ่อนโอนเงินให้เพื่อนยืมก้อนโต แล้วเพื่อนบล็อกหนีทันที', 'divide'],
  ['BR_04', '📝', 'ค้ำประกันเพื่อนหนีหนี้', 'เจ้าหนี้บุกมาทวงถึงโต๊ะเพราะเผลอเซ็นค้ำประกันให้เพื่อนไว้', 'divide'],
  ['BR_05', '👯', 'แก๊งเพื่อนรุมไถกาแฟ', 'โดนแก๊งเพื่อน 2–3 คนล้อมโต๊ะบังคับเลี้ยงเมนูแพงสุดทุกคน', 'divide'],
  ['BR_06', '🧾', 'บิลเหมาเลี้ยงทั้งร้าน', 'เผลอปากไวตะโกนเลี้ยงทั้งร้าน โดนเช็กบิลยาวเป็นหางว่าว', 'divide'],
  ['BR_07', '🕵️', 'ปปง. คาเฟ่ตรวจตู้เซฟ', 'ฝากเงินเยอะเกินไฟแดงขึ้น โดนเจาะหักภาษีตรวจสอบจากธนาคารโดยตรง', 'divide'],
  ['BR_08', '📋', 'ปปง. ตรวจเงินนอกระบบ', 'ไม่ยอมเปิดบัญชีธนาคาร โดนปรับข้อหาพกเงินสดนอกระบบ', 'tax'],
  ['BR_09', '🐈‍⬛', 'แมวส้มแฮ็กตู้เซฟ', 'เจ้าแมวส้มเหยียบคีย์บอร์ดเจาะรหัสตู้เซฟแถมคาบเหรียญไปให้เพื่อน', 'divide'],
  ['BR_10', '🪓', 'ขวานผ่าทรัพย์สิน', 'ฟองสบู่คาเฟ่แตก ทรัพย์สินโดนขวานผ่าหารกลางอากาศ', 'divide'],
  ['BR_11', '🥷', 'โจรย่องเบาล้วงกระเป๋า', 'เผลอจิบกาแฟแป๊บเดียว โดนโจรย่องเบาล้วงกระเป๋าฉกทรัพย์หายวับ', 'divide'],
  ['BR_12', '😈', 'สายฟ้าพิพากษาความโลภ', 'บททดสอบความโลภ: คนรวยโดนฟ้าผ่าหักหนัก คนจนได้รับความเมตตา', 'divide'],

  // === 9 อีเวนท์ใหม่: สงคราม PvP & ป่วนทั้งกระดาน (BR_13 – BR_21) ===
  ['BR_13', '🔺', 'สลับกระเป๋า 3 เส้า', 'วนกระเป๋าตังค์เป็นวงกลมระหว่าง คุณ ➔ สุลต่าน ➔ ยาจก สดๆ กลางร้าน', 'miracle'],
  ['BR_14', '🏴‍☠️', 'โจรสลัดปล้นท็อป 3', 'ปล้น 14% จาก 3 มหาเศรษฐีอันดับต้นมาแจกคุณและท้ายตาราง', 'miracle'],
  ['BR_15', '⛓️', 'ลูกโซ่โยนบิลกาแฟ', 'เจอเช็กบิลหรูแต่จ่ายเองแค่ 30% โยนอีก 70% ให้เพื่อนรวยกว่าจ่ายแทน', 'win'],
  ['BR_16', '🖤', 'ประมูลมืดหลังร้าน', 'ลงขันประมูลลับทั้งร้าน ใครยอดสุทธิลงท้ายเลขคู่กินรวบกองกลาง', 'miracle'],
  ['BR_17', '🥊', 'สังเวียนดวลเดือด 1v1', 'ท้าดวลวัดใจตัวต่อตัวกับเพื่อน 50/50 ผู้ชนะฉก 25% จากกระเป๋าผู้แพ้', 'divide'],
  ['BR_18', '🧛', 'แวมไพร์สูบเหรียญเที่ยงคืน', 'กางปีกสูบเหรียญ 10% จากเพื่อนพกเงินสดเยอะสุด 2 คนเข้ากระเป๋า', 'miracle'],
  ['BR_19', '🎟️', 'ลอตเตอรี่เลือดทั้งร้าน', 'บังคับลงขันคนละ 150 ทั้งร้าน สุ่มผู้รอดชีวิตคนเดียวกินรวบ 85%', 'miracle'],
  ['BR_20', '📣', 'บังคับสุลต่านเลี้ยงทั้งร้าน', 'ปลุกระดมทั้งร้านจนสุลต่านอันดับ 1 ต้องควักจ่ายค่าขนมแจกทุกคน', 'miracle'],
  ['BR_21', '🕵️‍♂️', 'สายลับสลับใบเสร็จ', 'แอบสลับบิลโต๊ะตัวเองไปวางโต๊ะเพื่อน รับเงินทอนคืนแบบเนียนกริบ', 'win'],

  // === 8 อีเวนท์ใหม่: สมรภูมิตู้เซฟ & การเงินสายดาร์ก (BR_22 – BR_29) ===
  ['BR_22', '🫧', 'ฟองสบู่เมล็ดกาแฟแตก', 'เจ้าพ่อเงินฝากอันดับ 1 โดนภาษีฟองสบู่ 20% ไหลเข้ากระปุกหมูและเผาทิ้ง', 'divide'],
  ['BR_23', '🌐', 'โอนผิดบัญชีข้ามโลก', 'ระบบธนาคารรวน โอนโบนัสดอกเบี้ยพิเศษเข้าตู้เซฟคนมีเงินฝากน้อยสุด', 'miracle'],
  ['BR_24', '🦠', 'ไวรัสแมวส้มระบาด 2 เซฟ', 'ไวรัสแมวส้มเจาะตู้เซฟเพื่อนพร้อมกัน 2 บัญชี โอนมาใส่กระเป๋าคุณ', 'miracle'],
  ['BR_25', '🔐', 'ล็อกเกอร์ปริศนาหลังร้าน', 'สายฝากเงินแต่กระเป๋าโล่งรับดอกเบี้ยลับ สายพกเงินสดโดนค่าเช่าตู้', 'miracle'],
  ['BR_26', '📉', 'วิกฤตดอกเบี้ยติดลบ', 'ธนาคารประกาศดอกเบี้ยติดลบ ตัดค่าฝากฉุกเฉิน -12% จากตู้เซฟโดยตรง', 'divide'],
  ['BR_27', '💳', 'บัตรเครดิตวงเงินทะลุ', 'โดนตัดบัตรออโต้จากธนาคารแต่ได้แคชแบ็ก หรือโดนดอกเบี้ยบัตรเต็มๆ', 'tax'],
  ['BR_28', '🏦', 'ปล้นรถขนเงินหน้าคาเฟ่', 'เดิมพันปล้นรถขนเงิน 45% รวยเละ / 55% โดน รปภ. แมวส้มรวบปรับหนัก', 'divide'],
  ['BR_29', '🧊', 'แช่แข็งบัญชีฉุกเฉิน', 'โยกเงิน 40% จากกระเป๋าเข้าธนาคารให้ฟรี 0% ค่าธรรมเนียมทันที', 'win'],

  // === 6 อีเวนท์ใหม่: ศึกชิงแลนด์มาร์กริมหน้าต่าง (BR_30 – BR_35) ===
  ['BR_30', '⚡', 'ยึดหุ้นสายฟ้าแลบ', 'ทุ่มเงิน 20% กระชากสิทธิ์แลนด์มาร์กริมหน้าต่างจากเจ้าของเดิมทันที', 'miracle'],
  ['BR_31', '⛈️', 'พายุคลั่งถล่มริมหน้าต่าง', 'พายุซัดทุกโซนจนผ้าม่านปิดและหุ้นลดลง 1 ขั้นถ้วนหน้าทั้งร้าน', 'divide'],
  ['BR_32', '⭐', 'นักชิมมิชลินบุกคาเฟ่', 'นักชิมมิชลินปลื้มวิวริมหน้าต่าง จ่ายปันผลคูณ 3 เท่าในรอบเดียว', 'miracle'],
  ['BR_33', '🪟', 'กระจกริมหน้าต่างร้าว', 'เจ้าของแลนด์มาร์กทุกโซนต้องช่วยกันลงขันจ่ายค่าซ่อมเข้ากระปุกหมู', 'tax'],
  ['BR_34', '🔀', 'สลับโฉนดแลนด์มาร์กมั่ว', 'อเลสเทียทำโฉนดหล่นปนกัน สลับเจ้าของ 2 โซนริมหน้าต่างแบบงงๆ', 'miracle'],
  ['BR_35', '👑', 'ภาษีเจ้าพ่ออสังหาฯ', 'คนที่ถือครองแลนด์มาร์กมากที่สุดโดนภาษีที่ดินทบต้นต่อโซน', 'divide'],

  // === 7 อีเวนท์ใหม่: เดิมพันสุดขั้ว & ตรรกะวิบัติขั้นสุด (BR_36 – BR_42) ===
  ['BR_36', '🔴', 'ปุ่มแดงต้องห้าม', 'กดปุ่มแดงวัดใจ 50/50 ระหว่างคูณทรัพย์พุ่งทะยาน หรือระเบิดหายเกินครึ่ง', 'divide'],
  ['BR_37', '👻', 'โอนหนี้ข้ามภพให้สุลต่าน', 'คนติดหนี้ล้างหนี้เป็น 0 แล้วแบ่งหนี้ครึ่งหนึ่งไปแปะให้สุลต่านอันดับ 1', 'miracle'],
  ['BR_38', '🔥', 'แจ็กพอตฟีนิกซ์คนดวงกุด', 'ยิ่งติดหนี้ลึกยิ่งเกิดใหม่เป็นเศรษฐี แต่ถ้าไม่ติดหนี้โดนไฟลวกกระเป๋า', 'miracle'],
  ['BR_39', '⏳', 'นาฬิกาย้อนเวลา 1 รอบ', 'ย้อนเวลาดึงผลลัพธ์บวกหรือลบของรอบล่าสุดมาคูณ ×1.5 ซ้ำอีกรอบ', 'miracle'],
  ['BR_40', '⚖️', 'ตาชั่งพิพากษาซ้าย–ขวา', 'ชั่งน้ำหนักระหว่างกระเป๋ากับธนาคาร สุ่มเติมฝั่งน้อยหรือเฉือนฝั่งมาก', 'divide'],
  ['BR_41', '🎲', 'ไฮโลใต้โต๊ะบาริสต้า', 'เขย่าลูกเต๋า 3 ลูกใต้เคาน์เตอร์ ลุ้นตอง 2,222 สูง–ต่ำ หรือ 11 ไฮโลเจ้ามือกิน', 'miracle'],
  ['BR_42', '🌋', 'ภูเขาไฟเหรียญทองปะทุ', 'ภูเขาไฟระเบิดแจกเหรียญทั้งร้าน หรือด้านจนทุกคนต้องจ่ายค่าหลบภัย', 'miracle']
];

const netWorthOf = (p) => Number(p?.walletBalance || 0) + Math.max(0, Number(p?.bankBalance || 0));

/**
 * 🔥 เครื่องยนต์สุ่ม 30 อีเวนท์ดุดันใหม่ (BR_13 – BR_42)
 * - รองรับ Soft Cooldown: ถ้าผู้เล่นเพิ่งซวยติดกัน >= 2 รอบ จะช่วยตัดอีเวนท์ที่หักผู้เล่นฝ่ายเดียวออก
 * - รองรับ Discovery Boost: เพิ่มโอกาสเล็กน้อยให้สุ่มเจอแสตมป์ที่ยังไม่มีในสมุด
 */
function generateBrutalChaosEvent({
  startBal,
  startBank,
  activePlayerId,
  roster = [],
  worldState,
  spinMeta = {},
  ctx
}) {
  const {
    pack,
    formatFriendTitle,
    computeRiskRefBase,
    calculateCafeAverageWealth,
    mutDelta,
    mutBankDelta,
    mutSetWallet,
    LANDMARK_TIER_RATES
  } = ctx;

  const activePlayerObj = roster.find((p) => p.userId === activePlayerId) || {
    userId: activePlayerId,
    displayName: 'คุณ',
    walletBalance: startBal,
    bankBalance: startBank
  };
  const myTitle = formatFriendTitle(activePlayerObj);
  const otherPlayers = roster.filter((p) => p.userId !== activePlayerId);
  const refBase = computeRiskRefBase(startBal, startBank);
  const cafeAvg = calculateCafeAverageWealth(roster);
  const ownedSet = new Set(Array.isArray(spinMeta.ownedStampIds) ? spinMeta.ownedStampIds : []);
  const badStreak = Number(spinMeta.recentBadStreak || 0);

  // รายชื่อ 30 อีเวนท์ใหม่พร้อมแท็กความโหดต่อตัวผู้เล่น (pureBad = true จะถูกพักเมื่อติด Bad Streak >= 2)
  const ALL_NEW_IDS = [
    { id: 'BR_13', pureBad: false, needOthers: 2 },
    { id: 'BR_14', pureBad: false, needOthers: 2 },
    { id: 'BR_15', pureBad: false, needOthers: 1 },
    { id: 'BR_16', pureBad: false, needOthers: 1 },
    { id: 'BR_17', pureBad: false, needOthers: 1 },
    { id: 'BR_18', pureBad: false, needOthers: 1 },
    { id: 'BR_19', pureBad: false, needOthers: 2 },
    { id: 'BR_20', pureBad: false, needOthers: 1 },
    { id: 'BR_21', pureBad: false, needOthers: 1 },
    { id: 'BR_22', pureBad: false, needOthers: 0 },
    { id: 'BR_23', pureBad: false, needOthers: 0 },
    { id: 'BR_24', pureBad: false, needOthers: 1 },
    { id: 'BR_25', pureBad: false, needOthers: 0 },
    { id: 'BR_26', pureBad: true, needOthers: 0 },
    { id: 'BR_27', pureBad: true, needOthers: 0 },
    { id: 'BR_28', pureBad: false, needOthers: 0 },
    { id: 'BR_29', pureBad: false, needOthers: 0 },
    { id: 'BR_30', pureBad: false, needOthers: 0 },
    { id: 'BR_31', pureBad: false, needOthers: 0 },
    { id: 'BR_32', pureBad: false, needOthers: 0 },
    { id: 'BR_33', pureBad: false, needOthers: 0 },
    { id: 'BR_34', pureBad: false, needOthers: 0 },
    { id: 'BR_35', pureBad: false, needOthers: 0 },
    { id: 'BR_36', pureBad: false, needOthers: 0 },
    { id: 'BR_37', pureBad: false, needOthers: 1 },
    { id: 'BR_38', pureBad: false, needOthers: 0 },
    { id: 'BR_39', pureBad: false, needOthers: 0 },
    { id: 'BR_40', pureBad: false, needOthers: 0 },
    { id: 'BR_41', pureBad: false, needOthers: 0 },
    { id: 'BR_42', pureBad: false, needOthers: 0 }
  ];

  const eligible = ALL_NEW_IDS.filter(
    (e) => otherPlayers.length >= e.needOthers && (badStreak < 2 || !e.pureBad)
  );

  // เพิ่มน้ำหนักสุ่มเล็กน้อย (+1 ใบ) สำหรับแสตมป์ที่ผู้เล่นยังไม่มีในสมุด
  const weightedBag = [];
  (eligible.length > 0 ? eligible : ALL_NEW_IDS).forEach((e) => {
    weightedBag.push(e.id);
    if (!ownedSet.has(e.id) && Math.random() < 0.35) weightedBag.push(e.id);
  });
  const pickId = pickRandom(weightedBag);

  // ==================== A. สงคราม PvP & ป่วนทั้งกระดาน ====================

  // 🔺 BR_13: สลับกระเป๋า 3 เส้า (คุณ -> สุลต่าน -> ยาจก -> คุณ)
  if (pickId === 'BR_13' && otherPlayers.length >= 2) {
    const sorted = [...otherPlayers].sort((a, b) => b.walletBalance - a.walletBalance);
    const sultan = sorted[0];
    const beggar = sorted[sorted.length - 1];
    const sTitle = formatFriendTitle(sultan);
    const bTitle = formatFriendTitle(beggar);
    const myOld = startBal;
    const sOld = Number(sultan.walletBalance || 0);
    const bOld = Number(beggar.walletBalance || 0);
    const netDelta = sOld - myOld; // คุณได้กระเป๋าสุลต่าน, สุลต่านได้กระเป๋ายาจก, ยาจกได้กระเป๋าคุณ

    return pack(
      netDelta >= 0 ? 'MIRACLE' : 'DIVIDER',
      '🔺 สงครามสลับกระเป๋า 3 เส้า',
      `วนกระเป๋าเป็นวงกลม! คุณได้ของ "${sTitle}" • สุลต่านได้ของ "${bTitle}" • ยาจกได้ของคุณ!`,
      `ความโกลาหลระดับสามเหลี่ยมเบอร์มิวดา! อเลสเทียเสกกระเป๋าตังค์ 3 ใบลอยหมุนสลับเจ้าของกลางอากาศ (ส่วนเงินในธนาคารของทุกคนยังปลอดภัยดีค่ะ)`,
      netDelta,
      `สลับกระเป๋า 3 เส้า: คุณรับ ${sOld.toLocaleString()} จาก ${sTitle} • ${sTitle} รับ ${bOld.toLocaleString()} จาก ${bTitle} • ${bTitle} รับ ${myOld.toLocaleString()} จากคุณ = ${netDelta >= 0 ? 'ยอดสุทธิ +' : 'ยอดหักสุทธิ '}${netDelta.toLocaleString()} เหรียญทอง`,
      [
        ['👑', sTitle, `เดิม ${sOld.toLocaleString()}`, 'miracle'],
        ['🔺', 'หมุนวน 3 เส้า!', 'สลับเฉพาะเงินกระเป๋า', 'miracle'],
        ['🥣', bTitle, `เดิม ${bOld.toLocaleString()}`, 'tax']
      ],
      [
        mutSetWallet(sultan, bOld, `🔺 สลับกระเป๋า 3 เส้ากับ ${myTitle} และ ${bTitle}`),
        mutSetWallet(beggar, myOld, `🔺 สลับกระเป๋า 3 เส้ากับ ${myTitle} และ ${sTitle}`)
      ],
      { stampId: 'BR_13', walletOnly: true, skipTipJarSink: true }
    );
  }

  // 🏴‍☠️ BR_14: โจรสลัดปล้นท็อป 3 แจกท้ายตาราง
  if (pickId === 'BR_14' && otherPlayers.length >= 2) {
    const sortedRich = [...otherPlayers].sort((a, b) => netWorthOf(b) - netWorthOf(a));
    const targets = sortedRich.filter((p) => netWorthOf(p) > 200).slice(0, 3);
    const sortedPoor = [...otherPlayers].sort((a, b) => netWorthOf(a) - netWorthOf(b));
    const poorRecipients = sortedPoor.filter((p) => !targets.some((t) => t.userId === p.userId)).slice(0, 2);

    if (targets.length > 0) {
      let pot = 0;
      const muts = [];
      const robbedNames = [];
      targets.forEach((t) => {
        const cut = Math.min(1200, Math.max(40, Math.round(computeRiskRefBase(t.walletBalance, t.bankBalance) * 0.14)));
        pot += cut;
        robbedNames.push(formatFriendTitle(t));
        muts.push(mutDelta(t, -cut, `🏴‍☠️ โดนเรือโจรสลัดของ ${myTitle} ปล้นท็อป 3 (-14%)`, false));
      });
      const winnersCount = 1 + poorRecipients.length;
      const burned = Math.round(pot * 0.1);
      const share = Math.max(30, Math.round((pot - burned) / winnersCount));
      poorRecipients.forEach((p) => {
        muts.push(mutDelta(p, share, `🏴‍☠️ รับส่วนแบ่งโจรสลัดปล้นท็อป 3 จาก ${myTitle}`, false));
      });
      const poorNames = poorRecipients.map(formatFriendTitle).join(', ');

      return pack(
        'MIRACLE',
        '🏴‍☠️ เรือโจรสลัดปล้นท็อป 3 แจกท้ายตาราง',
        `ปล้นท็อป ${targets.length} รวม ${pot.toLocaleString()} เหรียญ แบ่งให้คุณ${poorNames ? ` และ ${poorNames}` : ''} คนละ +${share.toLocaleString()}!`,
        `เรือโจรสลัดบุกเทียบท่าหน้าเคาน์เตอร์! ปล้น 14% จากมหาเศรษฐี ${robbedNames.join(', ')} มาแบ่งเฉลี่ยให้คุณและแก๊งท้ายตารางรับทรัพย์แบบสะใจสุดๆ ค่ะ`,
        share,
        `ปล้นท็อป ${targets.length} ได้ ${pot.toLocaleString()} (เผา 10% = ${burned.toLocaleString()}) แบ่ง ${winnersCount} คน = ยอดได้รับสุทธิ +${share.toLocaleString()} เหรียญทอง`,
        [
          ['🏴‍☠️', `ปล้นท็อป ${targets.length}!`, 'หักคนละ 14%', 'miracle'],
          ['💰', `กองกลาง ${pot.toLocaleString()}`, 'แบ่งแก๊งท้ายตาราง', 'win'],
          ['🎁', `+${share.toLocaleString()}`, 'ส่วนแบ่งของคุณ!', 'miracle']
        ],
        muts,
        { stampId: 'BR_14', burnedExtra: burned, skipTipJarSink: true }
      );
    }
  }

  // ⛓️ BR_15: ลูกโซ่โยนบิลกาแฟ (จ่ายเอง 30% โยน 70% ให้เพื่อนที่รวยกว่า)
  if (pickId === 'BR_15' && otherPlayers.length >= 1) {
    const bill = Math.min(1400, Math.max(240, Math.round(cafeAvg * 0.28)));
    const richer = otherPlayers.filter((p) => netWorthOf(p) > netWorthOf(activePlayerObj));
    if (richer.length > 0) {
      const target = pickRandom(richer);
      const tTitle = formatFriendTitle(target);
      const myPay = Math.round(bill * 0.3);
      const friendPay = bill - myPay;
      return pack(
        'TAX',
        '⛓️ ลูกโซ่โยนบิลกาแฟหรู',
        `บิลมา ${bill.toLocaleString()} แต่จ่ายเองแค่ -${myPay.toLocaleString()} โยนอีก -${friendPay.toLocaleString()} ให้ "${tTitle}"!`,
        `สกิลเอาตัวรอดระดับเทพ! คุณจ่ายค่ากาแฟเองแค่ 30% แล้วแอบชี้มือไปที่โต๊ะของ "${tTitle}" ที่รวยกว่า บอกพนักงานว่า "พี่คนนั้นเขารับเหมาที่เหลือค่ะ!"`,
        -myPay,
        `บิลรวม ${bill.toLocaleString()} ➔ คุณจ่ายเอง 30% (-${myPay.toLocaleString()}) ➔ โยน 70% (-${friendPay.toLocaleString()}) ให้ ${tTitle} จ่ายแทน = ยอดหักสุทธิ -${myPay.toLocaleString()} เหรียญทอง`,
        [
          ['🧾', `บิล ${bill.toLocaleString()}`, 'เมนูพรีเมียมสุดหรู', 'tax'],
          ['👉', `โยนให้ ${tTitle}`, `รับจบ 70% (-${friendPay.toLocaleString()})`, 'miracle'],
          ['💸', `-${myPay.toLocaleString()}`, 'จ่ายเองแค่ 30%!', 'tax']
        ],
        [mutDelta(target, -friendPay, `⛓️ โดน ${myTitle} โยนบิลกาแฟ 70% มาให้จ่ายแทน`, false)],
        { stampId: 'BR_15', burnedExtra: friendPay }
      );
    }
    const soloPay = Math.round(bill * 0.75);
    return pack(
      'DIVIDER',
      '⛓️ ลูกโซ่โยนบิลกาแฟ (โยนไม่พ้น!)',
      `ไม่มีใครรวยกว่าคุณในร้านเลย! ต้องรับจบจ่ายบิลเอง -${soloPay.toLocaleString()} เหรียญ!`,
      `คุณหันซ้ายหันขวาจะหาคนรวยกว่ามารับบิลแทน แต่ปรากฏว่าคุณนี่แหละคือเศรษฐีประจำร้าน! อเลสเทียเลยส่งบิลกลับมาให้คุณจ่ายเองเต็มๆ ค่ะ`,
      -soloPay,
      `ไม่มีใครรวยกว่าให้โยนบิลต่อ ➔ จำใจจ่ายเอง -${soloPay.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${soloPay.toLocaleString()} เหรียญทอง`,
      [
        ['🧾', `บิล ${bill.toLocaleString()}`, 'พยายามโยนบิลต่อ', 'tax'],
        ['👑', 'คุณรวยสุด!', 'ไม่มีใครรวยกว่าแล้ว', 'divide'],
        ['💸', `-${soloPay.toLocaleString()}`, 'รับจบจ่ายเองเลย!', 'divide']
      ],
      undefined,
      { stampId: 'BR_15' }
    );
  }

  // 🖤 BR_16: ประมูลมืดหลังร้าน (ลงขันทุกคน ยอดสุทธิลงท้ายเลขคู่กินรวบครึ่งกอง)
  if (pickId === 'BR_16' && otherPlayers.length >= 1) {
    const entryFee = Math.min(320, Math.max(80, Math.round(cafeAvg * 0.08)));
    const allPlayers = [activePlayerObj, ...otherPlayers];
    const totalPot = entryFee * allPlayers.length;
    const winners = allPlayers.filter((p) => Math.abs(Math.round(netWorthOf(p))) % 2 === 0);
    const iAmEven = Math.abs(Math.round(netWorthOf(activePlayerObj))) % 2 === 0;
    const distributable = Math.round(totalPot * 0.85);
    const burned = totalPot - distributable;
    const share = winners.length > 0 ? Math.round(distributable / winners.length) : 0;
    const myDelta = iAmEven ? share - entryFee : -entryFee;

    const muts = otherPlayers.map((p) => {
      const pEven = Math.abs(Math.round(netWorthOf(p))) % 2 === 0;
      const d = pEven ? share - entryFee : -entryFee;
      return mutDelta(
        p,
        d,
        pEven
          ? `🖤 ชนะประมูลมืดหลังร้าน (ยอดเลขคู่) จากรอบของ ${myTitle}`
          : `🖤 เสียค่าเข้าประมูลมืดหลังร้าน (ยอดเลขคี่) จากรอบของ ${myTitle}`,
        false
      );
    });

    return pack(
      myDelta >= 0 ? 'MIRACLE' : 'TAX',
      '🖤 ประมูลมืดหลังร้านคาเฟ่',
      iAmEven
        ? `ยอดสุทธิลงท้ายเลขคู่! ชนะประมูลมืดรับสุทธิ ${myDelta >= 0 ? '+' : ''}${myDelta.toLocaleString()} เหรียญ!`
        : `ยอดสุทธิลงท้ายเลขคี่! พลาดประมูลมืดเสียค่าลงขัน -${entryFee.toLocaleString()} เหรียญ!`,
      `ประตูลับหลังร้านเปิดออก! ทุกคนถูกเก็บค่าลงขันคนละ ${entryFee.toLocaleString()} เหรียญ (รวม ${totalPot.toLocaleString()}) และผู้ที่มียอดสุทธิลงท้ายเลขคู่ทั้ง ${winners.length} คนได้แบ่งเค้กกันไป ส่วนเลขคี่กินแห้วค่ะ`,
      myDelta,
      `ลงขันทั้งร้าน ${allPlayers.length} คน × ${entryFee} = ${totalPot.toLocaleString()} (เผา ${burned.toLocaleString()}) ➔ คนเลขคู่ ${winners.length} คนรับคนละ ${share.toLocaleString()} = ${myDelta >= 0 ? 'ยอดสุทธิ +' : 'ยอดหักสุทธิ '}${myDelta.toLocaleString()} เหรียญทอง`,
      [
        ['🖤', 'ประมูลมืด!', `ลงขันคนละ ${entryFee}`, 'zero'],
        ['🔢', iAmEven ? 'ยอดคุณเลขคู่!' : 'ยอดคุณเลขคี่!', `ผู้ชนะ ${winners.length}/${allPlayers.length} คน`, iAmEven ? 'miracle' : 'tax'],
        ['💎', `${myDelta >= 0 ? '+' : ''}${myDelta.toLocaleString()}`, iAmEven ? 'กวาดส่วนแบ่ง!' : 'อดรางวัล!', iAmEven ? 'miracle' : 'divide']
      ],
      muts,
      { stampId: 'BR_16', burnedExtra: burned, skipTipJarSink: true }
    );
  }

  // 🥊 BR_17: สังเวียนดวลเดือด 1v1
  if (pickId === 'BR_17' && otherPlayers.length >= 1) {
    const rival = pickRandom(otherPlayers);
    const rTitle = formatFriendTitle(rival);
    const iWin = Math.random() < 0.52;
    if (iWin) {
      const prize = Math.min(1400, Math.max(120, Math.round(computeRiskRefBase(rival.walletBalance, rival.bankBalance) * 0.25)));
      return pack(
        'MIRACLE',
        '🥊 สังเวียนดวลเดือด 1v1',
        `ดวลเป่ายิ้งฉุบชนะ "${rTitle}"! ฉกเดิมพันมา +${prize.toLocaleString()} เหรียญ!`,
        `เสียงระฆังดังลั่นกลางร้าน! คุณถูกสุ่มขึ้นสังเวียนดวลเดือด 1v1 กับ "${rTitle}" และคุณชิงจังหวะชนะขาดลอย กวาดเงินเดิมพัน 25% จากอีกฝ่ายทันทีค่ะ`,
        prize,
        `ชนะดวล 1v1 กับ ${rTitle} ➔ ยึดเดิมพัน 25% จาก ${rTitle} มาเข้ากระเป๋าคุณ +${prize.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${prize.toLocaleString()} เหรียญทอง`,
        [
          ['🥊', `ดวล ${rTitle}!`, 'ศึกตัดสิน 1 ต่อ 1', 'win'],
          ['🏆', 'คุณชนะน็อก!', 'ชิงเดิมพัน 25%', 'miracle'],
          ['💰', `+${prize.toLocaleString()}`, 'รับรางวัลผู้ชนะ!', 'miracle']
        ],
        [mutDelta(rival, -prize, `🥊 แพ้ดวลเดือด 1v1 ให้กับ ${myTitle}`, false)],
        { stampId: 'BR_17', txType: 'FRIEND_IN' }
      );
    }
    const lost = Math.min(1400, Math.max(120, Math.round(refBase * 0.25)));
    return pack(
      'DIVIDER',
      '🥊 สังเวียนดวลเดือด 1v1',
      `ดวลแพ้ "${rTitle}" คาเวที! เสียเดิมพันให้คู่แข่ง -${lost.toLocaleString()} เหรียญ!`,
      `คุณขึ้นสังเวียนดวลเดือด 1v1 กับ "${rTitle}" แต่พลาดท่าโดนสวนกลับเต็มๆ เลยต้องจ่ายค่าเดิมพัน 25% ให้ผู้ชนะเดินยิ้มกลับโต๊ะไปค่ะ`,
      -lost,
      `แพ้ดวล 1v1 ให้ ${rTitle} ➔ จ่ายเดิมพัน 25% (-${lost.toLocaleString()} เหรียญ) โอนให้ ${rTitle} = ยอดหักสุทธิ -${lost.toLocaleString()} เหรียญทอง`,
      [
        ['🥊', `ดวล ${rTitle}!`, 'ศึกตัดสิน 1 ต่อ 1', 'tax'],
        ['💥', 'โดนสวนน็อก!', 'เสียเดิมพัน 25%', 'divide'],
        ['💸', `-${lost.toLocaleString()}`, `จ่ายให้ ${rTitle}!`, 'divide']
      ],
      [mutDelta(rival, lost, `🥊 ชนะดวลเดือด 1v1 รับเดิมพันจาก ${myTitle}`, false)],
      { stampId: 'BR_17', txType: 'FRIEND_OUT' }
    );
  }

  // 🧛 BR_18: แวมไพร์สูบเหรียญเที่ยงคืน
  if (pickId === 'BR_18' && otherPlayers.length >= 1) {
    const victims = [...otherPlayers]
      .filter((p) => Number(p.walletBalance || 0) > 60)
      .sort((a, b) => b.walletBalance - a.walletBalance)
      .slice(0, 2);
    if (victims.length > 0) {
      let totalDrain = 0;
      const muts = [];
      const names = [];
      victims.forEach((v) => {
        const amt = Math.min(450, Math.max(30, Math.round(v.walletBalance * 0.12)));
        totalDrain += amt;
        names.push(formatFriendTitle(v));
        muts.push(mutDelta(v, -amt, `🧛 โดนแวมไพร์ ${myTitle} สูบเหรียญ 12%`, true));
      });
      return pack(
        'MIRACLE',
        '🧛 แวมไพร์สูบเหรียญเที่ยงคืน',
        `สวมเขี้ยวดูดเหรียญจาก ${names.join(' และ ')} รวม +${totalDrain.toLocaleString()} เหรียญ!`,
        `ไฟคาเฟ่ดับวูบลงชั่วขณะ! คุณกลายร่างเป็นแวมไพร์คาเฟ่บินโฉบดูดเหรียญสด 12% จากกระเป๋าของ ${names.join(' และ ')} มาเติมพลังจนอิ่มแปล้เลยค่ะ`,
        totalDrain,
        `ดูดเหรียญ 12% จากกระเป๋า ${names.join(' และ ')} รวมได้ +${totalDrain.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${totalDrain.toLocaleString()} เหรียญทอง`,
        [
          ['🧛', 'แวมไพร์ออกล่า!', 'ไฟร้านดับวูบ', 'miracle'],
          ['🩸', `สูบ ${victims.length} เป้าหมาย`, 'ดูดเฉพาะเงินกระเป๋า', 'miracle'],
          ['💰', `+${totalDrain.toLocaleString()}`, 'พลังเหรียญเต็มเปี่ยม!', 'miracle']
        ],
        muts,
        { stampId: 'BR_18', txType: 'FRIEND_IN' }
      );
    }
  }

  // 🎟️ BR_19: ลอตเตอรี่เลือดทั้งร้าน
  if (pickId === 'BR_19' && otherPlayers.length >= 2) {
    const ticket = 150;
    const allPlayers = [activePlayerObj, ...otherPlayers];
    const totalPot = ticket * allPlayers.length;
    const burned = Math.round(totalPot * 0.15);
    const jackpot = totalPot - burned;
    const winner = pickRandom(allPlayers);
    const wTitle = formatFriendTitle(winner);
    const iWon = winner.userId === activePlayerId;
    const myDelta = iWon ? jackpot - ticket : -ticket;

    const muts = otherPlayers.map((p) => {
      const won = p.userId === winner.userId;
      const d = won ? jackpot - ticket : -ticket;
      return mutDelta(
        p,
        d,
        won
          ? `🎟️ ถูกรางวัลใหญ่ลอตเตอรี่เลือดทั้งร้าน! (วงของ ${myTitle})`
          : `🎟️ ลงขันลอตเตอรี่เลือด 150 เหรียญ (${wTitle} กินรวบ)`,
        false
      );
    });

    return pack(
      iWon ? 'JACKPOT' : 'TAX',
      '🎟️ ลอตเตอรี่เลือดทั้งร้าน',
      iWon
        ? `แจ็กพอตแตกที่คุณ! กินรวบกองกลางลอตเตอรี่เลือด +${myDelta.toLocaleString()} เหรียญ!`
        : `"${wTitle}" ดวงเฮงกินรวบ ${jackpot.toLocaleString()} เหรียญ! คุณเสียค่าตั๋ว -${ticket} เหรียญ`,
      `ทุกคนในร้าน ${allPlayers.length} คนถูกบังคับลงขันลอตเตอรี่เลือดคนละ ${ticket} เหรียญ (รวม ${totalPot.toLocaleString()}) ผลรางวัลออกที่ "${wTitle}" รับไปคนเดียวเต็มๆ 85% เลยค่ะ`,
      myDelta,
      `ลงขัน ${allPlayers.length} คน × ${ticket} = ${totalPot.toLocaleString()} (เผา 15% = ${burned.toLocaleString()}) ➔ ${wTitle} รับ ${jackpot.toLocaleString()} = ${myDelta >= 0 ? 'ยอดสุทธิ +' : 'ยอดหักสุทธิ '}${myDelta.toLocaleString()} เหรียญทอง`,
      [
        ['🎟️', `ลงขันคนละ ${ticket}`, `รวม ${allPlayers.length} คน`, 'zero'],
        ['🎯', `ออกที่ ${wTitle}!`, 'ผู้รอดชีวิตคนเดียว', iWon ? 'miracle' : 'tax'],
        ['🏆', `${myDelta >= 0 ? '+' : ''}${myDelta.toLocaleString()}`, iWon ? 'กินรวบทั้งร้าน!' : 'ไว้ลุ้นรอบหน้า!', iWon ? 'miracle' : 'divide']
      ],
      muts,
      { stampId: 'BR_19', burnedExtra: burned, skipTipJarSink: true }
    );
  }

  // 📣 BR_20: บังคับสุลต่านจัดโปรเลี้ยงทั้งร้าน
  if (pickId === 'BR_20' && otherPlayers.length >= 1) {
    const allSorted = [activePlayerObj, ...otherPlayers].sort((a, b) => netWorthOf(b) - netWorthOf(a));
    const topSultan = allSorted[0];
    const sTitle = formatFriendTitle(topSultan);
    const othersCount = Math.max(1, allSorted.length - 1);
    const totalCap = Math.min(1500, othersCount * 120);
    const perPerson = Math.max(40, Math.round(totalCap / othersCount));
    const actualBill = perPerson * othersCount;

    if (topSultan.userId === activePlayerId) {
      return pack(
        'DIVIDER',
        '📣 ม็อบลูกค้าบังคับสุลต่านเลี้ยงขนม!',
        `ทุกคนตะโกนเชียร์ชื่อคุณ! สุลต่านต้องควักเลี้ยงทั้งร้าน -${actualBill.toLocaleString()} เหรียญ!`,
        `ในฐานะมหาเศรษฐีอันดับ 1 ของคาเฟ่ ทุกคนพร้อมใจกันเคาะช้อนร้องเพลงเชียร์จนคุณปฏิเสธไม่ลง ต้องควักจ่ายค่าขนมแจกเพื่อน ${othersCount} คน คนละ ${perPerson.toLocaleString()} เหรียญเลยค่ะ`,
        -actualBill,
        `คุณคือสุลต่านอันดับ 1 ➔ โดนบังคับเลี้ยงเพื่อน ${othersCount} คน คนละ ${perPerson.toLocaleString()} = ยอดหักสุทธิ -${actualBill.toLocaleString()} เหรียญทอง`,
        [
          ['👑', 'สุลต่านอันดับ 1!', 'ทุกคนเคาะช้อนเชียร์', 'tax'],
          ['🍰', `แจก ${othersCount} คน`, `คนละ +${perPerson.toLocaleString()}`, 'divide'],
          ['💸', `-${actualBill.toLocaleString()}`, 'เลี้ยงทั้งร้าน!', 'divide']
        ],
        otherPlayers.map((p) => mutDelta(p, perPerson, `📣 สุลต่าน ${myTitle} โดนบังคับเลี้ยงขนมทั้งร้าน!`, false)),
        { stampId: 'BR_20', txType: 'FRIEND_OUT' }
      );
    }

    const muts = [
      mutDelta(topSultan, -actualBill, `📣 โดน ${myTitle} ปลุกระดมให้สุลต่านเลี้ยงขนมทั้งร้าน!`, false),
      ...otherPlayers
        .filter((p) => p.userId !== topSultan.userId)
        .map((p) => mutDelta(p, perPerson, `📣 กินขนมฟรีจากสุลต่าน ${sTitle} (ฝีมือ ${myTitle})`, false))
    ];
    return pack(
      'MIRACLE',
      '📣 ปลุกระดมให้สุลต่านเลี้ยงทั้งร้าน!',
      `เชียร์จน "${sTitle}" ใจอ่อน! ทุกคนได้ค่าขนมฟรีคนละ +${perPerson.toLocaleString()} เหรียญ!`,
      `คุณนำทีมเคาะแก้วกาแฟเชียร์สุลต่านอันดับ 1 อย่าง "${sTitle}" จนเขายอมควักจ่าย -${actualBill.toLocaleString()} เหรียญ เลี้ยงขนมทุกคนในร้านแบบอิ่มจังตังค์อยู่ครบค่ะ`,
      perPerson,
      `สุลต่าน ${sTitle} ควักจ่าย -${actualBill.toLocaleString()} แจกทุกคนคนละ +${perPerson.toLocaleString()} = ยอดได้รับสุทธิ +${perPerson.toLocaleString()} เหรียญทอง`,
      [
        ['📣', 'ปลุกระดมสำเร็จ!', `สุลต่าน ${sTitle} เปย์`, 'miracle'],
        ['🍰', `หัก -${actualBill.toLocaleString()}`, 'จากมหาเศรษฐีอันดับ 1', 'win'],
        ['🎁', `+${perPerson.toLocaleString()}`, 'กินฟรีทั้งร้าน!', 'miracle']
      ],
      muts,
      { stampId: 'BR_20', txType: 'FRIEND_IN' }
    );
  }

  // 🕵️‍♂️ BR_21: สายลับสลับใบเสร็จ
  if (pickId === 'BR_21' && otherPlayers.length >= 1) {
    const victim = pickRandom(otherPlayers);
    const vTitle = formatFriendTitle(victim);
    const amt = randInt(18, 45) * 10;
    return pack(
      'WIN',
      '🕵️‍♂️ สายลับสลับใบเสร็จคาเฟ่',
      `แอบสลับบิลไปวางโต๊ะ "${vTitle}"! คุณได้เงินทอนคืน +${amt.toLocaleString()} เหรียญ!`,
      `คุณทำเนียนเดินผ่านโต๊ะของ "${vTitle}" แล้วสลับบิลค่าขนมชุดใหญ่ไปวางแทนใบเสร็จน้ำเปล่า พนักงานเลยเดินมาคืนเงินทอนให้คุณ +${amt.toLocaleString()} แล้วไปเก็บเงินเพื่อนแทนแบบเนียนกริบค่ะ`,
      amt,
      `สลับใบเสร็จกับ ${vTitle} ➔ ${vTitle} จ่ายแทน -${amt.toLocaleString()} และคุณรับเงินทอนคืน +${amt.toLocaleString()} = ยอดได้รับสุทธิ +${amt.toLocaleString()} เหรียญทอง`,
      [
        ['🕵️‍♂️', 'สายลับสลับบิล!', `เป้าหมายคือ ${vTitle}`, 'win'],
        ['🧾', 'เนียนระดับเซียน', 'พนักงานไม่สงสัยเลย', 'miracle'],
        ['🪙', `+${amt.toLocaleString()}`, 'รับเงินทอนสบายใจ!', 'win']
      ],
      [mutDelta(victim, -amt, `🕵️‍♂️ โดน ${myTitle} แอบสลับใบเสร็จมาให้จ่ายแทน`, false)],
      { stampId: 'BR_21', txType: 'FRIEND_IN' }
    );
  }

  // ==================== B. สมรภูมิตู้เซฟ & การเงินสายดาร์ก ====================

  // 🫧 BR_22: ฟองสบู่เมล็ดกาแฟแตก (คนมีเงินฝากธนาคารสูงสุดโดนภาษีฟองสบู่ 20%)
  if (pickId === 'BR_22') {
    const allSortedBank = [activePlayerObj, ...otherPlayers].sort((a, b) => (b.bankBalance || 0) - (a.bankBalance || 0));
    const bankKing = allSortedBank[0];
    const kingBank = Math.max(0, Number(bankKing?.bankBalance || 0));
    if (bankKing && kingBank >= 300) {
      const kTitle = formatFriendTitle(bankKing);
      const bubbleTax = Math.min(2000, Math.max(100, Math.round(kingBank * 0.2)));
      const toJar = Math.round(bubbleTax * 0.3);
      const burned = bubbleTax - toJar;
      worldState.cursedTipJar = Number(worldState.cursedTipJar || 400) + toJar;

      if (bankKing.userId === activePlayerId) {
        return pack(
          'DIVIDER',
          '🫧 ฟองสบู่เมล็ดกาแฟแตกใส่ตู้เซฟ!',
          `คุณคือเจ้าพ่อเงินฝากอันดับ 1! โดนภาษีฟองสบู่ตัดตู้เซฟ -${bubbleTax.toLocaleString()} เหรียญ!`,
          `ตลาดหุ้นเมล็ดกาแฟพังครืน! ตู้เซฟธนาคารที่ใหญ่ที่สุดในร้านอย่างของคุณโดนหักภาษีฟองสบู่ 20% โดยตรงทันที (เข้ากระปุกหมู ${toJar.toLocaleString()} • เผาลดเงินเฟ้อ ${burned.toLocaleString()})`,
          -bubbleTax,
          `เงินฝากอันดับ 1 (${kingBank.toLocaleString()}) ➔ โดนฟองสบู่แตกตัดธนาคารโดยตรง -20% = ยอดหักสุทธิ -${bubbleTax.toLocaleString()} เหรียญทอง`,
          [
            ['🫧', 'ฟองสบู่แตก!', 'เจ้าพ่อตู้เซฟอันดับ 1', 'tax'],
            ['🏦', `ตัดเซฟ -20%`, `เข้ากระปุกหมู +${toJar}`, 'divide'],
            ['💥', `-${bubbleTax.toLocaleString()}`, 'หักจากธนาคารตรงๆ!', 'divide']
          ],
          undefined,
          { stampId: 'BR_22', bankDirect: true, skipTipJarSink: true, burnedExtra: burned }
        );
      }

      const shortProfit = 260;
      return pack(
        'MIRACLE',
        '🫧 ฟองสบู่เมล็ดกาแฟแตก (คุณชอร์ตเซลล์ทัน!)',
        `ตู้เซฟอันดับ 1 ของ "${kTitle}" โดนหัก -${bubbleTax.toLocaleString()} ส่วนคุณชอร์ตเซลล์ทำกำไร +${shortProfit}!`,
        `ตลาดเมล็ดกาแฟพังยับ! เจ้าพ่อเงินฝากอย่าง "${kTitle}" โดนหักตู้เซฟไป 20% แต่คุณไหวตัวทันกดชอร์ตเซลล์ดักทางไว้ก่อน เลยรับกำไรเหนาะๆ +${shortProfit} เหรียญค่ะ`,
        shortProfit,
        `ตู้เซฟของ ${kTitle} โดนฟองสบู่แตก -${bubbleTax.toLocaleString()} (เข้ากระปุกหมู +${toJar}) ➔ คุณชอร์ตเซลล์ได้ +${shortProfit} = ยอดได้รับสุทธิ +${shortProfit} เหรียญทอง`,
        [
          ['🫧', 'ฟองสบู่แตก!', `เซฟ ${kTitle} โดน -20%`, 'win'],
          ['📉', 'ชอร์ตเซลล์ทัน!', 'อ่านตลาดขาดสุดๆ', 'miracle'],
          ['💰', `+${shortProfit}`, 'รับกำไรสวนตลาด!', 'miracle']
        ],
        [mutBankDelta(bankKing, -bubbleTax, `🫧 ฟองสบู่เมล็ดกาแฟแตก ตัดตู้เซฟอันดับ 1 (-20%)`)],
        { stampId: 'BR_22', burnedExtra: burned }
      );
    }
  }

  // 🌐 BR_23: โอนผิดบัญชีข้ามโลก (ดอกเบี้ยพิเศษเข้าตู้เซฟคนฝากน้อยสุด)
  if (pickId === 'BR_23') {
    const allSortedMinBank = [activePlayerObj, ...otherPlayers].sort((a, b) => (a.bankBalance || 0) - (b.bankBalance || 0));
    const luckyMin = allSortedMinBank[0];
    const bonus = randInt(45, 85) * 10;

    if (luckyMin.userId === activePlayerId) {
      return pack(
        'MIRACLE',
        '🌐 ระบบธนาคารโอนผิดบัญชีข้ามโลก!',
        `เซิร์ฟเวอร์ธนาคารรวน! โอนดอกเบี้ยพิเศษ +${bonus.toLocaleString()} เหรียญเข้าตู้เซฟคุณเฉย!`,
        `ระบบธนาคารกลางเกิดบั๊กข้ามจักรวาล สุ่มโอนดอกเบี้ยปริศนาเข้าบัญชีเงินฝากของคนที่มีเงินฝากน้อยที่สุดในร้าน ซึ่งก็คือคุณพอดิบพอดีเลยค่ะ`,
        0,
        `ระบบธนาคารโอนผิดเข้าตู้เซฟของคุณโดยตรง +${bonus.toLocaleString()} เหรียญ (ไม่ต้องเสียค่าธรรมเนียมฝาก!) = ยอดเข้าธนาคารสุทธิ +${bonus.toLocaleString()} เหรียญทอง`,
        [
          ['🌐', 'ธนาคารรวน!', 'โอนผิดข้ามมิติ', 'miracle'],
          ['🏦', 'เข้าตู้เซฟตรง!', 'ฟรีค่าธรรมเนียม 0%', 'miracle'],
          ['💎', `+${bonus.toLocaleString()}`, 'รับดอกเบี้ยปริศนา!', 'miracle']
        ],
        undefined,
        { stampId: 'BR_23', extraBankDelta: bonus, txType: 'SPIN_WIN' }
      );
    }

    const lTitle = formatFriendTitle(luckyMin);
    const bugBounty = 180;
    return pack(
      'WIN',
      '🌐 ระบบธนาคารโอนผิดบัญชีข้ามโลก',
      `ธนาคารรวนโอน +${bonus.toLocaleString()} เข้าตู้เซฟ "${lTitle}" คุณแจ้งบั๊กได้รางวัล +${bugBounty}!`,
      `ระบบธนาคารรวนโอนเงินผิดไปเข้าตู้เซฟของ "${lTitle}" ที่ฝากเงินน้อยที่สุด คุณเลยรีบแจ้งอเลสเทียรับเงินรางวัลแจ้งบั๊ก +${bugBounty} เหรียญเข้ากระเป๋าค่ะ`,
      bugBounty,
      `ธนาคารโอนผิดเข้าตู้เซฟ ${lTitle} (+${bonus.toLocaleString()}) ➔ คุณได้รับค่ารางวัลแจ้งบั๊ก +${bugBounty} = ยอดได้รับสุทธิ +${bugBounty} เหรียญทอง`,
      [
        ['🌐', 'ธนาคารรวน!', `เข้าเซฟ ${lTitle}`, 'win'],
        ['🛠️', 'แจ้งบั๊กไว!', 'อเลสเทียให้รางวัล', 'miracle'],
        ['🪙', `+${bugBounty}`, 'ค่าตอบแทนพลเมืองดี!', 'win']
      ],
      [mutBankDelta(luckyMin, bonus, `🌐 ระบบธนาคารรวนโอนดอกเบี้ยพิเศษเข้าตู้เซฟคุณ!`)],
      { stampId: 'BR_23', txType: 'SPIN_WIN' }
    );
  }

  // 🦠 BR_24: ไวรัสแมวส้มระบาด 2 ตู้เซฟพร้อมกัน
  if (pickId === 'BR_24' && otherPlayers.length >= 1) {
    const bankTargets = [...otherPlayers]
      .filter((p) => Number(p.bankBalance || 0) >= 120)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);

    if (bankTargets.length > 0) {
      let stolenTotal = 0;
      const muts = [];
      const names = [];
      bankTargets.forEach((t) => {
        const cut = Math.min(700, Math.max(40, Math.round(t.bankBalance * 0.16)));
        stolenTotal += cut;
        names.push(formatFriendTitle(t));
        muts.push(mutBankDelta(t, -cut, `🦠 ไวรัสแมวส้มจากรอบของ ${myTitle} เจาะตู้เซฟ (-16%)`));
      });
      const myLoot = Math.round(stolenTotal * 0.78);
      const burned = stolenTotal - myLoot;
      return pack(
        'MIRACLE',
        '🦠 ไวรัสแมวส้มระบาดเจาะตู้เซฟ!',
        `ไวรัสแมวส้มเจาะเซฟ ${names.join(' และ ')} โอนมาให้คุณ +${myLoot.toLocaleString()} เหรียญ!`,
        `เจ้าแมวส้มส่งไฟล์ภาพปลาทูติดไวรัสเข้าตู้เซฟของ ${names.join(' และ ')} ดูดเงินฝากออกมา 16% แล้วโอนผ่านท่อลับมาเทใส่กระเป๋าคุณเลยค่ะ`,
        myLoot,
        `เจาะตู้เซฟ ${names.join(' และ ')} รวม ${stolenTotal.toLocaleString()} (เผา 22% = ${burned.toLocaleString()}) ➔ คุณได้รับสุทธิ +${myLoot.toLocaleString()} เหรียญทอง`,
        [
          ['🦠', 'ไวรัสแมวส้ม!', `เจาะ ${bankTargets.length} ตู้เซฟ`, 'miracle'],
          ['🏦', `ดูด ${stolenTotal.toLocaleString()}`, 'ทะลุรหัสธนาคาร!', 'miracle'],
          ['🤑', `+${myLoot.toLocaleString()}`, 'เทเข้ากระเป๋าคุณ!', 'miracle']
        ],
        muts,
        { stampId: 'BR_24', burnedExtra: burned, skipTipJarSink: true, txType: 'FRIEND_IN' }
      );
    }
  }

  // 🔐 BR_25: ล็อกเกอร์ปริศนาหลังเคาน์เตอร์ (รางวัลคนเก็บธนาคาร / ค่าเช่าคนพกสด)
  if (pickId === 'BR_25') {
    if (startBal <= 100 && startBank >= 200) {
      const secretYield = Math.min(1200, Math.max(150, Math.round(startBank * 0.25)));
      return pack(
        'MIRACLE',
        '🔐 ล็อกเกอร์ปริศนาหลังเคาน์เตอร์',
        `สายเก็บออมตัวจริง! รับดอกเบี้ยลับจากล็อกเกอร์ +${secretYield.toLocaleString()} เหรียญ!`,
        `ล็อกเกอร์ลับหลังร้านสแกนพบว่าคุณฝากเงินธนาคารไว้ ${startBank.toLocaleString()} เหรียญโดยไม่พกเงินสดฟุ่มเฟือย เลยเปิดประตูจ่ายดอกเบี้ยลับ 25% เป็นรางวัลค่ะ`,
        secretYield,
        `กระเป๋า <= 100 และมีเงินฝาก ${startBank.toLocaleString()} ➔ รับดอกเบี้ยลับ +25% = ยอดได้รับสุทธิ +${secretYield.toLocaleString()} เหรียญทอง`,
        [
          ['🔐', 'ล็อกเกอร์ลับ!', 'สแกนสายออมเงิน', 'win'],
          ['🏦', 'เงื่อนไขผ่านฉลุย!', 'รับดอกเบี้ย +25%', 'miracle'],
          ['💰', `+${secretYield.toLocaleString()}`, 'รางวัลคนมีวินัย!', 'miracle']
        ],
        undefined,
        { stampId: 'BR_25' }
      );
    }
    const lockerFee = randInt(22, 46) * 10;
    return pack(
      'TAX',
      '🔐 ค่าเช่าล็อกเกอร์ปริศนาหลังเคาน์เตอร์',
      `ลืมคืนกุญแจล็อกเกอร์คาเฟ่! โดนปรับค่าเช่าค้างจ่าย -${lockerFee.toLocaleString()} เหรียญ!`,
      `คุณเปิดล็อกเกอร์ปริศนาดูแล้วไม่เจอสมบัติ เจอแต่บิลทวงค่าเช่าตู้ที่ค้างจ่ายมา 3 เดือนเต็ม อเลสเทียเลยเก็บค่าปรับตามระเบียบค่ะ`,
      -lockerFee,
      `ไม่เข้าเงื่อนไขสายออม (กระเป๋า <= 100 & ธนาคาร >= 200) ➔ จ่ายค่าเช่าล็อกเกอร์ -${lockerFee.toLocaleString()} = ยอดหักสุทธิ -${lockerFee.toLocaleString()} เหรียญทอง`,
      [
        ['🔐', 'ล็อกเกอร์ลับ', 'เปิดมาเจอบิลทวงหนี้', 'tax'],
        ['🧾', 'ค้างค่าเช่า!', 'ปรับตามระเบียบร้าน', 'tax'],
        ['💸', `-${lockerFee.toLocaleString()}`, 'จ่ายค่าเช่าตู้!', 'divide']
      ],
      undefined,
      { stampId: 'BR_25' }
    );
  }

  // 📉 BR_26: วิกฤตดอกเบี้ยติดลบ
  if (pickId === 'BR_26') {
    if (startBank >= 150) {
      const fee = Math.min(1100, Math.max(60, Math.round(startBank * 0.12)));
      return pack(
        'DIVIDER',
        '📉 วิกฤตดอกเบี้ยธนาคารติดลบ',
        `ธนาคารกลางประกาศดอกเบี้ยติดลบ! ตัดค่าฝากฉุกเฉิน -12% (-${fee.toLocaleString()} เหรียญ)!`,
        `เศรษฐกิจคาเฟ่ผันผวนจนธนาคารต้องเก็บค่าฝากรายวันแทนดอกเบี้ย หักเงิน 12% ออกจากตู้เซฟของคุณโดยตรงทันทีค่ะ`,
        -fee,
        `เงินฝากธนาคาร ${startBank.toLocaleString()} ➔ เจอดอกเบี้ยติดลบ -12% ตัดจากธนาคารโดยตรง = ยอดหักสุทธิ -${fee.toLocaleString()} เหรียญทอง`,
        [
          ['📉', 'ดอกเบี้ยติดลบ!', 'ประกาศด่วนธนาคาร', 'tax'],
          ['🏦', `ตัดตู้เซฟ -12%`, `ยอดฝาก ${startBank.toLocaleString()}`, 'divide'],
          ['💸', `-${fee.toLocaleString()}`, 'หักจากธนาคารตรงๆ!', 'divide']
        ],
        undefined,
        { stampId: 'BR_26', bankDirect: true }
      );
    }
    const fee = 180;
    return pack(
      'TAX',
      '📉 ค่าธรรมเนียมรักษาบัญชีร้าง',
      `ปล่อยบัญชีธนาคารว่างเปล่า! โดนเก็บค่ารักษาบัญชี -${fee} เหรียญ!`,
      `ตู้เซฟของคุณหยากไย่ขึ้นเต็มไปหมดเพราะไม่ยอมฝากเงิน ธนาคารเลยส่งบิลค่าปัดกวาดเช็ดถูตู้เซฟมาเก็บถึงโต๊ะค่ะ`,
      -fee,
      `ไม่มีเงินฝากในธนาคาร ➔ โดนค่าดูแลบัญชีร้าง -${fee} = ยอดหักสุทธิ -${fee} เหรียญทอง`,
      [
        ['🕸️', 'ตู้เซฟร้าง!', 'หยากไย่เกาะเต็มตู้', 'tax'],
        ['🧹', 'ค่าปัดกวาด', 'ธนาคารเก็บค่าดูแล', 'tax'],
        ['💸', `-${fee}`, 'จ่ายค่ารักษาบัญชี!', 'tax']
      ],
      undefined,
      { stampId: 'BR_26' }
    );
  }

  // 💳 BR_27: บัตรเครดิตวงเงินทะลุ
  if (pickId === 'BR_27') {
    if (startBank >= 500) {
      const charge = Math.min(900, Math.round(startBank * 0.18));
      const cashback = Math.round(charge * 0.25);
      return pack(
        'TAX',
        '💳 บิลบัตรเครดิตคาเฟ่ตัดบัญชีออโต้',
        `โดนตัดค่าบัตรเครดิตจากธนาคาร -${charge.toLocaleString()} แต่ได้แคชแบ็กเข้ากระเป๋า +${cashback.toLocaleString()}!`,
        `ถึงรอบบิลบัตรเครดิต Black Card ประจำคาเฟ่! ระบบตัดเงินฝากธนาคารอัตโนมัติ -${charge.toLocaleString()} เหรียญ แต่ยังใจดีคืนแต้มแคชแบ็กเป็นเงินสดเข้ากระเป๋า +${cashback.toLocaleString()} เหรียญค่ะ`,
        cashback,
        `ตัดบัตรเครดิตจากธนาคาร -${charge.toLocaleString()} ➔ คืนแคชแบ็กเข้ากระเป๋า +${cashback.toLocaleString()} = สุทธิรวม -${(charge - cashback).toLocaleString()} เหรียญทอง`,
        [
          ['💳', 'ตัดบัตรออโต้!', `ธนาคาร -${charge.toLocaleString()}`, 'tax'],
          ['✨', 'ได้แคชแบ็ก 25%!', `เข้ากระเป๋า +${cashback.toLocaleString()}`, 'win'],
          ['🧾', `สุทธิ -${(charge - cashback).toLocaleString()}`, 'รูดเพลินเกินห้ามใจ!', 'divide']
        ],
        undefined,
        { stampId: 'BR_27', extraBankDelta: -charge, burnedExtra: charge - cashback, skipTipJarSink: true }
      );
    }
    const interest = randInt(24, 42) * 10;
    return pack(
      'TAX',
      '💳 ดอกเบี้ยบัตรเครดิตทะลุเพดาน',
      `ลืมจ่ายขั้นต่ำบัตรเครดิต! โดนดอกเบี้ยทบต้น -${interest.toLocaleString()} เหรียญ!`,
      `คุณรูดซื้อขนมเพลินจนลืมวันครบกำหนดชำระ เจ้าหน้าที่บัตรเครดิตเลยมาเคาะโต๊ะเก็บดอกเบี้ยทันทีค่ะ`,
      -interest,
      `ผิดนัดชำระบัตรเครดิต ➔ โดนดอกเบี้ย -${interest.toLocaleString()} = ยอดหักสุทธิ -${interest.toLocaleString()} เหรียญทอง`,
      [
        ['💳', 'รูดเพลินเกินงบ', 'ลืมจ่ายขั้นต่ำ!', 'tax'],
        ['📈', 'ดอกเบี้ยทบต้น', 'ปรับด่วนหน้าเคาน์เตอร์', 'tax'],
        ['💸', `-${interest.toLocaleString()}`, 'จ่ายดอกเบี้ยน้ำตาซึม!', 'divide']
      ],
      undefined,
      { stampId: 'BR_27' }
    );
  }

  // 🏦 BR_28: ปล้นรถขนเงินหน้าคาเฟ่ (45% รวย / 55% โดนรวบปรับหนัก)
  if (pickId === 'BR_28') {
    if (Math.random() < 0.45) {
      const loot = randInt(7, 15) * 100;
      return pack(
        'JACKPOT',
        '🏦 ปฏิบัติการปล้นรถขนเงินหน้าคาเฟ่',
        `ปล้นสำเร็จไร้ร่องรอย! หอบถุงเหรียญทองหนีมาได้ +${loot.toLocaleString()} เหรียญ!`,
        `รถขนเงินจอดส่งเหรียญหน้าร้านแล้วลืมล็อกประตูหลัง! คุณแอบย่องคว้าถุงเหรียญทองใบเบ้อเริ่มวิ่งกลับโต๊ะได้แบบเนียนสุดๆ ค่ะ`,
        loot,
        `ปล้นรถขนเงินสำเร็จ (โอกาส 45%) ➔ ได้รับทรัพย์ก้อนโต +${loot.toLocaleString()} = ยอดได้รับสุทธิ +${loot.toLocaleString()} เหรียญทอง`,
        [
          ['🚐', 'รถขนเงินจอด!', 'ประตูหลังเปิดแง้มอยู่', 'win'],
          ['🥷', 'ปล้นสำเร็จ 45%!', 'ไร้ร่องรอย!', 'miracle'],
          ['💰', `+${loot.toLocaleString()}`, 'หอบถุงทองกลับโต๊ะ!', 'miracle']
        ],
        undefined,
        { stampId: 'BR_28' }
      );
    }
    const fine = Math.min(1600, Math.max(220, Math.round(refBase * 0.34)));
    return pack(
      'DIVIDER',
      '🏦 ปล้นรถขนเงินพลาดท่าโดน รปภ. แมวส้มรวบ!',
      `โดน รปภ. แมวส้มตะครุบคาหนังคาเขา! เสียค่าประกันตัว -${fine.toLocaleString()} เหรียญ!`,
      `กำลังจะเอื้อมมือหยิบถุงเหรียญแต่ รปภ. แมวส้มกระโดดตะครุบข้อมือไว้ได้พอดี เลยต้องควักเงินจ่ายค่าปรับและค่าประกันตัวก้อนโตค่ะ`,
      -fine,
      `ปล้นรถขนเงินพลาด (โอกาส 55%) ➔ โดนปรับ 34% ของฐาน = ยอดหักสุทธิ -${fine.toLocaleString()} เหรียญทอง`,
      [
        ['🚐', 'แอบย่องปล้นรถ!', 'รปภ. แมวส้มเห็นพอดี', 'tax'],
        ['🚨', 'โดนตะครุบคาที่!', 'ปรับหนัก 34%', 'divide'],
        ['💸', `-${fine.toLocaleString()}`, 'จ่ายค่าประกันตัว!', 'divide']
      ],
      undefined,
      { stampId: 'BR_28' }
    );
  }

  // 🧊 BR_29: แช่แข็งบัญชีฉุกเฉิน (โยก 40% เข้าธนาคารฟรี 0%)
  if (pickId === 'BR_29') {
    if (startBal >= 100) {
      const moveAmt = Math.max(40, Math.round(startBal * 0.4));
      return pack(
        'WIN',
        '🧊 ระบบแช่แข็งนิรภัยฉุกเฉิน',
        `โยกเงินสด 40% (${moveAmt.toLocaleString()} เหรียญ) เข้าตู้เซฟธนาคารให้ฟรี 0% ค่าธรรมเนียม!`,
        `ระบบป้องกันความเสี่ยงของคาเฟ่ทำงานอัตโนมัติ ช่วยเก็บรวบเงินสด 40% จากกระเป๋าคุณเข้าไปแช่แข็งปลอดภัยในตู้เซฟธนาคารโดยไม่คิดค่าธรรมเนียมแม้แต่เหรียญเดียวค่ะ`,
        -moveAmt,
        `โยกเงินจากกระเป๋า -${moveAmt.toLocaleString()} ➔ เข้าธนาคาร +${moveAmt.toLocaleString()} ฟรีค่าธรรมเนียม 0%! (ทรัพย์สินรวมเท่าเดิมแต่ปลอดภัยขึ้น)`,
        [
          ['🧊', 'แช่แข็งนิรภัย!', 'ปกป้องทรัพย์สินด่วน', 'win'],
          ['🏦', `โยกเข้าเซฟ 40%`, 'ฟรีค่าธรรมเนียม 0%!', 'miracle'],
          ['🛡️', `+${moveAmt.toLocaleString()}`, 'เข้าธนาคารเรียบร้อย!', 'win']
        ],
        undefined,
        { stampId: 'BR_29', walletOnly: true, extraBankDelta: moveAmt, skipTipJarSink: true, txType: 'DEPOSIT' }
      );
    }
    const relief = 300;
    return pack(
      'WIN',
      '🧊 กองทุนเยียวยาบัญชีฉุกเฉิน',
      `กระเป๋าว่างเปล่าเกินจะแช่แข็ง! รับเงินช่วยเหลือฉุกเฉิน +${relief} เหรียญ!`,
      `ระบบนิรภัยเปิดดูกระเป๋าคุณแล้วพบว่าแทบไม่มีเงินสดให้เก็บเข้าเซฟ เลยแจกเงินเยียวยาฉุกเฉินให้เอาไปหมุนต่อ +${relief} เหรียญค่ะ`,
      relief,
      `กระเป๋าตังค์ต่ำกว่า 100 ➔ รับเงินเยียวยาฉุกเฉิน +${relief} = ยอดได้รับสุทธิ +${relief} เหรียญทอง`,
      [
        ['🧊', 'ระบบนิรภัย', 'ตรวจพบกระเป๋าโล่ง!', 'zero'],
        ['🩹', 'เยียวยาฉุกเฉิน', 'มอบทุนหมุนเวียน', 'win'],
        ['🪙', `+${relief}`, 'รับไปตั้งตัวก่อนนะ!', 'win']
      ],
      undefined,
      { stampId: 'BR_29' }
    );
  }

  // ==================== C. ศึกชิงแลนด์มาร์กริมหน้าต่าง ====================

  // ⚡ BR_30: ยึดหุ้นสายฟ้าแลบ (Hostile Takeover)
  if (pickId === 'BR_30') {
    const enemyLandmarks = worldState.landmarks.filter((lm) => lm.ownerId && lm.ownerId !== activePlayerId && lm.tier > 0);
    if (enemyLandmarks.length > 0) {
      const targetLm = pickRandom(enemyLandmarks);
      const oldOwner = roster.find((p) => p.userId === targetLm.ownerId);
      const oldOwnerName = oldOwner ? formatFriendTitle(oldOwner) : (targetLm.ownerName || 'ผู้ถือหุ้นเดิม');
      const cost = Math.min(900, Math.max(150, Math.round(refBase * 0.2)));
      const keptTier = targetLm.tier;
      const rate = LANDMARK_TIER_RATES[keptTier] || 17;
      targetLm.ownerId = activePlayerId;
      targetLm.ownerName = myTitle;
      targetLm.curtainClosed = false;

      return pack(
        'MIRACLE',
        `⚡ ยึดหุ้นสายฟ้าแลบ ${targetLm.icon} ${targetLm.name}`,
        `จ่าย -${cost.toLocaleString()} เหรียญ กระชากสิทธิ์ "${targetLm.icon} ${targetLm.name}" (ขั้น ${keptTier}) จาก "${oldOwnerName}" ทันที!`,
        `ปฏิบัติการ Hostile Takeover กลางวันแสกๆ! คุณวางเงินด่วนซื้อหุ้นตัดหน้าจน "${oldOwnerName}" ตั้งตัวไม่ทัน ยึดโต๊ะริมหน้าต่างขั้นที่ ${keptTier} (${rate}%) มาครองทันทีค่ะ`,
        -cost,
        `จ่ายค่ายึดหุ้นสายฟ้าแลบ -${cost.toLocaleString()} เหรียญ (โอนชดเชย ${oldOwnerName} ครึ่งหนึ่ง) ➔ ยึด ${targetLm.name} ขั้น ${keptTier} (${rate}%) สำเร็จ! = ยอดหักสุทธิ -${cost.toLocaleString()} เหรียญทอง`,
        [
          ['⚡', 'Hostile Takeover!', `เป้าหมาย ${targetLm.name}`, 'miracle'],
          ['💸', `-${cost.toLocaleString()}`, `กระชากจาก ${oldOwnerName}`, 'tax'],
          [targetLm.icon, `ยึดขั้น ${keptTier}!`, `ถือครอง ${rate}% ทันที!`, 'miracle']
        ],
        oldOwner ? [mutDelta(oldOwner, Math.round(cost * 0.5), `⚡ โดน ${myTitle} ยึดหุ้นสายฟ้าแลบ ${targetLm.icon} ${targetLm.name} (ได้ค่าชดเชย 50%)`, false, 'LANDMARK')] : undefined,
        { stampId: 'BR_30', txType: 'LANDMARK', burnedExtra: cost - Math.round(cost * 0.5), skipTipJarSink: Boolean(oldOwner) }
      );
    }

    const emptyLm = worldState.landmarks.find((lm) => !lm.ownerId || lm.tier <= 0) || pickRandom(worldState.landmarks);
    emptyLm.ownerId = activePlayerId;
    emptyLm.ownerName = myTitle;
    emptyLm.tier = Math.min(3, Math.max(2, emptyLm.tier + 1));
    emptyLm.curtainClosed = false;
    const rate = LANDMARK_TIER_RATES[emptyLm.tier];
    return pack(
      'JACKPOT',
      `⚡ ยึดหุ้นสายฟ้าแลบ ${emptyLm.icon} ${emptyLm.name}`,
      `ไม่มีคู่แข่งขวางทาง! พุ่งยึด "${emptyLm.icon} ${emptyLm.name}" ขึ้นขั้นที่ ${emptyLm.tier} (${rate}%) ฟรี!`,
      `คุณเปิดปฏิบัติการสายฟ้าแลบเข้าฮุบโต๊ะริมหน้าต่างแบบไร้คู่แข่ง อัปเกรดพุ่งสู่ขั้นที่ ${emptyLm.tier} (${rate}%) ทันทีเลยค่ะ`,
      0,
      `เข้ายึด ${emptyLm.name} แบบสายฟ้าแลบสู่ขั้นที่ ${emptyLm.tier} (${rate}%) ฟรี! = ยอดได้รับสุทธิ 0 เหรียญทอง`,
      [
        ['⚡', 'สายฟ้าแลบ!', 'ไร้คู่แข่งขวางทาง', 'miracle'],
        [emptyLm.icon, emptyLm.name, `พุ่งสู่ขั้นที่ ${emptyLm.tier}`, 'mult'],
        ['👑', `ถือหุ้น ${rate}%!`, 'ฮุบโต๊ะฟรีทันที!', 'miracle']
      ],
      undefined,
      { stampId: 'BR_30', txType: 'LANDMARK' }
    );
  }

  // ⛈️ BR_31: พายุคลั่งถล่มริมหน้าต่าง (ปิดผ้าม่านทุกโซน + ลดขั้นลง 1 ขั้นทั้งหมด)
  if (pickId === 'BR_31') {
    let hitCount = 0;
    worldState.landmarks.forEach((lm) => {
      if (lm.ownerId && lm.tier > 0) {
        hitCount += 1;
        lm.curtainClosed = true;
        if (lm.tier > 1) {
          lm.tier -= 1;
        } else {
          lm.ownerId = null;
          lm.ownerName = '';
          lm.tier = 0;
        }
      }
    });
    const bonus = hitCount > 0 ? 250 : 150;
    return pack(
      'DIVIDER',
      '⛈️ พายุคลั่งถล่มโซนริมหน้าต่าง!',
      hitCount > 0
        ? `พายุซัดพังทั้ง ${hitCount} โซน! ปิดผ้าม่านและลดขั้นหุ้นทุกโซนลง 1 ขั้น (คุณรับค่าช่วยเก็บโต๊ะ +${bonus})`
        : `พายุซัดหน้าต่างร้านสั่นสะเทือน แต่ทุกโซนว่างอยู่ เลยรับค่าช่วยปิดหน้าต่าง +${bonus} เหรียญ!`,
      `ลมมรสุมลูกใหญ่พัดกระหน่ำกระจกร้านคาเฟ่! โต๊ะริมหน้าต่างที่มีเจ้าของทั้งหมดโดนลดขั้นหุ้นลง 1 ขั้นและรูดม่านปิดทันที อเลสเทียเลยให้ค่าแรงคุณช่วยเก็บเก้าอี้ +${bonus} เหรียญค่ะ`,
      bonus,
      `พายุถล่มแลนด์มาร์กกระทบ ${hitCount} โซน (ลดขั้นทั้งหมด) ➔ คุณได้ค่าแรงช่วยเก็บโต๊ะ +${bonus} = ยอดได้รับสุทธิ +${bonus} เหรียญทอง`,
      [
        ['⛈️', 'พายุคลั่งเข้า!', 'กระจกร้านสั่นสะเทือน', 'divide'],
        ['🪟', `โดน ${hitCount} โซน!`, 'ลด 1 ขั้น & ปิดม่านหมด', 'tax'],
        ['🪙', `+${bonus}`, 'ค่าช่วยอเลสเทียเก็บโต๊ะ', 'win']
      ],
      undefined,
      { stampId: 'BR_31', txType: 'LANDMARK' }
    );
  }

  // ⭐ BR_32: นักชิมมิชลินบุกคาเฟ่ (สุ่มโซนที่มีเจ้าของ จ่ายปันผล x3)
  if (pickId === 'BR_32') {
    const ownedLms = worldState.landmarks.filter((lm) => lm.ownerId && lm.tier > 0);
    if (ownedLms.length > 0) {
      const starLm = pickRandom(ownedLms);
      const ownerObj = roster.find((p) => p.userId === starLm.ownerId);
      const oTitle = ownerObj ? formatFriendTitle(ownerObj) : (starLm.ownerName || 'ผู้ถือหุ้น');
      const rate = LANDMARK_TIER_RATES[starLm.tier] || 17;
      const prize = Math.min(1800, Math.max(300, Math.round(((cafeAvg * rate) / 100) * 1.8)));

      if (starLm.ownerId === activePlayerId) {
        return pack(
          'JACKPOT',
          `⭐ นักชิมมิชลินติดดาวให้ ${starLm.icon} ${starLm.name}!`,
          `โต๊ะของคุณเข้าตากรรมการมิชลิน! รับปันผลคูณสาม +${prize.toLocaleString()} เหรียญ!`,
          `นักชิมระดับมิชลินแวะมานั่งชมวิวโต๊ะ "${starLm.icon} ${starLm.name}" ของคุณแล้วประทับใจสุดขีด ควักทิปปันผลระดับ VIP จ่ายให้ทันทีเลยค่ะ`,
          prize,
          `โต๊ะ ${starLm.name} (ขั้น ${starLm.tier}) ได้ดาวมิชลิน ➔ รับปันผลพิเศษ +${prize.toLocaleString()} = ยอดได้รับสุทธิ +${prize.toLocaleString()} เหรียญทอง`,
          [
            ['⭐', 'มิชลินบุกร้าน!', `${starLm.icon} ${starLm.name}`, 'miracle'],
            ['🍽️', 'ติดดาวระดับโลก!', 'ปันผลพุ่ง ×3 เท่า', 'mult'],
            ['👑', `+${prize.toLocaleString()}`, 'รับรางวัลเจ้าของโซน!', 'miracle']
          ],
          undefined,
          { stampId: 'BR_32', txType: 'LANDMARK' }
        );
      }

      const tip = 220;
      return pack(
        'WIN',
        `⭐ นักชิมมิชลินบุก ${starLm.icon} ${starLm.name}`,
        `มิชลินให้ปันผล "${oTitle}" +${prize.toLocaleString()} และให้ทิปคุณที่ช่วยแนะนำ +${tip} เหรียญ!`,
        `คุณช่วยแนะนำโต๊ะ "${starLm.icon} ${starLm.name}" ให้นักชิมมิชลินนั่งชมวิว เจ้าของอย่าง "${oTitle}" เลยรับทรัพย์ใหญ่ +${prize.toLocaleString()} ส่วนคุณก็ได้ทิปไกด์นำเที่ยว +${tip} เหรียญค่ะ`,
        tip,
        `${oTitle} รับปันผลมิชลิน +${prize.toLocaleString()} ➔ คุณได้รับทิปไกด์นำทาง +${tip} = ยอดได้รับสุทธิ +${tip} เหรียญทอง`,
        [
          ['⭐', 'มิชลินมาเยือน!', `นั่งโต๊ะ ${oTitle}`, 'miracle'],
          ['🥂', `เจ้าของ +${prize.toLocaleString()}`, 'ปันผลระดับ VIP', 'win'],
          ['🪙', `+${tip}`, 'ทิปคนแนะนำโต๊ะ!', 'win']
        ],
        ownerObj ? [mutDelta(ownerObj, prize, `⭐ นักชิมมิชลินมอบปันผลพิเศษให้โต๊ะ ${starLm.icon} ${starLm.name}`, false, 'LANDMARK')] : undefined,
        { stampId: 'BR_32', txType: 'LANDMARK' }
      );
    }

    const greetBonus = 550;
    return pack(
      'MIRACLE',
      '⭐ นักชิมมิชลินบุกคาเฟ่!',
      `ทุกโซนยังว่างอยู่ มิชลินเลยมอบรางวัลต้อนรับให้คุณคนเดียว +${greetBonus} เหรียญ!`,
      `นักชิมมิชลินแวะมาชมวิวทั้ง 5 โซนแต่ยังไม่มีเจ้าของสักโต๊ะ เลยยกทิปพิเศษ +${greetBonus} เหรียญให้คุณเป็นคนแรกที่เจอค่ะ`,
      greetBonus,
      `ไม่มีเจ้าของแลนด์มาร์ก ➔ มิชลินมอบทิปพิเศษให้คุณ +${greetBonus} = ยอดได้รับสุทธิ +${greetBonus} เหรียญทอง`,
      [
        ['⭐', 'มิชลินบุกร้าน!', 'ทุกโซนยังว่างอยู่', 'win'],
        ['✨', 'ส้มหล่นเต็มๆ!', 'มอบให้คุณคนเดียว', 'miracle'],
        ['💰', `+${greetBonus}`, 'รับรางวัลมิชลิน!', 'miracle']
      ],
      undefined,
      { stampId: 'BR_32', txType: 'LANDMARK' }
    );
  }

  // 🪟 BR_33: กระจกริมหน้าต่างร้าวทั้งแถบ (เจ้าของแลนด์มาร์กทุกคนลงขันซ่อม)
  if (pickId === 'BR_33') {
    const ownerIds = [...new Set(worldState.landmarks.filter((l) => l.ownerId && l.tier > 0).map((l) => l.ownerId))];
    const perOwnerFee = 220;
    if (ownerIds.length > 0) {
      const iOwn = ownerIds.includes(activePlayerId);
      const muts = ownerIds
        .filter((oid) => oid !== activePlayerId)
        .map((oid) => {
          const obj = roster.find((p) => p.userId === oid);
          return obj ? mutDelta(obj, -perOwnerFee, `🪟 ลงขันค่าซ่อมกระจกริมหน้าต่างร้าว`, false, 'LANDMARK') : null;
        })
        .filter(Boolean);
      const totalCollected = ownerIds.length * perOwnerFee;
      worldState.cursedTipJar = Number(worldState.cursedTipJar || 400) + totalCollected;
      const myDelta = iOwn ? -perOwnerFee : 120;

      return pack(
        iOwn ? 'TAX' : 'WIN',
        '🪟 วิกฤตกระจกริมหน้าต่างร้าวทั้งแถบ',
        iOwn
          ? `คุณเป็นเจ้าของแลนด์มาร์ก! ต้องลงขันค่าซ่อมกระจก -${perOwnerFee} เหรียญเข้ากระปุกหมู!`
          : `เจ้าของแลนด์มาร์ก ${ownerIds.length} คนโดนเก็บค่าซ่อมกระจก! คุณช่วยเก็บเศษแก้วรับ +120 เหรียญ!`,
        `ลูกบอลปริศนาลอยมากระแทกกระจกริมหน้าต่างร้าวเป็นแนวยาว เจ้าของหุ้นทั้ง ${ownerIds.length} คนจึงต้องลงขันคนละ ${perOwnerFee} เหรียญหยอดเข้ากระปุกหมูร้านเพื่อซ่อมแซมค่ะ`,
        myDelta,
        iOwn
          ? `คุณถือหุ้นแลนด์มาร์ก ➔ ลงขันค่าซ่อม -${perOwnerFee} (รวม ${totalCollected.toLocaleString()} เข้ากระปุกหมู) = ยอดหักสุทธิ -${perOwnerFee} เหรียญทอง`
          : `เจ้าของ ${ownerIds.length} คนลงขันรวม ${totalCollected.toLocaleString()} เข้ากระปุกหมู ➔ คุณช่วยเก็บเศษแก้วรับ +120 = ยอดได้รับสุทธิ +120 เหรียญทอง`,
        [
          ['🪟', 'กระจกร้าว!', `เจ้าของ ${ownerIds.length} คนจ่าย`, 'tax'],
          ['🐷', `เข้ากระปุก +${totalCollected}`, 'ระดมทุนซ่อมกระจก', 'zero'],
          [iOwn ? '💸' : '🧹', `${myDelta >= 0 ? '+' : ''}${myDelta}`, iOwn ? 'ควักลงขันค่าซ่อม!' : 'ค่าแรงเก็บเศษแก้ว!', iOwn ? 'divide' : 'win']
        ],
        muts,
        { stampId: 'BR_33', txType: 'LANDMARK', skipTipJarSink: true }
      );
    }
    return pack(
      'TAX',
      '🪟 กระจกริมหน้าต่างร้าว',
      'ช่วยร้านออกค่าสก๊อตเทปแปะกระจกร้าว -110 เหรียญ!',
      'กระจกหน้าร้านมีรอยร้าวแต่ยังไม่มีเจ้าของโซนเลย อเลสเทียเลยขอเรี่ยไรค่าสก๊อตเทปจากคุณ -110 เหรียญค่ะ',
      -110,
      'ช่วยค่าซ่อมกระจก -110 = ยอดหักสุทธิ -110 เหรียญทอง',
      [['🪟', 'กระจกร้าว', 'ยังไม่มีเจ้าของโซน', 'tax'], ['🩹', 'แปะเทปใส', 'ซ่อมชั่วคราวไปก่อน', 'zero'], ['💸', '-110', 'ช่วยค่าสก๊อตเทป!', 'tax']],
      undefined,
      { stampId: 'BR_33', txType: 'LANDMARK' }
    );
  }

  // 🔀 BR_34: สลับโฉนดแลนด์มาร์กมั่ว
  if (pickId === 'BR_34') {
    const ownedLms = worldState.landmarks.filter((l) => l.ownerId && l.tier > 0);
    const distinctOwners = [...new Set(ownedLms.map((l) => l.ownerId))];
    if (ownedLms.length >= 2 && distinctOwners.length >= 2) {
      const lmA = ownedLms[0];
      const lmB = ownedLms.find((l) => l.ownerId !== lmA.ownerId);
      const tmpId = lmA.ownerId;
      const tmpName = lmA.ownerName;
      lmA.ownerId = lmB.ownerId;
      lmA.ownerName = lmB.ownerName;
      lmB.ownerId = tmpId;
      lmB.ownerName = tmpName;
      const chaosBonus = 240;

      return pack(
        'MIRACLE',
        '🔀 อเลสเทียทำโฉนดแลนด์มาร์กหล่นสลับกัน!',
        `สลับเจ้าของ "${lmA.icon} ${lmA.name}" กับ "${lmB.icon} ${lmB.name}" มั่วซั่ว! คุณได้ค่าช่วยเก็บเอกสาร +${chaosBonus}`,
        `อเลสเทียสะดุดขาโต๊ะทำแฟ้มโฉนดริมหน้าต่างกระจายเต็มพื้น พอเก็บขึ้นมาดันสลับเจ้าของระหว่าง ${lmA.name} (ตอนนี้เป็นของ ${lmA.ownerName}) กับ ${lmB.name} (ตอนนี้เป็นของ ${lmB.ownerName}) เฉยเลยค่ะ!`,
        chaosBonus,
        `สลับโฉนด ${lmA.name} ⇄ ${lmB.name} ทันที ➔ คุณช่วยเก็บแฟ้มได้รับ +${chaosBonus} = ยอดได้รับสุทธิ +${chaosBonus} เหรียญทอง`,
        [
          [lmA.icon, lmA.name, `เจ้าของใหม่ ${lmA.ownerName}`, 'miracle'],
          ['🔀', 'โฉนดสลับกัน!', 'ชุลมุนกลางเคาน์เตอร์', 'miracle'],
          [lmB.icon, lmB.name, `เจ้าของใหม่ ${lmB.ownerName}`, 'win']
        ],
        undefined,
        { stampId: 'BR_34', txType: 'LANDMARK' }
      );
    }

    const freeLm = worldState.landmarks.find((l) => !l.ownerId || l.tier <= 0) || worldState.landmarks[0];
    freeLm.ownerId = activePlayerId;
    freeLm.ownerName = myTitle;
    freeLm.tier = Math.max(1, freeLm.tier);
    return pack(
      'MIRACLE',
      '🔀 โฉนดแลนด์มาร์กปลิวตกใส่ตัก!',
      `โฉนด "${freeLm.icon} ${freeLm.name}" ปลิวมาตกใส่ตักคุณ พร้อมเงินติดซอง +200 เหรียญ!`,
      `แฟ้มโฉนดหล่นกระจายแล้วใบกรรมสิทธิ์ของ ${freeLm.icon} ${freeLm.name} ดันลอยมาตกใส่ตักคุณพอดี แถมมีเงินติดซองมาอีก +200 เหรียญค่ะ`,
      200,
      `ได้ถือครอง ${freeLm.name} ฟรีพร้อมเงินติดซอง +200 = ยอดได้รับสุทธิ +200 เหรียญทอง`,
      [
        ['🔀', 'โฉนดปลิวว่อน!', 'หล่นใส่ตักพอดี', 'miracle'],
        [freeLm.icon, freeLm.name, 'ขึ้นเป็นเจ้าของทันที!', 'miracle'],
        ['🪙', '+200', 'แถมเงินติดซอง!', 'win']
      ],
      undefined,
      { stampId: 'BR_34', txType: 'LANDMARK' }
    );
  }

  // 👑 BR_35: ภาษีเจ้าพ่ออสังหาฯ
  if (pickId === 'BR_35') {
    const countMap = new Map();
    worldState.landmarks.forEach((l) => {
      if (l.ownerId && l.tier > 0) countMap.set(l.ownerId, (countMap.get(l.ownerId) || 0) + 1);
    });
    const rankedOwners = [...countMap.entries()].sort((a, b) => b[1] - a[1]);
    if (rankedOwners.length > 0) {
      const [tycoonId, zoneCount] = rankedOwners[0];
      const tycoonObj = roster.find((p) => p.userId === tycoonId);
      const tTitle = tycoonObj ? formatFriendTitle(tycoonObj) : 'เจ้าพ่ออสังหาฯ';
      const tax = zoneCount * 320;
      const toJar = Math.round(tax * 0.3);
      const burned = tax - toJar;
      worldState.cursedTipJar = Number(worldState.cursedTipJar || 400) + toJar;

      if (tycoonId === activePlayerId) {
        return pack(
          'DIVIDER',
          '👑 ภาษีเจ้าพ่ออสังหาฯ ริมหน้าต่าง',
          `ถือครองสูงสุด ${zoneCount} โซน! โดนภาษีที่ดินทบต้น -${tax.toLocaleString()} เหรียญ!`,
          `กว้านซื้อแลนด์มาร์กไว้ตั้ง ${zoneCount} โซน กรมที่ดินคาเฟ่เลยส่งจดหมายเก็บภาษีอสังหาฯ โซนละ 320 เหรียญทันทีค่ะ`,
          -tax,
          `ถือครองสูงสุด ${zoneCount} โซน × 320 = โดนภาษี -${tax.toLocaleString()} (เข้ากระปุกหมู ${toJar} • เผา ${burned}) = ยอดหักสุทธิ -${tax.toLocaleString()} เหรียญทอง`,
          [
            ['👑', `ครอง ${zoneCount} โซน!`, 'เจ้าพ่ออสังหาฯ', 'tax'],
            ['🏛️', 'ภาษีที่ดินทบต้น', 'โซนละ 320 เหรียญ', 'divide'],
            ['💸', `-${tax.toLocaleString()}`, 'จ่ายภาษีเข้าคลัง!', 'divide']
          ],
          undefined,
          { stampId: 'BR_35', txType: 'LANDMARK', skipTipJarSink: true, burnedExtra: burned }
        );
      }

      const rebate = 200;
      return pack(
        'WIN',
        '👑 ภาษีเจ้าพ่ออสังหาฯ ริมหน้าต่าง',
        `เก็บภาษี "${tTitle}" (${zoneCount} โซน) ไป -${tax.toLocaleString()} เหรียญ! คุณรับค่าชี้เป้า +${rebate}`,
        `เจ้าพ่ออสังหาฯ อย่าง "${tTitle}" ที่กว้านซื้อไว้ ${zoneCount} โซนโดนเก็บภาษีที่ดินไปจุกๆ ส่วนคุณในฐานะผู้ชี้เป้าได้รับรางวัล +${rebate} เหรียญค่ะ`,
        rebate,
        `เก็บภาษี ${tTitle} (${zoneCount} โซน) -${tax.toLocaleString()} ➔ คุณได้รับค่าชี้เป้า +${rebate} = ยอดได้รับสุทธิ +${rebate} เหรียญทอง`,
        [
          ['👑', `${tTitle} (${zoneCount} โซน)`, `โดนภาษี -${tax.toLocaleString()}`, 'win'],
          ['🐷', `กระปุกหมู +${toJar}`, 'เผาลดเงินเฟ้อ 70%', 'miracle'],
          ['🪙', `+${rebate}`, 'รางวัลผู้ชี้เป้า!', 'win']
        ],
        tycoonObj ? [mutDelta(tycoonObj, -tax, `👑 โดนภาษีเจ้าพ่ออสังหาฯ (${zoneCount} โซน)`, false, 'LANDMARK')] : undefined,
        { stampId: 'BR_35', txType: 'LANDMARK', burnedExtra: burned }
      );
    }
  }

  // ==================== D. เดิมพันสุดขั้ว & ตรรกะวิบัติขั้นสุด ====================

  // 🔴 BR_36: ปุ่มแดงต้องห้าม (50/50 รวยคูณสอง หรือระเบิดหาย 55%)
  if (pickId === 'BR_36') {
    if (Math.random() < 0.5) {
      const gain = Math.min(2400, Math.max(350, Math.round((startBal > 0 ? startBal : cafeAvg) * 0.9)));
      return pack(
        'JACKPOT',
        '🔴 ปุ่มแดงต้องห้าม (โหมดแจกทอง!)',
        `กล้ากดก็กล้าให้! ปุ่มแดงพ่นเหรียญทองใส่หน้า +${gain.toLocaleString()} เหรียญ!`,
        `ป้ายเขียนตัวเบ้อเริ่มว่า "ห้ามกดเด็ดขาด!" แต่คุณก็กดลงไปเต็มแรง ปรากฏว่าเครื่องพ่นเหรียญทองทะลักออกมาเต็มโต๊ะเลยค่ะ`,
        gain,
        `วัดใจกดปุ่มแดงต้องห้าม (50/50 ออกรอด!) ➔ รับทรัพย์ +${gain.toLocaleString()} = ยอดได้รับสุทธิ +${gain.toLocaleString()} เหรียญทอง`,
        [
          ['🔴', 'ห้ามกดเด็ดขาด!', 'แต่คุณกดไปแล้ว!', 'win'],
          ['💥', 'พ่นเหรียญทอง!', 'วัดใจ 50/50 ชนะขาด', 'miracle'],
          ['🚀', `+${gain.toLocaleString()}`, 'รวยสายฟ้าแลบ!', 'miracle']
        ],
        undefined,
        { stampId: 'BR_36' }
      );
    }
    const blast = Math.min(2200, Math.max(250, Math.round(refBase * 0.55)));
    return pack(
      'DIVIDER',
      '🔴 ปุ่มแดงต้องห้าม (โหมดทำลายล้าง!)',
      `เตือนแล้วว่าห้ามกด! ระเบิดทำลายทรัพย์สินไป -55% (-${blast.toLocaleString()} เหรียญ)!`,
      `ป้ายเตือนไว้ชัดๆ ว่า "ห้ามกด!" พอกดปุ๊บไซเรนดังลั่นแล้วเหรียญทองในบัญชีก็ระเหยหายไปต่อหน้าต่อตา 55% เลยค่ะ`,
      -blast,
      `วัดใจกดปุ่มแดงต้องห้าม (50/50 ออกบึ้ม!) ➔ โดนหัก -55% = ยอดหักสุทธิ -${blast.toLocaleString()} เหรียญทอง`,
      [
        ['🔴', 'ห้ามกดเด็ดขาด!', 'มือลั่นกดลงไปเต็มแรง', 'tax'],
        ['☢️', 'ไซเรนดังลั่น!', 'ระเบิดทรัพย์ -55%', 'divide'],
        ['💸', `-${blast.toLocaleString()}`, 'ความอยากรู้อยากเห็นพาจน!', 'divide']
      ],
      undefined,
      { stampId: 'BR_36' }
    );
  }

  // 👻 BR_37: โอนหนี้ข้ามภพให้สุลต่าน
  if (pickId === 'BR_37' && otherPlayers.length >= 1) {
    const sultan = [...otherPlayers].sort((a, b) => netWorthOf(b) - netWorthOf(a))[0];
    const sTitle = formatFriendTitle(sultan);
    if (startBal < 0) {
      const debt = Math.abs(startBal);
      const transferDebt = Math.min(1800, Math.max(100, Math.round(debt * 0.5)));
      return pack(
        'MIRACLE',
        '👻 พิธีโอนหนี้ข้ามภพให้สุลต่าน!',
        `ล้างหนี้คุณเป็น 0 แล้วส่งวิญญาณหนี้ครึ่งหนึ่ง (-${transferDebt.toLocaleString()}) ไปแปะให้สุลต่าน "${sTitle}"!`,
        `พิธีกรรมลับสายมูกลางคาเฟ่ทำงาน! หนี้สินของคุณถูกล้างเกลี้ยงเป็น 0 ทันที ส่วนวิญญาณหนี้ครึ่งหนึ่งบินตรงไปเกาะบัญชีของสุลต่าน "${sTitle}" แทนค่ะ`,
        debt,
        `ล้างหนี้คุณ +${debt.toLocaleString()} เหลือ 0 ➔ ส่งหนี้ 50% (-${transferDebt.toLocaleString()}) ไปให้ ${sTitle} รับแทน = ยอดได้รับสุทธิ +${debt.toLocaleString()} เหรียญทอง`,
        [
          ['👻', 'พิธีโอนหนี้!', 'สายมูคาเฟ่ทำงาน', 'miracle'],
          ['👑', `บินไปหา ${sTitle}`, `แปะหนี้ -${transferDebt.toLocaleString()}`, 'divide'],
          ['✨', 'หนี้เหลือ 0!', 'เกิดใหม่ไร้หนี้!', 'miracle']
        ],
        [mutDelta(sultan, -transferDebt, `👻 โดน ${myTitle} ทำพิธีโอนหนี้ข้ามภพมาแปะให้สุลต่าน!`, false)],
        { stampId: 'BR_37' }
      );
    }
    const tribute = Math.min(450, Math.max(120, Math.round(computeRiskRefBase(sultan.walletBalance, sultan.bankBalance) * 0.12)));
    return pack(
      'WIN',
      '👻 วิญญาณหนี้ขอค่าคุ้มครองสุลต่าน',
      `คุณไม่มีหนี้ให้โอน! วิญญาณเลยไปไถค่าคุ้มครองจาก "${sTitle}" มาให้คุณ +${tribute.toLocaleString()} เหรียญ!`,
      `เพราะคุณไม่มีหนี้ให้โอน วิญญาณสายมูเลยบินไปเคาะโต๊ะสุลต่าน "${sTitle}" ขอค่าคุ้มครองมาฝากคุณ +${tribute.toLocaleString()} เหรียญแทนค่ะ`,
      tribute,
      `ไม่มีหนี้ให้โอน ➔ ไถค่าคุ้มครองจาก ${sTitle} มาให้คุณ +${tribute.toLocaleString()} = ยอดได้รับสุทธิ +${tribute.toLocaleString()} เหรียญทอง`,
      [
        ['👻', 'คุณไร้หนี้!', 'วิญญาณเปลี่ยนเป้าหมาย', 'win'],
        ['👑', `เคาะโต๊ะ ${sTitle}`, 'ขอค่าคุ้มครองสุลต่าน', 'miracle'],
        ['🪙', `+${tribute.toLocaleString()}`, 'รับทรัพย์เฉยเลย!', 'win']
      ],
      [mutDelta(sultan, -tribute, `👻 โดนวิญญาณของ ${myTitle} ขอค่าคุ้มครองสุลต่าน`, false)],
      { stampId: 'BR_37', txType: 'FRIEND_IN' }
    );
  }

  // 🔥 BR_38: แจ็กพอตฟีนิกซ์คนดวงกุด (ยิ่งติดหนี้ลึกยิ่งพลิกมารวย!)
  if (pickId === 'BR_38') {
    if (startBal < 0) {
      const debt = Math.abs(startBal);
      const phoenixBonus = Math.min(1800, Math.max(350, Math.round(debt * 0.45)));
      const totalGain = debt + phoenixBonus;
      return pack(
        'JACKPOT',
        '🔥 แจ็กพอตนกฟีนิกซ์คนดวงกุด!',
        `เกิดใหม่จากกองเถ้าหนี้! ล้างหนี้หมดจดแถมโบนัสฟีนิกซ์ +${phoenixBonus.toLocaleString()} เหรียญ!`,
        `เปลวไฟนกฟีนิกซ์ลุกโชนขึ้นกลางโต๊ะของคุณ! ยิ่งติดหนี้ลึกยิ่งพลิกฟื้นแรง ล้างหนี้ ${debt.toLocaleString()} จนเกลี้ยงแถมเสกเงินขวัญถุง +${phoenixBonus.toLocaleString()} ให้กลับมาผงาดทันทีค่ะ`,
        totalGain,
        `ล้างหนี้เดิม +${debt.toLocaleString()} ➔ แถมโบนัสฟีนิกซ์ +${phoenixBonus.toLocaleString()} = ยอดได้รับสุทธิ +${totalGain.toLocaleString()} เหรียญทอง`,
        [
          ['🔥', 'กองเถ้าหนี้สิน', `ติดลบ ${startBal.toLocaleString()}`, 'tax'],
          ['🦅', 'ฟีนิกซ์จุติ!', 'ล้างหนี้ 100% + โบนัส', 'miracle'],
          ['👑', `+${phoenixBonus.toLocaleString()}`, 'พลิกชีวิตกลับมารวย!', 'miracle']
        ],
        undefined,
        { stampId: 'BR_38' }
      );
    }
    const scorch = Math.min(900, Math.max(120, Math.round(refBase * 0.18)));
    return pack(
      'TAX',
      '🔥 ไฟนกฟีนิกซ์ลวกกระเป๋าคนไม่ติดหนี้',
      `คุณไม่ได้ติดหนี้เลยโดนไฟฟีนิกซ์ลวกกระเป๋าแทน -${scorch.toLocaleString()} เหรียญ!`,
      `นกฟีนิกซ์บินมาตามหาคนติดหนี้เพื่อชุบชีวิต แต่พอเห็นคุณมีเงินอยู่แล้วเลยพ่นไฟใส่กระเป๋าแก้เขินหายไป -18% ค่ะ`,
      -scorch,
      `ไม่ได้ติดหนี้ ➔ โดนไฟนกฟีนิกซ์ลวก -18% = ยอดหักสุทธิ -${scorch.toLocaleString()} เหรียญทอง`,
      [
        ['🦅', 'ฟีนิกซ์มาเยือน', 'ตรวจพบว่าคุณไม่เป็นหนี้', 'zero'],
        ['🔥', 'พ่นไฟแก้เขิน!', 'ลวกกระเป๋า -18%', 'tax'],
        ['💸', `-${scorch.toLocaleString()}`, 'โดนไฟลวกแทน!', 'divide']
      ],
      undefined,
      { stampId: 'BR_38' }
    );
  }

  // ⏳ BR_39: นาฬิกาย้อนเวลา 1 รอบ (คูณ ×1.5 จากผลลัพธ์รอบล่าสุด)
  if (pickId === 'BR_39') {
    const lastDelta = Number(spinMeta.lastSpinDelta || 0);
    const baseReplay = lastDelta !== 0 ? lastDelta : (Math.random() < 0.5 ? 360 : -300);
    const replayed = Math.max(-2000, Math.min(2000, Math.round(baseReplay * 1.5)));
    const isPos = replayed >= 0;

    return pack(
      isPos ? 'MIRACLE' : 'DIVIDER',
      '⏳ นาฬิกาทรายย้อนเวลา 1 รอบ',
      lastDelta !== 0
        ? `ย้อนเวลาดึงผลรอบก่อน (${lastDelta > 0 ? '+' : ''}${lastDelta.toLocaleString()}) มาคูณ ×1.5 ซ้ำอีกรอบ!`
        : `เปิดนาฬิกาย้อนเวลาข้ามมิติ สุ่มเสกผลลัพธ์ ${isPos ? '+' : ''}${replayed.toLocaleString()} เหรียญ!`,
      lastDelta !== 0
        ? `เข็มนาฬิกาคาเฟ่หมุนทวนเข็มอย่างบ้าคลั่ง! ดึงผลลัพธ์จากรอบล่าสุดของคุณกลับมาเล่นซ้ำอีกครั้งแบบแรงขึ้น ×1.5 เท่าเลยค่ะ`
        : `เข็มนาฬิกาหมุนย้อนหาประวัติเก่าแต่ยังไม่เจอผลรอบก่อน เลยเปิดมิติสุ่มผลลัพธ์ให้ใหม่แบบสดๆ ค่ะ`,
      replayed,
      lastDelta !== 0
        ? `ผลรอบล่าสุด ${lastDelta > 0 ? '+' : ''}${lastDelta.toLocaleString()} × 1.5 = ${isPos ? 'ยอดได้รับสุทธิ +' : 'ยอดหักสุทธิ '}${replayed.toLocaleString()} เหรียญทอง`
        : `สุ่มผลจากมิติเวลา = ${isPos ? 'ยอดได้รับสุทธิ +' : 'ยอดหักสุทธิ '}${replayed.toLocaleString()} เหรียญทอง`,
      [
        ['⏳', 'หมุนทวนเข็ม!', lastDelta !== 0 ? `รอบก่อน ${lastDelta > 0 ? '+' : ''}${lastDelta.toLocaleString()}` : 'เปิดมิติเวลา', 'zero'],
        ['🌀', 'คูณแรง ×1.5!', 'เหตุการณ์เกิดซ้ำอีกรอบ', isPos ? 'miracle' : 'tax'],
        [isPos ? '✨' : '💥', `${isPos ? '+' : ''}${replayed.toLocaleString()}`, isPos ? 'รวยเบิ้ลสองรอบ!' : 'ซวยซ้ำสองเด้ง!', isPos ? 'miracle' : 'divide']
      ],
      undefined,
      { stampId: 'BR_39' }
    );
  }

  // ⚖️ BR_40: ตาชั่งพิพากษาซ้าย–ขวา (กระเป๋า vs ธนาคาร)
  if (pickId === 'BR_40') {
    const blessMode = Math.random() < 0.5;
    if (blessMode) {
      const bonus = 480;
      const toBank = startBank < Math.max(0, startBal);
      return pack(
        'MIRACLE',
        '⚖️ ตาชั่งพิพากษา (เติมฝั่งที่น้อยกว่า)',
        toBank
          ? `ตาชั่งเห็นเงินธนาคารน้อยกว่า! เติมโบนัสเข้าธนาคารให้ +${bonus} เหรียญ!`
          : `ตาชั่งเห็นเงินกระเป๋าน้อยกว่า! เติมโบนัสเข้ากระเป๋าให้ +${bonus} เหรียญ!`,
        `เทพีตาชั่งทองคำชั่งน้ำหนักระหว่างกระเป๋าตังค์กับตู้เซฟธนาคารของคุณ แล้วตัดสินใจเติมเหรียญทอง +${bonus} ให้ฝั่งที่เบากว่าเพื่อความสมดุลค่ะ`,
        toBank ? 0 : bonus,
        toBank
          ? `ธนาคาร (${startBank.toLocaleString()}) น้อยกว่ากระเป๋า ➔ เติมเข้าธนาคาร +${bonus} = ยอดเข้าธนาคารสุทธิ +${bonus} เหรียญทอง`
          : `กระเป๋า (${startBal.toLocaleString()}) น้อยกว่าธนาคาร ➔ เติมเข้ากระเป๋า +${bonus} = ยอดได้รับสุทธิ +${bonus} เหรียญทอง`,
        [
          ['⚖️', 'ชั่งกระเป๋า vs เซฟ', 'ฝั่งไหนเบากว่ากันนะ', 'win'],
          ['✨', 'เทพีเติมสมดุล!', toBank ? 'เติมฝั่งธนาคาร' : 'เติมฝั่งกระเป๋า', 'miracle'],
          ['🪙', `+${bonus}`, 'รับโบนัสสมดุล!', 'miracle']
        ],
        undefined,
        { stampId: 'BR_40', ...(toBank ? { extraBankDelta: bonus, txType: 'SPIN_WIN' } : {}) }
      );
    }

    const cutBank = startBank > Math.max(0, startBal) && startBank >= 160;
    const cutAmt = Math.min(1100, Math.max(120, Math.round((cutBank ? startBank : refBase) * 0.22)));
    return pack(
      'DIVIDER',
      '⚖️ ตาชั่งพิพากษา (เฉือนฝั่งที่หนักกว่า)',
      cutBank
        ? `ฝั่งธนาคารหนักกว่า! โดนตาชั่งเฉือนภาษีสมดุลจากธนาคาร -${cutAmt.toLocaleString()} เหรียญ!`
        : `ฝั่งกระเป๋าหนักกว่า! โดนตาชั่งเฉือนภาษีสมดุลจากกระเป๋า -${cutAmt.toLocaleString()} เหรียญ!`,
      `เทพีตาชั่งจับได้ว่าบัญชีสองฝั่งของคุณเอียงหนักข้างเดียว เลยใช้ดาบเฉือนฝั่งที่หนักกว่าออกไป 22% เพื่อให้ตาชั่งกลับมาตรงเป๊ะค่ะ`,
      -cutAmt,
      cutBank
        ? `ธนาคารหนักกว่ากระเป๋า ➔ เฉือนจากธนาคารโดยตรง -22% = ยอดหักสุทธิ -${cutAmt.toLocaleString()} เหรียญทอง`
        : `กระเป๋าหนักกว่าธนาคาร ➔ เฉือนจากกระเป๋า -22% = ยอดหักสุทธิ -${cutAmt.toLocaleString()} เหรียญทอง`,
      [
        ['⚖️', 'ตาชั่งเอียง!', cutBank ? 'ฝั่งธนาคารหนักเกิน' : 'ฝั่งกระเป๋าหนักเกิน', 'tax'],
        ['⚔️', 'เฉือนสมดุล -22%', 'ตัดฝั่งที่เยอะกว่า', 'divide'],
        ['💸', `-${cutAmt.toLocaleString()}`, 'กลับมาสมดุลแล้ว!', 'divide']
      ],
      undefined,
      { stampId: 'BR_40', bankDirect: cutBank }
    );
  }

  // 🎲 BR_41: ไฮโลใต้โต๊ะบาริสต้า
  if (pickId === 'BR_41') {
    const d1 = randInt(1, 6);
    const d2 = randInt(1, 6);
    const d3 = randInt(1, 6);
    const sum = d1 + d2 + d3;
    const isTriple = d1 === d2 && d2 === d3;

    if (isTriple) {
      const prize = 2222;
      return pack(
        'JACKPOT',
        '🎲 ไฮโลใต้โต๊ะบาริสต้า (ตองแตก!)',
        `เปิดฝาออกตอง ${d1}-${d2}-${d3} (${sum} แต้ม)! รับแจ็กพอตเจ้ามือ +${prize.toLocaleString()} เหรียญ!`,
        `เขย่าจานไฮโลใต้เคาน์เตอร์คาเฟ่แล้วเปิดฝาออกมาเป็นตอง ${d1} เรียงสวยทั้ง 3 ลูก! อเลสเทียยอมควักแจ็กพอตจ่ายให้แบบไม่ต่อรองเลยค่ะ`,
        prize,
        `ทอยลูกเต๋า 3 ลูกออกตอง [${d1}, ${d2}, ${d3}] = แจ็กพอตตองแตก +${prize.toLocaleString()} เหรียญทอง`,
        [
          ['🎲', `ลูกแรก: ${d1}`, 'เขย่าใต้โต๊ะ', 'mult'],
          ['🎲', `ลูกสอง: ${d2}`, 'ลุ้นตัวโก่ง!', 'mult'],
          ['🏆', `ตอง ${d3}! +2,222`, 'เจ้ามือร้องจ๊าก!', 'miracle']
        ],
        undefined,
        { stampId: 'BR_41' }
      );
    }

    if (sum === 11) {
      const loss = 650;
      return pack(
        'DIVIDER',
        '🎲 ไฮโลใต้โต๊ะบาริสต้า (11 ไฮโล!)',
        `เปิดฝาออก ${d1}-${d2}-${d3} รวม 11 ไฮโล! เจ้ามือกินเรียบ -${loss} เหรียญ!`,
        `จังหวะนรกมาเยือน! ลูกเต๋าออก ${d1}-${d2}-${d3} รวมได้ 11 ไฮโลพอดิบพอดี เจ้ามือยิ้มหวานกวาดเหรียญบนโต๊ะคุณไปเกลี้ยงเลยค่ะ`,
        -loss,
        `ลูกเต๋า [${d1}, ${d2}, ${d3}] รวม 11 ไฮโล ➔ เจ้ามือกินรวบ = ยอดหักสุทธิ -${loss} เหรียญทอง`,
        [
          ['🎲', `${d1} + ${d2} + ${d3}`, 'เปิดฝาลุ้นแต้ม', 'tax'],
          ['😈', '11 ไฮโล!', 'เจ้ามือกินเรียบ!', 'divide'],
          ['💸', `-${loss}`, 'เสียเต็มโต๊ะ!', 'divide']
        ],
        undefined,
        { stampId: 'BR_41' }
      );
    }

    const isHigh = sum >= 12;
    const delta = isHigh ? 520 : -380;
    return pack(
      isHigh ? 'WIN' : 'TAX',
      '🎲 ไฮโลใต้โต๊ะบาริสต้า',
      isHigh
        ? `ออกสูง ${d1}-${d2}-${d3} (${sum} แต้ม)! รับทรัพย์เข้ากระเป๋า +${delta} เหรียญ!`
        : `ออกต่ำ ${d1}-${d2}-${d3} (${sum} แต้ม)! เสียค่าต๋งให้เจ้ามือ ${delta} เหรียญ!`,
      isHigh
        ? `คุณแทงสูงไว้แล้วเปิดฝาออกมาได้ ${sum} แต้มเต็มๆ รับกำไรเข้ากระเป๋าแบบยิ้มกว้างเลยค่ะ`
        : `คุณแทงสูงไว้แต่เปิดฝามาได้แค่ ${sum} แต้มต่ำติดดิน เสียเดิมพันให้เจ้ามือคาเฟ่ไปตามระเบียบค่ะ`,
      delta,
      `ลูกเต๋า [${d1}, ${d2}, ${d3}] รวม ${sum} แต้ม (${isHigh ? 'สูง ชนะ!' : 'ต่ำ แพ้!'}) = ${isHigh ? 'ยอดได้รับสุทธิ +' : 'ยอดหักสุทธิ '}${delta} เหรียญทอง`,
      [
        ['🎲', `${d1} • ${d2} • ${d3}`, `รวม ${sum} แต้ม`, isHigh ? 'win' : 'tax'],
        [isHigh ? '📈' : '📉', isHigh ? 'ออกสูง!' : 'ออกต่ำ!', isHigh ? 'แทงถูกฝั่ง!' : 'แทงพลาดฝั่ง!', isHigh ? 'miracle' : 'tax'],
        [isHigh ? '🪙' : '💸', `${isHigh ? '+' : ''}${delta}`, isHigh ? 'รับเงินเดิมพัน!' : 'จ่ายเจ้ามือ!', isHigh ? 'win' : 'divide']
      ],
      undefined,
      { stampId: 'BR_41' }
    );
  }

  // 🌋 BR_42 (และ Fallback ปลอดภัยสุดท้าย): ภูเขาไฟเหรียญทองปะทุ
  const erupts = Math.random() < 0.65;
  if (erupts) {
    const jarHalf = Math.max(150, Math.round(Number(worldState.cursedTipJar || 400) * 0.5));
    worldState.cursedTipJar = Math.max(200, Number(worldState.cursedTipJar || 400) - jarHalf);
    const totalShower = jarHalf + 450;
    const luckyOthers = [...otherPlayers].sort(() => Math.random() - 0.5).slice(0, 2);
    const share = Math.max(120, Math.round(totalShower / (1 + luckyOthers.length)));
    const names = luckyOthers.map(formatFriendTitle).join(', ');

    return pack(
      'MIRACLE',
      '🌋 ภูเขาไฟเหรียญทองปะทุกลางร้าน!',
      `ลาวาเหรียญทองพุ่งกระจาย! คุณ${names ? ` และ ${names}` : ''} รับคนละ +${share.toLocaleString()} เหรียญ!`,
      `พื้นกลางคาเฟ่สั่นสะเทือนแล้วภูเขาไฟเหรียญทองก็ปะทุระเบิดกระปุกหมูพุ่งขึ้นเพดาน! โปรยเหรียญทองตกใส่คุณ${names ? ` พร้อมกับ ${names}` : ''} แบบจุกๆ เลยค่ะ`,
      share,
      `ภูเขาไฟปะทุนำเงินกระปุกหมู + โบนัสรวม ${totalShower.toLocaleString()} แบ่ง ${1 + luckyOthers.length} คน = ยอดได้รับสุทธิ +${share.toLocaleString()} เหรียญทอง`,
      [
        ['🌋', 'ภูเขาไฟปะทุ!', 'ลาวาเหรียญทองพุ่ง!', 'miracle'],
        ['🐷', `แตกกระปุก ${jarHalf}`, `แบ่ง ${1 + luckyOthers.length} ผู้โชคดี`, 'win'],
        ['💰', `+${share.toLocaleString()}`, 'รับทรัพย์ร้อนๆ!', 'miracle']
      ],
      luckyOthers.map((p) => mutDelta(p, share, `🌋 รับลาวาเหรียญทองภูเขาไฟปะทุ (จากรอบของ ${myTitle})`, false)),
      { stampId: 'BR_42', skipTipJarSink: true }
    );
  }

  const shelterFee = 120;
  const totalFee = shelterFee * (1 + otherPlayers.length);
  worldState.cursedTipJar = Number(worldState.cursedTipJar || 400) + totalFee;
  return pack(
    'TAX',
    '🌋 ภูเขาไฟด้าน! เก็บค่าหลบภัยทั้งร้าน',
    `ภูเขาไฟพ่นแต่ควันขี้เถ้า! ทุกคนในร้านต้องจ่ายค่าหลบภัยคนละ -${shelterFee} เข้ากระปุกหมู!`,
    `นึกว่าภูเขาไฟจะพ่นเหรียญทอง ที่ไหนได้พ่นแต่ฝุ่นขี้เถ้าฟุ้งเต็มร้าน ทุกคนเลยต้องช่วยกันออกค่าเครื่องฟอกอากาศคนละ ${shelterFee} เหรียญหยอดใส่กระปุกหมูค่ะ`,
    -shelterFee,
    `ทุกคนในร้าน (${1 + otherPlayers.length} คน) จ่ายค่าหลบภัยคนละ -${shelterFee} รวม +${totalFee.toLocaleString()} เข้ากระปุกหมู = ยอดหักสุทธิ -${shelterFee} เหรียญทอง`,
    [
      ['🌋', 'ภูเขาไฟด้าน!', 'พ่นแต่ฝุ่นขี้เถ้า', 'tax'],
      ['😷', `เก็บทั้งร้าน`, `เข้ากระปุก +${totalFee.toLocaleString()}`, 'zero'],
      ['💸', `-${shelterFee}`, 'ค่าเครื่องฟอกอากาศ!', 'tax']
    ],
    otherPlayers.map((p) => mutDelta(p, -shelterFee, `🌋 จ่ายค่าหลบภัยภูเขาไฟด้าน (รอบของ ${myTitle})`, false)),
    { stampId: 'BR_42', skipTipJarSink: true }
  );
}

module.exports = {
  CHAOS_CATEGORY_META,
  BRUTAL_STAMPS,
  generateBrutalChaosEvent
};