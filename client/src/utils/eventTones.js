// client/src/utils/eventTones.js
// 🎨 ศูนย์รวมสูตรจับคู่สี Cute Flowers Pastel (12 พาเลตต์ดอกไม้ + 5 แลนด์มาร์ก + หมวด CHAOS 200 ดวง)

export const FOIL_TONES = new Set([
  'gold-yellow',
  'sunflower-glow',
  'violet-pink',
  'lavender-field',
  'purple-gold',
  'violet-dream',
  'prism-chaos',
  'wildflower-meadow',
  'sky-cyan',
  'forget-me-not',
  'hydrangea-dreams',
  'bluebell-magic',
  'cherry-blossom',
  'lm-garden',
  'lm-sakura',
  'lm-meadow',
  'lm-beach',
  'lm-river'
]);

const hashIndex = (str, len) => {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % len;
};

// จับคู่เฉดสีดอกไม้จากไอคอนและข้อความสั้น
function matchToneFromKeywords(text = '', icon = '') {
  const s = `${icon} ${text}`;

  // แลนด์มาร์ก 5 โซน
  if (s.includes('🪴') || s.includes('สวนต้นไม้')) return 'lm-garden';
  if (s.includes('🌸') || s.includes('ซากุระ')) return 'lm-sakura';
  if (s.includes('🪻') || s.includes('ทุ่งดอกไม้')) return 'lm-meadow';
  if (s.includes('🏖️') || s.includes('ชายหาด')) return 'lm-beach';
  if (s.includes('🏞️') || s.includes('แม่น้ำภูเขา')) return 'lm-river';

  // แดงกลีบกุหลาบเข้ม: ยึดทรัพย์, ขวานผ่า, ปุ่มแดง, ภูเขาไฟ, ดวลเดือด, ลอตเตอรี่เลือด
  if (/🚨|🔨|🪓|💥|🔫|🕳️|🔴|🥊|🌋|🎟️|ยึดทรัพย์|ขวานผ่า|กระเป๋าตังค์หล่น|ลืมกระเป๋า|ทิ้งกระเป๋า|พัดกระเป๋า|รูเล็ตต์|ปุ่มแดง|ดวลเดือด|ลอตเตอรี่เลือด|ภูเขาไฟ/.test(s)) {
    return 'crimson-red';
  }
  // 08 Hydrangea Dreams: ปปง., ศาลคาเฟ่, ดอกเบี้ยติดลบ, ประมูลมืด, ฟองสบู่
  if (/🕵️|⚖️|📜|🖤|📉|🫧|ปปง\.|ฟ้องร้อง|ศาลคาเฟ่|ประมูลมืด|ฟองสบู่|ดอกเบี้ยติดลบ|ตาชั่ง/.test(s)) {
    return 'indigo-blue';
  }
  // 10 Bluebell Magic: แมวส้มแฮ็กเซฟ, โจร, ไวรัส, ล็อกเกอร์, รถขนเงิน, สายลับ
  if (/🐈‍⬛|🥷|🏦|🦠|🔐|🏴‍☠️|ตู้เซฟ|โจรย่องเบา|ปล้นสุลต่าน|ไวรัสแมวส้ม|ล็อกเกอร์|โจรสลัด|รถขนเงิน|สายลับ/.test(s)) {
    return 'navy-crimson';
  }
  // 12 Violet Dream: ความโลภ, ย้อนศร, ล้มยักษ์, แวมไพร์, โอนหนี้ข้ามภพ, นาฬิกาย้อนเวลา
  if (/😈|⚡|🚩|🧛|👻|⏳|ความโลภ|ย้อนศร|ล้มยักษ์|ปฏิวัติ|แวมไพร์|ข้ามภพ|ย้อนเวลา|สายฟ้าแลบ/.test(s)) {
    return 'purple-gold';
  }
  // 06 Forget-me-Not: ปลดหนี้, ประกันภัย, ผ้าม่าน, แช่แข็งบัญชี, โอนผิดข้ามโลก, พายุ
  if (/👼|🛡️|🌧️|🪟|🕊️|🧊|🌐|⛈️|ปลดหนี้|ประกันภัย|มหาทาน|ผ้าม่าน|เมตตา|แช่แข็ง|ข้ามโลก|พายุคลั่ง|โซดา/.test(s)) {
    return 'sky-cyan';
  }
  // 11 Wildflower Meadow: ตรรกะวิบัติ, พลิกขั้ว, เฉลี่ยสุข, 3 เส้า, สลับโฉนด
  if (/☯️|🌀|🃏|🪞|🌈|🦄|🔺|🔀|ชะตาเล่นตลก|เฉลี่ยสุข|กระจกเงา|ตรรกะวิบัติ|3 เส้า|สลับโฉนด/.test(s)) {
    return 'prism-chaos';
  }
  // 05 Sunflower Glow: แจ็กพอต 777, มิชลิน, ไฮโล, เต๋าทองคำ, เจ้าพ่ออสังหาฯ
  if (/7️⃣|👑|🚀|💎|🎲|🏆|🥇|💰|⭐|🍯|🍮|777|แจ็กพอต|ขอทานเศรษฐี|เต๋าทองคำ|มิชลิน|ไฮโล|น้ำผึ้ง|พุดดิ้ง/.test(s)) {
    return 'gold-yellow';
  }
  // 09 Tulip Whisper: กระป๋องคุกกี้, กระปุกหมู, ไวรัล, ฟีนิกซ์, บัตรเครดิต
  if (/🍪|🐷|📸|🔥|💳|🥐|🍊|🍑|🧇|คุกกี้|กระปุกหมู|ไวรัล|ฟีนิกซ์|บัตรเครดิต|ครัวซองต์|พีช|ส้ม/.test(s)) {
    return 'orange-peach';
  }
  // 07 Peony Blush: เพื่อนยืม, แก๊งเพื่อน, บิลเหมา, ชานม-กาแฟ
  if (/👯|📣|🧾|🦈|💣|💬|🧋|☕|🍫|เพื่อนยืม|แก๊งเพื่อน|เหมาเลี้ยง|ปลาดุก|ระเบิด|สุลต่านเลี้ยง|ชานม|มอคค่า/.test(s)) {
    return 'tangerine-coral';
  }
  // 03 Rose Garden: ค้ำประกัน, สตรอว์เบอร์รี่-เชอร์รี-คัพเค้ก
  if (/📝|💢|🍓|🍒|🧁|ค้ำประกัน|หมั่นไส้|สตรอว์|เบอร์รี่|เชอร์รี/.test(s)) {
    return 'rose-berry';
  }
  // 02 Lavender Field: โซ่ล่ามชะตา, สลับกระเป๋า, แม่เหล็ก, ลาเวนเดอร์
  if (/🧶|⛓️|💞|🧲|🎭|🔄|🍇|โซ่ล่าม|สลับกระเป๋า|แม่เหล็ก|อยากรวย|อยากจน|ลาเวนเดอร์|เผือก|อัญชัน/.test(s)) {
    return 'violet-pink';
  }
  // 04 Daisy Daydream: ยืมเพื่อนสำเร็จ, ลาภลอย, เลมอน-ยูซุ
  if (/🤝|🍋|🍍|ยืมเงินเพื่อน|ลาภลอย|เลมอน|ยูซุ|มะนาว/.test(s)) return 'lime-yellow';
  // เขียวใบไม้พาสเทล: โรบินฮู้ด, เก็บกระเป๋า, มัทฉะ
  if (/🍀|🏹|🤑|🍵|🥝|โรบินฮู้ด|เก็บกระเป๋า|พบกระเป๋า|มัทฉะ|ชาเขียว|มิ้นต์/.test(s)) {
    return 'green-mint';
  }

  return '';
}

