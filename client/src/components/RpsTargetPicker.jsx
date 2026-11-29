import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Swords,
  RefreshCw,
  Bot,
  Wallet,
  Landmark,
  Users,
  Zap,
  Sparkles,
  Lock,
  X
} from 'lucide-react';
import '../styles/court-duel.css';
import '../styles/rps-duel.css';
import { rpsApi } from '../utils/rpsApi';
import { ICON_BASE } from './MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

function estimateStake25(player, minCoins = 150) {
  const wallet = Math.max(0, Number(player?.walletBalance || 0));
  const bank = Math.max(0, Number(player?.bankBalance || 0));
  return Math.max(minCoins, Math.round((wallet + bank) * 0.25));
}

export default function RpsTargetPicker({
  isOpen,
  activePlayer,
  verifiedPin,
  onlineUserIds = [],
  onChallengeStarted,
  onForceDismiss
}) {
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [ticketExpired, setTicketExpired] = useState(false);
  const [onlineTargets, setOnlineTargets] = useState([]);
  const [bossTarget, setBossTarget] = useState(null);
  const [minStakeCoins, setMinStakeCoins] = useState(150);

  const onChallengeStartedRef = useRef(onChallengeStarted);
  useEffect(() => {
    onChallengeStartedRef.current = onChallengeStarted;
  }, [onChallengeStarted]);

  const fetchTargets = useCallback(async () => {
    if (!activePlayer?.userId) return;
    setLoading(true);
    setErrorMsg('');
    const res = await rpsApi.getTargets(activePlayer.userId);
    setLoading(false);
    if (res.ok) {
      setOnlineTargets(res.onlineTargets || []);
      setBossTarget(res.bossTarget || null);
      if (typeof res.minStakeCoins === 'number') setMinStakeCoins(res.minStakeCoins);
      if (res.activeMatch) {
        onChallengeStartedRef.current?.(res.activeMatch);
      }
    } else {
      setErrorMsg(res.error || 'ไม่สามารถโหลดรายชื่อผู้ท้าชิงได้ค่ะ');
    }
  }, [activePlayer?.userId]);

  useEffect(() => {
    if (isOpen) {
      setTicketExpired(false);
      setSubmittingId('');
      fetchTargets();
    }
  }, [isOpen, fetchTargets, onlineUserIds.length]);

  // ล็อกปุ่ม Escape ระหว่างบังคับเลือกผู้ท้าชิง
  useEffect(() => {
    if (!isOpen || ticketExpired) return undefined;
    const blockEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEsc, true);
    return () => window.removeEventListener('keydown', blockEsc, true);
  }, [isOpen, ticketExpired]);

  const handleChallenge = async (targetId) => {
    if (!activePlayer?.userId || submittingId) return;
    setSubmittingId(targetId);
    setErrorMsg('');

    const res = await rpsApi.challenge({
      userId: activePlayer.userId,
      pin: verifiedPin,
      targetId
    });
    setSubmittingId('');

    if (!res.ok) {
      const msg = res.error || 'ไม่สามารถเปิดโต๊ะเป่ายิ้งฉุบได้ค่ะ';
      setErrorMsg(msg);
      if (msg.includes('หมดเวลา') || msg.includes('ถูกใช้ไปแล้ว') || msg.includes('404')) {
        setTicketExpired(true);
      } else {
        fetchTargets();
      }
      return;
    }

    onChallengeStartedRef.current?.(res.match);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="rps-picker-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="เลือกคู่ท้าชิงเป่ายิ้งฉุบเดิมพัน"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="rps-picker-card"
            initial={{ opacity: 0, y: 22, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
          >
            <div className="rps-picker-header">
              <div className="rps-picker-title-group">
                <div className="rps-picker-title">
                  <Sparkles {...ICON_BASE} size={17} />
                  <span>✊✌️✋ เลือกผู้ท้าชิงเป่ายิ้งฉุบ!</span>
                </div>
                <div className="rps-picker-sub">
                  ชนะ 2 ใน 3 ยก • ผู้แพ้เสีย 25% ของทรัพย์สินทั้งหมด • เสมอเดิมพันพุ่ง +25%!
                </div>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="modal-close"
                  onClick={fetchTargets}
                  disabled={loading}
                  title="รีเฟรชรายชื่อคนออนไลน์"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <RefreshCw {...ICON_BASE} size={14} />
                </button>
                {ticketExpired && (
                  <button
                    type="button"
                    className="modal-close"
                    onClick={onForceDismiss}
                    aria-label="ปิดหน้าต่าง"
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <X {...ICON_BASE} size={15} />
                  </button>
                )}
              </div>
            </div>

            <div className="rps-picker-body">
              <div className="rps-rule-strip">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Lock {...ICON_BASE} size={12} /> บังคับเลือกคู่ท้าชิงทันที (คนออนไลน์ หรือ น้องคอร์นจ๊อบ)
                </span>
                <span>เพดานสูงสุด 75%</span>
              </div>

              {errorMsg && <div className="court-picker-error">{errorMsg}</div>}

              <div className="court-section-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Users {...ICON_BASE} size={13} /> สมาชิกที่กำลังออนไลน์อยู่หน้าเว็บ ({onlineTargets.length})
                </span>
                {loading && <span>กำลังอัปเดต...</span>}
              </div>

              {onlineTargets.length > 0 ? (
                <div className="court-target-list">
                  {onlineTargets.map((t) => {
                    const label = t.nickname?.trim() ? `${t.displayName} (คุณ${t.nickname})` : t.displayName;
                    const busy = Boolean(t.inMatch);
                    const est25 = estimateStake25(t, minStakeCoins);
                    return (
                      <div className="court-target-row" key={t.userId}>
                        <div className="court-target-avatar-wrap">
                          <img
                            className="court-target-avatar"
                            src={t.avatar || DEFAULT_AVATAR}
                            alt={t.displayName}
                            onError={(e) => {
                              e.currentTarget.src = DEFAULT_AVATAR;
                            }}
                          />
                          <span className="court-online-dot" />
                        </div>

                        <div className="court-target-info">
                          <div className="court-target-name">
                            <span>{label}</span>
                            <span className="rps-stake-preview-chip">
                              25% ≈ {est25.toLocaleString()}
                            </span>
                          </div>
                          <div className="court-target-money">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <Wallet {...ICON_BASE} size={11} /> {Number(t.walletBalance || 0).toLocaleString()}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <Landmark {...ICON_BASE} size={11} /> {Number(t.bankBalance || 0).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="rps-challenge-btn"
                          disabled={busy || ticketExpired || Boolean(submittingId)}
                          onClick={() => handleChallenge(t.userId)}
                        >
                          <Swords {...ICON_BASE} size={13} />
                          <span>
                            {busy ? 'ติดเกมอยู่' : submittingId === t.userId ? 'กำลังเปิด...' : 'ท้าดวล!'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="court-empty-online">
                  ยังไม่มีเพื่อนสมาชิกออนไลน์อยู่บนหน้าเว็บในขณะนี้ค่ะ
                  <br />
                  กดท้าดวลกับ <strong>น้องคอร์นจ๊อบ (AI อ่านทาง)</strong> ด้านล่างได้เลยทันที!
                </div>
              )}

              {bossTarget && (
                <>
                  <div className="court-section-label" style={{ marginTop: 2 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#2c5f9e' }}>
                      <Bot {...ICON_BASE} size={13} /> คู่ท้าชิงประจำคาเฟ่ (ท้าได้ตลอด 24 ชม.)
                    </span>
                  </div>

                  <div className="court-target-row is-boss">
                    <div className="court-target-avatar-wrap">
                      <img
                        className="court-target-avatar"
                        src={bossTarget.avatar || DEFAULT_AVATAR}
                        alt={bossTarget.displayName}
                        onError={(e) => {
                          e.currentTarget.src = DEFAULT_AVATAR;
                        }}
                      />
                      <span className="court-online-dot is-boss" />
                    </div>

                    <div className="court-target-info">
                      <div className="court-target-name">
                        <span>{bossTarget.displayName}</span>
                        <span className="court-boss-chip">
                          <Zap {...ICON_BASE} size={10} style={{ verticalAlign: -1 }} /> AI อ่านทาง
                        </span>
                        <span className="rps-stake-preview-chip">
                          25% ≈ {estimateStake25(bossTarget, minStakeCoins).toLocaleString()}
                        </span>
                      </div>
                      <div className="court-target-money">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Wallet {...ICON_BASE} size={11} /> {Number(bossTarget.walletBalance || 0).toLocaleString()}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Landmark {...ICON_BASE} size={11} /> {Number(bossTarget.bankBalance || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="rps-challenge-btn boss-btn"
                      disabled={Boolean(bossTarget.inMatch) || ticketExpired || Boolean(submittingId)}
                      onClick={() => handleChallenge(bossTarget.userId)}
                    >
                      <Swords {...ICON_BASE} size={13} />
                      <span>
                        {bossTarget.inMatch
                          ? 'ติดเกมอยู่'
                          : submittingId === bossTarget.userId
                            ? 'กำลังเปิด...'
                            : 'ท้าดวลบอท!'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}