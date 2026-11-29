import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, Hand, Clock, Sparkles, Flame } from 'lucide-react';
import '../styles/micro-events.css';
import { microApi } from '../utils/microApi';
import { fireOutcomeEffect } from '../utils/celebrationEffects';
import { ICON_BASE } from './MotionPrimitives.jsx';

// ==========================================
// 1. 🦟 ตบยุงในคาเฟ่ (บินซิกแซ็ก 3.8 วิ • โควตาตบ 2 ครั้ง)
// ==========================================
function MosquitoMicroGame({ config, disabled, onSubmit }) {
  const durationMs = Number(config?.durationMs || 3800);
  const maxSwats = Number(config?.maxSwats || 2);

  const [swatsLeft, setSwatsLeft] = useState(maxSwats);
  const [timePct, setTimePct] = useState(100);
  const [pos, setPos] = useState({ x: 50, y: 50, flip: 1 });
  const [slapFx, setSlapFx] = useState(null);

  const doneRef = useRef(false);
  const swatsRef = useRef(maxSwats);

  useEffect(() => {
    doneRef.current = false;
    swatsRef.current = maxSwats;
    setSwatsLeft(maxSwats);
    setTimePct(100);

    const startMs = performance.now();
    let x = 22 + Math.random() * 56;
    let y = 26 + Math.random() * 48;
    let vx = (Math.random() < 0.5 ? 1 : -1) * (0.045 + Math.random() * 0.025);
    let vy = (Math.random() < 0.5 ? 1 : -1) * (0.038 + Math.random() * 0.025);
    let nextZigzagMs = startMs + 360;
    let lastMs = startMs;
    let rafId = 0;

    const tick = (now) => {
      if (doneRef.current) return;
      const dt = Math.min(40, now - lastMs);
      lastMs = now;
      const elapsed = now - startMs;

      if (elapsed >= durationMs) {
        doneRef.current = true;
        setTimePct(0);
        onSubmit({ outcome: 'TIMEOUT' });
        return;
      }

      if (now >= nextZigzagMs) {
        vx = (Math.random() - 0.5) * 0.13;
        vy = (Math.random() - 0.5) * 0.11;
        if (Math.abs(vx) < 0.032) vx = vx >= 0 ? 0.042 : -0.042;
        if (Math.abs(vy) < 0.026) vy = vy >= 0 ? 0.034 : -0.034;
        nextZigzagMs = now + 320 + Math.random() * 340;
      }

      x += vx * dt;
      y += vy * dt;

      if (x < 10) {
        x = 10;
        vx = Math.abs(vx);
      } else if (x > 90) {
        x = 90;
        vx = -Math.abs(vx);
      }
      if (y < 18) {
        y = 18;
        vy = Math.abs(vy);
      } else if (y > 82) {
        y = 82;
        vy = -Math.abs(vy);
      }

      setPos({ x, y, flip: vx >= 0 ? 1 : -1 });
      setTimePct(Math.max(0, 100 - (elapsed / durationMs) * 100));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, maxSwats, onSubmit]);

  const handleHitMosquito = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (doneRef.current || disabled) return;
    doneRef.current = true;
    setSlapFx({ id: Date.now(), x: pos.x, y: pos.y, hit: true, text: '💥 แปะ! โดนเต็มๆ!' });
    onSubmit({ outcome: 'HIT' });
  };

  const handleMissStage = (e) => {
    e.preventDefault();
    if (doneRef.current || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(15, Math.min(85, ((e.clientY - rect.top) / rect.height) * 100));

    const nextSwats = Math.max(0, swatsRef.current - 1);
    swatsRef.current = nextSwats;
    setSwatsLeft(nextSwats);
    setSlapFx({ id: Date.now(), x: xPct, y: yPct, hit: false, text: '💨 วืด!' });

    if (nextSwats <= 0) {
      doneRef.current = true;
      onSubmit({ outcome: 'MISS' });
    }
  };

  return (
    <div className="micro-arena-box">
      <div className="micro-arena-top">
        <span>🦟 จิ้มตบเจ้ายุงกลางอากาศให้โดน!</span>
        <span className={`micro-pill-tag ${swatsLeft <= 1 ? 'urgent' : ''}`}>
          👋 เหลือโอกาสตบ {swatsLeft}/{maxSwats}
        </span>
      </div>

      <div className="micro-mosquito-stage" onPointerDown={handleMissStage}>
        <div className="micro-mosquito-timer-bar" style={{ width: `${timePct}%` }} />

        <button
          type="button"
          className="micro-mosquito-target"
          style={{
            left: `${pos.x}%`,
            top: `${pos.y}%`,
            transform: `scaleX(${pos.flip})`
          }}
          disabled={disabled}
          onPointerDown={handleHitMosquito}
          aria-label="ตบยุง"
        >
          🦟
        </button>

        {slapFx && (
          <span
            key={slapFx.id}
            className={`micro-slap-fx ${slapFx.hit ? 'is-hit' : 'is-miss'}`}
            style={{ left: `${slapFx.x}%`, top: `${slapFx.y}%` }}
          >
            {slapFx.text}
          </span>
        )}
      </div>
    </div>
  );
}

// ==========================================
// 2. 🥤 ตู้กดน้ำกินเหรียญ (เกจปังย่า 2 จังหวะ + แถบทองแคบ 8%)
// ==========================================
function VendingPangyaGame({ config, disabled, onSubmit }) {
  const powerMin = Number(config?.powerMin ?? 58);
  const powerMax = Number(config?.powerMax ?? 84);
  const impactCenter = Number(config?.impactCenter ?? 19);
  const impactHalf = Number(config?.impactHalfWidth ?? 4.0);
  const goodHalf = Number(config?.goodHalfWidth ?? 9.5);
  const barSpeed = Number(config?.barSpeedPctPerSec ?? 128);
  const returnSpeed = Number(config?.returnSpeedPctPerSec ?? 145);
  const timeoutMs = Number(config?.timeoutMs ?? 12000);

  // phase: IDLE -> CHARGING (0->100%) -> RETURNING (powerPct->0%) -> DONE
  const [phase, setPhase] = useState('IDLE');
  const [cursorPct, setCursorPct] = useState(0);
  const [lockedPower, setLockedPower] = useState(null);
  const [secLeft, setSecLeft] = useState(Math.ceil(timeoutMs / 1000));

  const phaseRef = useRef('IDLE');
  const cursorRef = useRef(0);
  const lockedPowerRef = useRef(null);
  const doneRef = useRef(false);

  // ตัวนับเวลาสูงสุด 12 วิกันยืนค้างหน้าตู้
  useEffect(() => {
    const startMs = Date.now();
    const id = setInterval(() => {
      if (doneRef.current) return;
      const rem = Math.max(0, timeoutMs - (Date.now() - startMs));
      setSecLeft(Math.ceil(rem / 1000));
      if (rem <= 0) {
        doneRef.current = true;
        phaseRef.current = 'DONE';
        setPhase('DONE');
        onSubmit({ timedOut: true });
      }
    }, 100);
    return () => clearInterval(id);
  }, [timeoutMs, onSubmit]);

  // ลูปเกจปังย่า 60 FPS
  useEffect(() => {
    if (phase !== 'CHARGING' && phase !== 'RETURNING') return undefined;
    let lastMs = performance.now();
    let rafId = 0;

    const tick = (now) => {
      if (doneRef.current) return;
      const dtSec = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      if (phaseRef.current === 'CHARGING') {
        const next = Math.min(100, cursorRef.current + barSpeed * dtSec);
        cursorRef.current = next;
        setCursorPct(next);
        if (next >= 100) {
          doneRef.current = true;
          phaseRef.current = 'DONE';
          setPhase('DONE');
          setLockedPower(100);
          onSubmit({ powerPct: 100, impactPct: null });
          return;
        }
      } else if (phaseRef.current === 'RETURNING') {
        const next = Math.max(0, cursorRef.current - returnSpeed * dtSec);
        cursorRef.current = next;
        setCursorPct(next);
        if (next <= 0) {
          doneRef.current = true;
          phaseRef.current = 'DONE';
          setPhase('DONE');
          onSubmit({ powerPct: lockedPowerRef.current, impactPct: 0 });
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, barSpeed, returnSpeed, onSubmit]);

  const handlePressAction = useCallback(() => {
    if (doneRef.current || disabled) return;

    if (phaseRef.current === 'IDLE') {
      cursorRef.current = 0;
      setCursorPct(0);
      phaseRef.current = 'CHARGING';
      setPhase('CHARGING');
      return;
    }

    if (phaseRef.current === 'CHARGING') {
      const p = Number(cursorRef.current.toFixed(1));
      lockedPowerRef.current = p;
      setLockedPower(p);

      // แรงเบาไปหรือแรงเกินจนตู้ร้าว -> ตัดสินทันที!
      if (p < powerMin || p > powerMax) {
        doneRef.current = true;
        phaseRef.current = 'DONE';
        setPhase('DONE');
        onSubmit({ powerPct: p, impactPct: null });
        return;
      }

      // แรงกำลังสวย -> ตีกลับให้กดแถบปังย่าสีทองแคบๆ!
      phaseRef.current = 'RETURNING';
      setPhase('RETURNING');
      return;
    }

    if (phaseRef.current === 'RETURNING') {
      const imp = Number(cursorRef.current.toFixed(1));
      doneRef.current = true;
      phaseRef.current = 'DONE';
      setPhase('DONE');
      onSubmit({ powerPct: lockedPowerRef.current, impactPct: imp });
    }
  }, [disabled, powerMin, powerMax, onSubmit]);

  // รองรับกด Spacebar เล่นปังย่าบนคอม
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat && !doneRef.current) {
        e.preventDefault();
        handlePressAction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePressAction]);

  const goodLeft = Math.max(0, impactCenter - goodHalf);
  const goodWidth = Math.min(100 - goodLeft, goodHalf * 2);
  const sweetLeft = Math.max(0, impactCenter - impactHalf);
  const sweetWidth = Math.min(100 - sweetLeft, impactHalf * 2);

  const stepHeadline =
    phase === 'IDLE'
      ? 'ขั้นตอน 1/3: กดปุ่มเพื่อเริ่มชาร์จแรงทุบตู้'
      : phase === 'CHARGING'
        ? `ขั้นตอน 2/3: กดล็อกแรงในช่วงสีฟ้า (${powerMin}%–${powerMax}%)`
        : 'ขั้นตอน 3/3: ตีกลับแล้ว!! กดเข้าแถบทอง PANGYA!';

  const btnLabel =
    phase === 'IDLE'
      ? '⚡ เริ่มชาร์จแรงทุบตู้! (หรือ Spacebar)'
      : phase === 'CHARGING'
        ? '🎯 ล็อกแรงทุบตอนนี้!'
        : '✨ กดปังย่าเข้าแถบทอง!!';

  const btnTone =
    phase === 'IDLE' ? 'tone-start' : phase === 'CHARGING' ? 'tone-power' : 'tone-impact';

  return (
    <div className="micro-arena-box">
      <div className="micro-arena-top">
        <span>🥤 ตู้กดน้ำปังย่า (แถบทองกว้าง 8%)</span>
        <span className={`micro-pill-tag ${secLeft <= 4 ? 'urgent' : ''}`}>
          <Clock {...ICON_BASE} size={11} /> {secLeft}s
        </span>
      </div>

      <div className="micro-vending-wrap">
        <div className="micro-vending-scene">
          <motion.span
            className="micro-vending-machine-icon"
            animate={phase === 'RETURNING' ? { x: [-3, 3, -2, 2, 0] } : { x: 0 }}
            transition={{ duration: 0.25 }}
          >
            🥤
          </motion.span>
          <div className="micro-vending-steps">
            <div className="micro-vending-step-main">{stepHeadline}</div>
            <div className="micro-vending-step-sub">
              ✨ PANGYA +{config?.rewardPangya || 240} • เฉียด +{config?.rewardGood || 85} • พลาด/ตู้ร้าว -
              {config?.penaltyMissImpact || 115} ถึง -{config?.penaltyOverpower || 135}
            </div>
          </div>
        </div>

        <div className="pangya-gauge-shell">
          <div className="pangya-zone-good" style={{ left: `${goodLeft}%`, width: `${goodWidth}%` }} />
          <div className="pangya-zone-sweet" style={{ left: `${sweetLeft}%`, width: `${sweetWidth}%` }} />
          <div
            className="pangya-zone-power"
            style={{ left: `${powerMin}%`, width: `${powerMax - powerMin}%` }}
          />
          <div className="pangya-zone-danger" style={{ left: `${powerMax}%` }} />

          {lockedPower !== null && (
            <div className="pangya-locked-power-pin" style={{ left: `${lockedPower}%` }} />
          )}

          <div className="pangya-cursor" style={{ left: `${cursorPct}%` }} />
        </div>

        <div className="pangya-labels-row">
          <span>✨ แถบทอง PANGYA!</span>
          <span>💙 โซนแรงพอดี ({powerMin}–{powerMax}%)</span>
          <span>💥 ตู้ร้าว</span>
        </div>

        <button
          type="button"
          className={`micro-big-action-btn ${btnTone}`}
          disabled={disabled || phase === 'DONE'}
          onPointerDown={(e) => {
            e.preventDefault();
            handlePressAction();
          }}
        >
          <Zap {...ICON_BASE} size={16} />
          <span>{btnLabel}</span>
        </button>
      </div>
    </div>
  );
}

// ==========================================
// 3. 🐈 แมวส้มเขี่ยแก้วขอบโต๊ะ (ระวังท่าหลอก 0–2 ครั้ง ➔ คว้าใน 880ms)
// ==========================================
function OrangeCatCupGame({ config, disabled, onSubmit }) {
  const feintCount = Number(config?.feintCount ?? 1);
  const catchWindowMs = Number(config?.catchWindowMs ?? 880);

  // stage: STARE | FEINT | FALLING | DONE
  const [stage, setStage] = useState('STARE');
  const [feintSeq, setFeintSeq] = useState(0);

  const stageRef = useRef('STARE');
  const dropStartedAtRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => {
    doneRef.current = false;
    stageRef.current = 'STARE';
    setStage('STARE');

    const timers = [];
    let delay = 850 + Math.floor(Math.random() * 450);

    for (let i = 0; i < feintCount; i += 1) {
      const idx = i + 1;
      timers.push(
        setTimeout(() => {
          if (doneRef.current) return;
          stageRef.current = 'FEINT';
          setStage('FEINT');
          setFeintSeq(idx);
        }, delay)
      );
      delay += 420;
      timers.push(
        setTimeout(() => {
          if (doneRef.current) return;
          stageRef.current = 'STARE';
          setStage('STARE');
        }, delay)
      );
      delay += 680 + Math.floor(Math.random() * 560);
    }

    // จังหวะผลักแก้วตกจริง!
    timers.push(
      setTimeout(() => {
        if (doneRef.current) return;
        stageRef.current = 'FALLING';
        dropStartedAtRef.current = performance.now();
        setStage('FALLING');
      }, delay)
    );

    // หมดเวลาคว้า -> แก้วแตก!
    timers.push(
      setTimeout(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        stageRef.current = 'DONE';
        setStage('DONE');
        onSubmit({ outcome: 'DROPPED', reactionMs: catchWindowMs + 100 });
      }, delay + catchWindowMs)
    );

    return () => timers.forEach((t) => clearTimeout(t));
  }, [feintCount, catchWindowMs, onSubmit]);

  const handleCatch = useCallback(() => {
    if (doneRef.current || disabled) return;
    doneRef.current = true;

    if (stageRef.current === 'FALLING') {
      const reactionMs = Math.max(90, Math.round(performance.now() - dropStartedAtRef.current));
      stageRef.current = 'DONE';
      setStage('DONE');
      onSubmit({ outcome: 'CAUGHT', reactionMs });
      return;
    }

    // กดก่อนตอนแมวยังไม่ผลักจริง -> โดนแมวหลอก!
    stageRef.current = 'DONE';
    setStage('DONE');
    onSubmit({ outcome: 'EARLY', reactionMs: 0 });
  }, [disabled, onSubmit]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat && !doneRef.current) {
        e.preventDefault();
        handleCatch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCatch]);

  const speechText =
    stage === 'FALLING'
      ? '⚡ ผลักตกแล้ว!! รีบคว้า!!'
      : stage === 'FEINT'
        ? '😏 แกล้งขยับอุ้งเท้า...'
        : '👀 จ้องตาเขม็ง... อย่าเพิ่งกด!';

  return (
    <div className="micro-arena-box">
      <div className="micro-arena-top">
        <span>🐈 รอแมวส้มผลักแก้วตกแล้วค่อยกดคว้า!</span>
        <span className={`micro-pill-tag ${stage === 'FALLING' ? 'urgent' : ''}`}>
          {stage === 'FALLING' ? '⚡ คว้าเลย!' : '⏳ ระวังโดนหลอก'}
        </span>
      </div>

      <div className="micro-cat-stage">
        <div className="micro-cat-table-edge" />

        <span className={`micro-cat-speech ${stage === 'FALLING' ? 'is-drop' : ''}`}>
          {speechText}
        </span>

        <motion.span
          className="micro-cat-actor"
          animate={
            stage === 'FALLING'
              ? { x: 26, rotate: 10 }
              : stage === 'FEINT'
                ? { x: [0, 12, 0], rotate: [0, 6, 0] }
                : { x: 0, rotate: 0 }
          }
          transition={{ duration: 0.22 }}
        >
          🐈
        </motion.span>

        <motion.span
          key={`cup-${stage}-${feintSeq}`}
          className="micro-cat-cup"
          animate={
            stage === 'FALLING'
              ? { x: 48, y: 28, rotate: 58 }
              : stage === 'FEINT'
                ? { x: [0, 5, 0], rotate: [0, 8, -4, 0] }
                : { x: 0, y: 0, rotate: 0 }
          }
          transition={{ duration: stage === 'FALLING' ? 0.55 : 0.28, ease: 'easeIn' }}
        >
          ☕
        </motion.span>
      </div>

      <button
        type="button"
        className={`micro-big-action-btn ${
          stage === 'FALLING' ? 'tone-catch-now' : 'tone-catch-wait'
        }`}
        disabled={disabled || stage === 'DONE'}
        onPointerDown={(e) => {
          e.preventDefault();
          handleCatch();
        }}
      >
        <Hand {...ICON_BASE} size={17} />
        <span>
          {stage === 'FALLING'
            ? '🙌 คว้าแก้วกาแฟเดี๋ยวนี้!! (หรือ Spacebar)'
            : '⏳ รอจังหวะตก... (กดก่อนโดนหลอก -60)'}
        </span>
      </button>
    </div>
  );
}

