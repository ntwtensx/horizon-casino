// server/events/specialTriggers.js
// 🎮 ศูนย์รวมอีเวนท์มินิเกม & ไมโครอีเวนท์สุดแปลก (หมายศาล • เป่ายิ้งฉุบ • ตบยุง • ตู้กดน้ำปังย่า • แมวส้มเขี่ยแก้ว)

const { pack } = require('./eventHelpers');

// ⚖️ อีเวนท์พิเศษ 1: ส่งหมายศาลสั่งฟ้อง
const generateCourtSummonsEvent = (activePlayerObj) => {
  const heldCards = Math.max(0, Number(activePlayerObj?.courtSummonsCount || 0));
  if (heldCards < 3) {
    const nextCount = heldCards + 1;
    return pack(
      'MIRACLE',
      '⚖️ ส่งหมายศาลสั่งฟ้องประจำคาเฟ่',
      `ได้รับการ์ดพิเศษ "หมายศาลสั่งฟ้อง" +1 ใบ! (ถืออยู่ ${nextCount}/3 ใบ)`,
      `อเลสเทียยื่นซองตราครั่งสีทองให้คุณ! คุณได้รับการ์ด "หมายศาลสั่งฟ้อง" เก็บเข้ากระเป๋าเอกสารไว้เรียบร้อยแล้ว อยากฟ้องแย่งเงินกับใครที่ออนไลน์อยู่ (หรือท้าดวลบอสน้องคอร์นจ๊อบ) แตะปุ่มการ์ดด้านบนได้เลยค่ะ`,
      0,
      `รับการ์ดหมายศาล +1 ใบ (สะสม ${heldCards} ➔ ${nextCount}/3 ใบ • คลิกใช้เพื่อเปิดศาลดวลสดได้ทันที!) = ยอดได้รับสุทธิ 0 เหรียญทอง`,
      [
        ['📜', 'ตราครั่งทองคำ', 'เอกสารด่วนจากศาลคาเฟ่', 'win'],
        ['⚖️', 'หมายศาลสั่งฟ้อง!', 'ท้าดวลแย่งเงินสดๆ', 'miracle'],
        ['🎴', `การ์ด ${nextCount}/3 ใบ`, 'คลิกใช้ได้ทุกเมื่อ!', 'miracle']
      ],
      undefined,
      { stampId: 'MC_COURT_SUMMONS', grantCourtSummons: 1 }
    );
  }

  return pack(
    'MIRACLE',
    '⚖️ ส่งหมายศาลสั่งฟ้องประจำคาเฟ่',
    'กระเป๋าหมายศาลเต็ม 3/3 ใบแล้ว! รับค่าเบี้ยเลี้ยงทนาย +350 เหรียญแทน!',
    'คุณถือการ์ดหมายศาลเต็มโควตา 3 ใบแล้วค่ะ! เสมียนศาลเลยจ่ายเป็นเงินค่าเบี้ยเลี้ยงทนาย +350 เหรียญเข้ากระเป๋าแทน รีบเอาการ์ดที่มีไปยื่นฟ้องเพื่อนกันนะคะ',
    350,
    'ถือการ์ดหมายศาลเต็ม 3/3 ใบแล้ว ➔ แปลงเป็นค่าเบี้ยเลี้ยงทนาย +350 เหรียญ = ยอดได้รับสุทธิ +350 เหรียญทอง',
    [
      ['📜', 'หมายศาลเต็ม 3/3', 'กระเป๋าเอกสารล้นแล้ว!', 'win'],
      ['⚖️', 'แปลงเป็นเงินสด', 'ค่าเบี้ยเลี้ยงทนาย', 'miracle'],
      ['💰', '+350', 'รีบใช้การ์ดที่มีนะ!', 'miracle']
    ],
    undefined,
    { stampId: 'MC_COURT_SUMMONS' }
  );
};

