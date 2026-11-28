import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import '../styles/alestia-bg.css';

// ชื่อไฟล์ภาพทั้ง 3 อารมณ์ใน client/public/alestia/
const ALESTIA_MAP = {
  happy: '/alestia/alestia-happy.png',     // ดีใจ / ได้รางวัล / เชิงบวก
  sad: '/alestia/alestia-sad.png',         // เสียใจ / เกลือ / เสียเงินปกติ
  special: '/alestia/alestia-special.png'  // พิเศษ / แปลกแยก / เสียแบบแปลกๆ
};

// อีเวนท์พิเศษแปลกแยก (ไม่ว่าจะได้หรือเสีย ให้แสดงภาพ special เสมอ)
const ALWAYS_SPECIAL_STAMPS = new Set([
  'MC_WALLET_SWAP',
  'MC_RANK_SWAP',
  'MC_WANT_RICH',
  'MC_WANT_POOR',
  'MC_MIRROR',
  'MC_POLARITY_PLUS',
  'MC_POLARITY_MINUS',
  'MC_POLARITY_ZERO',
  'MC_COMMUNISM',
  'MC_SOUL_BOND',
  'MC_SEIZURE',
  'MC_BOMB_DEBT',
  'MC_BOMB_LOOT',
  'MC_ROULETTE_WIN',
  'MC_ROULETTE_LOSE',
  'MC_CATFISH',
  'MC_COOKIE_BURY',
  'MC_COOKIE_DIG',
  'BR_13', // สลับกระเป๋า 3 เส้า
  'BR_16', // ประมูลมืดหลังร้าน
  'BR_19', // ลอตเตอรี่เลือดทั้งร้าน
  'BR_23', // โอนผิดบัญชีข้ามโลก
  'BR_29', // แช่แข็งบัญชีฉุกเฉิน
  'BR_36', // ปุ่มแดงต้องห้าม
  'BR_37', // โอนหนี้ข้ามภพให้สุลต่าน
  'BR_38', // แจ็กพอตฟีนิกซ์คนดวงกุด
  'BR_39', // นาฬิกาย้อนเวลา 1 รอบ
  'BR_40', // ตาชั่งพิพากษาซ้าย-ขวา
  'BR_42'  // ภูเขาไฟเหรียญทองปะทุ
]);

// แลนด์มาร์กสายป่วน (ถ้าได้เงิน/ยึดได้ ➔ happy • ถ้าเสียเงินแบบแปลกๆ ➔ special)
const CHAOTIC_LANDMARK_STAMPS = new Set([
  'LM_ACT_SUE_TAKE',
  'LM_ACT_SUE_KICK',
  'LM_ACT_TAKEOVER',
  'LM_ACT_GIFT',
  'BR_30', // ยึดหุ้นสายฟ้าแลบ
  'BR_31', // พายุคลั่งถล่มริมหน้าต่าง
  'BR_34'  // สลับโฉนดแลนด์มาร์กมั่ว
]);

let hasPreloadedAlestia = false;

export function resolveAlestiaState(spinResult) {
  const outcome = spinResult?.outcome;
  if (!outcome) return 'special';

  const sid = String(outcome.stampId || '');
  const type = outcome.outcomeType || 'ZERO';
  const walletDelta =
    typeof spinResult?.walletDelta === 'number'
      ? spinResult.walletDelta
      : Number(outcome.delta || 0);
  const bankDelta =
    typeof spinResult?.bankDelta === 'number'
      ? spinResult.bankDelta
      : Number(outcome.extraBankDelta || 0);
  const netDelta = walletDelta + bankDelta;

  // 1. อีเวนท์พิเศษแปลกแยก ➔ ภาพ special เสมอ
  if (ALWAYS_SPECIAL_STAMPS.has(sid) || outcome.seizeBank) {
    return 'special';
  }

  // 2. หมวดตรรกะวิบัติ 34 แบบ (AB_xx) และ แลนด์มาร์กสายป่วน
  const isAbsurd = sid.startsWith('AB_');
  const isChaoticLandmark = CHAOTIC_LANDMARK_STAMPS.has(sid) || sid.startsWith('LM_DIS_');
  if (isAbsurd || isChaoticLandmark) {
    if (netDelta > 0 || (netDelta === 0 && (type === 'MIRACLE' || type === 'JACKPOT'))) {
      return 'happy';
    }
    return 'special';
  }

  // 3. เหตุการณ์ทั่วไปที่ได้เงิน / เชิงบวก / ได้ถือหุ้น-อัปเกรดฟรี
  const isFreeLandmarkGain =
    sid.startsWith('LM_OWN_') || sid === 'LM_ACT_UPGRADE' || sid === 'LM_ACT_DIVIDEND';
  if (netDelta > 0 || isFreeLandmarkGain) {
    return 'happy';
  }

  // 4. เสียเงินปกติ / รายจ่ายทั่วไป / ออก 0 เกลือ ➔ เสียใจ (sad)
  return 'sad';
}

export default function AlestiaBackdrop({ visible = false, spinResult = null }) {
  const [failedUrls, setFailedUrls] = useState(() => new Set());

  // โหลดภาพทั้ง 3 ท่าเก็บไว้ในแคชล่วงหน้า 1 ครั้ง เพื่อให้พลิกการ์ดช่องสุดท้ายแล้วขึ้นทันทีไม่กระพริบ
  useEffect(() => {
    if (hasPreloadedAlestia || typeof window === 'undefined') return;
    hasPreloadedAlestia = true;
    Object.values(ALESTIA_MAP).forEach((url) => {
      const img = new window.Image();
      img.src = url;
    });
  }, []);

  if (!visible || !spinResult?.outcome) return null;

  const stateKey = resolveAlestiaState(spinResult);
  const preferredSrc = ALESTIA_MAP[stateKey] || ALESTIA_MAP.special;
  const fallbackList = [ALESTIA_MAP.special, ALESTIA_MAP.happy, ALESTIA_MAP.sad];
  const activeSrc = !failedUrls.has(preferredSrc)
    ? preferredSrc
    : fallbackList.find((src) => !failedUrls.has(src)) || null;

  if (!activeSrc) return null;

  return (
    <div className={`alestia-slot-bg state-${stateKey}`} aria-hidden="true">
      <motion.img
        key={`${stateKey}-${activeSrc}`}
        src={activeSrc}
        alt=""
        className="alestia-slot-img"
        decoding="async"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1.08 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        onError={() => {
          setFailedUrls((prev) => {
            if (prev.has(activeSrc)) return prev;
            const next = new Set(prev);
            next.add(activeSrc);
            return next;
          });
        }}
      />
    </div>
  );
}