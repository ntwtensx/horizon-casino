import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import NumberFlow from '@number-flow/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Unlock,
  Clock,
  ShieldAlert,
  Trophy,
  Siren,
  Footprints,
  Flame,
  Check
} from 'lucide-react';
import '../styles/court-duel.css';
import '../styles/safe-cracker.css';
import { safeApi } from '../utils/safeApi';
import { fireOutcomeEffect } from '../utils/celebrationEffects';
import { ICON_BASE } from './MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

const LAYER_META = [
  { layer: 1, pct: 20, label: 'ชั้น 1' },
  { layer: 2, pct: 35, label: 'ชั้น 2' },
  { layer: 3, pct: 55, label: 'ชั้น 3' }
];

function normalizeAngle(deg) {
  return ((Number(deg || 0) % 360) + 360) % 360;
}

function degToCanvasRad(deg) {
  return ((deg - 90) * Math.PI) / 180;
}

// 🔐 แคนวาสหน้าปัดวงแหวนตู้เซฟ 3 ชั้น 60 FPS (ซิงก์มุมตรงกับฟิสิกส์เซิร์ฟเวอร์ 100%)
function SafeDialCanvas({ session, liveAngleRef, burstRef }) {
  const canvasRef = useRef(null);
  const sessionRef = useRef(session);
  const anchorRef = useRef({ baseElapsedMs: 0, syncedLocalMs: Date.now() });

  useEffect(() => {
    sessionRef.current = session;
    if (session?.status === 'CRACKING') {
      const timeoutMs = Math.max(1000, Number(session.layerTimeoutMs || 15000));
      const remMs = Math.max(0, Number(session.remainingMs ?? timeoutMs));
      anchorRef.current = {
        baseElapsedMs: Math.max(0, timeoutMs - remMs),
        syncedLocalMs: Date.now()
      };
    }
  }, [
    session?.sessionId,
    session?.status,
    session?.currentLayer,
    session?.remainingMs,
    session?.serverNowMs
  ]);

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

    const spawnBurst = (cx, cy, colorList, count = 24) => {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2 + Math.random() * 5.6;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3,
          life: 1,
          decay: 0.035 + Math.random() * 0.035,
          color: colorList[Math.floor(Math.random() * colorList.length)]
        });
      }
      if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const st = sessionRef.current;
      if (!st?.activeLayer) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxR = Math.min(width, height) * 0.43;
      const ringRadii = [maxR, maxR * 0.76, maxR * 0.52];
      const activeIdx = Math.max(0, Math.min(2, Number(st.currentLayer || 1) - 1));
      const layer = st.activeLayer;

      // คำนวณมุมเข็มปัจจุบัน
      let angleDeg = layer.startAngle || 0;
      if (st.status === 'CRACKING') {
        const elapsedMs =
          anchorRef.current.baseElapsedMs + (Date.now() - anchorRef.current.syncedLocalMs);
        angleDeg = normalizeAngle(
          layer.startAngle + layer.direction * layer.speedDegPerSec * (elapsedMs / 1000)
        );
        liveAngleRef.current = { angleDeg, elapsedMs };
      } else if (typeof layer.stoppedAngle === 'number') {
        angleDeg = normalizeAngle(layer.stoppedAngle);
      }

      // เช็กคิวระเบิดประกายเมื่อปลดล็อกได้หรือพลาด
      if (burstRef.current) {
        const b = burstRef.current;
        burstRef.current = null;
        const hitR = ringRadii[activeIdx];
        const rad = degToCanvasRad(angleDeg);
        const px = cx + Math.cos(rad) * hitR;
        const py = cy + Math.sin(rad) * hitR;
        spawnBurst(
          px,
          py,
          b.type === 'hit'
            ? ['#ffffff', '#98f5c4', '#ffe58f', '#67d498']
            : ['#ffffff', '#ff99b2', '#ff5c7c', '#ffd6a5'],
          b.type === 'hit' ? 28 : 34
        );
      }

      // วาดขีดหน้าปัดตู้เซฟด้านนอกสุด
      ctx.save();
      for (let i = 0; i < 36; i += 1) {
        const rad = degToCanvasRad(i * 10);
        const major = i % 3 === 0;
        const rIn = maxR + 6;
        const rOut = maxR + (major ? 12 : 9);
        ctx.strokeStyle = major ? 'rgba(255, 226, 152, 0.42)' : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = major ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
        ctx.lineTo(cx + Math.cos(rad) * rOut, cy + Math.sin(rad) * rOut);
        ctx.stroke();
      }
      ctx.restore();

      // วาดวงแหวนล็อกทั้ง 3 ชั้น
      for (let i = 0; i < 3; i += 1) {
        const r = ringRadii[i];
        const layerNum = i + 1;
        const isCleared = layerNum <= Number(st.clearedLayers || 0);
        const isCurrent = layerNum === Number(st.currentLayer || 1);

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (isCleared) {
          ctx.strokeStyle = 'rgba(122, 224, 166, 0.72)';
          ctx.lineWidth = 8;
          ctx.shadowBlur = 12;
          ctx.shadowColor = 'rgba(122, 224, 166, 0.65)';
        } else if (isCurrent) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
          ctx.lineWidth = 11;
        } else {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 6;
        }
        ctx.stroke();
        ctx.restore();

        // โซนเป้าหมายสีมิ้นต์บนวงแหวนชั้นที่กำลังงัด
        if (isCurrent) {
          const zStart = degToCanvasRad(layer.zoneStart);
          const zEnd = degToCanvasRad(layer.zoneStart + layer.zoneWidthDeg);

          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r, zStart, zEnd, false);
          ctx.strokeStyle = '#7bf0b2';
          ctx.lineWidth = 13;
          ctx.lineCap = 'round';
          ctx.shadowBlur = 18;
          ctx.shadowColor = '#66e8a4';
          ctx.stroke();

          // แกนแสงขาวกลางโซนเป้าหมาย
          ctx.beginPath();
          ctx.arc(cx, cy, r, zStart, zEnd, false);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }
      }

      // วาดเข็มหมุน + หางแสงนีออนบนชั้นปัจจุบัน
      const activeR = ringRadii[activeIdx];
      const pointerRad = degToCanvasRad(angleDeg);

      if (st.status === 'CRACKING') {
        const trailSpan = 26 * layer.direction;
        const t1 = degToCanvasRad(angleDeg - trailSpan);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, activeR, t1, pointerRad, layer.direction < 0);
        ctx.strokeStyle = 'rgba(255, 224, 128, 0.45)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      const tipX = cx + Math.cos(pointerRad) * (activeR + 7);
      const tipY = cy + Math.sin(pointerRad) * (activeR + 7);
      const baseX = cx + Math.cos(pointerRad) * (activeR - 14);
      const baseY = cy + Math.sin(pointerRad) * (activeR - 14);

      ctx.save();
      ctx.strokeStyle = '#ffe282';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#ffd866';
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(pointerRad) * activeR,
        cy + Math.sin(pointerRad) * activeR,
        5.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      // วงกลมแกนกลางหน้าปัดตู้เซฟ
      const hubR = maxR * 0.34;
      ctx.save();
      const hubGrad = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, hubR);
      hubGrad.addColorStop(0, '#5a476b');
      hubGrad.addColorStop(1, '#2c2138');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = st.status === 'LAYER_CLEAR' ? '#7bf0b2' : '#e6be75';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#fff9eb';
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        st.status === 'LAYER_CLEAR' ? `${st.lockedPct}%` : `ชั้น ${st.currentLayer}/3`,
        cx,
        cy - 6
      );
      ctx.fillStyle = st.status === 'LAYER_CLEAR' ? '#9cf5c4' : '#f7d89c';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillText(
        st.status === 'LAYER_CLEAR' ? 'ปลดล็อกแล้ว!' : `เป้า ${layer.lootPct}%`,
        cx,
        cy + 10
      );
      ctx.restore();

      // วาดประกายสะเก็ด
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.93;
        s.vy *= 0.93;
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
  }, [liveAngleRef, burstRef]);

  return <canvas ref={canvasRef} className="safe-dial-canvas" aria-hidden="true" />;
}

