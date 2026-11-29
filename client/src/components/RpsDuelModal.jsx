import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import NumberFlow from '@number-flow/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Swords,
  Clock,
  Flame,
  Trophy,
  Skull,
  Sparkles,
  Zap
} from 'lucide-react';
import '../styles/court-duel.css';
import '../styles/rps-duel.css';
import { rpsApi } from '../utils/rpsApi';
import { fireOutcomeEffect } from '../utils/celebrationEffects';
import { ICON_BASE } from './MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

const CHOICES = [
  { id: 'ROCK', key: '1', emoji: '✊', label: 'ค้อน', beats: 'ชนะกรรไกร' },
  { id: 'SCISSORS', key: '2', emoji: '✌️', label: 'กรรไกร', beats: 'ชนะกระดาษ' },
  { id: 'PAPER', key: '3', emoji: '✋', label: 'กระดาษ', beats: 'ชนะค้อน' }
];

const CHOICE_MAP = {
  ROCK: { emoji: '✊', label: 'ค้อน' },
  SCISSORS: { emoji: '✌️', label: 'กรรไกร' },
  PAPER: { emoji: '✋', label: 'กระดาษ' }
};

// ⚡ วาดเส้นสายฟ้าหักมุมแบบธรรมชาติ (Midpoint Displacement)
function drawLightningBolt(ctx, x1, y1, x2, y2, displace, color, lineWidth, alpha = 1) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const segments = Math.max(4, Math.min(18, Math.floor(dist / 18)));
  const nx = -dy / dist;
  const ny = dx / dist;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowBlur = 12;
  ctx.shadowColor = color;

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segments; i += 1) {
    const t = i / segments;
    const falloff = Math.sin(t * Math.PI);
    const offset = (Math.random() - 0.5) * 2 * displace * falloff;
    ctx.lineTo(x1 + dx * t + nx * offset, y1 + dy * t + ny * offset);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

// ⚡ วาดลำแสงสายฟ้า (Aura + Plasma + White Core + Electric Arcs)
function drawEnergyBeam(ctx, x1, y1, x2, y2, thickness, glowColor, midColor) {
  if (Math.abs(x2 - x1) < 2) return;
  ctx.save();
  ctx.lineCap = 'round';

  // ชั้นนอกเรืองแสง
  ctx.strokeStyle = glowColor;
  ctx.globalAlpha = 0.36;
  ctx.lineWidth = thickness * 2.5;
  ctx.shadowBlur = 22;
  ctx.shadowColor = glowColor;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // ชั้นกลางสีพาสเทลสด
  ctx.strokeStyle = midColor;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = thickness * 1.25;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // แกนกลางสีขาวจ้า
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.98;
  ctx.lineWidth = Math.max(2.5, thickness * 0.48);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();

  // สายฟ้าแตกแขนงวิ่งพันรอบลำแสง
  drawLightningBolt(ctx, x1, y1, x2, y2, thickness * 1.15, '#ffffff', 1.8, 0.92);
  drawLightningBolt(ctx, x1, y1, x2, y2, thickness * 1.65, glowColor, 2.2, 0.78);
}

// ⚡ แคนวาสการดวลสายฟ้า 60 FPS (ชาร์จพลัง 2 ฝั่ง + ยิงลำแสงปะทะ + ระเบิดแสง)
function RpsLightningCanvas({
  status,
  leftCharged,
  rightCharged,
  lastRoundOutcome,
  revealStartedAtMs,
  ties
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    status,
    leftCharged,
    rightCharged,
    lastRoundOutcome,
    revealStartedAtMs,
    ties
  });

  useEffect(() => {
    stateRef.current = {
      status,
      leftCharged,
      rightCharged,
      lastRoundOutcome,
      revealStartedAtMs,
      ties
    };
  }, [status, leftCharged, rightCharged, lastRoundOutcome, revealStartedAtMs, ties]);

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

    const sparks = [];
    const shockwaves = [];
    let explodedForRevealMs = 0;

    const spawnSparks = (cx, cy, count, palette, speedScale = 1) => {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const spd = (1.8 + Math.random() * 6.5) * speedScale;
        sparks.push({
          x: cx + (Math.random() - 0.5) * 8,
          y: cy + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          r: 1.8 + Math.random() * 3.1,
          life: 1,
          decay: 0.028 + Math.random() * 0.036,
          color: palette[Math.floor(Math.random() * palette.length)]
        });
      }
      if (sparks.length > 160) {
        sparks.splice(0, sparks.length - 160);
      }
    };

    const spawnShockwave = (cx, cy, maxR, color) => {
      shockwaves.push({ x: cx, y: cy, r: 8, maxR, color, life: 1 });
    };

    const PINK_PALETTE = ['#ffffff', '#ffe599', '#ffb0cc', '#ff7aa8'];
    const BLUE_PALETTE = ['#ffffff', '#d6f5ff', '#9ccdff', '#5da8ff'];
    const GOLD_PALETTE = ['#ffffff', '#fff0a6', '#ffc2d8', '#a8d6ff'];

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const st = stateRef.current;
      const cy = height * 0.5;
      const leftX = Math.min(62, width * 0.14);
      const rightX = width - leftX;
      const midX = width * 0.5;

      // 1. ประกายชาร์จสายฟ้ารอบแกนพลังหลังเลือกอาวุธ
      if (st.status === 'PICKING' || st.status === 'COUNTDOWN') {
        if (st.leftCharged) {
          for (let i = 0; i < 3; i += 1) {
            const ang1 = Math.random() * Math.PI * 2;
            const ang2 = ang1 + (Math.random() - 0.5) * 1.9;
            const r1 = 26 + Math.random() * 14;
            const r2 = 42 + Math.random() * 24;
            drawLightningBolt(
              ctx,
              leftX + Math.cos(ang1) * r1,
              cy + Math.sin(ang1) * r1,
              leftX + Math.cos(ang2) * r2,
              cy + Math.sin(ang2) * r2,
              9,
              i === 0 ? '#ffffff' : '#ff9ec2',
              i === 0 ? 1.8 : 2.3,
              0.92
            );
          }
          if (Math.random() < 0.65) {
            spawnSparks(leftX, cy, 2, PINK_PALETTE, 0.72);
          }
        }

        if (st.rightCharged) {
          for (let i = 0; i < 3; i += 1) {
            const ang1 = Math.random() * Math.PI * 2;
            const ang2 = ang1 + (Math.random() - 0.5) * 1.9;
            const r1 = 26 + Math.random() * 14;
            const r2 = 42 + Math.random() * 24;
            drawLightningBolt(
              ctx,
              rightX + Math.cos(ang1) * r1,
              cy + Math.sin(ang1) * r1,
              rightX + Math.cos(ang2) * r2,
              cy + Math.sin(ang2) * r2,
              9,
              i === 0 ? '#ffffff' : '#8ac6ff',
              i === 0 ? 1.8 : 2.3,
              0.92
            );
          }
          if (Math.random() < 0.65) {
            spawnSparks(rightX, cy, 2, BLUE_PALETTE, 0.72);
          }
        }

        // หากเสมอสะสม > 0 ให้มีประกายไฟฟ้าวิ่งเชื่อมตรงกลางเบาๆ
        if (st.ties > 0 && Math.random() < 0.25) {
          drawLightningBolt(ctx, leftX + 35, cy, rightX - 35, cy, 18, '#ffe694', 1.3, 0.35);
        }
      }

      // 2. ลำแสงสายฟ้าปะทะกันและระเบิดแสงในเฟส REVEALING
      if (st.status === 'REVEALING' && st.revealStartedAtMs > 0) {
        const elapsed = Math.max(0, Date.now() - st.revealStartedAtMs);
        const out = st.lastRoundOutcome || 'TIE';

        // Phase A (0 - 420ms): ยิงลำแสงจากทั้งสองฝั่งพุ่งเข้าชนกันที่ตรงกลาง
        if (elapsed < 420) {
          const p = Math.min(1, elapsed / 380);
          const lEnd = leftX + (midX - leftX) * p;
          const rEnd = rightX - (rightX - midX) * p;
          drawEnergyBeam(ctx, leftX + 24, cy, lEnd, cy, 11, '#ff85b3', '#ffc2d9');
          drawEnergyBeam(ctx, rightX - 24, cy, rEnd, cy, 11, '#66b2ff', '#bfe0ff');
          if (p > 0.9) {
            spawnSparks(midX, cy, 6, GOLD_PALETTE, 1.15);
          }
        } else if (elapsed < 1950) {
          // Phase B (420 - 1150ms): ต้านพลังกันกลางเวที ➔ Phase C (1150 - 1950ms): ฝั่งชนะเร่งลำแสงดันทะลุ / เสมอสะสมพลังงานระเบิดกลางจอ
          let clashX = midX + Math.sin(elapsed * 0.045) * 10;
          let leftThick = 12;
          let rightThick = 12;

          if (elapsed >= 1150) {
            const pushT = Math.min(1, (elapsed - 1150) / 760);
            const eased = pushT * pushT * (3 - 2 * pushT);
            if (out === 'CHALLENGER') {
              clashX = midX + (rightX - midX) * eased;
              leftThick = 12 + eased * 10;
              rightThick = Math.max(3, 12 * (1 - eased * 0.78));
            } else if (out === 'OPPONENT') {
              clashX = midX - (midX - leftX) * eased;
              rightThick = 12 + eased * 10;
              leftThick = Math.max(3, 12 * (1 - eased * 0.78));
            } else {
              // เสมอกัน: ปะทะกันตรงกลางจนลูกบอลพลาสมาขยายตัวเตรียมระเบิด
              clashX = midX + Math.sin(elapsed * 0.09) * 6;
              leftThick = 12 + eased * 6;
              rightThick = 12 + eased * 6;
            }
          }

          drawEnergyBeam(ctx, leftX + 22, cy, clashX, cy, leftThick, '#ff7aa8', '#ffc4da');
          drawEnergyBeam(ctx, rightX - 22, cy, clashX, cy, rightThick, '#5da8ff', '#bfe0ff');

          // แกนปะทะเรืองแสงตรงจุดชนกัน
          const orbR = out === 'TIE' && elapsed >= 1150 ? 18 + ((elapsed - 1150) / 760) * 18 : 16 + Math.random() * 7;
          ctx.save();
          const grad = ctx.createRadialGradient(clashX, cy, 2, clashX, cy, orbR * 1.9);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.45, out === 'TIE' ? '#ffe47a' : out === 'CHALLENGER' ? '#ffb5cf' : '#a8d5ff');
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(clashX, cy, orbR * 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // สายฟ้าฟาดแตกออกจากจุดปะทะ
          for (let i = 0; i < 3; i += 1) {
            const ang = Math.random() * Math.PI * 2;
            const len = 26 + Math.random() * 44;
            drawLightningBolt(
              ctx,
              clashX,
              cy,
              clashX + Math.cos(ang) * len,
              cy + Math.sin(ang) * len,
              12,
              i === 0 ? '#ffffff' : '#ffe694',
              1.7,
              0.9
            );
          }
          spawnSparks(clashX, cy, 4, GOLD_PALETTE, 1.05);
        } else {
          // Phase D (1950ms+): ระเบิดแสงออกเต็มกำลัง!
          const boomX = out === 'CHALLENGER' ? rightX : out === 'OPPONENT' ? leftX : midX;
          const boomPalette =
            out === 'CHALLENGER' ? PINK_PALETTE : out === 'OPPONENT' ? BLUE_PALETTE : GOLD_PALETTE;
          const boomColor =
            out === 'CHALLENGER' ? '#ff9ec2' : out === 'OPPONENT' ? '#8ac6ff' : '#ffe484';

          if (explodedForRevealMs !== st.revealStartedAtMs) {
            explodedForRevealMs = st.revealStartedAtMs;
            spawnSparks(boomX, cy, 56, boomPalette, 1.55);
            spawnShockwave(boomX, cy, Math.max(width * 0.42, 130), '#ffffff');
            spawnShockwave(boomX, cy, Math.max(width * 0.58, 175), boomColor);
          }

          const postT = Math.max(0, 1 - (elapsed - 1950) / 1100);
          if (postT > 0.05) {
            // ลำแสงของผู้ชนะส่องค้างจางลงหลังระเบิด
            if (out === 'CHALLENGER') {
              drawEnergyBeam(ctx, leftX + 22, cy, rightX, cy, 18 * postT, '#ff7aa8', '#ffd1e2');
            } else if (out === 'OPPONENT') {
              drawEnergyBeam(ctx, rightX - 22, cy, leftX, cy, 18 * postT, '#5da8ff', '#cde6ff');
            }

            // สายฟ้าแตกกระจายจากจุดระเบิด
            for (let i = 0; i < 5; i += 1) {
              const ang = (Math.PI * 2 * i) / 5 + Math.random() * 0.6;
              const len = (45 + Math.random() * 70) * (0.4 + postT * 0.8);
              drawLightningBolt(
                ctx,
                boomX,
                cy,
                boomX + Math.cos(ang) * len,
                cy + Math.sin(ang) * len,
                16,
                i % 2 === 0 ? '#ffffff' : boomColor,
                2.2 * postT,
                postT
              );
            }
          }
        }
      }

      // วาดคลื่นกระแทกวงแหวนระเบิด
      for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.16;
        sw.life -= 0.042;
        if (sw.life <= 0) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.life);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 4.5 * sw.life;
        ctx.shadowBlur = 14;
        ctx.shadowColor = sw.color;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // วาดสะเก็ดไฟสายฟ้า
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
        ctx.shadowBlur = 8;
        ctx.shadowColor = s.color;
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
  }, []);

  return <canvas ref={canvasRef} className="rps-lightning-canvas" aria-hidden="true" />;
}