// ✊✌️✋ อีเวนท์พิเศษ 2: เป่ายิ้งฉุบเดิมพัน
const generateRpsShowdownEvent = () =>
  pack(
    'MIRACLE',
    '✊✌️✋ อีเวนท์พิเศษ: เป่ายิ้งฉุบเดิมพันคาเฟ่',
    'ปลดล็อกโต๊ะเป่ายิ้งฉุบชิงทรัพย์ 25%+! เตรียมเลือกคู่ท้าชิงใน 3.5 วินาที!',
    'วงล้อหยุดที่สัญลักษณ์ ค้อน กรรไกร กระดาษ ครบทั้ง 3 ช่อง! เตรียมตัวเลือกคู่ท้าชิงที่ออนไลน์อยู่ (หรือบอสน้องคอร์นจ๊อบ) ผู้แพ้โดนหัก 25% ของทรัพย์สินทั้งหมด เสมอเมื่อไรเดิมพันพุ่ง +25% ทันทีค่ะ',
    0,
    'ปั่นเจอ ค้อน-กรรไกร-กระดาษ ครบ 3 ช่อง ➔ เปิดโต๊ะเป่ายิ้งฉุบ Best of 3 ชิงทรัพย์ 25% (เสมอคูณ +25%!) = ยอดได้รับสุทธิ 0 เหรียญทอง',
    [
      ['✊', 'ค้อน', 'สายพลังหนักแน่น', 'win'],
      ['✌️', 'กรรไกร', 'สายเฉียบคม', 'miracle'],
      ['✋', 'กระดาษ', 'สายคลุมเกม', 'mult']
    ],
    undefined,
    { stampId: 'MC_RPS_SHOWDOWN', triggerRpsShowdown: true }
  );

// 🦟 ไมโครอีเวนท์ 1: ตบยุงในคาเฟ่
const generateMosquitoMicroEvent = () =>
  pack(
    'WIN',
    '🦟 ไมโครอีเวนท์: ตบยุงในคาเฟ่!',
    'หึ่งๆ!! ยุงตัวป่วนบินโฉบหน้า — จิ้มตบให้ทันใน 3.8 วินาที!',
    'มียุงลายตัวเบิ้มแอบบินเข้ามาป่วนในคาเฟ่ค่ะ! จิ้มตบให้โดนบนการ์ดด้านล่างรับทิป +95 เหรียญ แต่ถ้าตบวืดโดนแก้มตัวเองระวังเสียค่าพลาสเตอร์ -45 เหรียญนะคะ',
    0,
    'ไมโครอีเวนท์ตบยุง: ตบโดน +95 เหรียญ • ตบวืด -45 เหรียญ • โดนกัด -35 เหรียญ',
    [
      ['🦟', 'หึ่งๆ!', 'บินโฉบหน้าแล้ว', 'tax'],
      ['👋', 'จิ้มตบเลย!', 'โควตา 2 ครั้งใน 3.8 วิ', 'win'],
      ['🪙', '+95 / -45', 'วัดความไวสายตา!', 'miracle']
    ],
    undefined,
    { stampId: 'MC_MICRO_MOSQUITO', microEventKind: 'MOSQUITO' }
  );

// 🥤 ไมโครอีเวนท์ 2: ตู้กดน้ำกินเหรียญ (สไตล์ปังย่า)
const generateVendingMicroEvent = () =>
  pack(
    'MIRACLE',
    '🥤 ไมโครอีเวนท์: ตู้กดน้ำกินเหรียญ (ปังย่า!)',
    'ตู้กดน้ำกลืนเหรียญไม่คายน้ำ! กะแรงทุบ + กดแถบปังย่าให้เป๊ะ!',
    'ตู้กดน้ำมุมร้านทำมึนกินเหรียญคุณเข้าไปเฉย! ตั้งแรงทุบให้อยู่ในช่วงพอดีแล้วรีบกดหยุดจังหวะขากลับให้เข้า "แถบปังย่าสีทองแคบๆ" เพื่อลุ้นเหรียญทะลัก +240 เหรียญค่ะ',
    0,
    'ไมโครอีเวนท์ปังย่า: ✨ PANGYA +240 • เฉียด +85 • เบาไป -45 • แป้ก/ตู้ร้าว -115 ถึง -135 เหรียญ',
    [
      ['🥤', 'ตู้กินเหรียญ!', 'ไม่ยอมคายน้ำออกมา', 'tax'],
      ['⛳', 'เกจปังย่า 2 จังหวะ', 'กะแรง + แถบทองแคบ!', 'miracle'],
      ['💰', '+240!', 'ปังย่าเหรียญทะลัก!', 'mult']
    ],
    undefined,
    { stampId: 'MC_MICRO_VENDING', microEventKind: 'VENDING' }
  );