// 1️⃣ สีของการ์ดสรุปผลอีเวนท์หลัก (EventDisplay)
export function resolveEventTone(outcome) {
  if (!outcome) return 'zero';
  const hdr = `${outcome.categoryHeader || ''} ${outcome.headline || ''}`;
  const sid = String(outcome.stampId || '');
  const tx = outcome.txType || '';
  const type = outcome.outcomeType || 'ZERO';

  if (outcome.seizeBank || tx === 'SEIZURE' || sid === 'MC_SEIZURE') return 'crimson-red';
  if (outcome.bankDirect) return 'navy-crimson';
  if (sid.startsWith('AB_')) return 'prism-chaos';
  if (sid.startsWith('EX_')) return 'rose-berry';
  if (sid.startsWith('BN_')) return 'lime-yellow';

  if (tx === 'LANDMARK' || sid.startsWith('LM_') || hdr.includes('ริมหน้าต่าง')) {
    if (hdr.includes('รีวิว') || sid === 'LM_ACT_VIRAL') return 'orange-peach';
    if (hdr.includes('ผ้าม่าน') || sid === 'LM_ACT_CURTAIN') return 'sky-cyan';
    if (hdr.includes('ฟ้องร้อง') || sid === 'LM_ACT_SUE_TAKE' || sid === 'LM_ACT_SUE_KICK') return 'indigo-blue';
    const lmHit = matchToneFromKeywords(hdr);
    return lmHit || 'teal-emerald';
  }

  const kwTone = matchToneFromKeywords(hdr, outcome.slots?.[0]?.icon || '');
  if (kwTone) return kwTone;

  if (sid.startsWith('BR_')) {
    return type === 'JACKPOT' || type === 'MIRACLE' ? 'violet-dream' : 'crimson-red';
  }
  if (tx === 'FRIEND_OUT') return 'tangerine-coral';
  if (tx === 'FRIEND_IN') return 'lime-yellow';
  if (type === 'JACKPOT') return 'gold-yellow';
  if (type === 'MIRACLE') return 'violet-pink';
  if (type === 'WIN') return 'green-mint';
  if (type === 'DIVIDER') return 'crimson-red';
  if (type === 'THEFT') return 'navy-crimson';
  if (type === 'TAX') return 'rose-berry';
  return 'zero';
}