// ==========================================
// 🧩 ตัวคุมไมโครอีเวนท์บนการ์ด EventDisplay
// ==========================================
export default function MicroEventArena({
  microEvent,
  activePlayer,
  verifiedPin,
  resolvedData,
  onResolved
}) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const submittedMicroIdRef = useRef('');

  const handleSubmitResult = useCallback(
    async (payload) => {
      if (!microEvent?.microId || !activePlayer?.userId) return;
      if (submittedMicroIdRef.current === microEvent.microId) return;
      submittedMicroIdRef.current = microEvent.microId;

      setSubmitting(true);
      setErrorMsg('');

      const res = await microApi.resolve({
        userId: activePlayer.userId,
        pin: verifiedPin,
        microId: microEvent.microId,
        payload
      });
      setSubmitting(false);

      if (!res?.ok) {
        setErrorMsg(res?.error || 'ไม่สามารถบันทึกผลไมโครอีเวนท์ได้ค่ะ');
        // ปลดล็อกฝั่ง App เพื่อไม่ให้ค้างคันโยก
        onResolved?.({
          microId: microEvent.microId,
          failedRequest: true,
          error: res?.error || 'หมดเวลา'
        });
        return;
      }

      const grade = res.result?.grade;
      if (grade === 'JACKPOT') {
        fireOutcomeEffect('JACKPOT', true, '✨');
      } else if (grade === 'WIN') {
        fireOutcomeEffect('WIN', false, '🪙');
      } else {
        fireOutcomeEffect('TAX', false, '💥');
      }

      onResolved?.({
        microId: microEvent.microId,
        ...res
      });
    },
    [microEvent?.microId, activePlayer?.userId, verifiedPin, onResolved]
  );

  if (!microEvent?.microId) return null;

  // แสดงสรุปผลเมื่อเล่นจบแล้ว
  if (resolvedData && resolvedData.microId === microEvent.microId) {
    if (resolvedData.failedRequest) {
      return (
        <div className="micro-result-banner is-lose">
          <div className="micro-result-badge">⚠️ {resolvedData.error || 'ไมโครอีเวนท์หมดเวลาแล้วค่ะ'}</div>
        </div>
      );
    }

    const r = resolvedData.result || {};
    const delta = Number(r.delta || 0);
    const toneClass =
      r.grade === 'JACKPOT' ? 'is-jackpot' : r.grade === 'WIN' ? 'is-win' : 'is-lose';

    return (
      <motion.div
        className={`micro-result-banner ${toneClass}`}
        initial={{ opacity: 0, scale: 0.94, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
      >
        <div className="micro-result-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          {r.grade === 'JACKPOT' ? (
            <Sparkles {...ICON_BASE} size={14} />
          ) : r.grade === 'LOSE' ? (
            <Flame {...ICON_BASE} size={14} />
          ) : null}
          <span>{r.badge}</span>
        </div>
        <div className="micro-result-headline">{r.headline}</div>
        <div className="micro-result-delta">
          {delta > 0 ? `+${delta.toLocaleString()} เหรียญทอง` : `${delta.toLocaleString()} เหรียญทอง`}
        </div>
        {r.detail && <div className="micro-result-detail">{r.detail}</div>}
      </motion.div>
    );
  }

  return (
    <>
      {errorMsg && <div className="court-picker-error">{errorMsg}</div>}
      {microEvent.kind === 'MOSQUITO' && (
        <MosquitoMicroGame
          key={microEvent.microId}
          config={microEvent.config}
          disabled={submitting}
          onSubmit={handleSubmitResult}
        />
      )}
      {microEvent.kind === 'VENDING' && (
        <VendingPangyaGame
          key={microEvent.microId}
          config={microEvent.config}
          disabled={submitting}
          onSubmit={handleSubmitResult}
        />
      )}
      {microEvent.kind === 'CAT_CUP' && (
        <OrangeCatCupGame
          key={microEvent.microId}
          config={microEvent.config}
          disabled={submitting}
          onSubmit={handleSubmitResult}
        />
      )}
    </>
  );
}