export default function RpsDuelModal({
  match,
  activePlayerId,
  onMatchSync,
  onCloseFinished
}) {
  const [localChoice, setLocalChoice] = useState(null);
  const [submittingPick, setSubmittingPick] = useState(false);
  const [displayRemainingMs, setDisplayRemainingMs] = useState(0);
  const [returnCooldownSec, setReturnCooldownSec] = useState(0);
  const [showGoPopup, setShowGoPopup] = useState(false);
  const [revealStartedAtMs, setRevealStartedAtMs] = useState(0);
  const [revealExploded, setRevealExploded] = useState(false);

  const lastSyncLocalMsRef = useRef(Date.now());
  const baseRemainingRef = useRef(0);
  const celebratedMatchIdRef = useRef('');
  const prevStatusRoundRef = useRef('');

  const isOpen = Boolean(match && match.matchId);
  const status = match?.status || 'COUNTDOWN';
  const isChallenger = Boolean(match && match.challenger?.userId === activePlayerId);
  const isOpponent = Boolean(match && match.opponent?.userId === activePlayerId);
  const mySide = isChallenger ? match?.challenger : isOpponent ? match?.opponent : null;
  const enemySide = isChallenger ? match?.opponent : isOpponent ? match?.challenger : null;
  const isLockedOpen = isOpen && status !== 'FINISHED';

  // ล้างตัวเลือกเมื่อขึ้นรอบใหม่ และเด้งป๊อบอัพ "เลือก!" ทันทีที่เข้าเฟส PICKING
  useEffect(() => {
    if (!match?.matchId) return undefined;
    const key = `${match.matchId}-${match.round}-${status}`;
    const prevKey = prevStatusRoundRef.current;
    prevStatusRoundRef.current = key;

    if (status === 'COUNTDOWN') {
      setLocalChoice(null);
      setSubmittingPick(false);
      setShowGoPopup(false);
      setRevealExploded(false);
      setRevealStartedAtMs(0);
      return undefined;
    }

    if (status === 'PICKING') {
      if (!mySide?.picked) {
        setLocalChoice(null);
        setSubmittingPick(false);
      } else if (mySide?.choice) {
        setLocalChoice(mySide.choice);
      }
      setRevealExploded(false);
      setRevealStartedAtMs(0);

      if (prevKey !== key) {
        setShowGoPopup(true);
        const t = setTimeout(() => setShowGoPopup(false), 680);
        return () => clearTimeout(t);
      }
      return undefined;
    }

    if (status === 'REVEALING' && prevKey !== key) {
      setShowGoPopup(false);
      setRevealExploded(false);
      setRevealStartedAtMs(Date.now());
      const boomTimer = setTimeout(() => setRevealExploded(true), 1950);
      return () => clearTimeout(boomTimer);
    }

    return undefined;
  }, [match?.matchId, match?.round, status, mySide?.picked, mySide?.choice]);

  // ซิงก์ตัวนับเวลาลื่นๆ ทุก 40ms เพื่อให้กรอบเรืองแสงลดลงเนียนตา
  useEffect(() => {
    if (!match) return;
    baseRemainingRef.current = Math.max(0, Number(match.remainingMs || 0));
    lastSyncLocalMsRef.current = Date.now();
    setDisplayRemainingMs(baseRemainingRef.current);
  }, [match?.matchId, match?.status, match?.round, match?.remainingMs, match?.serverNowMs]);

  useEffect(() => {
    if (!isOpen || status === 'FINISHED') return undefined;
    const id = setInterval(() => {
      const elapsed = Date.now() - lastSyncLocalMsRef.current;
      setDisplayRemainingMs(Math.max(0, baseRemainingRef.current - elapsed));
    }, 40);
    return () => clearInterval(id);
  }, [isOpen, status]);

  // 🔒 ล็อกปุ่มกลับ 2 วินาทีหลังจบเกม (กันเผลอกดข้ามหน้าสรุปผล)
  useEffect(() => {
    if (status !== 'FINISHED' || !match?.matchId) {
      setReturnCooldownSec(0);
      return undefined;
    }
    setReturnCooldownSec(2);
    const t1 = setTimeout(() => setReturnCooldownSec(1), 900);
    const t2 = setTimeout(() => setReturnCooldownSec(0), 1850);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [status, match?.matchId]);

  const handlePickChoice = useCallback(
    async (choiceId) => {
      if (!match?.matchId || !activePlayerId || status !== 'PICKING') return;
      if (localChoice || mySide?.picked || submittingPick) return;

      setLocalChoice(choiceId);
      setSubmittingPick(true);
      const res = await rpsApi.pick({
        userId: activePlayerId,
        matchId: match.matchId,
        choice: choiceId
      });
      setSubmittingPick(false);
      if (res?.ok && res.match) {
        onMatchSync?.(res.match);
      } else {
        setLocalChoice(null);
      }
    },
    [match?.matchId, activePlayerId, status, localChoice, mySide?.picked, submittingPick, onMatchSync]
  );

  // ล็อกปุ่ม Escape ระหว่างแข่ง + บล็อก Space/Enter ช่วง 2 วิแรกหลังจบ + คีย์ลัด 1/2/3 ตอนเลือก
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (isLockedOpen && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (status === 'FINISHED' && returnCooldownSec > 0 && (e.code === 'Space' || e.key === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (status === 'PICKING' && !e.repeat) {
        if (e.key === '1') handlePickChoice('ROCK');
        else if (e.key === '2') handlePickChoice('SCISSORS');
        else if (e.key === '3') handlePickChoice('PAPER');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, isLockedOpen, status, returnCooldownSec, handlePickChoice]);

  // จุดพลุเฉลิมฉลองตอนจบเกม
  useEffect(() => {
    if (!match || status !== 'FINISHED' || !match.verdict) return;
    if (celebratedMatchIdRef.current === match.matchId) return;
    celebratedMatchIdRef.current = match.matchId;

    const myWon = Boolean(match.verdict.winnerId && match.verdict.winnerId === activePlayerId);
    if (myWon) {
      fireOutcomeEffect('JACKPOT', true, '⚡');
    } else {
      fireOutcomeEffect('DIVIDER', false, '💥');
    }
  }, [match, status, activePlayerId]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const c = match.challenger;
  const o = match.opponent;
  const cName = c.nickname?.trim() || c.displayName;
  const oName = o.nickname?.trim() || o.displayName;
  const winsNeeded = Number(match.winsNeeded || 2);
  const ties = Number(match.ties || 0);
  const stakePct = Number(match.stakePct || 25);
  const multiplier = Number(match.multiplier || 1);

  const pickDurationMs = Math.max(1000, Number(match.pickDurationMs || 10000));
  const countdownDurationMs = Math.max(900, Number(match.countdownDurationMs || 2100));
  const secondsLeft = Math.ceil(displayRemainingMs / 1000);
  const countdownNum = Math.max(1, Math.min(3, Math.ceil(displayRemainingMs / (countdownDurationMs / 3))));
  const timerPct =
    status === 'PICKING'
      ? Math.max(0, Math.min(100, (displayRemainingMs / pickDurationMs) * 100))
      : status === 'COUNTDOWN'
        ? 100
        : 0;
  const isTimerUrgent = status === 'PICKING' && displayRemainingMs <= 3000;

  const chosenId = localChoice || mySide?.choice || null;
  const hasPicked = Boolean(chosenId || mySide?.picked);
  const leftCharged = Boolean(c.picked || (isChallenger && chosenId));
  const rightCharged = Boolean(o.picked || (isOpponent && chosenId));

  const lastOut = match.lastRoundOutcome;
  const iWonLastRound =
    (lastOut === 'CHALLENGER' && isChallenger) || (lastOut === 'OPPONENT' && isOpponent);
  const isTieLastRound = lastOut === 'TIE';

  // แบนเนอร์ความสูงคงที่
  let bannerKey = `${status}-${match.round}-${leftCharged}-${rightCharged}-${revealExploded}`;
  let bannerCls = 'tip';
  let bannerText = '⚡ เตรียมปล่อยสายฟ้า! เลือก ค้อน กรรไกร หรือ กระดาษ ให้ทันเวลา';

  if (status === 'COUNTDOWN') {
    bannerText = `⚡ ยกที่ ${match.round} กำลังจะเริ่ม! เตรียมตัวนับ 3 - 2 - 1...`;
  } else if (status === 'PICKING') {
    if (hasPicked && !enemySide?.picked) {
      bannerText = `⚡ ชาร์จสายฟ้า ${CHOICE_MAP[chosenId]?.emoji || ''} เต็มพิกัด! รออีกฝั่งเลือก...`;
    } else if (!hasPicked && enemySide?.picked) {
      bannerCls = 'tie-hot';
      bannerText = '⚡ อีกฝั่งชาร์จสายฟ้าเสร็จแล้ว! รีบเลือกอาวุธด่วนเลยค่ะ!';
    } else if (ties > 0) {
      bannerCls = 'tie-hot';
      bannerText = `🔥 เสมอสะสม ${ties} ครั้ง! เดิมพันพุ่งเป็น ${stakePct}% (×${multiplier.toFixed(2)})!!`;
    }
  } else if (status === 'REVEALING') {
    if (!revealExploded) {
      bannerCls = 'tie-hot';
      bannerText = '⚡ ลำแสงสายฟ้าทั้งสองฝั่งพุ่งเข้าปะทะกันเต็มกำลัง!!';
    } else if (isTieLastRound) {
      bannerCls = 'tie-hot';
      bannerText = `💥 ระเบิดกลางเวที! เสมอกัน — เดิมพันพุ่งขึ้น +25% ➔ ${stakePct}%!`;
    } else if (iWonLastRound) {
      bannerCls = 'round-win';
      bannerText = '⚡ ลำแสงของคุณทะลวงระเบิดอีกฝั่ง! รับไป 1 แต้ม!';
    } else {
      bannerCls = 'round-lose';
      bannerText = '💥 โดนลำแสงอีกฝั่งยิงระเบิด! ตั้งหลักสู้ยกถัดไป!';
    }
  } else if (status === 'FINISHED') {
    bannerKey = 'finished';
    bannerCls = 'tip';
    bannerText = '📜 การดวลสายฟ้าเป่ายิ้งฉุบสิ้นสุดลงแล้ว';
  }

  const verdict = match.verdict;
  const didIWin = Boolean(verdict?.winnerId && verdict.winnerId === activePlayerId);
  const cHand = CHOICE_MAP[c.choice] || { emoji: '❓', label: 'กำลังเปิด' };
  const oHand = CHOICE_MAP[o.choice] || { emoji: '❓', label: 'กำลังเปิด' };

  // สัญลักษณ์บนแกนพลังซ้าย/ขวา
  const leftCoreEmoji =
    status === 'REVEALING'
      ? cHand.emoji
      : isChallenger && chosenId
        ? CHOICE_MAP[chosenId]?.emoji
        : leftCharged
          ? '⚡'
          : '✨';
  const rightCoreEmoji =
    status === 'REVEALING'
      ? oHand.emoji
      : isOpponent && chosenId
        ? CHOICE_MAP[chosenId]?.emoji
        : rightCharged
          ? '⚡'
          : '✨';

  const leftCoreTag =
    status === 'REVEALING'
      ? cHand.label
      : leftCharged
        ? 'ชาร์จเต็ม!'
        : status === 'COUNTDOWN'
          ? 'เตรียมพร้อม'
          : 'รอเลือก...';
  const rightCoreTag =
    status === 'REVEALING'
      ? oHand.label
      : rightCharged
        ? 'ชาร์จเต็ม!'
        : status === 'COUNTDOWN'
          ? 'เตรียมพร้อม'
          : 'รอเลือก...';

  // แรงสั่นสะเทือนเวทีตอนระเบิดแสง
  const arenaShake =
    status === 'REVEALING' && revealExploded
      ? { x: [-8, 8, -6, 6, -3, 0], y: [-3, 3, -2, 2, 0] }
      : { x: 0, y: 0 };

  const flashClass =
    lastOut === 'CHALLENGER' ? 'flash-pink' : lastOut === 'OPPONENT' ? 'flash-blue' : 'flash-tie';

  const showCenterPopup = status === 'COUNTDOWN' || (status === 'PICKING' && showGoPopup);

  return createPortal(
    <div className="rps-duel-overlay" role="dialog" aria-modal="true" aria-label="โต๊ะดวลสายฟ้าเป่ายิ้งฉุบคาเฟ่">
      <motion.div
        className={`rps-duel-modal ${ties > 0 ? 'is-escalated' : ''}`}
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      >
        {/* ออร่าไฟฟ้าพื้นหลัง 2 ฝ่าย */}
        <div className="rps-modal-bg-fx" aria-hidden="true">
          <div className={`rps-bg-aura left ${leftCharged ? 'is-charging' : ''}`} />
          <div className={`rps-bg-aura right ${rightCharged ? 'is-charging' : ''}`} />
        </div>

        {/* ป๊อบอัพนับถอยหลัง 3 - 2 - 1 - เลือก! กลางจอทุกรอบ */}
        <AnimatePresence>
          {showCenterPopup && (
            <motion.div
              key="countdown-layer"
              className={`rps-countdown-overlay ${status === 'PICKING' ? 'is-go' : ''}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {status === 'COUNTDOWN' && (
                <div className="rps-countdown-round-tag">
                  ⚡ ยกที่ {match.round} • เตรียมปล่อยสายฟ้า
                </div>
              )}
              <motion.div
                key={status === 'COUNTDOWN' ? `cd-${match.round}-${countdownNum}` : `go-${match.round}`}
                className={`rps-countdown-pop ${status === 'PICKING' ? 'is-go-word' : ''}`}
                initial={{ scale: 2.0, opacity: 0, rotate: -10 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.7, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
              >
                {status === 'COUNTDOWN' ? countdownNum : '⚡ เลือก!'}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* แถบหัวหน้าต่าง */}
        <div className="rps-duel-header">
          <span className="rps-duel-badge">
            <Zap {...ICON_BASE} size={14} />
            <span>ดวลสายฟ้าเป่ายิ้งฉุบ • Best of 3</span>
          </span>
          <span className="court-lock-note">
            {isLockedOpen ? '🔒 ล็อกหน้าต่างจนกว่าจะรู้ผล' : '✅ ปิดโต๊ะเรียบร้อย'}
          </span>
        </div>

        {/* ป้ายเดิมพัน % + ตัวคูณเสมอ */}
        <div className="rps-stake-panel">
          <div className="rps-stake-left">
            <span className="rps-stake-label">
              💰 หักจากทรัพย์สินรวมของผู้แพ้ทั้งหมด (ขั้นต่ำ {Number(match.minStakeCoins || 150).toLocaleString()} เหรียญ)
            </span>
            <div className="rps-stake-pct">
              <NumberFlow value={stakePct} />
              <span>%</span>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f7e1b2' }}>
                ของเงินทั้งหมด
              </span>
            </div>
          </div>

          <div className="rps-stake-right">
            <span className={`rps-mult-pill ${ties > 0 ? 'is-hot' : ''}`}>
              {ties > 0 ? `🔥 เสมอ ×${multiplier.toFixed(2)}` : 'เดิมพัน ×1.00'}
            </span>
            <span className="rps-round-meta">
              ยกที่ {match.round} • เสมอ {ties} ครั้ง
            </span>
          </div>
        </div>

        {/* แถบคู่กรณี ผู้ท้าชิง (ชมพูพาสเทล) vs ผู้ถูกท้า (ฟ้าพาสเทล) */}
        <div className="court-versus-row">
          <div className={`court-fighter-card side-plaintiff ${isChallenger ? 'is-me' : ''}`}>
            <img
              className="court-fighter-avatar"
              src={c.avatar || DEFAULT_AVATAR}
              alt={cName}
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR;
              }}
            />
            <div className="court-fighter-meta">
              <span className="court-fighter-role">ผู้ท้าชิง{isChallenger ? ' • คุณ' : ''}</span>
              <span className="court-fighter-name">{cName}</span>
              <div className="rps-score-dots" aria-label={`คะแนน ${c.score} จาก ${winsNeeded}`}>
                {Array.from({ length: winsNeeded }).map((_, i) => (
                  <span key={i} className={`rps-score-dot ${i < c.score ? 'filled' : ''}`} />
                ))}
              </div>
            </div>
          </div>

          <div className="court-vs-center">
            <span>
              {c.score} - {o.score}
            </span>
            {status === 'PICKING' && (
              <span className={`court-timer-pill ${isTimerUrgent ? 'urgent' : ''}`}>
                <Clock {...ICON_BASE} size={11} />
                <span>{secondsLeft}s</span>
              </span>
            )}
          </div>

          <div className={`court-fighter-card side-defendant ${isOpponent ? 'is-me' : ''}`}>
            <img
              className="court-fighter-avatar"
              src={o.avatar || DEFAULT_AVATAR}
              alt={oName}
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR;
              }}
            />
            <div className="court-fighter-meta">
              <span className="court-fighter-role">
                {o.isBot ? '🤖 บอท AI' : `ผู้ถูกท้า${isOpponent ? ' • คุณ' : ''}`}
              </span>
              <span className="court-fighter-name">{oName}</span>
              <div className="rps-score-dots" aria-label={`คะแนน ${o.score} จาก ${winsNeeded}`}>
                {Array.from({ length: winsNeeded }).map((_, i) => (
                  <span key={i} className={`rps-score-dot ${i < o.score ? 'filled' : ''}`} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* แถบแจ้งเตือนความสูงคงที่ */}
        <div className="rps-alert-slot">
          <AnimatePresence mode="wait">
            <motion.div
              key={bannerKey}
              className={`rps-alert-banner ${bannerCls}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.14 }}
            >
              {bannerCls === 'tie-hot' && <Flame {...ICON_BASE} size={14} style={{ flexShrink: 0 }} />}
              {bannerCls === 'round-win' && <Sparkles {...ICON_BASE} size={14} style={{ flexShrink: 0 }} />}
              <span>{bannerText}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* เวทีกลางความสูงคงที่ */}
        <div className="rps-stage-slot">
          {status !== 'FINISHED' ? (
            <>
              {/* เวทีปะทะลำแสงสายฟ้า (อยู่คงที่ตลอด COUNTDOWN -> PICKING -> REVEALING) */}
              <motion.div
                className="rps-lightning-arena"
                animate={arenaShake}
                transition={{ duration: 0.36, ease: 'easeOut' }}
              >
                <RpsLightningCanvas
                  status={status}
                  leftCharged={leftCharged}
                  rightCharged={rightCharged}
                  lastRoundOutcome={lastOut}
                  revealStartedAtMs={revealStartedAtMs}
                  ties={ties}
                />

                {status === 'REVEALING' && revealExploded && (
                  <div key={`flash-${match.round}-${ties}`} className={`rps-arena-flash ${flashClass}`} />
                )}

                {/* แกนพลังฝั่งซ้าย (ผู้ท้าชิง) */}
                <div
                  className={`rps-fighter-core side-left ${
                    leftCharged && status === 'PICKING' ? 'is-charged' : ''
                  } ${
                    status === 'REVEALING' && revealExploded && lastOut === 'OPPONENT' ? 'is-blasted' : ''
                  } ${
                    status === 'REVEALING' && revealExploded && lastOut === 'CHALLENGER' ? 'is-victorious' : ''
                  }`}
                >
                  <span className="rps-core-emoji">{leftCoreEmoji}</span>
                  <span className="rps-core-tag">{leftCoreTag}</span>
                </div>

                {/* ป้ายกลางเวทีตอนกำลังชาร์จ */}
                {status !== 'REVEALING' && (
                  <div className="rps-arena-center-hint">
                    {leftCharged && rightCharged
                      ? '⚡ ยิงลำแสง!'
                      : leftCharged || rightCharged
                        ? '⚡ กำลังชาร์จสายฟ้า...'
                        : 'VS'}
                  </div>
                )}

                {/* แกนพลังฝั่งขวา (ผู้ถูกท้า) */}
                <div
                  className={`rps-fighter-core side-right ${
                    rightCharged && status === 'PICKING' ? 'is-charged' : ''
                  } ${
                    status === 'REVEALING' && revealExploded && lastOut === 'CHALLENGER' ? 'is-blasted' : ''
                  } ${
                    status === 'REVEALING' && revealExploded && lastOut === 'OPPONENT' ? 'is-victorious' : ''
                  }`}
                >
                  <span className="rps-core-emoji">{rightCoreEmoji}</span>
                  <span className="rps-core-tag">{rightCoreTag}</span>
                </div>
              </motion.div>

              {/* โซนล่างความสูงคงที่: 3 ปุ่มกรอบเรืองแสงลดลง OR การ์ดสรุปการปะทะลำแสง */}
              <div className="rps-bottom-deck">
                {status !== 'REVEALING' ? (
                  <div className="rps-choices-grid">
                    {CHOICES.map((item) => {
                      const selected = chosenId === item.id;
                      const dimmed = Boolean(chosenId && !selected);
                      const framePct = selected ? 100 : dimmed ? 0 : timerPct;

                      return (
                        <div
                          key={item.id}
                          className={`rps-choice-timer-frame ${isOpponent ? 'for-opponent' : ''} ${
                            status === 'COUNTDOWN' ? 'is-waiting' : ''
                          } ${isTimerUrgent && !hasPicked ? 'is-urgent' : ''} ${
                            selected ? 'is-selected' : ''
                          } ${dimmed ? 'is-dimmed' : ''}`}
                          style={{ '--pct': framePct }}
                        >
                          <button
                            type="button"
                            className="rps-choice-card"
                            disabled={status !== 'PICKING' || hasPicked || submittingPick}
                            onClick={() => handlePickChoice(item.id)}
                          >
                            <span className="rps-choice-hotkey">{item.key}</span>
                            <span className="rps-choice-emoji">{item.emoji}</span>
                            <span className="rps-choice-name">{item.label}</span>
                            <span className="rps-choice-beats">{item.beats}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <motion.div
                    key={`clash-card-${match.round}-${revealExploded}`}
                    className={`rps-clash-status-card ${
                      !revealExploded
                        ? ''
                        : isTieLastRound
                          ? 'tone-tie'
                          : iWonLastRound
                            ? 'tone-win'
                            : 'tone-lose'
                    }`}
                    initial={{ opacity: 0.7, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="rps-clash-matchup-line">
                      <span>
                        {cHand.emoji} {cHand.label}
                      </span>
                      <Swords {...ICON_BASE} size={16} color="#d97c38" />
                      <span>
                        {oHand.emoji} {oHand.label}
                      </span>
                    </div>

                    <div className="rps-clash-result-headline">
                      {!revealExploded
                        ? '⚡ ลำแสงสายฟ้ากำลังปะทะกันเต็มแรง!'
                        : isTieLastRound
                          ? `💥 เสมอ! ระเบิดแสงกลางเวที เดิมพันพุ่งเป็น ${stakePct}%!`
                          : lastOut === 'CHALLENGER'
                            ? `⚡ ${cName} ยิงลำแสงทะลุชนะยกนี้! (${c.score} - ${o.score})`
                            : `⚡ ${oName} ยิงลำแสงทะลุชนะยกนี้! (${c.score} - ${o.score})`}
                    </div>

                    <div className="rps-clash-result-sub">
                      {!revealExploded
                        ? 'รอดูว่าลำแสงสายฟ้าของฝั่งไหนจะทะลวงอีกฝั่งได้...'
                        : isTieLastRound
                          ? `เสมอสะสม ${ties} ครั้ง (ตัวคูณ ×${multiplier.toFixed(2)}) — เตรียมนับถอยหลังยกต่อไป!`
                          : c.score >= winsNeeded || o.score >= winsNeeded
                            ? 'กำลังสรุปคำตัดสินและโอนเงินรางวัล...'
                            : 'เตรียมนับถอยหลัง 3 - 2 - 1 เข้าสู่ยกต่อไป!'}
                    </div>
                  </motion.div>
                )}
              </div>
            </>
          ) : (
            /* หน้าสรุปผลแพ้–ชนะ (ล็อกปุ่มกลับ 2 วิ กันเผลอกดข้าม) */
            verdict && (
              <motion.div
                className={`court-verdict-box rps-verdict-fit ${didIWin ? 'is-win' : 'is-lose'}`}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              >
                <div style={{ display: 'inline-flex', color: didIWin ? '#24804c' : '#c74663' }}>
                  {didIWin ? <Trophy {...ICON_BASE} size={36} /> : <Skull {...ICON_BASE} size={36} />}
                </div>

                <div className="court-verdict-title">
                  {didIWin ? '⚡ ชนะศึกดวลสายฟ้าเป่ายิ้งฉุบ!' : '💥 แพ้ศึกดวลสายฟ้าเป่ายิ้งฉุบ!'}
                </div>

                {Number(verdict.amount || 0) > 0 && (
                  <div className="court-verdict-money">
                    {didIWin
                      ? `+${Number(verdict.amount).toLocaleString()} เหรียญ`
                      : `-${Number(verdict.amount).toLocaleString()} เหรียญ`}
                  </div>
                )}

                <div className="court-verdict-sub">
                  สกอร์ {verdict.challengerScore} - {verdict.opponentScore} • คิดอัตรา{' '}
                  <strong>{verdict.stakePct}%</strong> ของทรัพย์สินทั้งหมดของ {verdict.loserName}
                  {verdict.ties > 0
                    ? ` (เสมอ ${verdict.ties} ครั้ง • ทวีคูณ ×${Number(verdict.multiplier || 1).toFixed(2)})`
                    : ''}
                </div>

                <button
                  type="button"
                  className="court-return-btn"
                  disabled={returnCooldownSec > 0}
                  onClick={() => {
                    if (returnCooldownSec > 0) return;
                    onCloseFinished?.();
                  }}
                >
                  {returnCooldownSec > 0
                    ? `กำลังสรุปยอดโอน... (${returnCooldownSec})`
                    : 'กลับไปหน้าตู้สล็อตเดิม'}
                </button>
              </motion.div>
            )
          )}
        </div>
      </motion.div>
    </div>,
    document.body
  );
}