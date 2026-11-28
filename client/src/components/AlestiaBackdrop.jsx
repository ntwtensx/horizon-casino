import React, { useEffect, useState } from 'react';
import '../styles/alestia-bg.css';

// ลำดับชื่อไฟล์ที่จะลองโหลดใน client/public/alestia/ (แนะนำ .webp ขนาด 512px เพื่อโหลดไวสุด)
const ALESTIA_CANDIDATES = {
  happy: [
    '/alestia/alestia-happy.webp',
    '/alestia/alestia-happy.png',
    '/alestia/alestia-happy.jpg',
    '/alestia/alestia-2.png',
    '/alestia/alestia-1.png'
  ],
  sad: [
    '/alestia/alestia-sad.webp',
    '/alestia/alestia-sad.png',
    '/alestia/alestia-sad.jpg',
    '/alestia/alestia-3.png',
    '/alestia/alestia-1.png'
  ],
  special: [
    '/alestia/alestia-special.webp',
    '/alestia/alestia-special.png',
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

// แคชระดับโมดูล: เก็บ URL ที่โหลดผ่านและอ็อบเจกต์ Image ที่ decode แล้วไม่ให้โดนเคลียร์ทิ้ง
const resolvedSrcCache = new Map();
const decodedImageCache = new Map();
let preloadAllPromise = null;

function loadAndDecodeImage(url) {
  if (decodedImageCache.has(url)) return Promise.resolve(url);
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.onload = () => {
      const finish = () => {
        decodedImageCache.set(url, img);
        resolve(url);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };
    img.onerror = () => reject(new Error(`Failed: ${url}`));
    img.src = url;
  });
}

async function resolveStateImage(stateKey) {
  if (resolvedSrcCache.has(stateKey)) return resolvedSrcCache.get(stateKey);
  const candidates = ALESTIA_CANDIDATES[stateKey] || ALESTIA_CANDIDATES.special;
  for (const url of candidates) {
    try {
      const okUrl = await loadAndDecodeImage(url);
      resolvedSrcCache.set(stateKey, okUrl);
      return okUrl;
    } catch {
      // ลองไฟล์สำรองตัวถัดไป
    }
  }
  resolvedSrcCache.set(stateKey, null);
  return null;
}

function preloadAllAlestia() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!preloadAllPromise) {
    preloadAllPromise = Promise.all(
      Object.keys(ALESTIA_CANDIDATES).map((key) => resolveStateImage(key))
    );
  }
  return preloadAllPromise;
}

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

  if (ALWAYS_SPECIAL_STAMPS.has(sid) || outcome.seizeBank) return 'special';

  const isAbsurd = sid.startsWith('AB_');
  const isChaoticLandmark = CHAOTIC_LANDMARK_STAMPS.has(sid) || sid.startsWith('LM_DIS_');
  if (isAbsurd || isChaoticLandmark) {
    if (netDelta > 0 || (netDelta === 0 && (type === 'MIRACLE' || type === 'JACKPOT'))) {
      return 'happy';
    }
    return 'special';
  }

  const isFreeLandmarkGain =
    sid.startsWith('LM_OWN_') || sid === 'LM_ACT_UPGRADE' || sid === 'LM_ACT_DIVIDEND';
  if (netDelta > 0 || isFreeLandmarkGain) return 'happy';

  return 'sad';
}

export default function AlestiaBackdrop({ visible = false, spinResult = null }) {
  const stateKey = resolveAlestiaState(spinResult);
  const [activeSrc, setActiveSrc] = useState(() => resolvedSrcCache.get(stateKey) || null);
  const [imgReady, setImgReady] = useState(() => {
    const cached = resolvedSrcCache.get(stateKey);
    return Boolean(cached && decodedImageCache.has(cached));
  });

  // 1. สั่ง Preload + Decode ทั้ง 3 ภาพทันทีที่เข้าเว็บ
  useEffect(() => {
    let alive = true;
    preloadAllAlestia().then(() => {
      if (!alive) return;
      const url = resolvedSrcCache.get(stateKey) || null;
      setActiveSrc(url);
      if (url && decodedImageCache.has(url)) setImgReady(true);
    });
    return () => {
      alive = false;
    };
  }, [stateKey]);

  // 2. อัปเดต URL ทันทีเมื่อเปลี่ยนผลลัพธ์ของรอบใหม่
  useEffect(() => {
    const cached = resolvedSrcCache.get(stateKey) || null;
    setActiveSrc(cached);
    setImgReady(Boolean(cached && decodedImageCache.has(cached)));
  }, [stateKey]);

  // เมานต์รอไว้ที่หลังการ์ดทันทีที่มีผลลัพธ์ (ไม่สปอยล์เพราะด้านหลังถูกซ่อนด้วย backface-visibility)
  if (!spinResult?.outcome || !activeSrc) return null;

  const isShown = Boolean(visible && imgReady);

  return (
    <div
      className={`alestia-slot-bg state-${stateKey} ${isShown ? 'is-shown' : ''}`}
      aria-hidden="true"
    >
      <img
        src={activeSrc}
        alt=""
        className="alestia-slot-img"
        decoding="async"
        fetchPriority="high"
        onLoad={(e) => {
          const el = e.currentTarget;
          if (typeof el.decode === 'function') {
            el.decode().then(() => setImgReady(true)).catch(() => setImgReady(true));
          } else {
            setImgReady(true);
          }
        }}
      />
    </div>
  );
}