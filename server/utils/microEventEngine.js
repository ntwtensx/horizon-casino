// server/utils/microEventEngine.js
// ⚡ เครื่องยนต์ไมโครอีเวนท์ 1 จิ้มบนการ์ดสล็อต (ตบยุง • ตู้กดน้ำปังย่า • แมวส้มเขี่ยแก้ว)

const crypto = require('crypto');

const PENDING_MICRO_TTL_MS = 3 * 60 * 1000;
const pendingMicros = new Map(); // microId -> session
const userToMicro = new Map();   // userId -> microId

function cleanupExpired() {
  const now = Date.now();
  for (const [id, entry] of pendingMicros.entries()) {
    if (entry.expiresAtMs <= now) {
      pendingMicros.delete(id);
      if (userToMicro.get(entry.userId) === id) {
        userToMicro.delete(entry.userId);
      }
    }
  }
}

function createPendingMicro(userId, kind) {
  if (!userId || !kind) return null;
  cleanupExpired();

  const cleanUserId = String(userId);
  const oldId = userToMicro.get(cleanUserId);
  if (oldId) pendingMicros.delete(oldId);

  const microId = `mic_${crypto.randomBytes(5).toString('hex')}`;
  const now = Date.now();
  let config = {};

  if (kind === 'MOSQUITO') {
    config = {
      durationMs: 3800,
      maxSwats: 2,
      rewardHit: 95,
      penaltyMiss: 45,
      penaltyTimeout: 35
    };
  } else if (kind === 'VENDING') {
    // ⛳ สไตล์ปังย่า: ตั้งแรง 58%–84% แล้วจังหวะตีกลับเข้าแถบปังย่าแคบๆ (กว้างรวม 8% = แอบยาก!)
    const impactCenter = 15 + Math.floor(Math.random() * 10); // 15% – 24%
    config = {
      powerMin: 58,
      powerMax: 84,
      impactCenter,
      impactHalfWidth: 4.0, // กว้างรวม 8% (PANGYA!)
      goodHalfWidth: 9.5,   // โซนเฉียด (GOOD!)
      barSpeedPctPerSec: 128,
      returnSpeedPctPerSec: 145,
      timeoutMs: 12000,
      rewardPangya: 240,
      rewardGood: 85,
      penaltySoft: 45,
      penaltyMissImpact: 115,
      penaltyOverpower: 135
    };
  } else if (kind === 'CAT_CUP') {
    // 🐈 แมวส้มแกล้งเขี่ยหลอก 0–2 ครั้ง แล้วผลักจริง
    const feintCount = Math.floor(Math.random() * 3); // 0, 1, 2
    config = {
      feintCount,
      catchWindowMs: 880,
      rewardCatch: 105,
      penaltyEarly: 60,
      penaltyDrop: 145
    };
  }

  const entry = {
    microId,
    userId: cleanUserId,
    kind,
    config,
    createdAtMs: now,
    expiresAtMs: now + PENDING_MICRO_TTL_MS,
    resolved: false
  };

  pendingMicros.set(microId, entry);
  userToMicro.set(cleanUserId, microId);

  return {
    microId,
    kind,
    config
  };
}