// 2️⃣ สีพื้นหลังด้านหน้าช่องสล็อต (การ์ดเมนูคาเฟ่ 3 ช่อง)
const MENU_REEL_SETS = [
  ['tulip-whisper', 'sunflower-glow', 'cherry-blossom', 'peony-blush'],
  ['forget-me-not', 'daisy-daydream', 'hydrangea-dreams', 'bluebell-magic'],
  ['lavender-field', 'rose-garden', 'wildflower-meadow', 'violet-dream']
];

export function resolveMenuCardTone(menuItem, idx = 0) {
  const reelPool = MENU_REEL_SETS[idx % MENU_REEL_SETS.length];
  if (!menuItem) return reelPool[0];

  const hit = matchToneFromKeywords(`${menuItem.label || ''} ${menuItem.sub || ''}`, menuItem.icon || '');
  if (hit) return hit;

  const mt = String(menuItem.menuTone || '');
  if (mt.includes('matcha') || mt.includes('green')) return 'green-mint';
  if (mt.includes('rose') || mt.includes('berry')) return 'rose-garden';
  if (mt.includes('sakura')) return 'cherry-blossom';
  if (mt.includes('lavender') || mt.includes('purple')) return 'lavender-field';
  if (mt.includes('sky') || mt.includes('blue') || mt.includes('ocean')) return 'forget-me-not';
  if (mt.includes('honey') || mt.includes('gold')) return 'sunflower-glow';
  if (mt.includes('coral') || mt.includes('spice')) return 'peony-blush';

  return reelPool[hashIndex(`${menuItem.icon}${menuItem.label}${idx}`, reelPool.length)];
}

// 3️⃣ สีพื้นหลังด้านหลังช่องสล็อตทั้ง 3 ช่องของแต่ละชุด
const SLOT_FALLBACK_POS = ['daisy-daydream', 'sunflower-glow', 'forget-me-not', 'green-mint', 'lavender-field', 'tulip-whisper'];
const SLOT_FALLBACK_NEG = ['rose-garden', 'peony-blush', 'crimson-red', 'hydrangea-dreams', 'bluebell-magic', 'violet-dream'];

export function resolveSlotCardTone(slotItem, idx = 0, outcome = null) {
  const eventTone = outcome ? resolveEventTone(outcome) : 'zero';

  if (eventTone && eventTone !== 'zero') {
    const raw = slotItem?.tone || 'zero';
    if (idx === 1 && raw === 'mult' && eventTone !== 'gold-yellow') return 'sunflower-glow';
    return eventTone;
  }

  if (!slotItem) return 'zero';

  const kwTone = matchToneFromKeywords(`${slotItem.label || ''} ${slotItem.sub || ''}`, slotItem.icon || '');
  if (kwTone) return kwTone;

  const raw = slotItem.tone || 'zero';
  if (raw === 'mult') return 'sunflower-glow';
  if (raw === 'miracle') return idx === 0 ? 'forget-me-not' : 'lavender-field';
  if (raw === 'win') return SLOT_FALLBACK_POS[hashIndex(`${slotItem.label}${idx}`, SLOT_FALLBACK_POS.length)];
  if (raw === 'divide') return 'crimson-red';
  if (raw === 'tax') return SLOT_FALLBACK_NEG[hashIndex(`${slotItem.label}${idx}`, SLOT_FALLBACK_NEG.length)];

  return 'zero';
}

// 4️⃣ สีพื้นหลังของสมุดสะสมแสตมป์ 200 ดวง (6 หมวด)
const STAMP_PALETTES = {
  EXPENSE: ['rose-garden', 'peony-blush', 'tulip-whisper', 'hydrangea-dreams', 'bluebell-magic', 'crimson-red'],
  BOON: ['daisy-daydream', 'sunflower-glow', 'cherry-blossom', 'forget-me-not', 'green-mint', 'tulip-whisper'],
  ABSURD: ['wildflower-meadow', 'lavender-field', 'violet-dream', 'hydrangea-dreams', 'daisy-daydream', 'peony-blush'],
  MIRACLE: ['lavender-field', 'sunflower-glow', 'forget-me-not', 'violet-dream', 'cherry-blossom', 'bluebell-magic'],
  LANDMARK: ['lm-garden', 'lm-sakura', 'lm-meadow', 'lm-beach', 'lm-river', 'teal-emerald'],
  CHAOS: ['crimson-red', 'violet-dream', 'bluebell-magic', 'peony-blush', 'hydrangea-dreams', 'sunflower-glow']
};

export function resolveStampTone(stamp) {
  if (!stamp) return 'lavender-field';
  const id = String(stamp.id || '');
  const cat = String(stamp.category || '');

  if (id.includes('GARDEN')) return 'lm-garden';
  if (id.includes('SAKURA')) return 'lm-sakura';
  if (id.includes('MEADOW')) return 'lm-meadow';
  if (id.includes('BEACH')) return 'lm-beach';
  if (id.includes('RIVER')) return 'lm-river';

  const kwTone = matchToneFromKeywords(`${stamp.title || ''} ${stamp.desc || ''}`, stamp.icon || '');
  if (kwTone) return kwTone;

  const pool = STAMP_PALETTES[cat] || STAMP_PALETTES.MIRACLE;
  return pool[hashIndex(`${id}:${stamp.title}`, pool.length)];
}