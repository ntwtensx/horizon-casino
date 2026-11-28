import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Scale,
  X,
  RefreshCw,
  Bot,
  Wallet,
  Landmark,
  Gavel,
  Users,
  Zap
} from 'lucide-react';
import '../styles/court-duel.css';
import { courtApi } from '../utils/courtApi';
import { ICON_BASE } from './MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

export default function CourtSummonsPicker({
  isOpen,
  activePlayer,
  verifiedPin,
  onlineUserIds = [],
  onClose,
  onChallengeStarted
}) {
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [onlineTargets, setOnlineTargets] = useState([]);
  const [bossTarget, setBossTarget] = useState(null);
  const [cardCount, setCardCount] = useState(Number(activePlayer?.courtSummonsCount || 0));

  const fetchTargets = useCallback(async () => {
    if (!activePlayer?.userId) return;
    setLoading(true);
    setErrorMsg('');
    const res = await courtApi.getTargets(activePlayer.userId);
    setLoading(false);
    if (res.ok) {
      setOnlineTargets(res.onlineTargets || []);
      setBossTarget(res.bossTarget || null);
      setCardCount(Number(res.courtSummonsCount || 0));
    } else {
      setErrorMsg(res.error || 'ไม่สามารถโหลดรายชื่อคนออนไลน์ได้ค่ะ');
    }
  }, [activePlayer?.userId]);

  useEffect(() => {
    if (isOpen) {
      fetchTargets();
    }
  }, [isOpen, fetchTargets, onlineUserIds.length]);

  const handleChallenge = async (targetId) => {
    if (!activePlayer?.userId || submittingId) return;
    setSubmittingId(targetId);
    setErrorMsg('');

    const res = await courtApi.challenge({
      userId: activePlayer.userId,
      pin: verifiedPin,
      targetId
    });
    setSubmittingId('');

    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถยื่นหมายศาลได้ค่ะ');
      fetchTargets();
      return;
    }

    onChallengeStarted?.(res.match, res.courtSummonsCount);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="court-picker-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="court-picker-card"
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="court-picker-header">
              <div className="court-picker-title-group">
                <div className="court-picker-title">
                  <Scale {...ICON_BASE} size={18} />
                  <span>ยื่นหมายศาลสั่งฟ้อง ({cardCount}/3 ใบ)</span>
                </div>
                <div className="court-picker-sub">
                  รัวคลิกดันสีชนะคดี • ทวีคูณค่าเสียหายสูงสุด 3,500 เหรียญ!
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
                <button
                  type="button"
                  className="modal-close"
                  onClick={onClose}
                  aria-label="ปิดหน้าต่าง"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X {...ICON_BASE} size={15} />
                </button>
              </div>
            </div>

            <div className="court-picker-body">
              {errorMsg && <div className="court-picker-error">{errorMsg}</div>}

              {/* รายชื่อสมาชิกจริงที่กำลังออนไลน์อยู่หน้าเว็บ */}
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
                          <div className="court-target-name">{label}</div>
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
                          className="court-sue-btn"
                          disabled={busy || cardCount <= 0 || Boolean(submittingId)}
                          onClick={() => handleChallenge(t.userId)}
                        >
                          <Gavel {...ICON_BASE} size={13} />
                          <span>
                            {busy ? 'ติดคดีอยู่' : submittingId === t.userId ? 'กำลังยื่น...' : 'ยื่นฟ้อง!'}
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
                  สามารถกดท้าฟ้อง <strong>บอสน้องคอร์นจ๊อบ</strong> ด้านล่างแก้เหงาได้ทันที!
                </div>
              )}

              {/* โหมดท้าดวลบอสน้องคอร์นจ๊อบ (AI โหดพิเศษ) */}
              {bossTarget && (
                <>
                  <div className="court-section-label" style={{ marginTop: 4 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#b52847' }}>
                      <Bot {...ICON_BASE} size={13} /> บอสประจำชั้นศาล (สู้ได้ตลอด 24 ชม.)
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
                          <Zap {...ICON_BASE} size={10} style={{ verticalAlign: -1 }} /> AI โหดพิเศษ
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
                      className="court-sue-btn boss-btn"
                      disabled={Boolean(bossTarget.inMatch) || cardCount <= 0 || Boolean(submittingId)}
                      onClick={() => handleChallenge(bossTarget.userId)}
                    >
                      <Gavel {...ICON_BASE} size={13} />
                      <span>
                        {bossTarget.inMatch
                          ? 'ติดคดีอยู่'
                          : submittingId === bossTarget.userId
                            ? 'กำลังยื่น...'
                            : 'ท้าฟ้องบอส!'}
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