function consumeAndEvaluate(microId, userId, payload = {}) {
  cleanupExpired();
  const entry = pendingMicros.get(String(microId || '').trim());
  if (!entry) {
    return { ok: false, error: 'ไมโครอีเวนท์นี้จบลงหรือหมดเวลาไปแล้วค่ะ' };
  }
  if (entry.userId !== String(userId || '').trim()) {
    return { ok: false, error: 'ไม่สามารถกดแทนบัญชีผู้เล่นอื่นได้ค่ะ' };
  }
  if (entry.resolved) {
    return { ok: false, error: 'บันทึกผลไมโครอีเวนท์นี้เรียบร้อยแล้วค่ะ' };
  }

  entry.resolved = true;
  pendingMicros.delete(entry.microId);
  if (userToMicro.get(entry.userId) === entry.microId) {
    userToMicro.delete(entry.userId);
  }

  const { kind, config } = entry;

  // 1. 🦟 ตบยุงในคาเฟ่
  if (kind === 'MOSQUITO') {
    const outcome = String(payload.outcome || 'TIMEOUT').toUpperCase();
    if (outcome === 'HIT') {
      return {
        ok: true,
        kind,
        grade: 'WIN',
        delta: config.rewardHit,
        badge: '🦟 แปะ! โดนเต็มฝ่ามือ!',
        headline: `ตบยุงกลางอากาศสำเร็จ! รับทิปช่วยไล่ยุง +${config.rewardHit} เหรียญ!`,
        detail: 'อเลสเทียปรบมือรัวๆ ที่ช่วยจัดการเจ้ายุงตัวป่วนกลางร้าน มอบเหรียญทิปให้ทันทีค่ะ'
      };
    }
    if (outcome === 'MISS') {
      return {
        ok: true,
        kind,
        grade: 'LOSE',
        delta: -config.penaltyMiss,
        badge: '👋 เพียะ! ตบวืดโดนแก้มตัวเอง!',
        headline: `ตบพลาดหมดโควตา! เสียค่าพลาสเตอร์ -${config.penaltyMiss} เหรียญ!`,
        detail: 'ตบยุงไม่โดนแถมฟาดโดนแก้มตัวเองจนหน้าแดง ยุงบินหัวเราะหนีไปแล้วค่ะ'
      };
    }
    return {
      ok: true,
      kind,
      grade: 'LOSE',
      delta: -config.penaltyTimeout,
      badge: '🦟 ยุงบินหนีไปแล้ว!',
      headline: `ตบไม่ทันโดนยุงกัด! เสียค่ายาหม่อง -${config.penaltyTimeout} เหรียญ!`,
      detail: 'มัวแต่เล็งจนเจ้ายุงแอบมากัดแขนเป็นตุ่มแดงแล้วบินหายเข้าหลังเคาน์เตอร์ไปเลยค่ะ'
    };
  }

  // 2. 🥤 ตู้กดน้ำกินเหรียญ (ปังย่า 2 จังหวะ)
  if (kind === 'VENDING') {
    const timedOut = Boolean(payload.timedOut);
    const powerPct = Number(payload.powerPct);
    const impactPct = Number(payload.impactPct);

    if (timedOut || !Number.isFinite(powerPct)) {
      return {
        ok: true,
        kind,
        grade: 'LOSE',
        delta: -config.penaltySoft,
        badge: '⏳ หมดเวลายืนงงหน้าตู้!',
        headline: `ไม่ได้ทุบตู้! โดนตู้กินเหรียญเงียบๆ -${config.penaltySoft} เหรียญ!`,
        detail: 'ยืนจ้องตู้กดน้ำจนหมดเวลา เหรียญหายเงียบเข้าไปในเครื่องแบบไม่คายน้ำออกมาเลยค่ะ'
      };
    }

    if (powerPct < config.powerMin) {
      return {
        ok: true,
        kind,
        grade: 'LOSE',
        delta: -config.penaltySoft,
        badge: `🤏 แรงแค่ ${Math.round(powerPct)}% เบาไป!`,
        headline: `ทุบเบาเหมือนสะกิด! ตู้ไม่สะเทือนเสียฟรี -${config.penaltySoft} เหรียญ!`,
        detail: `ใช้แรงไปแค่ ${Math.round(powerPct)}% (ต้อง ${config.powerMin}–${config.powerMax}%) ตู้กดน้ำยืนนิ่งไม่ขยับเลยค่ะ`
      };
    }

    if (powerPct > config.powerMax) {
      return {
        ok: true,
        kind,
        grade: 'LOSE',
        delta: -config.penaltyOverpower,
        badge: `💥 แรงเกิน ${Math.round(powerPct)}%! ตู้ร้าว!`,
        headline: `ทุบแรงเกินเบอร์จนกระจกตู้ร้าว! โดนค่าซ่อม -${config.penaltyOverpower} เหรียญ!`,
        detail: `ใส่แรงไปถึง ${Math.round(powerPct)}% จนตู้กดน้ำไฟช็อต อเลสเทียวิ่งมายื่นบิลค่าซ่อมทันทีค่ะ`
      };
    }

    // แรงอยู่ในช่วงพอดี -> ตรวจแถบปังย่าขาตีกลับ
    if (!Number.isFinite(impactPct)) {
      return {
        ok: true,
        kind,
        grade: 'LOSE',
        delta: -config.penaltyMissImpact,
        badge: '💥 ลืมกดจังหวะปังย่า!',
        headline: `ไม่กดหยุดจังหวะปังย่า! ตู้ร้องเตือนโดนปรับ -${config.penaltyMissImpact} เหรียญ!`,
        detail: 'ตั้งแรงมาอย่างดีแต่เผลอปล่อยเข็มเลยแถบปังย่าไปชนขอบตู้เต็มๆ ค่ะ'
      };
    }

    const dist = Math.abs(impactPct - config.impactCenter);
    if (dist <= config.impactHalfWidth) {
      return {
        ok: true,
        kind,
        grade: 'JACKPOT',
        delta: config.rewardPangya,
        badge: '✨ PANGYA!! จังหวะเทพ!',
        headline: `ปังย่าเป๊ะกลางแถบทอง! เหรียญในตู้ทะลักออกมารัวๆ +${config.rewardPangya} เหรียญ!`,
        detail: `แรงพอดี ${Math.round(powerPct)}% แถมกดจังหวะปังย่าเข้าเป้าแคบเป๊ะ! ตู้สั่นปล่อยน้ำพุเหรียญค้างออกมาเต็มมือเลยค่ะ`
      };
    }

    if (dist <= config.goodHalfWidth) {
      return {
        ok: true,
        kind,
        grade: 'WIN',
        delta: config.rewardGood,
        badge: '👍 เฉียดแถบปังย่า!',
        headline: `ได้น้ำพร้อมเหรียญทอนค้างตู้ +${config.rewardGood} เหรียญ!`,
        detail: `แรง ${Math.round(powerPct)}% เฉี่ยวแถบปังย่าไปนิดเดียว แต่ตู้ยังใจดีคายเหรียญทอนคืนมาให้พร้อมกำไรค่ะ`
      };
    }

    return {
      ok: true,
      kind,
      grade: 'LOSE',
      delta: -config.penaltyMissImpact,
      badge: '💥 แป้ก! หลุดแถบปังย่า!',
      headline: `ทุบผิดจังหวะสัญญาณตู้ดังลั่น! โดนค่าปรับ -${config.penaltyMissImpact} เหรียญ!`,
      detail: 'แรงกำลังสวยแต่จังหวะปังย่าหลุดแถบไปไกล โดนสัญญาณกันขโมยตู้กดน้ำร้องประจานทั้งร้านเลยค่ะ'
    };
  }

  // 3. 🐈 แมวส้มเขี่ยแก้วขอบโต๊ะ
  if (kind === 'CAT_CUP') {
    const outcome = String(payload.outcome || 'DROPPED').toUpperCase();
    const reactionMs = Number(payload.reactionMs || 0);

    if (outcome === 'CAUGHT' && reactionMs >= 80 && reactionMs <= config.catchWindowMs + 250) {
      return {
        ok: true,
        kind,
        grade: 'WIN',
        delta: config.rewardCatch,
        badge: `🙌 คว้าทันใน ${Math.round(reactionMs)}ms!`,
        headline: `รับแก้วกาแฟกลางอากาศทัน! อเลสเทียให้ทิปมือไว +${config.rewardCatch} เหรียญ!`,
        detail: 'เจ้าแมวส้มทำหน้าเหวอที่คุณพุ่งมารับแก้วไว้ได้ก่อนตกพื้น อเลสเทียเลยตบรางวัลความไวให้ทันทีค่ะ'
      };
    }

    if (outcome === 'EARLY') {
      return {
        ok: true,
        kind,
        grade: 'LOSE',
        delta: -config.penaltyEarly,
        badge: '🐈 โดนเจ้าแมวส้มหลอก!',
        headline: `รีบคว้าก่อนแมวเขี่ยจนปัดแก้วหกเอง! เสียค่าซักผ้าปูโต๊ะ -${config.penaltyEarly} เหรียญ!`,
        detail: 'เจ้าแมวส้มแค่ยกอุ้งเท้าเลียขนเฉยๆ แต่คุณดันตกใจพุ่งปัดแก้วหกซะเอง แมวนั่งมองตาใสเลยค่ะ'
      };
    }

    return {
      ok: true,
      kind,
      grade: 'LOSE',
      delta: -config.penaltyDrop,
      badge: '💥 เพล้ง! แก้วแตกกระจาย!',
      headline: `คว้าไม่ทัน! เจ้าแมวส้มเขี่ยแก้วตกแตก จ่ายค่าแก้ว -${config.penaltyDrop} เหรียญ!`,
      detail: 'เจ้าแมวส้มจ้องตาคุณเขม็งแล้วเขี่ยแก้วลิมิเต็ดตกพื้นแตกเพล้งก่อนเดินสะบัดหางหนีไปอย่างผู้ชนะค่ะ'
    };
  }

  return { ok: false, error: 'ไม่พบประเภทไมโครอีเวนท์นี้ค่ะ' };
}

module.exports = {
  createPendingMicro,
  consumeAndEvaluate
};