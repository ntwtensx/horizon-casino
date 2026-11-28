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

  const pendingTapsRef = useRef(0);
  const lastSyncLocalMsRef = useRef(Date.now());
  const baseRemainingRef = useRef(0);
  const celebratedMatchIdRef = useRef('');

  const isOpen = Boolean(match && match.matchId);
  const status = match?.status || 'READY_WAIT';
  const isPlaintiff = Boolean(match && match.plaintiff?.userId === activePlayerId);
  const isDefendant = Boolean(match && match.defendant?.userId === activePlayerId);
  const mySide = isPlaintiff ? match?.plaintiff : isDefendant ? match?.defendant : null;
  const isLockedOpen = isOpen && status !== 'FINISHED';

  // ซิงก์ตัวนับเวลาลื่นๆ ระหว่างรอแพ็กเก็ตจากเซิร์ฟเวอร์
  useEffect(() => {
    if (!match) return;
    baseRemainingRef.current = Math.max(0, Number(match.remainingMs || 0));
    lastSyncLocalMsRef.current = Date.now();
    setDisplayRemainingMs(baseRemainingRef.current);
  }, [match?.matchId, match?.status, match?.remainingMs, match?.serverNowMs]);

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
    setSparks((prev) => [...prev.slice(-7), { id, x: xPct, y: yPct }]);
    setTimeout(() => {
      setSparks((prev) => prev.filter((s) => s.id !== id));
    }, 460);
  }, []);

  const registerTap = useCallback(
    (xPct = 50, yPct = 50) => {
      if (status !== 'FIGHTING') return;
      pendingTapsRef.current = Math.min(16, pendingTapsRef.current + 1);
      spawnSpark(xPct, yPct);
    },
    [status, spawnSpark]
  );

  // รองรับกด Spacebar รัวๆ บนคอม (บล็อกการกดแช่ e.repeat)
  useEffect(() => {
    if (status !== 'FIGHTING') return undefined;
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        registerTap(30 + Math.random() * 40, 35 + Math.random() * 30);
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

  return createPortal(
    <div className="court-duel-overlay" role="dialog" aria-modal="true" aria-label="การดวลชั้นศาลคาเฟ่">
      <motion.div
        className={`court-duel-modal ${isSuddenDeath ? 'is-sudden-death' : ''}`}
        initial={{ opacity: 0, scale: 0.9, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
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
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f7dca0' }}>เหรียญ</span>
            </div>
          </div>

          <div className="court-stake-right">
            <span className="court-mult-pill">ทวีคูณ ×{Number(match.multiplier || 1).toFixed(2)}</span>
            <span className="court-clicks-meta">
              คลิกรวม {Number(match.totalClicks || 0).toLocaleString()} ครั้ง
            </span>
          </div>
        </div>

        {/* การ์ดคู่กรณี โจทก์ vs จำเลย */}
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
              <span className="court-fighter-role">โจทก์ (แดง){isPlaintiff ? ' • คุณ' : ''}</span>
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

        {/* แบนเนอร์ Sudden Death หรือ สกิลบอส */}
        {isSuddenDeath && status === 'FIGHTING' && (
          <div className="court-alert-banner sudden">
            <Flame {...ICON_BASE} size={15} />
            <span>SUDDEN DEATH! 5 วินาทีสุดท้าย — แรงดันต่อคลิกพุ่ง ×2 เท่า!!</span>
          </div>
        )}

        {match.botSkillBanner && status !== 'FINISHED' && (
          <div className="court-alert-banner boss-taunt">
            <Bot {...ICON_BASE} size={15} />
            <span>{match.botSkillBanner}</span>
          </div>
        )}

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
              initial={{ scale: 1.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 20 }}
            >
              {countdownNum}
            </motion.div>
            <div className="court-countdown-sub">
              เตรียมนิ้วให้พร้อม!! คุณคือฝั่ง{isPlaintiff ? 'แดง (ดันไปทางขวา →)' : 'ฟ้า (ดันไปทางซ้าย ←)'}
            </div>
          </div>
        )}

        {/* 3. ขั้นรัวคลิกดันสี */}
        {status === 'FIGHTING' && (
          <div className="court-arena-wrap">
            <div className="court-tug-track">
              <motion.div
                className="court-tug-plaintiff-fill"
                animate={{ width: `${barPct}%` }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
              <div className="court-tug-mid-mark" />
              <motion.div
                className="court-tug-clash-pin"
                animate={{ left: `${barPct}%` }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              >
                ⚖️
              </motion.div>
              <div className="court-tug-pct-labels">
                <span>{plPct}%</span>
                <span>{defPct}%</span>
              </div>
            </div>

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
              <span className="court-spam-headline" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Hand {...ICON_BASE} size={22} />
                <span>รัวแตะตรงนี้! ดันให้พ้นเขต!</span>
              </span>
              <span className="court-spam-hint">
                <Zap {...ICON_BASE} size={12} style={{ verticalAlign: -2 }} /> กดแตะรัวๆ หรือเคาะ Spacebar (ทุกคลิกทวีคูณค่าเสียหาย!)
              </span>

              {sparks.map((s) => (
                <span
                  key={s.id}
                  className="court-tap-spark"
                  style={{ left: `${s.x}%`, top: `${s.y}%` }}
                >
                  +1 ⚖️
                </span>
              ))}
            </button>
          </div>
        )}

        {/* 4. ขั้นสรุปคำพิพากษา */}
        {status === 'FINISHED' && verdict && (
          <motion.div
            className={`court-verdict-box ${isDraw ? 'is-draw' : didIWin ? 'is-win' : 'is-lose'}`}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          >
            <div style={{ display: 'inline-flex', color: isDraw ? '#866d64' : didIWin ? '#1b7a44' : '#c42744' }}>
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
      </motion.div>
    </div>,
    document.body
  );
}