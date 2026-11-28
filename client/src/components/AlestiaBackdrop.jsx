import React, { useEffect, useState } from 'react';
import '../styles/alestia-bg.css';

// ลำดับชื่อไฟล์ที่จะลองโหลดใน client/public/alestia/ (รองรับทั้งชื่ออารมณ์, นามสกุล และชื่อ 1/2/3 เดิม)
const ALESTIA_CANDIDATES = {
  happy: [
    '/alestia/alestia-happy.png',
    '/alestia/alestia-happy.webp',
    '/alestia/alestia-happy.jpg',
    '/alestia/alestia-2.png',
    '/alestia/alestia-1.png'
  ],
  sad: [
    '/alestia/alestia-sad.png',
    '/alestia/alestia-sad.webp',
    '/alestia/alestia-sad.jpg',
    '/alestia/alestia-3.png',
    '/alestia/alestia-1.png'
  ],
  special: [
    '/alestia/alestia-special.png',
    '/alestia/alestia-special.webp',
    '/alestia/alestia-special.jpg',
    '/alestia/alestia-1.png'
  ]
};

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
  'BR_13',
  'BR_16',
  'BR_19',
  'BR_23',
  'BR_29',
  'BR_36',
  'BR_37',
  'BR_38',
  'BR_39',
  'BR_40',
  'BR_42'
]);

const CHAOTIC_LANDMARK_STAMPS = new Set([
  'LM_ACT_SUE_TAKE',
  'LM_ACT_SUE_KICK',
  'LM_ACT_TAKEOVER',
  'LM_ACT_GIFT',
  'BR_30',
  'BR_31',
  'BR_34'
]);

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

  // 1. อีเวนท์พิเศษแปลกแยก ➔ special เสมอ
  if (ALWAYS_SPECIAL_STAMPS.has(sid) || outcome.seizeBank) {
    return 'special';
  }

  // 2. หมวดตรรกะวิบัติ 34 แบบ และ แลนด์มาร์กสายป่วน
  const isAbsurd = sid.startsWith('AB_');
  const isChaoticLandmark = CHAOTIC_LANDMARK_STAMPS.has(sid) || sid.startsWith('LM_DIS_');
  if (isAbsurd || isChaoticLandmark) {
    if (netDelta > 0 || (netDelta === 0 && (type === 'MIRACLE' || type === 'JACKPOT'))) {
      return 'happy';
    }
    return 'special';
  }

  // 3. เหตุการณ์ทั่วไปที่ได้เงิน / ได้ถือหุ้น-อัปเกรดฟรี
  const isFreeLandmarkGain =
    sid.startsWith('LM_OWN_') || sid === 'LM_ACT_UPGRADE' || sid === 'LM_ACT_DIVIDEND';
  if (netDelta > 0 || isFreeLandmarkGain) {
    return 'happy';
  }

  // 4. เสียเงินปกติ / รายจ่ายทั่วไป / ออก 0 เกลือ
  return 'sad';
}

export default function AlestiaBackdrop({ visible = false, spinResult = null }) {
  const [failedUrls, setFailedUrls] = useState(() => new Set());

  const stateKey = resolveAlestiaState(spinResult);
  const candidates = ALESTIA_CANDIDATES[stateKey] || ALESTIA_CANDIDATES.special;
  const activeSrc = candidates.find((src) => !failedUrls.has(src)) || null;

  useEffect(() => {
    if (visible && !activeSrc) {
      console.warn(
        '[AlestiaBackdrop] ไม่พบไฟล์ภาพใน client/public/alestia/ กรุณาเช็กชื่อไฟล์:',
        candidates
      );
    }
  }, [visible, activeSrc, candidates]);

  if (!visible || !spinResult?.outcome || !activeSrc) return null;

  return (
    <div className={`alestia-slot-bg state-${stateKey}`} aria-hidden="true">
      <img
        src={activeSrc}
        alt=""
        className="alestia-slot-img"
        decoding="async"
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