import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import NumberFlow from '@number-flow/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Swords,
  Clock,
  Flame,
  Trophy,
  Skull,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import '../styles/court-duel.css';
import '../styles/rps-duel.css';
import { rpsApi } from '../utils/rpsApi';
import { fireOutcomeEffect } from '../utils/celebrationEffects';
import { ICON_BASE } from './MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

const CHOICES = [
  { id: 'ROCK', emoji: '✊', label: 'ค้อน', beats: 'ชนะกรรไกร' },
  { id: 'SCISSORS', emoji: '✌️', label: 'กรรไกร', beats: 'ชนะกระดาษ' },
  { id: 'PAPER', emoji: '✋', label: 'กระดาษ', beats: 'ชนะค้อน' }
];

const CHOICE_MAP = {
  ROCK: { emoji: '✊', label: 'ค้อน' },
  SCISSORS: { emoji: '✌️', label: 'กรรไกร' },
  PAPER: { emoji: '✋', label: 'กระดาษ' }
};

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

  const lastSyncLocalMsRef = useRef(Date.now());
  const baseRemainingRef = useRef(0);
  const celebratedMatchIdRef = useRef('');

  const isOpen = Boolean(match && match.matchId);
  const status = match?.status || 'PICKING';
  const isChallenger = Boolean(match && match.challenger?.userId === activePlayerId);
  const isOpponent = Boolean(match && match.opponent?.userId === activePlayerId);
  const mySide = isChallenger ? match?.challenger : isOpponent ? match?.opponent : null;
  const enemySide = isChallenger ? match?.opponent : isOpponent ? match?.challenger : null;
  const isLockedOpen = isOpen && status !== 'FINISHED';

  // ล้างตัวเลือกเมื่อขึ้นยกใหม่หรือเปลี่ยนโต๊ะ
  useEffect(() => {
    if (status === 'PICKING' && !mySide?.picked) {
      setLocalChoice(null);
      setSubmittingPick(false);
    } else if (mySide?.choice) {
      setLocalChoice(mySide.choice);
    }
  }, [match?.matchId, match?.round, status, mySide?.picked, mySide?.choice]);

  // ซิงก์ตัวนับเวลาลื่นๆ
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
    }, 50);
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

  // ล็อกปุ่ม Escape ระหว่างแข่ง + บล็อก Space/Enter ช่วง 2 วิแรกหลังจบเกม
  useEffect(() => {
    if (!isOpen) return undefined;
    const blockKeys = (e) => {
      if (isLockedOpen && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
      if (status === 'FINISHED' && returnCooldownSec > 0 && (e.code === 'Space' || e.key === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockKeys, true);
    return () => window.removeEventListener('keydown', blockKeys, true);
  }, [isOpen, isLockedOpen, status, returnCooldownSec]);

  // จุดพลุเฉลิมฉลองตอนจบเกม
  useEffect(() => {
    if (!match || status !== 'FINISHED' || !match.verdict) return;
    if (celebratedMatchIdRef.current === match.matchId) return;
    celebratedMatchIdRef.current = match.matchId;

    const myWon = Boolean(match.verdict.winnerId && match.verdict.winnerId === activePlayerId);
    if (myWon) {
      fireOutcomeEffect('JACKPOT', true, '✊');
    } else {
      fireOutcomeEffect('DIVIDER', false, '✌️');
    }
  }, [match, status, activePlayerId]);

  const handlePickChoice = async (choiceId) => {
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
  };

  if (typeof document === 'undefined' || !isOpen) return null;

  const c = match.challenger;
  const o = match.opponent;
  const cName = c.nickname?.trim() || c.displayName;
  const oName = o.nickname?.trim() || o.displayName;
  const winsNeeded = Number(match.winsNeeded || 2);
  const ties = Number(match.ties || 0);
  const stakePct = Number(match.stakePct || 25);
  const multiplier = Number(match.multiplier || 1);
  const secondsLeft = Math.ceil(displayRemainingMs / 1000);
  const chosenId = localChoice || mySide?.choice || null;
  const hasPicked = Boolean(chosenId || mySide?.picked);

  const lastOut = match.lastRoundOutcome;
  const iWonLastRound =
    (lastOut === 'CHALLENGER' && isChallenger) || (lastOut === 'OPPONENT' && isOpponent);
  const isTieLastRound = lastOut === 'TIE';

  // แบนเนอร์เดียวความสูงคงที่ (ไม่ขยับเลย์เอาต์หน้าต่าง)
  let bannerKey = `pick-${match.round}-${hasPicked ? 'y' : 'n'}-${enemySide?.picked ? 'ey' : 'en'}`;
  let bannerCls = 'tip';
  let bannerText = '✊✌️✋ เลือกอาวุธในใจให้ทัน 10 วินาที (ไม่เลือกจะสุ่มให้อัตโนมัติ)';

  if (status === 'PICKING') {
    if (hasPicked && !enemySide?.picked) {
      bannerText = `ล็อกอาวุธ ${CHOICE_MAP[chosenId]?.emoji || ''} เรียบร้อย! รออีกฝั่งเลือก...`;
    } else if (!hasPicked && enemySide?.picked) {
      bannerText = '⚡ อีกฝั่งล็อกอาวุธแล้ว! รีบเลือกด่วนเลยค่ะ!';
    } else if (ties > 0) {
      bannerCls = 'tie-hot';
      bannerText = `🔥 เสมอสะสม ${ties} ครั้ง! เดิมพันพุ่งเป็น ${stakePct}% (×${multiplier.toFixed(2)})!!`;
    }
  } else if (status === 'REVEALING') {
    bannerKey = `reveal-${match.round}-${lastOut}`;
    if (isTieLastRound) {
      bannerCls = 'tie-hot';
      bannerText = `🔥 เสมอกัน!! เดิมพันพุ่งขึ้น +25% ➔ ${stakePct}% ของทรัพย์สินทั้งหมด!`;
    } else if (iWonLastRound) {
      bannerCls = 'round-win';
      bannerText = '✨ คุณชนะยกนี้! รับไป 1 แต้ม!';
    } else {
      bannerCls = 'round-lose';
      bannerText = '💥 อีกฝั่งชนะยกนี้! ตั้งหลักลุยยกต่อไป!';
    }
  } else if (status === 'FINISHED') {
    bannerKey = 'finished';
    bannerCls = 'tip';
    bannerText = '📜 การดวลเป่ายิ้งฉุบสิ้นสุดลงแล้ว';
  }

  const verdict = match.verdict;
  const didIWin = Boolean(verdict?.winnerId && verdict.winnerId === activePlayerId);
  const cHand = CHOICE_MAP[c.choice] || { emoji: '❓', label: 'กำลังเปิด' };
  const oHand = CHOICE_MAP[o.choice] || { emoji: '❓', label: 'กำลังเปิด' };

  return createPortal(
    <div className="rps-duel-overlay" role="dialog" aria-modal="true" aria-label="โต๊ะดวลเป่ายิ้งฉุบคาเฟ่">
      <motion.div
        className={`rps-duel-modal ${ties > 0 ? 'is-escalated' : ''}`}
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      >
        <div className="rps-modal-bg-fx" aria-hidden="true">
          <div className="rps-bg-aura left" />
          <div className="rps-bg-aura right" />
        </div>

        {/* แถบหัวหน้าต่าง */}
        <div className="rps-duel-header">
          <span className="rps-duel-badge">
            <Swords {...ICON_BASE} size={14} />
            <span>เป่ายิ้งฉุบเดิมพัน • Best of 3</span>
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

        {/* แถบคู่กรณี ผู้ท้าชิง (ชมพูพาสเทล) vs คู่ท้าชิง (ฟ้าพาสเทล) */}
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
              <span className={`court-timer-pill ${secondsLeft <= 3 ? 'urgent' : ''}`}>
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
              transition={{ duration: 0.16 }}
            >
              {bannerCls === 'tie-hot' && <Flame {...ICON_BASE} size={14} style={{ flexShrink: 0 }} />}
              {bannerCls === 'round-win' && <Sparkles {...ICON_BASE} size={14} style={{ flexShrink: 0 }} />}
              <span>{bannerText}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* เวทีกลางความสูงคงที่ */}
        <div className="rps-stage-slot">
          {/* 1. ขั้นเลือกอาวุธ 3 ใบ */}
          {status === 'PICKING' && (
            <div className="rps-pick-stage">
              <div className="rps-status-duet">
                <div className={`rps-hand-status-box ${c.picked ? 'is-ready' : ''}`}>
                  <span className="rps-hand-mystery-icon">
                    {isChallenger && chosenId ? CHOICE_MAP[chosenId]?.emoji : c.picked ? '🔒' : '🤔'}
                  </span>
                  <span className="rps-hand-status-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {c.picked && <CheckCircle2 {...ICON_BASE} size={12} color="#24804c" />}
                    <span>{cName}: {c.picked ? 'ล็อกแล้ว' : 'กำลังคิด...'}</span>
                  </span>
                </div>

                <div className={`rps-hand-status-box ${o.picked ? 'is-ready' : ''}`}>
                  <span className="rps-hand-mystery-icon">
                    {isOpponent && chosenId ? CHOICE_MAP[chosenId]?.emoji : o.picked ? '🔒' : '🤔'}
                  </span>
                  <span className="rps-hand-status-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {o.picked && <CheckCircle2 {...ICON_BASE} size={12} color="#24804c" />}
                    <span>{oName}: {o.picked ? 'ล็อกแล้ว' : 'กำลังคิด...'}</span>
                  </span>
                </div>
              </div>

              <div className="rps-choices-grid">
                {CHOICES.map((item) => {
                  const selected = chosenId === item.id;
                  const dimmed = Boolean(chosenId && !selected);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`rps-choice-card ${selected ? 'is-selected' : ''} ${
                        isOpponent ? 'for-opponent' : ''
                      } ${dimmed ? 'is-dimmed' : ''}`}
                      disabled={hasPicked || submittingPick}
                      onClick={() => handlePickChoice(item.id)}
                    >
                      <span className="rps-choice-emoji">{item.emoji}</span>
                      <span className="rps-choice-name">{item.label}</span>
                      <span className="rps-choice-beats">{item.beats}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. ขั้นเฉลยปะทะมือทั้ง 2 ฝั่ง */}
          {status === 'REVEALING' && (
            <motion.div
              key={`rev-${match.round}-${ties}`}
              className="rps-reveal-stage"
              initial={{ opacity: 0.5, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            >
              <div className="rps-reveal-clash-row">
                <motion.div
                  className={`rps-reveal-hand-card side-left ${
                    lastOut === 'CHALLENGER'
                      ? 'is-round-winner'
                      : lastOut === 'OPPONENT'
                        ? 'is-round-loser'
                        : ''
                  }`}
                  initial={{ x: -34, rotate: -14, scale: 0.86 }}
                  animate={{ x: 0, rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                >
                  <span className="rps-reveal-big-emoji">{cHand.emoji}</span>
                  <span className="rps-reveal-hand-name">
                    {cName} • {cHand.label}
                  </span>
                </motion.div>

                <motion.div
                  className="rps-reveal-clash-burst"
                  initial={{ scale: 0.4, rotate: -20 }}
                  animate={{ scale: [1.35, 1], rotate: 0 }}
                  transition={{ duration: 0.28 }}
                >
                  {isTieLastRound ? '🔥' : '💥'}
                </motion.div>

                <motion.div
                  className={`rps-reveal-hand-card side-right ${
                    lastOut === 'OPPONENT'
                      ? 'is-round-winner'
                      : lastOut === 'CHALLENGER'
                        ? 'is-round-loser'
                        : ''
                  }`}
                  initial={{ x: 34, rotate: 14, scale: 0.86 }}
                  animate={{ x: 0, rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                >
                  <span className="rps-reveal-big-emoji">{oHand.emoji}</span>
                  <span className="rps-reveal-hand-name">
                    {oName} • {oHand.label}
                  </span>
                </motion.div>
              </div>

              <div className="rps-reveal-caption">
                {isTieLastRound
                  ? `เสมอกัน! อัตราเดิมพันพุ่งขึ้นเป็น ${stakePct}% (×${multiplier.toFixed(2)}) — เตรียมลุยยกต่อไป!`
                  : lastOut === 'CHALLENGER'
                    ? `${cName} ชนะยกนี้ด้วย${cHand.label}! (${c.score} - ${o.score})`
                    : `${oName} ชนะยกนี้ด้วย${oHand.label}! (${c.score} - ${o.score})`}
              </div>
            </motion.div>
          )}

          {/* 3. ขั้นสรุปผลแพ้–ชนะ (ล็อกปุ่มกลับ 2 วิ กันเผลอกดข้าม) */}
          {status === 'FINISHED' && verdict && (
            <motion.div
              className={`court-verdict-box ${didIWin ? 'is-win' : 'is-lose'}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            >
              <div style={{ display: 'inline-flex', color: didIWin ? '#24804c' : '#c74663' }}>
                {didIWin ? <Trophy {...ICON_BASE} size={36} /> : <Skull {...ICON_BASE} size={36} />}
              </div>

              <div className="court-verdict-title">
                {didIWin ? '🏆 ชนะศึกเป่ายิ้งฉุบคาเฟ่!' : '💥 แพ้ศึกเป่ายิ้งฉุบคาเฟ่!'}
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
          )}
        </div>
      </motion.div>
    </div>,
    document.body
  );
}