export default function SafeCrackerModal({
  session,
  activePlayerId,
  onSessionSync,
  onCloseFinished
}) {
  const [submitting, setSubmitting] = useState(false);
  const [displayRemainingMs, setDisplayRemainingMs] = useState(0);
  const [returnCooldownSec, setReturnCooldownSec] = useState(0);
  const [flashFx, setFlashFx] = useState(null); // { seq, type: 'hit' | 'miss' }

  const liveAngleRef = useRef({ angleDeg: 0, elapsedMs: 0 });
  const burstRef = useRef(null);
  const lastSyncLocalMsRef = useRef(Date.now());
  const baseRemainingRef = useRef(0);
  const celebratedSessionIdRef = useRef('');

  const isOpen = Boolean(session && session.sessionId);
  const status = session?.status || 'CRACKING';
  const isLockedOpen = isOpen && status !== 'FINISHED';
  const isTimerExpired = isOpen && status !== 'FINISHED' && displayRemainingMs <= 0;

  // ซิงก์ตัวนับเวลา
  useEffect(() => {
    if (!session) return;
    baseRemainingRef.current = Math.max(0, Number(session.remainingMs || 0));
    lastSyncLocalMsRef.current = Date.now();
    setDisplayRemainingMs(baseRemainingRef.current);
  }, [
    session?.sessionId,
    session?.status,
    session?.currentLayer,
    session?.remainingMs,
    session?.serverNowMs
  ]);

  useEffect(() => {
    if (!isOpen || status === 'FINISHED') return undefined;
    const id = setInterval(() => {
      const elapsed = Date.now() - lastSyncLocalMsRef.current;
      setDisplayRemainingMs(Math.max(0, baseRemainingRef.current - elapsed));
    }, 50);
    return () => clearInterval(id);
  }, [isOpen, status]);

  // 🔄 ดึงสถานะสำรองหากตัวนับถึง 0 แล้วแพ็กเก็ต SSE ยังไม่มา
  useEffect(() => {
    if (!session?.sessionId || !activePlayerId || !isTimerExpired) return undefined;
    let cancelled = false;
    const poll = async () => {
      const res = await safeApi.getActive(activePlayerId);
      if (!cancelled && res?.ok && res.session) {
        onSessionSync?.(res.session);
      }
    };
    const t1 = setTimeout(poll, 240);
    const iv = setInterval(poll, 800);
    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearInterval(iv);
    };
  }, [session?.sessionId, status, isTimerExpired, activePlayerId, onSessionSync]);

  // 🔒 ล็อกปุ่มกลับ 2 วิหลังจบงาน (กันเผลอเคาะ Spacebar ข้ามหน้าสรุปผล)
  useEffect(() => {
    if (status !== 'FINISHED' || !session?.sessionId) {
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
  }, [status, session?.sessionId]);

  // พลุเฉลิมฉลองตอนจบงาน
  useEffect(() => {
    if (!session || status !== 'FINISHED' || !session.verdict) return;
    if (celebratedSessionIdRef.current === session.sessionId) return;
    celebratedSessionIdRef.current = session.sessionId;

    if (session.verdict.succeeded) {
      fireOutcomeEffect(
        session.verdict.clearedLayers >= 3 ? 'JACKPOT' : 'WIN',
        session.verdict.clearedLayers >= 3,
        '🔐'
      );
    } else {
      fireOutcomeEffect('DIVIDER', false, '🚨');
    }
  }, [session, status]);

  const handleStopNeedle = useCallback(async () => {
    if (!session?.sessionId || !activePlayerId || status !== 'CRACKING' || submitting) return;
    const { angleDeg, elapsedMs } = liveAngleRef.current;
    setSubmitting(true);
    const res = await safeApi.stop({
      userId: activePlayerId,
      sessionId: session.sessionId,
      stoppedAngle: angleDeg,
      elapsedMs
    });
    setSubmitting(false);

    if (res?.ok && res.session) {
      const type = res.hit ? 'hit' : 'miss';
      burstRef.current = { type };
      setFlashFx((prev) => ({ seq: (prev?.seq || 0) + 1, type }));
      onSessionSync?.(res.session);
    }
  }, [session?.sessionId, activePlayerId, status, submitting, onSessionSync]);

  const handleNextLayer = async () => {
    if (!session?.sessionId || !activePlayerId || status !== 'LAYER_CLEAR' || submitting) return;
    setSubmitting(true);
    const res = await safeApi.nextLayer({
      userId: activePlayerId,
      sessionId: session.sessionId
    });
    setSubmitting(false);
    if (res?.ok && res.session) {
      onSessionSync?.(res.session);
    }
  };

  const handleCashOut = async () => {
    if (!session?.sessionId || !activePlayerId || status !== 'LAYER_CLEAR' || submitting) return;
    setSubmitting(true);
    const res = await safeApi.cashOut({
      userId: activePlayerId,
      sessionId: session.sessionId
    });
    setSubmitting(false);
    if (res?.ok && res.session) {
      onSessionSync?.(res.session);
    }
  };

  // ล็อกปุ่ม Escape ระหว่างงัด + Spacebar หยุดเข็ม + บล็อก Space/Enter ช่วง 2 วิแรกหลังจบ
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
      if (status === 'CRACKING' && e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        handleStopNeedle();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, isLockedOpen, status, returnCooldownSec, handleStopNeedle]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const target = session.target || {};
  const targetName = target.nickname?.trim() || target.displayName || 'สุลต่านคาเฟ่';
  const secondsLeft = Math.ceil(displayRemainingMs / 1000);
  const isUrgent = status !== 'FINISHED' && secondsLeft <= 4;
  const verdict = session.verdict;
  const isAlarmState = status === 'FINISHED' && verdict && !verdict.succeeded;
  const isClearedState =
    status === 'LAYER_CLEAR' || (status === 'FINISHED' && verdict && verdict.succeeded);

  const layerDirLabel =
    session.activeLayer?.direction > 0 ? '↻ หมุนตามเข็ม' : '↺ หมุนทวนเข็ม';

  let bannerCls = 'tip';
  let bannerText = `🎯 กดหยุดเข็มให้ตรงโซนสีมิ้นต์เพื่อปลดล็อกชั้นที่ ${session.currentLayer} (${session.activeLayer?.lootPct || 20}%)`;
  if (status === 'LAYER_CLEAR') {
    bannerCls = 'clear';
    bannerText = `🔓 ปลดล็อกชั้นที่ ${session.clearedLayers} สำเร็จ! จะหอบ ${session.lockedPct}% หนี หรือเสี่ยงงัดชั้นถัดไป?`;
  } else if (status === 'FINISHED' && verdict) {
    if (verdict.succeeded) {
      bannerCls = 'clear';
      bannerText =
        verdict.clearedLayers >= 3
          ? '💥 ตู้เซฟแตกทั้ง 3 ชั้น! กวาดทรัพย์สุลต่าน 55% สำเร็จ!'
          : `🏃 หอบทรัพย์ ${verdict.finalPct}% หนีออกจากห้อง VIP สำเร็จ!`;
    } else {
      bannerCls = 'alarm';
      bannerText = '🚨 สัญญาณกันขโมยดังลั่นร้าน! โดนจับจ่ายค่าทำขวัญให้สุลต่าน!';
    }
  }

  return createPortal(
    <div className="safe-overlay" role="dialog" aria-modal="true" aria-label="มินิเกมงัดตู้เซฟสุลต่าน 3 ชั้น">
      <motion.div
        className={`safe-modal ${isAlarmState ? 'is-alarm' : ''} ${isClearedState ? 'is-cleared' : ''}`}
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      >
        {flashFx && (
          <div key={`fx-${flashFx.seq}`} className={`safe-modal-flash is-${flashFx.type}`} />
        )}

        {/* หัวหน้าต่าง */}
        <div className="safe-header">
          <span className="safe-badge">
            <Lock {...ICON_BASE} size={13} />
            <span>งัดตู้เซฟสุลต่าน • 3 ชั้นล็อก</span>
          </span>
          <span className="court-lock-note">
            {isLockedOpen ? '🔒 ล็อกหน้าต่างจนกว่าจะจบงาน' : '✅ ปิดปฏิบัติการแล้ว'}
          </span>
        </div>

        {/* การ์ดเป้าหมายสุลต่าน + ยอดที่ล็อกได้แล้ว */}
        <div className="safe-target-panel">
          <div className="safe-target-left">
            <img
              className="safe-target-avatar"
              src={target.avatar || DEFAULT_AVATAR}
              alt={targetName}
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR;
              }}
            />
            <div className="safe-target-meta">
              <span className="safe-target-role">👑 ตู้เซฟห้อง VIP ของสุลต่าน</span>
              <span className="safe-target-name">{targetName}</span>
              <span className="safe-target-wallet">
                เงินสดในกระเป๋า: {Number(target.walletBalance || 0).toLocaleString()} เหรียญ
              </span>
            </div>
          </div>

          <div className="safe-loot-right">
            <span className="safe-loot-label">
              {session.lockedPct > 0 ? `ล็อกไว้แล้ว (${session.lockedPct}%)` : 'เป้าหมายชั้นแรก (20%)'}
            </span>
            <div className="safe-loot-value">
              <NumberFlow
                value={
                  session.lockedPct > 0
                    ? Number(session.estimatedLockedLoot || 0)
                    : Number(session.estimatedNextLoot || 0)
                }
              />
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#f4d8a8' }}>เหรียญ</span>
            </div>
          </div>
        </div>

        {/* แถบขั้นบันได 3 ชั้น */}
        <div className="safe-layers-bar">
          {LAYER_META.map((m) => {
            const done = m.layer <= Number(session.clearedLayers || 0);
            const active = status === 'CRACKING' && m.layer === Number(session.currentLayer || 1);
            const failed =
              isAlarmState && m.layer === Number(session.currentLayer || 1) && !done;
            return (
              <div
                key={m.layer}
                className={`safe-layer-chip ${done ? 'is-done' : active ? 'is-active' : ''} ${
                  failed ? 'is-failed' : ''
                }`}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {done ? (
                    <Check {...ICON_BASE} size={13} />
                  ) : active ? (
                    <Unlock {...ICON_BASE} size={12} />
                  ) : (
                    <Lock {...ICON_BASE} size={12} />
                  )}
                  <span>{m.label}</span>
                </span>
                <span>{m.pct}%</span>
              </div>
            );
          })}
        </div>

        {/* แบนเนอร์ความสูงคงที่ */}
        <div className="safe-alert-slot">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${status}-${session.currentLayer}-${session.clearedLayers}`}
              className={`safe-alert-banner ${bannerCls}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.14 }}
            >
              <span>{bannerText}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* เวทีกลางความสูงคงที่ */}
        <div className="safe-stage-slot">
          {status !== 'FINISHED' ? (
            <>
              <div className="safe-dial-stage">
                <span className="safe-dial-dir-badge">
                  {status === 'CRACKING' ? layerDirLabel : `✅ ผ่าน ${session.clearedLayers}/3 ชั้น`}
                </span>
                <span className={`safe-dial-timer-badge ${isUrgent ? 'is-urgent' : ''}`}>
                  <Clock {...ICON_BASE} size={12} />
                  <span>{secondsLeft}s</span>
                </span>
                <SafeDialCanvas
                  session={session}
                  liveAngleRef={liveAngleRef}
                  burstRef={burstRef}
                />
              </div>

              <div className="safe-controls-slot">
                {status === 'CRACKING' ? (
                  <button
                    type="button"
                    className="safe-stop-btn"
                    disabled={submitting}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleStopNeedle();
                    }}
                  >
                    <span className="safe-stop-headline">
                      <Unlock {...ICON_BASE} size={20} />
                      <span>ปลดล็อกชั้นที่ {session.currentLayer}!</span>
                    </span>
                    <span className="safe-stop-sub">
                      แตะปุ่มนี้หรือกด Spacebar ให้ตรงแถบสีมิ้นต์ (พลาดโดนปรับ -{session.failPenaltyCoins} เหรียญ)
                    </span>
                  </button>
                ) : (
                  <div className="safe-decision-grid">
                    <button
                      type="button"
                      className="safe-action-btn cashout"
                      disabled={submitting}
                      onClick={handleCashOut}
                    >
                      <span className="safe-action-title">
                        <Footprints {...ICON_BASE} size={16} />
                        <span>หอบเงินหนีเลย!</span>
                      </span>
                      <span className="safe-action-sub">
                        รับชัวร์ {session.lockedPct}% (≈ {Number(session.estimatedLockedLoot || 0).toLocaleString()} เหรียญ)
                      </span>
                    </button>

                    <button
                      type="button"
                      className="safe-action-btn risk-next"
                      disabled={submitting}
                      onClick={handleNextLayer}
                    >
                      <span className="safe-action-title">
                        <Flame {...ICON_BASE} size={16} />
                        <span>เสี่ยงงัดชั้น {session.clearedLayers + 1}!</span>
                      </span>
                      <span className="safe-action-sub">
                        ลุ้น {session.nextLayerPct}% (≈ {Number(session.estimatedNextLoot || 0).toLocaleString()}) • พลาดเสีย -{session.failPenaltyCoins}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            verdict && (
              <motion.div
                className={`court-verdict-box safe-verdict-fit ${verdict.succeeded ? 'is-win' : 'is-lose'}`}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    color: verdict.succeeded ? '#24804c' : '#c74663'
                  }}
                >
                  {verdict.succeeded ? (
                    <Trophy {...ICON_BASE} size={38} />
                  ) : (
                    <Siren {...ICON_BASE} size={38} />
                  )}
                </div>

                <div className="court-verdict-title">
                  {verdict.succeeded
                    ? verdict.clearedLayers >= 3
                      ? '💥 ตู้เซฟสุลต่านแตกกระจุย!'
                      : '🏃 หอบเงินหนีรอดหวุดหวิด!'
                    : '🚨 สัญญาณกันขโมยดังลั่นห้อง VIP!'}
                </div>

                <div className="court-verdict-money">
                  {verdict.succeeded
                    ? `+${Number(verdict.amount || 0).toLocaleString()} เหรียญ`
                    : `-${Number(verdict.penalty || 250).toLocaleString()} เหรียญ`}
                </div>

                <div className="court-verdict-sub">
                  {verdict.succeeded
                    ? `งัดผ่าน ${verdict.clearedLayers}/3 ชั้น ฉกกระเป๋า ${verdict.targetName} มาได้ ${verdict.finalPct}% สำเร็จ!`
                    : verdict.reasonCode === 'ALARM_TIMEOUT'
                      ? `หมดเวลางัดชั้นที่ ${session.currentLayer} เจ้าของห้องกลับมาจับได้ โดนปรับ -${Number(verdict.penalty || 250).toLocaleString()} เหรียญโอนให้ ${verdict.targetName}!`
                      : `กดพลาดโดนเลเซอร์กันขโมยที่ชั้นที่ ${session.currentLayer} โดนปรับ -${Number(verdict.penalty || 250).toLocaleString()} เหรียญโอนให้ ${verdict.targetName}!`}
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
                    ? `กำลังเก็บอุปกรณ์... (${returnCooldownSec})`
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