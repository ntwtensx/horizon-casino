// server/events/socialAndHeistEvents.js
// 🤝 เครื่องยนต์พบปะเพื่อนสายโหด & 🏦 เจาะตู้เซฟธนาคาร / ขวานผ่า / โจรย่องเบา

const { FLAVOR_MESSAGES } = require('./absurdAndMeta');
const {
  pickRandom,
  randInt,
  formatFriendTitle,
  computeRiskRefBase,
  mutDelta,
  pack
} = require('./eventHelpers');
const { generateMiracleChaosEvent } = require('./miracleEvents');

// 🤝 พบปะเพื่อน & ยืมเงินฉบับสายโหด (BR_02 – BR_06)
const generateBrutalSocialLoanEvent = (startBal, startBank, activePlayerId, roster, worldState) => {
  const otherPlayers = roster.filter((p) => p.userId !== activePlayerId);
  if (otherPlayers.length === 0) {
    return generateMiracleChaosEvent(startBal, startBank, activePlayerId, roster, worldState);
  }

  const activePlayerObj = roster.find((p) => p.userId === activePlayerId);
  const myTitle = formatFriendTitle(activePlayerObj);
  const myRefBase = computeRiskRefBase(startBal, startBank);
  const socialRoll = Math.random() * 100;

  if (socialRoll < 32) {
    const richFriends = otherPlayers.filter(
      (p) => Number(p.walletBalance || 0) + Math.max(0, Number(p.bankBalance || 0)) > 150
    );
    const friend = pickRandom(richFriends.length > 0 ? richFriends : otherPlayers);
    const fTitle = formatFriendTitle(friend);
    const fRefBase = computeRiskRefBase(friend.walletBalance, friend.bankBalance);
    const pct = pickRandom([25, 35, 45, 50]);
    const rawPull =
      Math.random() < 0.65
        ? Math.min(2600, Math.max(120, Math.round((fRefBase * pct) / 100)))
        : randInt(15, 60) * 10;
    const brokerBurn = Math.max(15, Math.round(rawPull * 0.15));
    const netReceived = Math.max(20, rawPull - brokerBurn);

    const borrowGags = [
      `ทำตาปริบๆ กอดขา "${fTitle}" กลางร้านจนเขายอมโอนให้ยืมถึง ${rawPull.toLocaleString()} เหรียญ! (โดนหักค่านายหน้าอเลสเทีย 15% เหลือเข้ากระเป๋า ${netReceived.toLocaleString()} เหรียญ)`,
      `คุณหลอก "${fTitle}" ว่าขอยืมเงินลงทุนเมล็ดกาแฟเกรดพรีเมียม ดึงมาจากบัญชีเพื่อนเต็มๆ ${rawPull.toLocaleString()} เหรียญ! (หักค่าธรรมเนียมโอนด่วน 15% เผาทิ้ง เหลือรับจริง ${netReceived.toLocaleString()} เหรียญ)`,
      `แอบสะกดจิต "${fTitle}" ตอนกำลังง่วง ให้กดโอนเงินมาให้ยืมหมุน ${rawPull.toLocaleString()} เหรียญ! (อเลสเทียหักค่าดำเนินการ 15% เหลือถึงมือคุณ ${netReceived.toLocaleString()} เหรียญ)`
    ];
    return pack(
      'WIN',
      '🤝 อีเวนต์ยืมเงินเพื่อนฉบับสายโหด',
      `ดึงเงินยืมจาก "${fTitle}" สำเร็จ +${netReceived.toLocaleString()} เหรียญ!`,
      pickRandom(borrowGags),
      netReceived,
      `ดึงเงินจาก ${fTitle} จำนวน -${rawPull.toLocaleString()} เหรียญ (หักข้ามธนาคารได้) ➔ หักค่านายหน้าเผาทิ้ง 15% (-${brokerBurn.toLocaleString()}) ➔ คุณได้รับสุทธิ +${netReceived.toLocaleString()} เหรียญทอง`,
      [
        ['📱', 'ทักยืมสายโหด!', `เป้าหมายคือ ${fTitle}`, 'win'],
        ['🔥', `หักนายหน้า -${brokerBurn}`, 'เผาลดเงินเฟ้อ 15%', 'tax'],
        ['🤝', `+${netReceived.toLocaleString()}`, `ดึงจาก ${fTitle}!`, 'win']
      ],
      [mutDelta(friend, -rawPull, `🤝 โดน ${myTitle} ทักมายืมเงินก้อนโต (${pct}%)`, false, 'FRIEND_OUT')],
      { stampId: 'BR_02', txType: 'FRIEND_IN', burnedExtra: brokerBurn }
    );
  }

  if (socialRoll < 58) {
    const friend = pickRandom(otherPlayers);
    const fTitle = formatFriendTitle(friend);
    const pct = pickRandom([25, 35, 45, 55]);
    const lendAmt =
      Math.random() < 0.65
        ? Math.max(120, Math.round((myRefBase * pct) / 100))
        : randInt(16, 65) * 10;
    const brokerBurn = Math.max(15, Math.round(lendAmt * 0.12));
    const friendGets = Math.max(20, lendAmt - brokerBurn);

    const lendGags = [
      `"${fTitle}" ทักแชทมาตีหน้าเศร้าขอยืมเงินฉุกเฉิน คุณใจอ่อนโอนไปให้ถึง ${lendAmt.toLocaleString()} เหรียญ... พอโอนปุ๊บเพื่อนบล็อกหนีขึ้นออฟไลน์ทันทีเลยค่ะ`,
      `"${fTitle}" เดินมาตบไหล่กลางร้านแล้วลากคุณไปหน้าเคาน์เตอร์ ขอเงินไปหมุนด่วน -${lendAmt.toLocaleString()} เหรียญ (ถ้ากระเป๋าไม่พอดึงทะลุธนาคารทันที!) สัญญาว่าชาติหน้าคืนนะคะ`,
      `"${fTitle}" ส่งรูปแมวร้องไห้รัวๆ จนคุณมือลั่นโอนเงินให้ยืมไปถึง ${lendAmt.toLocaleString()} เหรียญ ตอนทวงน่าจะต้องจุดธูปเชิญแล้วค่ะ`
    ];
    return pack(
      lendAmt >= 350 ? 'DIVIDER' : 'THEFT',
      '💸 อีเวนต์เพื่อนยืมเงินฉบับสายโหด',
      `"${fTitle}" ขุดเงินยืมจากคุณไปถึง -${lendAmt.toLocaleString()} เหรียญ!`,
      pickRandom(lendGags),
      -lendAmt,
      `ฐานทรัพย์สินประเมิน ${myRefBase.toLocaleString()} ➔ โดน ${fTitle} ยืมเงินโหด -${lendAmt.toLocaleString()} เหรียญ (เพื่อนได้รับ +${friendGets.toLocaleString()} • ค่าธรรมเนียมเผาทิ้ง ${brokerBurn.toLocaleString()}) = ยอดหักสุทธิ -${lendAmt.toLocaleString()} เหรียญทอง`,
      [
        ['💬', fTitle, 'ทักแชทขอยืมด่วน!', 'tax'],
        ['🙏', `ขูดไป ${pct}%!`, 'ชาติหน้าตอนบ่ายคืนนะ!', 'tax'],
        ['💸', `-${lendAmt.toLocaleString()}`, `โอนให้ ${fTitle}!`, 'divide']
      ],
      [mutDelta(friend, friendGets, `💸 ยืมเงินก้อนโตจาก ${myTitle} สำเร็จ`, false, 'FRIEND_IN')],
      { stampId: 'BR_03', txType: 'FRIEND_OUT', burnedExtra: brokerBurn }
    );
  }

  if (socialRoll < 74) {
    const debtors = [...otherPlayers]
      .filter((p) => Number(p.walletBalance || 0) < 0)
      .sort((a, b) => a.walletBalance - b.walletBalance);
    const target = debtors.length > 0 ? debtors[0] : pickRandom(otherPlayers);
    const tTitle = formatFriendTitle(target);
    const targetDebt = target.walletBalance < 0 ? Math.abs(target.walletBalance) : randInt(500, 1400);
    const bailPct = pickRandom([30, 40, 50]);
    const bailAmt = Math.min(2800, Math.max(250, Math.round((targetDebt * bailPct) / 100)));

    return pack(
      'DIVIDER',
      '📝 วิกฤตเซ็นค้ำประกันเพื่อนหนีหนี้',
      `โดนเจ้าหนี้ตามทวงแทน "${tTitle}"! ต้องควักจ่ายหนี้แทน -${bailAmt.toLocaleString()} เหรียญ!`,
      `ความซวยมาเยือนถึงโต๊ะ! คุณเคยเผลอเซ็นค้ำประกันให้ "${tTitle}" ไว้ตอนจิบกาแฟ วันนี้เจ้าหนี้บุกมาทวงถึงที่เพราะเจ้าตัวหนีหายไปแล้ว คุณเลยต้องควักจ่ายโปะหนี้ให้เขาแทน ${bailPct}% (ดึงทะลุธนาคารได้ถ้ากระเป๋าไม่พอ) ค่ะ`,
      -bailAmt,
      `โดนบังคับจ่ายหนี้ค้ำประกันแทน ${tTitle} จำนวน -${bailAmt.toLocaleString()} เหรียญ (${bailPct}% ของหนี้) โปะเข้าบัญชีของ ${tTitle} ทันที! = ยอดหักสุทธิ -${bailAmt.toLocaleString()} เหรียญทอง`,
      [
        ['📝', 'ลายเซ็นค้ำประกัน!', `ลูกหนี้คือ ${tTitle}`, 'tax'],
        ['🏃', 'เพื่อนหนีไปแล้ว!', 'เจ้าหนี้มาทวงที่คุณแทน', 'divide'],
        ['💸', `-${bailAmt.toLocaleString()}`, `จ่ายโปะหนี้ให้ ${tTitle}!`, 'divide']
      ],
      [mutDelta(target, bailAmt, `📝 ${myTitle} โดนบังคับจ่ายหนี้ค้ำประกันโปะให้คุณ!`, false, 'FRIEND_IN')],
      { stampId: 'BR_04', txType: 'FRIEND_OUT' }
    );
  }

  if (socialRoll < 88 && otherPlayers.length >= 2) {
    const gangSize = Math.min(3, otherPlayers.length);
    const gang = [...otherPlayers].sort(() => Math.random() - 0.5).slice(0, gangSize);
    const perFriend = Math.max(120, Math.min(550, Math.round((myRefBase * 0.14) / 10) * 10));
    const totalDrain = perFriend * gang.length;
    const gangNames = gang.map((g) => formatFriendTitle(g)).join(', ');

    return pack(
      'DIVIDER',
      '👯 อีเวนต์แก๊งเพื่อนรุมไถค่ากาแฟ',
      `โดนแก๊ง ${gang.length} คน (${gangNames}) รุมล้อมขอค่าขนมรวม -${totalDrain.toLocaleString()} เหรียญ!`,
      `เดินเข้าคาเฟ่ผิดจังหวะสุดๆ ค่ะ! เจอแก๊งเพื่อน ${gangNames} นั่งรวมตัวกันอยู่แล้วตะโกนพร้อมกันว่า "เฮ้ย! วันนี้รวยแล้วเลี้ยงกาแฟหน่อย!" คุณปฏิเสธไม่ทันเลยโดนไถไปคนละ ${perFriend.toLocaleString()} เหรียญรวดเดียวเลยค่ะ`,
      -totalDrain,
      `โดนแก๊งเพื่อน ${gang.length} คน (${gangNames}) รุมไถคนละ -${perFriend.toLocaleString()} เหรียญ รวมทั้งหมด -${totalDrain.toLocaleString()} เหรียญ โอนเข้ากระเป๋าเพื่อนทุกคนจริง! = ยอดหักสุทธิ -${totalDrain.toLocaleString()} เหรียญทอง`,
      [
        ['👯', `แก๊ง ${gang.length} คนรุม!`, 'ล้อมโต๊ะไว้ทุกทาง', 'tax'],
        ['🧋', `คนละ -${perFriend}`, 'สั่งเมนูแพงสุดทุกคน', 'tax'],
        ['💸', `-${totalDrain.toLocaleString()}`, 'จ่ายเรียบทั้งแก๊ง!', 'divide']
      ],
      gang.map((g) => mutDelta(g, perFriend, `👯 แท็กทีมรุมไถค่ากาแฟจาก ${myTitle} สำเร็จ!`, false, 'FRIEND_IN')),
      { stampId: 'BR_05', txType: 'FRIEND_OUT' }
    );
  }

  const headCount = Math.max(3, roster.length);
  const perHead = randInt(40, 70);
  const totalBill = Math.min(2200, Math.max(300, headCount * perHead));
  const luckyCount = Math.min(3, otherPlayers.length);
  const luckyFriends = [...otherPlayers].sort(() => Math.random() - 0.5).slice(0, luckyCount);
  const tipPerLucky = Math.round((totalBill * 0.35) / Math.max(1, luckyCount));
  const totalToFriends = tipPerLucky * luckyFriends.length;
  const burnedCafeBill = Math.max(0, totalBill - totalToFriends);
  const luckyNames = luckyFriends.map((f) => formatFriendTitle(f)).join(', ');

  return pack(
    'DIVIDER',
    '🧾 วิกฤตบิลเหมาเลี้ยงทั้งร้าน',
    `เผลอตะโกน "มื้อนี้ผมเลี้ยงเอง!" โดนเช็กบิลทั้งร้าน -${totalBill.toLocaleString()} เหรียญ!`,
    `ความใจป้ำพาจนค่ะ! คุณเผลอพูดเล่นเสียงดังว่า "เดี๋ยววันนี้เหมาเลี้ยงกาแฟทั้งร้านเอง!" ปรากฏว่าลูกค้าทั้ง ${headCount} คนเฮลั่นแล้วสั่งเค้กเบิ้ลกันหมด อเลสเทียเลยยื่นบิลยาวเป็นหางว่าวให้คุณจ่ายทันที (เพื่อน ${luckyNames} ได้ขนมติดมือกลับบ้านด้วย)!`,
    -totalBill,
    `เหมาเลี้ยงทั้งร้าน ${headCount} คน × ${perHead} เหรียญ = จ่ายรวม -${totalBill.toLocaleString()} เหรียญ (แบ่งให้ ${luckyNames} คนละ +${tipPerLucky.toLocaleString()} • เผาเข้าคลังร้าน ${burnedCafeBill.toLocaleString()}) = ยอดหักสุทธิ -${totalBill.toLocaleString()} เหรียญทอง`,
    [
      ['📣', 'มื้อนี้เลี้ยงเอง!', `ทั้งร้าน ${headCount} ชีวิต`, 'tax'],
      ['🧾', 'บิลยาวเป็นหางว่าว', 'สั่งเบิ้ลกันทุกคน!', 'divide'],
      ['💸', `-${totalBill.toLocaleString()}`, 'จ่ายหน้าซีดทั้งน้ำตา!', 'divide']
    ],
    luckyFriends.map((f) => mutDelta(f, tipPerLucky, `🍰 กินฟรีจากบิลเหมาทั้งร้านของ ${myTitle}`, false, 'FRIEND_IN')),
    { stampId: 'BR_06', txType: 'FRIEND_OUT', burnedExtra: burnedCafeBill }
  );
};