// 🐈 ไมโครอีเวนท์ 3: แมวส้มเขี่ยแก้วขอบโต๊ะ
const generateCatCupMicroEvent = () =>
  pack(
    'WIN',
    '🐈 ไมโครอีเวนท์: แมวส้มเขี่ยแก้วขอบโต๊ะ!',
    'เจ้าแมวส้มกำลังจ้องเขี่ยแก้วกาแฟตกโต๊ะ! อย่าโดนหลอก — รีบคว้าให้ทัน!',
    'เจ้าแมวส้มประจำร้านเดินมาวางอุ้งเท้าข้างแก้วกาแฟลิมิเต็ดแล้วจ้องตาคุณเขม็ง! ระวังมันแกล้งทำท่าหลอก รอจังหวะมันผลักจริงแล้วกดคว้าให้ทันรับ +105 เหรียญ (แก้วแตกจ่าย -145 เหรียญนะคะ)',
    0,
    'ไมโครอีเวนท์แมวส้ม: คว้าทัน +105 เหรียญ • โดนหลอกกดก่อน -60 เหรียญ • แก้วแตก -145 เหรียญ',
    [
      ['🐈', 'แมวส้มจ้องตา!', 'อุ้งเท้าแตะขอบแก้ว...', 'tax'],
      ['☕', 'ขอบโต๊ะแล้ว!', 'ระวังท่าหลอก!', 'win'],
      ['🙌', '+105 / -145', 'วัดรีเฟล็กซ์มือไว!', 'miracle']
    ],
    undefined,
    { stampId: 'MC_MICRO_CAT_CUP', microEventKind: 'CAT_CUP' }
  );

// 🎯 ตัวสุ่มรวมสำหรับมินิเกมพิเศษ & ไมโครอีเวนท์ (บอทข้ามอัตโนมัติ)
const tryTriggerSpecialMiniGame = (activePlayerObj, activePlayerId = '') => {
  const isBotPlayer =
    activePlayerObj?.accountType === 'bot' || String(activePlayerId || '').startsWith('bot_');
  if (isBotPlayer) return null;

  const heldSummons = Math.max(0, Number(activePlayerObj?.courtSummonsCount || 0));
  const summonsChance = heldSummons === 0 ? 0.08 : heldSummons < 3 ? 0.04 : 0.01;
  const rpsChance = 0.055;
  const microEachChance = 0.04; // 4% x 3 เกม = 12% พบได้ทั่วไป (~8 รอบเจอ 1 ครั้ง)

  const r = Math.random();
  let acc = summonsChance;
  if (r < acc) return generateCourtSummonsEvent(activePlayerObj);

  acc += rpsChance;
  if (r < acc) return generateRpsShowdownEvent();

  acc += microEachChance;
  if (r < acc) return generateMosquitoMicroEvent();

  acc += microEachChance;
  if (r < acc) return generateVendingMicroEvent();

  acc += microEachChance;
  if (r < acc) return generateCatCupMicroEvent();

  return null;
};

module.exports = {
  generateCourtSummonsEvent,
  generateRpsShowdownEvent,
  generateMosquitoMicroEvent,
  generateVendingMicroEvent,
  generateCatCupMicroEvent,
  tryTriggerSpecialMiniGame
};