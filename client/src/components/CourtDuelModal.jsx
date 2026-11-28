import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import NumberFlow from '@number-flow/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Scale,
  Gavel,
  CheckCircle2,
  Clock,
  Flame,
  Trophy,
  Skull,
  Handshake,
  Bot,
  Zap,
  Hand
} from 'lucide-react';
import '../styles/court-duel.css';
import { courtApi } from '../utils/courtApi';
import { fireOutcomeEffect } from '../utils/celebrationEffects';
import { ICON_BASE } from './MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

const PLAINTIFF_PARTICLES = ['#fff0f5', '#ffd1e0', '#ffb3c9', '#ffe2b8', '#ffffff'];
const DEFENDANT_PARTICLES = ['#f0f8ff', '#cce5ff', '#a8d1ff', '#d6f5f0', '#ffffff'];
const CLASH_SPARK_COLORS = ['#ffffff', '#fff0b3', '#ffc2d6', '#b8dbff', '#ffd9a8'];

// ✨ แคนวาสอนูภาคสีพาสเทลวิ่งเร็วๆ รัวๆ + ประกายระเบิดจุดปะทะ (60fps)
function CourtClashCanvas({ barPct, isSuddenDeath, impactQueueRef }) {
  const canvasRef = useRef(null);
  const barPctRef = useRef(barPct);
  const suddenRef = useRef(isSuddenDeath);

  useEffect(() => {
    barPctRef.current = barPct;
  }, [barPct]);

  useEffect(() => {
    suddenRef.current = isSuddenDeath;
  }, [isSuddenDeath]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 1;
    let height = 1;
    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(canvas);

    const streaks = [];
    const sparks = [];

    const spawnStreak = (side) => {
      const isLeft = side === 'left';
      const speedBoost = suddenRef.current ? 1.45 : 1;
      const palette = isLeft ? PLAINTIFF_PARTICLES : DEFENDANT_PARTICLES;
      const speed = (6.5 + Math.random() * 8.5) * speedBoost;
      streaks.push({
        side,
        x: isLeft ? -16 - Math.random() * 30 : width + 16 + Math.random() * 30,
        y: 5 + Math.random() * (height - 10),
        vx: isLeft ? speed : -speed,
        len: 14 + Math.random() * 24,
        thickness: 1.8 + Math.random() * 2.4,
        alpha: 0.55 + Math.random() * 0.42,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    };

    const spawnBurst = (cx, count = 10, dirBias = 0) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.random() - 0.5) * Math.PI * 2;
        const spd = 2.4 + Math.random() * 6.4;
        sparks.push({
          x: cx + (Math.random() - 0.5) * 6,
          y: height * (0.2 + Math.random() * 0.6),
          vx: Math.cos(angle) * spd + dirBias * 2.2,
          vy: Math.sin(angle) * spd,
          r: 2 + Math.random() * 3.2,
          life: 1,
          decay: 0.055 + Math.random() * 0.05,
          color: CLASH_SPARK_COLORS[Math.floor(Math.random() * CLASH_SPARK_COLORS.length)]
        });
      }
    };

    // ปูอนูภาคเริ่มต้นทันทีที่เข้าฉากสู้
    for (let i = 0; i < 14; i += 1) {
      spawnStreak(i % 2 === 0 ? 'left' : 'right');
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const clashX = (Math.max(0, Math.min(100, barPctRef.current)) / 100) * width;
      const isSudden = suddenRef.current;

      // ยิงอนูภาคสีจากทั้ง 2 ฝั่งเข้ามาเรื่อยๆ แบบรัวๆ
      const spawnPerFrame = isSudden ? 3 : 2;
      for (let i = 0; i < spawnPerFrame; i += 1) {
        if (streaks.length < 75) {
          spawnStreak(Math.random() < 0.5 ? 'left' : 'right');
        }
      }

      // เช็กคิวแรงกระแทกจากการคลิกของทั้ง 2 ฝ่าย
      if (impactQueueRef.current && impactQueueRef.current.length > 0) {
        while (impactQueueRef.current.length > 0) {
          const hit = impactQueueRef.current.shift();
          spawnBurst(clashX, isSudden ? 16 : 11, hit?.dir || 0);
        }
      }

      // วาดเส้นแสงอนูภาคที่วิ่งพุ่งเข้าจุดปะทะ
      for (let i = streaks.length - 1; i >= 0; i -= 1) {
        const p = streaks[i];
        p.x += p.vx;

        const hitClash =
          (p.side === 'left' && p.x >= clashX - 4) ||
          (p.side === 'right' && p.x <= clashX + 4);

        if (hitClash) {
          if (sparks.length < 70 && Math.random() < 0.45) {
            spawnBurst(clashX, 2, p.side === 'left' ? 0.6 : -0.6);
          }
          streaks.splice(i, 1);
          continue;
        }

        if (p.x < -60 || p.x > width + 60) {
          streaks.splice(i, 1);
          continue;
        }

        const tailX = p.side === 'left' ? p.x - p.len : p.x + p.len;
        const grad = ctx.createLinearGradient(p.x, p.y, tailX, p.y);
        grad.addColorStop(0, p.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.strokeStyle = grad;
        ctx.lineWidth = p.thickness;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tailX, p.y);
        ctx.stroke();

        // หัวอนูภาคเรืองแสง
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.thickness * 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // วาดสะเก็ดกระแทกแตกกระจายตรงรอยต่อ
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.life -= s.decay;

        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [impactQueueRef]);

  return <canvas ref={canvasRef} className="court-clash-canvas" aria-hidden="true" />;
}

export default function CourtDuelModal({
  match,
  activePlayerId,
  verifiedPin,
  onMatchSync,
  onCloseFinished
}) {
  const [readySubmitting, setReadySubmitting] = useState(false);
  const [displayRemainingMs, setDisplayRemainingMs] = useState(0);
  const [sparks, setSparks] = useState([]);
  const [clashImpact, setClashImpact] = useState({ seq: 0, dir: 0 });

  const pendingTapsRef = useRef(0);
  const lastSyncLocalMsRef = useRef(Date.now());
  const baseRemainingRef = useRef(0);
  const celebratedMatchIdRef = useRef('');
  const impactQueueRef = useRef([]);
  const prevBarRef = useRef(50);

  const isOpen = Boolean(match && match.matchId);
  const status = match?.status || 'READY_WAIT';
  const isPlaintiff = Boolean(match && match.plaintiff?.userId === activePlayerId);
  const isDefendant = Boolean(match && match.defendant?.userId === activePlayerId);
  const mySide = isPlaintiff ? match?.plaintiff : isDefendant ? match?.defendant : null;
  const isLockedOpen = isOpen && status !== 'FINISHED';

  const triggerClashImpact = useCallback((dir = 0) => {
    impactQueueRef.current.push({ dir });
    if (impactQueueRef.current.length > 10) {
      impactQueueRef.current.splice(0, impactQueueRef.current.length - 10);
    }
    setClashImpact((prev) => ({ seq: prev.seq + 1, dir }));
  }, []);

  // ซิงก์ตัวนับเวลาลื่นๆ ระหว่างรอแพ็กเก็ตจากเซิร์ฟเวอร์
  useEffect(() => {
    if (!match) return;
    baseRemainingRef.current = Math.max(0, Number(match.remainingMs || 0));
    lastSyncLocalMsRef.current = Date.now();
    setDisplayRemainingMs(baseRemainingRef.current);
  }, [match?.matchId, match?.status, match?.remainingMs, match?.serverNowMs]);

  // ตรวจจับแรงดันจากเซิร์ฟเวอร์ (เช่น ฝั่งตรงข้ามหรือบอสกดสวนมา) เพื่อเล่นเอฟเฟคกระแทก
  useEffect(() => {
    if (!match || status !== 'FIGHTING') return;
    const nextBar = Number(match.bar ?? 50);
    const diff = nextBar - prevBarRef.current;
    if (Math.abs(diff) >= 1.5) {
      triggerClashImpact(diff > 0 ? 1 : -1);
    }
    prevBarRef.current = nextBar;
  }, [match?.bar, status, triggerClashImpact]);

  useEffect(() => {
    if (!isOpen || status === 'FINISHED') return undefined;
    const id = setInterval(() => {
      const elapsed = Date.now() - lastSyncLocalMsRef.current;
      setDisplayRemainingMs(Math.max(0, baseRemainingRef.current - elapsed));
    }, 50);
    return () => clearInterval(id);
  }, [isOpen, status]);

  // ล็อกปุ่ม Escape ระหว่างพิจารณาคดี
  useEffect(() => {
    if (!isLockedOpen) return undefined;
    const blockEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEsc, true);
    return () => window.removeEventListener('keydown', blockEsc, true);
  }, [isLockedOpen]);

  // ล้างคิวคลิกเมื่อเปลี่ยนห้องหรือจบเกม
  useEffect(() => {
    if (status !== 'FIGHTING') {
      pendingTapsRef.current = 0;
      prevBarRef.current = 50;
    }
  }, [status, match?.matchId]);

  // จุดพลุเฉลิมฉลองตอนจบคดี
  useEffect(() => {
    if (!match || status !== 'FINISHED' || !match.verdict) return;
    if (celebratedMatchIdRef.current === match.matchId) return;
    celebratedMatchIdRef.current = match.matchId;

    const myWon = Boolean(match.verdict.winnerId && match.verdict.winnerId === activePlayerId);
    const isDraw = match.verdict.winnerRole === 'DRAW';
    if (myWon) {
      fireOutcomeEffect('JACKPOT', true, '⚖️');
    } else if (!isDraw) {
      fireOutcomeEffect('DIVIDER', false, '🔨');
    }
  }, [match, status, activePlayerId]);

  // ส่งคลิกรัวแบบ Batch ทุก 100ms
  useEffect(() => {
    if (!match?.matchId || status !== 'FIGHTING' || !activePlayerId) return undefined;
    const matchId = match.matchId;
    const id = setInterval(async () => {
      if (pendingTapsRef.current <= 0) return;
      const batch = Math.min(8, pendingTapsRef.current);
      pendingTapsRef.current -= batch;
      const res = await courtApi.tap({
        userId: activePlayerId,
        matchId,
        taps: batch
      });
      if (res?.ok && res.match) {
        onMatchSync?.(res.match);
      }
    }, 100);
    return () => clearInterval(id);
  }, [match?.matchId, status, activePlayerId, onMatchSync]);

  const spawnSpark = useCallback((xPct, yPct) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setSparks((prev) => [...prev.slice(-6), { id, x: xPct, y: yPct }]);
    setTimeout(() => {
      setSparks((prev) => prev.filter((s) => s.id !== id));
    }, 430);
  }, []);

  const registerTap = useCallback(
    (xPct = 50, yPct = 50) => {
      if (status !== 'FIGHTING') return;
      pendingTapsRef.current = Math.min(16, pendingTapsRef.current + 1);
      spawnSpark(xPct, yPct);
      triggerClashImpact(isPlaintiff ? 1 : -1);
    },
    [status, spawnSpark, triggerClashImpact, isPlaintiff]
  );

  // รองรับกด Spacebar รัวๆ บนคอม (บล็อกการกดแช่ e.repeat)
  useEffect(() => {
    if (status !== 'FIGHTING') return undefined;
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        registerTap(28 + Math.random() * 44, 30 + Math.random() * 40);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, registerTap]);

  const handleReadyClick = async () => {
    if (!match?.matchId || !activePlayerId || readySubmitting || mySide?.ready) return;
    setReadySubmitting(true);
    const res = await courtApi.ready({
      userId: activePlayerId,
      pin: verifiedPin,
      matchId: match.matchId
    });
    setReadySubmitting(false);
    if (res?.ok && res.match) {
      onMatchSync?.(res.match);
    }
  };

  if (typeof document === 'undefined' || !isOpen) return null;

  const p = match.plaintiff;
  const d = match.defendant;
  const pName = p.nickname?.trim() || p.displayName;
  const dName = d.nickname?.trim() || d.displayName;
  const barPct = Math.max(0, Math.min(100, Number(match.bar ?? 50)));
  const defPct = Number((100 - barPct).toFixed(0));
  const plPct = Number(barPct.toFixed(0));
  const secondsLeft = Math.ceil(displayRemainingMs / 1000);
  const countdownNum = Math.max(1, Math.min(3, Math.ceil(displayRemainingMs / 1000)));
  const isSuddenDeath = Boolean(match.suddenDeath) || (status === 'FIGHTING' && displayRemainingMs <= 5000);

  const verdict = match.verdict;
  const didIWin = Boolean(verdict?.winnerId && verdict.winnerId === activePlayerId);
  const isDraw = verdict?.winnerRole === 'DRAW';

  let verdictTitle = 'คดีสิ้นสุดลงด้วยผลเสมอ!';
  let verdictSub = 'ทั้งสองฝ่ายครองพื้นที่เท่ากันเป๊ะ ศาลสั่งยกฟ้องไม่มีการโอนเงินค่ะ';
  if (verdict) {
    if (verdict.reasonCode === 'PLAINTIFF_AFK') {
      verdictTitle = 'ศาลสั่งจำหน่ายคดี (ยกฟ้อง)';
      verdictSub = 'โจทก์ไม่กดยืนยันความพร้อมภายในเวลาที่กำหนด จึงริบการ์ดหมายศาลและยกฟ้องค่ะ';
    } else if (verdict.reasonCode === 'DEFENDANT_AFK') {
      verdictTitle = didIWin ? 'ชนะคดี! จำเลยขาดนัดพิจารณา' : 'แพ้คดี! คุณขาดนัดไม่กดพร้อม';
      verdictSub = `${dName} ไม่กดพร้อมภายใน 25 วินาที ศาลสั่งปรับค่าขาดนัดโอนให้ ${pName} ทันที`;
    } else if (!isDraw) {
      verdictTitle = didIWin ? '🏆 ชนะคดีในชั้นศาล!' : '🔨 แพ้คดีในชั้นศาล!';
      verdictSub =
        verdict.reasonCode === 'KO'
          ? `${verdict.winnerName} ดันสีทะลุเขตชนะน็อก! (รวม ${verdict.totalClicks} คลิก • ตัวคูณ ×${verdict.multiplier})`
          : `หมดเวลา! ${verdict.winnerName} ครองพื้นที่มากกว่า (รวม ${verdict.totalClicks} คลิก • ตัวคูณ ×${verdict.multiplier})`;
    }
  }

  // เลือกแบนเนอร์เดียวใส่ในช่องจองความสูงคงที่ (ไม่ให้หน้าต่างกระตุกขึ้นลง)
  let bannerKey = 'idle';
  let bannerType = 'idle-tip';
  let bannerText =
    status === 'FIGHTING'
      ? isPlaintiff
        ? '⚡ รัวคลิกดันสีชมพูไปทางขวาให้ทะลุ 100%!'
        : '⚡ รัวคลิกดันสีฟ้าไปทางซ้ายให้ทะลุ 100%!'
      : status === 'READY_WAIT'
        ? '⚖️ กดปุ่มพร้อมทั้งสองฝั่งเพื่อเริ่มนับถอยหลัง 3 - 2 - 1'
        : status === 'COUNTDOWN'
          ? '🔥 เตรียมนิ้วให้พร้อม ใกล้เปิดศาลแล้ว!'
          : '📜 ปิดการพิจารณาคดีเรียบร้อยแล้ว';

  if (status === 'FIGHTING' && isSuddenDeath) {
    bannerKey = 'sudden';
    bannerType = 'sudden';
    bannerText = 'SUDDEN DEATH! 5 วินาทีสุดท้าย — แรงดันต่อคลิก ×2 เท่า!!';
  } else if (match.botSkillBanner && status !== 'FINISHED') {
    bannerKey = `boss-${match.botSkillBanner}`;
    bannerType = 'boss-taunt';
    bannerText = match.botSkillBanner;
  }

  const impactKickX = clashImpact.dir !== 0 ? clashImpact.dir * 4.5 : 0;

  return createPortal(
    <div className="court-duel-overlay" role="dialog" aria-modal="true" aria-label="การดวลชั้นศาลคาเฟ่">
      <motion.div
        className={`court-duel-modal ${isSuddenDeath ? 'is-sudden-death' : ''}`}
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      >
        {/* แถบหัวหน้าต่างศาล */}
        <div className="court-duel-header">
          <span className="court-duel-badge">
            <Scale {...ICON_BASE} size={14} />
            <span>ศาลคาเฟ่ Horizon • คดีแย่งเงินสด</span>
          </span>
          <span className="court-lock-note">
            {isLockedOpen ? '🔒 ล็อกหน้าต่างจนกว่าจะตัดสิน' : '✅ ปิดคดีเรียบร้อย'}
          </span>
        </div>

        {/* ป้ายค่าเสียหายที่ทวีคูณขึ้นทุกคลิก */}
        <div className="court-stake-panel">
          <div className="court-stake-left">
            <span className="court-stake-label">
              ⚖️ มูลค่าความเสียหายเดิมพัน (เพดาน {Number(match.damageCap || 3500).toLocaleString()})
            </span>
            <div className="court-stake-amount">
              <NumberFlow value={Number(match.currentDamage || 150)} />
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f7e1b2' }}>เหรียญ</span>
            </div>
          </div>

          <div className="court-stake-right">
            <span className="court-mult-pill">ทวีคูณ ×{Number(match.multiplier || 1).toFixed(2)}</span>
            <span className="court-clicks-meta">
              คลิกรวม {Number(match.totalClicks || 0).toLocaleString()} ครั้ง
            </span>
          </div>
        </div>

        {/* การ์ดคู่กรณี โจทก์ (ชมพูพาสเทล) vs จำเลย (ฟ้าพาสเทล) */}
        <div className="court-versus-row">
          <div className={`court-fighter-card side-plaintiff ${isPlaintiff ? 'is-me' : ''}`}>
            <img
              className="court-fighter-avatar"
              src={p.avatar || DEFAULT_AVATAR}
              alt={pName}
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR;
              }}
            />
            <div className="court-fighter-meta">
              <span className="court-fighter-role">โจทก์ (ชมพู){isPlaintiff ? ' • คุณ' : ''}</span>
              <span className="court-fighter-name">{pName}</span>
              <span className="court-fighter-stat">
                {status === 'READY_WAIT' ? (p.ready ? '✅ พร้อมแล้ว' : '⏳ รอกดพร้อม') : `${p.clicks} คลิก`}
              </span>
            </div>
          </div>

          <div className="court-vs-center">
            <span>VS</span>
            {status !== 'FINISHED' && (
              <span className={`court-timer-pill ${isSuddenDeath || secondsLeft <= 5 ? 'urgent' : ''}`}>
                <Clock {...ICON_BASE} size={11} />
                <span>{secondsLeft}s</span>
              </span>
            )}
          </div>

          <div className={`court-fighter-card side-defendant ${isDefendant ? 'is-me' : ''}`}>
            <img
              className="court-fighter-avatar"
              src={d.avatar || DEFAULT_AVATAR}
              alt={dName}
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR;
              }}
            />
            <div className="court-fighter-meta">
              <span className="court-fighter-role">
                {d.isBot ? '🤖 บอสจำเลย (ฟ้า)' : `จำเลย (ฟ้า)${isDefendant ? ' • คุณ' : ''}`}
              </span>
              <span className="court-fighter-name">{dName}</span>
              <span className="court-fighter-stat">
                {status === 'READY_WAIT' ? (d.ready ? '✅ พร้อมแล้ว' : '⏳ รอกดพร้อม') : `${d.clicks} คลิก`}
              </span>
            </div>
          </div>
        </div>

        {/* ช่องแบนเนอร์ความสูงคงที่ (ไม่ขยับเลย์เอาต์หน้าต่างตอนเปลี่ยนข้อความ) */}
        <div className="court-alert-slot">
          <AnimatePresence mode="wait">
            <motion.div
              key={bannerKey}
              className={`court-alert-banner ${bannerType}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.16 }}
            >
              {bannerType === 'sudden' && <Flame {...ICON_BASE} size={14} style={{ flexShrink: 0 }} />}
              {bannerType === 'boss-taunt' && <Bot {...ICON_BASE} size={14} style={{ flexShrink: 0 }} />}
              <span>{bannerText}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* เวทีหลักความสูงคงที่ */}
        <div className="court-stage-slot">
          {/* 1. ขั้นรอกดพร้อม */}
          {status === 'READY_WAIT' && (
            <div className="court-ready-box">
              <div className="court-ready-title">
                {isPlaintiff
                  ? `ยื่นหมายศาลถึง ${dName} สำเร็จ! กดพร้อมเพื่อเริ่มไต่สวน`
                  : `🚨 คุณถูก ${pName} ยื่นหมายศาลสั่งฟ้อง! กดพร้อมเพื่อสู้คดี`}
              </div>
              <div className="court-ready-desc">
                เมื่อทั้งสองฝั่งกดพร้อม ระบบจะนับ 3-2-1 แล้วรัวคลิกดันสีอีกฝั่งให้พ้นเขต
                ทุกการคลิกจะทวีคูณค่าเสียหาย (หากจำเลยไม่กดพร้อมใน {secondsLeft} วิ จะโดนปรับขาดนัด 250 เหรียญ)
              </div>

              <div className="court-ready-pills">
                <span className={`court-ready-pill ${p.ready ? 'is-ready' : ''}`}>
                  <CheckCircle2 {...ICON_BASE} size={13} /> โจทก์: {p.ready ? 'พร้อมแล้ว' : 'รอ...'}
                </span>
                <span className={`court-ready-pill ${d.ready ? 'is-ready' : ''}`}>
                  <CheckCircle2 {...ICON_BASE} size={13} /> จำเลย: {d.ready ? 'พร้อมแล้ว' : 'รอ...'}
                </span>
              </div>

              <button
                type="button"
                className="court-big-ready-btn"
                disabled={Boolean(mySide?.ready) || readySubmitting}
                onClick={handleReadyClick}
              >
                <Gavel {...ICON_BASE} size={18} />
                <span>
                  {mySide?.ready
                    ? 'พร้อมแล้ว! รออีกฝั่งกดพร้อม...'
                    : readySubmitting
                      ? 'กำลังยืนยัน...'
                      : 'พร้อมขึ้นศาล!'}
                </span>
              </button>
            </div>
          )}

          {/* 2. ขั้นนับถอยหลัง 3 - 2 - 1 */}
          {status === 'COUNTDOWN' && (
            <div className="court-countdown-stage">
              <motion.div
                key={countdownNum}
                className="court-countdown-num"
                initial={{ scale: 1.55, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              >
                {countdownNum}
              </motion.div>
              <div className="court-countdown-sub">
                เตรียมนิ้วให้พร้อม!! คุณคือฝั่ง{isPlaintiff ? 'ชมพู (ดันไปทางขวา →)' : 'ฟ้า (ดันไปทางซ้าย ←)'}
              </div>
            </div>
          )}

          {/* 3. ขั้นรัวคลิกดันสี + อนูภาคสีวิ่งเร็วๆ + เอฟเฟคกระแทก */}
          {status === 'FIGHTING' && (
            <div className="court-arena-wrap">
              <div className="court-tug-track-shell">
                <motion.div
                  key={`track-hit-${clashImpact.seq}`}
                  className="court-tug-track"
                  initial={clashImpact.seq > 0 ? { x: impactKickX, scaleY: 1.03 } : false}
                  animate={{ x: 0, scaleY: 1 }}
                  transition={{ type: 'spring', stiffness: 720, damping: 24, mass: 0.45 }}
                >
                  <motion.div
                    className="court-tug-plaintiff-fill"
                    animate={{ width: `${barPct}%` }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />

                  {/* อนูภาคสีพาสเทลพุ่งเข้าหากันรัวๆ 60fps */}
                  <CourtClashCanvas
                    barPct={barPct}
                    isSuddenDeath={isSuddenDeath}
                    impactQueueRef={impactQueueRef}
                  />

                  <div className="court-tug-mid-mark" />

                  {/* เส้นแสงรอยต่อปะทะ */}
                  <div className="court-clash-seam" style={{ left: `${barPct}%` }} />

                  {/* วงแหวนและแสงวาบกระแทกทุกคลิก */}
                  {clashImpact.seq > 0 && (
                    <>
                      <span
                        key={`ring-${clashImpact.seq}`}
                        className="court-clash-shockwave"
                        style={{ left: `${barPct}%` }}
                      />
                      <span
                        key={`flash-${clashImpact.seq}`}
                        className="court-clash-flash"
                        style={{ left: `${barPct}%` }}
                      />
                    </>
                  )}

                  {/* ตราชั่งตรงจุดปะทะ (เด้งกระแทกเบาๆ) */}
                  <motion.div
                    key={`pin-${clashImpact.seq}`}
                    className="court-tug-clash-pin"
                    style={{ left: `${barPct}%` }}
                    initial={clashImpact.seq > 0 ? { scale: 1.28, rotate: clashImpact.dir * 12 } : false}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 620, damping: 20 }}
                  >
                    ⚖️
                  </motion.div>

                  <div className="court-tug-pct-labels">
                    <span>{plPct}%</span>
                    <span>{defPct}%</span>
                  </div>
                </motion.div>
              </div>

              {/* พื้นที่สแปมคลิก: กรอบนอกตรึงนิ่งสนิทไม่ขยับหนีนิ้ว */}
              <button
                type="button"
                className={`court-spam-pad ${isPlaintiff ? 'for-plaintiff' : 'for-defendant'}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const xPct = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
                  const yPct = Math.max(12, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
                  registerTap(xPct, yPct);
                }}
              >
                <div className="court-pad-speedlines" aria-hidden="true" />

                <div className="court-spam-inner">
                  <span
                    className="court-spam-headline"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}
                  >
                    <Hand {...ICON_BASE} size={22} />
                    <span>รัวแตะตรงนี้! ดันให้พ้นเขต!</span>
                  </span>
                  <span className="court-spam-hint">
                    <Zap {...ICON_BASE} size={12} style={{ verticalAlign: -2 }} /> แตะรัวๆ หรือเคาะ Spacebar (ทุกคลิกทวีคูณค่าเสียหาย!)
                  </span>
                </div>

                {sparks.map((s) => (
                  <React.Fragment key={s.id}>
                    <span className="court-tap-ripple" style={{ left: `${s.x}%`, top: `${s.y}%` }} />
                    <span className="court-tap-spark" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
                      +1 ⚖️
                    </span>
                  </React.Fragment>
                ))}
              </button>
            </div>
          )}

          {/* 4. ขั้นสรุปคำพิพากษา */}
          {status === 'FINISHED' && verdict && (
            <motion.div
              className={`court-verdict-box ${isDraw ? 'is-draw' : didIWin ? 'is-win' : 'is-lose'}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            >
              <div style={{ display: 'inline-flex', color: isDraw ? '#866d64' : didIWin ? '#24804c' : '#c74663' }}>
                {isDraw ? (
                  <Handshake {...ICON_BASE} size={34} />
                ) : didIWin ? (
                  <Trophy {...ICON_BASE} size={34} />
                ) : (
                  <Skull {...ICON_BASE} size={34} />
                )}
              </div>

              <div className="court-verdict-title">{verdictTitle}</div>

              {verdict.amount > 0 && (
                <div className="court-verdict-money">
                  {didIWin
                    ? `+${Number(verdict.amount).toLocaleString()} เหรียญ`
                    : `-${Number(verdict.amount).toLocaleString()} เหรียญ`}
                </div>
              )}

              <div className="court-verdict-sub">{verdictSub}</div>

              <button type="button" className="court-return-btn" onClick={onCloseFinished}>
                กลับไปหน้าตู้สล็อตเดิม
              </button>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body
  );
}