// 🏦 เจาะตู้เซฟธนาคาร & ขวานผ่า & โจรย่องเบา (BR_07 – BR_11)
const generateBankRaidAndHeistEvent = (startBal, startBank, activePlayerId, roster) => {
  const otherPlayers = roster.filter((p) => p.userId !== activePlayerId);
  const activePlayerObj = roster.find((p) => p.userId === activePlayerId);
  const myTitle = formatFriendTitle(activePlayerObj);
  const refBase = computeRiskRefBase(startBal, startBank);
  const r = Math.random() * 100;

  if (r < 35) {
    if (startBank >= 200) {
      const taxPct = pickRandom([22, 28, 34, 38]);
      const taxAmt = Math.max(80, Math.round((startBank * taxPct) / 100));
      return pack(
        'DIVIDER',
        '🕵️ ปปง. คาเฟ่ตรวจสอบบัญชีธนาคาร',
        `พบเงินฝากผิดปกติ! อายัดภาษีตรวจสอบบัญชีธนาคาร -${taxPct}% (-${taxAmt.toLocaleString()} เหรียญ)!`,
        `เก็บเงินไว้ในธนาคารเยอะเกินไปจนไฟแดงขึ้นหน้าจอค่ะ! เจ้าหน้าที่ ปปง. คาเฟ่บุกตรวจเส้นทางการเงินในตู้เซฟของคุณ แล้วสั่งหักภาษีตรวจสอบเงินฝาก ${taxPct}% ออกจากบัญชีธนาคารโดยตรงทันทีเลยค่ะ`,
        -taxAmt,
        `เงินในธนาคารมี ${startBank.toLocaleString()} เหรียญ ➔ โดน ปปง. คาเฟ่ตรวจบัญชีหักภาษี -${taxPct}% ออกจากธนาคารโดยตรง -${taxAmt.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${taxAmt.toLocaleString()} เหรียญทอง`,
        [
          ['🕵️', 'ปปง. บุกตรวจ!', 'สงสัยเงินฝากในธนาคาร', 'tax'],
          ['🏦', `หักตู้เซฟ -${taxPct}%`, `จากยอดฝาก ${startBank.toLocaleString()}`, 'divide'],
          ['💸', `-${taxAmt.toLocaleString()}`, 'ตัดจากธนาคารโดยตรง!', 'divide']
        ],
        undefined,
        { stampId: 'BR_07', bankDirect: true, txType: 'SPIN_LOSS' }
      );
    }
    const fineAmt = Math.max(70, Math.round((refBase * 22) / 100));
    return pack(
      'TAX',
      '🕵️ ปปง. คาเฟ่ตรวจพกเงินสดนอกระบบ',
      `ไม่ยอมฝากธนาคาร! โดนค่าปรับตรวจสอบเงินสด -${fineAmt.toLocaleString()} เหรียญ!`,
      `เจ้าหน้าที่ ปปง. คาเฟ่เดินมาตรวจบัญชีแล้วพบว่าคุณแทบไม่ฝากเงินในธนาคารเลย เลยโดนข้อหาถือเงินสดนอกระบบ ปรับเงินเข้าคลังไปตามระเบียบค่ะ`,
      -fineAmt,
      `ฐานทรัพย์สินประเมิน ${refBase.toLocaleString()} ➔ โดนปรับข้อหาถือเงินสดนอกระบบ -22% = ยอดหักสุทธิ -${fineAmt.toLocaleString()} เหรียญทอง`,
      [
        ['🕵️', 'ปปง. คาเฟ่ตรวจ!', 'บัญชีธนาคารว่างเปล่า', 'tax'],
        ['📋', 'ข้อหาเงินนอกระบบ', 'ไม่ยอมเปิดบัญชีฝาก', 'tax'],
        ['💸', `-${fineAmt.toLocaleString()}`, 'จ่ายค่าปรับทันที!', 'divide']
      ],
      undefined,
      { stampId: 'BR_08', txType: 'SPIN_LOSS' }
    );
  }

  if (r < 60) {
    const stealPct = pickRandom([18, 24, 30, 35]);
    const targetPool = startBank >= 150 ? startBank : refBase;
    const stolenAmt = Math.max(75, Math.round((targetPool * stealPct) / 100));
    const luckyFriend = otherPlayers.length > 0 ? pickRandom(otherPlayers) : null;
    const friendCut = luckyFriend ? Math.round(stolenAmt * 0.25) : 0;
    const burnedAmt = stolenAmt - friendCut;
    const fTitle = luckyFriend ? formatFriendTitle(luckyFriend) : '';

    return pack(
      'DIVIDER',
      '🐈‍⬛ แฮ็กเกอร์แมวส้มเจาะตู้เซฟธนาคาร',
      startBank >= 150
        ? `แมวส้มแฮ็กตู้เซฟธนาคารของคุณ! กวาดไป -${stealPct}% (-${stolenAmt.toLocaleString()} เหรียญ)!`
        : `แมวส้มแฮ็กกระเป๋าตังค์ของคุณ! กวาดไป -${stealPct}% (-${stolenAmt.toLocaleString()} เหรียญ)!`,
      `เจ้าแมวส้มประจำร้านแอบเหยียบคีย์บอร์ดเคาน์เตอร์จนเจาะรหัสตู้เซฟได้เฉย! เหรียญทองของคุณปลิวหายไป ${stolenAmt.toLocaleString()} เหรียญ${
        luckyFriend ? ` แถมเจ้าแมวยังคาบเหรียญบางส่วน (+${friendCut.toLocaleString()}) ไปวางบนตัก "${fTitle}" อีกด้วยค่ะ` : ''
      }`,
      -stolenAmt,
      `เจ้าแมวส้มแฮ็กตู้เซฟกวาดไป -${stealPct}% เป็นเงิน -${stolenAmt.toLocaleString()} เหรียญ${
        luckyFriend ? ` (คาบไปให้ ${fTitle} +${friendCut.toLocaleString()} • เผาหายไป ${burnedAmt.toLocaleString()})` : ''
      } = ยอดหักสุทธิ -${stolenAmt.toLocaleString()} เหรียญทอง`,
      [
        ['🐈‍⬛', 'แฮ็กเกอร์แมวส้ม!', 'เหยียบคีย์บอร์ดเจาะรหัส', 'tax'],
        ['🏦', `เจาะตู้เซฟ -${stealPct}%`, luckyFriend ? `แบ่งให้ ${fTitle} ด้วย` : 'เงินปลิวว่อน!', 'divide'],
        ['💥', `-${stolenAmt.toLocaleString()}`, 'ตู้เซฟแตกยับ!', 'divide']
      ],
      luckyFriend
        ? [mutDelta(luckyFriend, friendCut, `🐈‍⬛ แมวส้มแฮ็กตู้เซฟ ${myTitle} แล้วคาบเงินมาฝากคุณ!`, false, 'FRIEND_IN')]
        : undefined,
      {
        stampId: 'BR_09',
        bankDirect: startBank >= 150,
        txType: 'SPIN_LOSS',
        burnedExtra: burnedAmt,
        skipTipJarSink: Boolean(luckyFriend)
      }
    );
  }

  if (r < 80) {
    const div = pickRandom([2, 3, 4]);
    const s1 = -randInt(3, 6) * 10;
    const cutAmt = Math.round(refBase * (1 - 1 / div));
    const netDelta = -(cutAmt + Math.abs(s1));
    return pack(
      'DIVIDER',
      '🪓 วิกฤตขวานผ่ากระเป๋า',
      `ทรัพย์สินถูกขวานผ่าหารออก 1 ใน ${div}!`,
      pickRandom(FLAVOR_MESSAGES.DIVIDER),
      netDelta,
      `ฐานทรัพย์สินประเมิน ${refBase.toLocaleString()} ➔ โดนขวานผ่าหาร ÷ ${div} หักไป -${cutAmt.toLocaleString()} เหรียญ ➔ หักค่าตกใจอีก ${s1} = ยอดหักสุทธิ ${netDelta.toLocaleString()} เหรียญทอง`,
      [
        ['⚠️', `${s1}`, 'ค่าตกใจ', 'tax'],
        ['🌪️', 'วิกฤต!', 'ฟองสบู่คาเฟ่แตก', 'tax'],
        ['🪓', `÷${div}`, `ผ่าหาร ÷${div}!`, 'divide']
      ],
      undefined,
      { stampId: 'BR_10' }
    );
  }

  const stealPct = pickRandom([25, 35, 45, 55]);
  const s1 = randInt(1, 3) * 10;
  const flatTheft = randInt(3, 7) * 10;
  const pctStolen = Math.max(45, Math.round((refBase * stealPct) / 100));
  const netDelta = -Math.max(45, pctStolen + flatTheft - s1);
  return pack(
    'THEFT',
    '🥷 อีเวนต์โจรย่องเบา',
    `โดนโจรล้วงกระเป๋าฉกเงินไป -${stealPct}%!`,
    pickRandom(FLAVOR_MESSAGES.THEFT),
    netDelta,
    `ฐานทรัพย์สินประเมิน ${refBase.toLocaleString()} ➔ โดนโจรฉกไป -${stealPct}% เป็นเงิน -${pctStolen.toLocaleString()} เหรียญ ➔ โดนแมวคาบไปอีก -${flatTheft} กู้คืนมาได้ +${s1} = ยอดหักสุทธิ ${netDelta.toLocaleString()} เหรียญทอง`,
    [
      ['🪙', `+${s1}`, 'เหรียญล่อโจร', 'zero'],
      ['🐈‍⬛', `-${flatTheft}`, 'แมวส้มคาบไป', 'tax'],
      ['🥷', `-${stealPct}%`, `โจรฉกทรัพย์ -${stealPct}%!`, 'divide']
    ],
    undefined,
    { stampId: 'BR_11' }
  );
};

module.exports = {
  generateBrutalSocialLoanEvent,
  generateBankRaidAndHeistEvent
};