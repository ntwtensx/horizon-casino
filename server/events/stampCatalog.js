// server/events/stampCatalog.js
// 📖 สารบัญสมุดสะสมแสตมป์อัตโนมัติ (205 ดวง • 6 หมวด)

const {
  DEFAULT_LANDMARKS_META,
  ABSURD_DUAL_TUPLE,
  STAMP_CATEGORIES,
  LANDMARK_ACTION_STAMPS,
  MIRACLE_STAMPS
} = require('./absurdAndMeta');
const { DAILY_EXPENSE_TUPLE, DAILY_BOON_TUPLE } = require('./dailyEvents');
const { CHAOS_CATEGORY_META, BRUTAL_STAMPS } = require('./brutalEvents');

const ALL_STAMP_CATEGORIES = [...STAMP_CATEGORIES, CHAOS_CATEGORY_META];
const stampLookupMap = new Map();

const parseHeaderIconAndTitle = (rawHeader, fallbackIcon = '🌟', fallbackSub = '') => {
  const str = String(rawHeader || '').trim();
  const idx = str.indexOf(' ');
  if (idx === -1) return { icon: fallbackIcon, title: str || fallbackSub };
  const icon = str.slice(0, idx).trim() || fallbackIcon;
  let title = str
    .slice(idx + 1)
    .trim()
    .replace(/^(?:ปาฏิหาริย์|อีเวนต์|วิกฤต|คำสาป|ปฏิบัติการ|คำสั่งเด็ดขาด)/, '')
    .trim();
  if (!title || title.length < 3) title = fallbackSub || str.slice(idx + 1).trim();
  return { icon, title };
};

const buildMasterStampCatalog = () => {
  const catalog = [];
  const reg = (id, category, icon, title, desc, tone = 'miracle') => {
    if (stampLookupMap.has(id)) return;
    const entry = { id, category, icon, title, desc, tone };
    catalog.push(entry);
    stampLookupMap.set(id, entry);
  };

  DEFAULT_LANDMARKS_META.forEach((lm) =>
    reg(
      `LM_OWN_${lm.id}`,
      'LANDMARK',
      lm.icon,
      `ผู้ถือหุ้น${lm.name}`,
      `ปั่นเจอซองคำเชิญพิเศษ ได้ขึ้นเป็นเจ้าของโต๊ะริมหน้าต่างโซน${lm.name}ฟรี!`,
      'miracle'
    )
  );
  DEFAULT_LANDMARKS_META.forEach((lm) =>
    reg(`LM_DIS_${lm.id}`, 'LANDMARK', lm.disasterIcon, `วิวพังที่${lm.name}`, lm.disasterTitle, 'divide')
  );
  LANDMARK_ACTION_STAMPS.forEach(([id, ic, ti, de, to]) => reg(id, 'LANDMARK', ic, ti, de, to));
  MIRACLE_STAMPS.forEach(([id, ic, ti, de, to]) => reg(id, 'MIRACLE', ic, ti, de, to));

  // มินิเกมพิเศษ
  reg(
    'MC_COURT_SUMMONS',
    'MIRACLE',
    '⚖️',
    'หมายศาลสั่งฟ้อง',
    'ปั่นเจอการ์ดหมายศาลพิเศษ เก็บไว้กดท้าสู้คดีแย่งเงินแบบเรียลไทม์ในชั้นศาล!',
    'miracle'
  );
  reg(
    'MC_RPS_SHOWDOWN',
    'MIRACLE',
    '✊',
    'เป่ายิ้งฉุบเดิมพัน',
    'ปั่นเจอ 3 สัญลักษณ์ ค้อน-กรรไกร-กระดาษ เปิดโต๊ะดวลชิงทรัพย์ 25%+ ทันที!',
    'miracle'
  );

  // ไมโครอีเวนท์สุดแปลกพบได้ทั่วไป
  reg(
    'MC_MICRO_MOSQUITO',
    'BOON',
    '🦟',
    'ตบยุงในคาเฟ่',
    'เจ้ายุงตัวป่วนบินโฉบหน้า! จิ้มตบกลางอากาศให้ทันใน 3.8 วินาทีเพื่อรับทิป!',
    'win'
  );
  reg(
    'MC_MICRO_VENDING',
    'BOON',
    '🥤',
    'ตู้กดน้ำปังย่า',
    'ตู้กดน้ำกินเหรียญ! กะแรงทุบและกดจังหวะแถบปังย่าแคบๆ เพื่อลุ้นเหรียญทะลัก!',
    'miracle'
  );
  reg(
    'MC_MICRO_CAT_CUP',
    'BOON',
    '🐈',
    'แมวส้มเขี่ยแก้ว',
    'เจ้าแมวส้มจ้องเขี่ยแก้วกาแฟตกขอบโต๊ะ! จับจังหวะหลอกแล้วคว้าให้ทัน!',
    'win'
  );

  ABSURD_DUAL_TUPLE.forEach((t, idx) => {
    const isPos = Boolean(t[0]);
    const s1 = t[3] || ['🌟', ''];
    const s3 = t[5] || ['✨', ''];
    const parsed = parseHeaderIconAndTitle(t[6], s1[0], s1[1]);
    reg(
      'AB_' + String(idx + 1).padStart(2, '0'),
      'ABSURD',
      isPos ? s3[0] || parsed.icon : s1[0] || parsed.icon,
      parsed.title,
      t[7] || '',
      isPos ? 'miracle' : 'divide'
    );
  });

  DAILY_EXPENSE_TUPLE.forEach((t, idx) => {
    const s1 = t[2] || ['💸', ''];
    const s2 = t[3] || ['⚠️', ''];
    const parsed = parseHeaderIconAndTitle(t[5], s1[0], s2[1]);
    const cleanTitle =
      parsed.title.includes('ค่าใช้จ่าย') || parsed.title.includes('อิหยังวะ')
        ? String(s2[1] || parsed.title).replace(/!+$/, '')
        : parsed.title;
    reg('EX_' + String(idx + 1).padStart(2, '0'), 'EXPENSE', parsed.icon, cleanTitle, t[6] || '', 'tax');
  });

  DAILY_BOON_TUPLE.forEach((t, idx) => {
    const s1 = t[2] || ['🌈', ''];
    const parsed = parseHeaderIconAndTitle(t[5], s1[0], s1[1]);
    reg('BN_' + String(idx + 1).padStart(2, '0'), 'BOON', parsed.icon, parsed.title, t[6] || '', 'miracle');
  });

  // 🔥 หมวดที่ 6: ตลาดมืดคาเฟ่ (BR_01 – BR_42)
  BRUTAL_STAMPS.forEach(([id, ic, ti, de, to]) => reg(id, 'CHAOS', ic, ti, de, to));

  return catalog;
};

const MASTER_STAMP_CATALOG = buildMasterStampCatalog();

const getMasterStampCatalog = () => ({
  totalStamps: MASTER_STAMP_CATALOG.length,
  categories: ALL_STAMP_CATEGORIES,
  stamps: MASTER_STAMP_CATALOG
});

module.exports = {
  stampLookupMap,
  ALL_STAMP_CATEGORIES,
  MASTER_STAMP_CATALOG,
  getMasterStampCatalog
};