import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Wallet,
  Landmark,
  Coins,
  ChevronDown,
  BookOpen,
  ScrollText,
  Volume2,
  VolumeX,
  UserRound,
  PiggyBank,
  X,
  Coffee,
  MessageCircle,
  Globe,
  Crown,
  TrendingDown,
  CircleOff,
  Clock
} from 'lucide-react';
import './styles/bank.css';
import './styles/theme-fx.css';
import './styles/spin-tracker.css';
import { casinoApi } from './api';
import { fireOutcomeEffect, fireStampUnlockBurst } from './utils/celebrationEffects';
import {
  formatRelativeThai,
  formatThaiDateTime,
  getUnixSeconds,
  useNowTick
} from './utils/timeFormat';
import AlestiaBackdrop from './components/AlestiaBackdrop.jsx';
import CafeParticles from './components/CafeParticles.jsx';
import TopFloatingDeck from './components/TopFloatingDeck.jsx';
import AuthModal from './components/AuthModal.jsx';
import SlotMachine from './components/SlotMachine.jsx';
import EventDisplay from './components/EventDisplay.jsx';
import StampBookModal from './components/StampBookModal.jsx';
import BankModal from './components/BankModal.jsx';
import { EntranceBlock, FloatingDrawer, ICON_BASE } from './components/MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';
const DEFAULT_LANDMARKS = [
  { id: 'GARDEN', icon: '🪴', name: 'สวนต้นไม้พืชพรรณ', owned: false },
  { id: 'SAKURA', icon: '🌸', name: 'ต้นซากุระ', owned: false },
  { id: 'MEADOW', icon: '🪻', name: 'ทุ่งดอกไม้', owned: false },
  { id: 'BEACH', icon: '🏖️', name: 'ชายหาด', owned: false },
  { id: 'RIVER', icon: '🏞️', name: 'แม่น้ำภูเขา', owned: false }
];

function getStatusPill(walletBalance, bankBalance, isTopSultan) {
  const wallet = Number(walletBalance || 0);
  const bank = Math.max(0, Number(bankBalance || 0));
  if (isTopSultan && wallet + bank > 0) return { cls: 'sultan', Icon: Crown, text: 'สุลต่านคาเฟ่' };
  if (wallet < 0) return { cls: 'debt', Icon: TrendingDown, text: 'เป็นหนี้' };
  if (wallet === 0 && bank === 0) return { cls: 'broke', Icon: CircleOff, text: 'หมดตัว' };
  if (wallet === 0 && bank > 0) return { cls: 'normal', Icon: Landmark, text: 'เก็บไว้ในธนาคาร' };
  return { cls: 'normal', Icon: Coins, text: 'มีเงินติดกระเป๋า' };
}

function DrawerLastSpinRow({ lastScratchAt }) {
  const nowMs = useNowTick(15000);
  const unixTs = getUnixSeconds(lastScratchAt);

  return (
    <div className="drawer-last-spin-row">
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
        <Clock {...ICON_BASE} size={14} /> โยกสล็อตล่าสุด
      </span>
      <span style={{ textAlign: 'right' }}>
        {unixTs ? (
          <>
            <strong>{formatThaiDateTime(lastScratchAt)}</strong>{' '}
            <span>({formatRelativeThai(lastScratchAt, nowMs)})</span>{' '}
            <span className="spin-ts-code" style={{ opacity: 0.72 }}>
              • TS:{unixTs}
            </span>
          </>
        ) : (
          <span>ยังไม่เคยโยกสล็อต</span>
        )}
      </span>
    </div>
  );
}

export default function App() {
  const [players, setPlayers] = useState([]);
  const [landmarks, setLandmarks] = useState(DEFAULT_LANDMARKS);
  const [tipJar, setTipJar] = useState(400);
  const [depositFeePct, setDepositFeePct] = useState(5);
  const [stampCatalog, setStampCatalog] = useState({ totalStamps: 200, categories: [], stamps: [] });
  const [loadingInit, setLoadingInit] = useState(true);

  const [activePlayer, setActivePlayer] = useState(null);
  const [verifiedPin, setVerifiedPin] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(true);
  const [stampModalState, setStampModalState] = useState({ open: false, category: 'ALL' });
  const [bankModalState, setBankModalState] = useState({ open: false, tab: 'BANK' });

  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedLmId, setSelectedLmId] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [spinPhase, setSpinPhase] = useState('IDLE');
  const [spinProgress, setSpinProgress] = useState(0);
  const [menuRevealedCount, setMenuRevealedCount] = useState(0);
  const [flippedSlots, setFlippedSlots] = useState([false, false, false]);
  const [spinResult, setSpinResult] = useState(null);
  const [isBrandNewStamp, setIsBrandNewStamp] = useState(false);
  const [spinError, setSpinError] = useState('');
  const [floatingDelta, setFloatingDelta] = useState(null);

  const timersRef = useRef([]);
  const spinPhaseRef = useRef('IDLE');
  const flippedRef = useRef([false, false, false]);
  const revealDoneRef = useRef(false);
  const pendingPayloadRef = useRef(null);

  const closeAllDrawers = useCallback(() => {
    setMenuOpen(false);
    setSelectedLmId(null);
  }, []);

  const toggleMenuDrawer = useCallback(() => {
    setSelectedLmId(null);
    setMenuOpen((v) => !v);
  }, []);

  const handleSelectLandmark = useCallback((lmId) => {
    setMenuOpen(false);
    setSelectedLmId((curr) => (lmId == null || curr === lmId ? null : lmId));
  }, []);

  const updateSpinPhase = useCallback((nextPhase) => {
    spinPhaseRef.current = nextPhase;
    setSpinPhase(nextPhase);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  const loadCasinoData = useCallback(async () => {
    setLoadingInit(true);
    const data = await casinoApi.init();
    setLoadingInit(false);
    if (data.ok) {
      setPlayers(data.players || []);
      if (Array.isArray(data.landmarks) && data.landmarks.length === 5) {
        setLandmarks(data.landmarks);
      }
      if (typeof data.tipJar === 'number') setTipJar(data.tipJar);
      if (typeof data.depositFeePct === 'number') setDepositFeePct(data.depositFeePct);
      if (data.stampCatalog) setStampCatalog(data.stampCatalog);
    }
  }, []);

  useEffect(() => {
    loadCasinoData();
    return () => clearTimers();
  }, [loadCasinoData, clearTimers]);

  const maxNetWorth = useMemo(
    () =>
      Math.max(
        0,
        ...players.map((p) => Number(p.walletBalance || 0) + Math.max(0, Number(p.bankBalance || 0)))
      ),
    [players]
  );

  // ⏱️ หาผู้เล่นที่โยกสล็อตล่าสุดของทั้งร้าน
  const latestGlobalSpin = useMemo(() => {
    let best = null;
    let bestMs = 0;
    (players || []).forEach((p) => {
      if (!p?.lastScratchAt) return;
      const ms = new Date(p.lastScratchAt).getTime();
      if (!Number.isNaN(ms) && ms > bestMs) {
        bestMs = ms;
        best = p;
      }
    });
    if (!best) return null;
    const shortLabel = best.nickname?.trim() ? best.nickname.trim() : best.displayName;
    return {
      userId: best.userId,
      name: shortLabel,
      at: best.lastScratchAt,
      isMe: best.userId === activePlayer?.userId
    };
  }, [players, activePlayer?.userId]);

  const ownedStampCount = useMemo(() => {
    const owned = new Set(activePlayer?.collectedStamps || []);
    return (stampCatalog.stamps || []).filter((s) => owned.has(s.id)).length;
  }, [activePlayer, stampCatalog]);

  const matchedStamp = useMemo(() => {
    const id = spinResult?.unlockedStampId;
    if (!id) return null;
    return (stampCatalog.stamps || []).find((s) => s.id === id) || null;
  }, [spinResult, stampCatalog]);

  const particleMood = useMemo(() => {
    if (spinPhase === 'SPINNING') return 'spinning';
    const t = spinResult?.outcome?.outcomeType;
    if (spinPhase !== 'REVEALED' || !t) return 'idle';
    if (t === 'MIRACLE') return 'miracle';
    if (t === 'JACKPOT' || t === 'WIN') return 'win';
    if (['DIVIDER', 'TAX', 'THEFT'].includes(t)) return 'bad';
    return 'idle';
  }, [spinPhase, spinResult]);

  const isBusy = spinPhase === 'SPINNING' || spinPhase === 'MENU_SHOW';

  const openBankModal = (tab = 'BANK') => {
    if (!activePlayer || isBusy) return;
    closeAllDrawers();
    setBankModalState({ open: true, tab });
  };

  const openStampModal = (category = 'ALL') => {
    closeAllDrawers();
    setStampModalState({ open: true, category });
  };

  const handleBalancesUpdated = useCallback((userId, walletBalance, bankBalance) => {
    setActivePlayer((curr) =>
      curr && curr.userId === userId ? { ...curr, walletBalance, bankBalance } : curr
    );
    setPlayers((prev) =>
      prev.map((p) => (p.userId === userId ? { ...p, walletBalance, bankBalance } : p))
    );
  }, []);

  const handleAuthenticated = (player, pin) => {
    clearTimers();
    revealDoneRef.current = false;
    pendingPayloadRef.current = null;
    flippedRef.current = [false, false, false];

    const normalized = {
      ...player,
      bankBalance: Math.max(0, Number(player.bankBalance || 0)),
      lastScratchAt: player.lastScratchAt || null
    };

    setActivePlayer(normalized);
    setVerifiedPin(pin);
    setAuthModalOpen(false);
    closeAllDrawers();
    setBankModalState({ open: false, tab: 'BANK' });
    updateSpinPhase('IDLE');
    setSpinProgress(0);
    setMenuRevealedCount(0);
    setFlippedSlots([false, false, false]);
    setSpinResult(null);
    setSpinError('');
    setFloatingDelta(null);

    setPlayers((prev) => {
      const exists = prev.some((p) => p.userId === normalized.userId);
      const updated = exists
        ? prev.map((p) => (p.userId === normalized.userId ? { ...p, ...normalized, hasPin: true } : p))
        : [...prev, { ...normalized, hasPin: true }];
      return updated.sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
    });
  };

  const finalizeOutcomeReveal = useCallback(
    (res, brandNew) => {
      if (!res || revealDoneRef.current) return;
      revealDoneRef.current = true;
      updateSpinPhase('REVEALED');

      const spunTimestamp = res.lastScratchAt || new Date().toISOString();

      setActivePlayer((curr) =>
        curr
          ? {
              ...curr,
              walletBalance: res.newBalance,
              bankBalance:
                typeof res.newBankBalance === 'number' ? res.newBankBalance : curr.bankBalance || 0,
              scratchCount: res.scratchCount,
              lastScratchAt: spunTimestamp,
              collectedStamps: res.collectedStamps || curr.collectedStamps
            }
          : curr
      );

      const combinedDelta =
        (typeof res.walletDelta === 'number' ? res.walletDelta : Number(res.outcome?.delta || 0)) +
        (typeof res.bankDelta === 'number' ? res.bankDelta : 0);

      if (combinedDelta !== 0) {
        setFloatingDelta({ id: Date.now(), value: combinedDelta });
        timersRef.current.push(setTimeout(() => setFloatingDelta(null), 1900));
      }

      fireOutcomeEffect(res.outcome?.outcomeType, brandNew, res.outcome?.slots?.[0]?.icon || '');
      if (brandNew) {
        timersRef.current.push(setTimeout(() => fireStampUnlockBurst(), 340));
      }

      const friendMap = new Map(
        (res.affectedFriends || []).map((f) => [
          f.userId,
          { walletBalance: f.newBalance, bankBalance: f.newBankBalance }
        ])
      );

      setPlayers((prev) =>
        prev.map((p) => {
          if (p.userId === res.userId) {
            return {
              ...p,
              walletBalance: res.newBalance,
              bankBalance:
                typeof res.newBankBalance === 'number' ? res.newBankBalance : p.bankBalance || 0,
              scratchCount: res.scratchCount,
              lastScratchAt: spunTimestamp,
              collectedStamps: res.collectedStamps || p.collectedStamps
            };
          }
          if (friendMap.has(p.userId)) {
            const fm = friendMap.get(p.userId);
            return {
              ...p,
              walletBalance: fm.walletBalance,
              bankBalance: typeof fm.bankBalance === 'number' ? fm.bankBalance : p.bankBalance || 0
            };
          }
          return p;
        })
      );

      if (Array.isArray(res.landmarks) && res.landmarks.length === 5) setLandmarks(res.landmarks);
      if (typeof res.tipJar === 'number') setTipJar(res.tipJar);
    },
    [updateSpinPhase]
  );

  const handleFlipCard = useCallback(
    (idx) => {
      if (spinPhaseRef.current !== 'MENU_SHOW') return;
      if (idx < 0 || idx > 2 || flippedRef.current[idx]) return;

      const next = [...flippedRef.current];
      next[idx] = true;
      flippedRef.current = next;
      setFlippedSlots(next);

      if (next.every(Boolean) && pendingPayloadRef.current && !revealDoneRef.current) {
        const { res, brandNew } = pendingPayloadRef.current;
        timersRef.current.push(setTimeout(() => finalizeOutcomeReveal(res, brandNew), 380));
      }
    },
    [finalizeOutcomeReveal]
  );

  const handlePullLever = async () => {
    if (!activePlayer) {
      closeAllDrawers();
      setAuthModalOpen(true);
      return;
    }
    if (isBusy) return;

    clearTimers();
    revealDoneRef.current = false;
    pendingPayloadRef.current = null;
    flippedRef.current = [false, false, false];
    closeAllDrawers();

    setSpinError('');
    setIsBrandNewStamp(false);
    setFloatingDelta(null);
    updateSpinPhase('SPINNING');
    setSpinProgress(18);
    setMenuRevealedCount(0);
    setFlippedSlots([false, false, false]);

    const prevStamps = new Set(activePlayer.collectedStamps || []);
    const spinStartedAt = Date.now();
    const res = await casinoApi.spin(activePlayer.userId, verifiedPin);

    if (!res.ok) {
      updateSpinPhase('IDLE');
      setSpinProgress(0);
      setSpinError(res.error || 'ไม่สามารถหมุนสล็อตได้ในขณะนี้ค่ะ');
      return;
    }

    const brandNew = Boolean(res.unlockedStampId && !prevStamps.has(res.unlockedStampId));
    pendingPayloadRef.current = { res, brandNew };
    setSpinResult(res);
    setIsBrandNewStamp(brandNew);
    setSpinProgress(36);

    const elapsed = Date.now() - spinStartedAt;
    const stop1Delay = Math.max(240, 820 - elapsed);
    const stop2Delay = stop1Delay + 580;
    const stop3Delay = stop2Delay + 680;

    timersRef.current.push(
      setTimeout(() => {
        setMenuRevealedCount(1);
        setSpinProgress(62);
      }, stop1Delay),
      setTimeout(() => {
        setMenuRevealedCount(2);
        setSpinProgress(84);
      }, stop2Delay),
      setTimeout(() => {
        setMenuRevealedCount(3);
        setSpinProgress(100);
        updateSpinPhase('MENU_SHOW');
      }, stop3Delay)
    );
  };

  const activeNetWorth = activePlayer
    ? Number(activePlayer.walletBalance || 0) + Math.max(0, Number(activePlayer.bankBalance || 0))
    : 0;

  const statusPill = activePlayer
    ? getStatusPill(
        activePlayer.walletBalance,
        activePlayer.bankBalance,
        activeNetWorth > 0 && activeNetWorth >= maxNetWorth
      )
    : null;

  const StatusIcon = statusPill?.Icon || Coins;
  const brandLabel = activePlayer
    ? activePlayer.nickname
      ? `คุณ${activePlayer.nickname}`
      : activePlayer.displayName
    : 'Horizon Casino';

  return (
    <>
      <CafeParticles mood={particleMood} landmarks={landmarks} />

      <div className="cafe-app">
        {/* 1. แถบบนมินิเปิดตัวจากขอบบน */}
        <EntranceBlock delay={0} from="top" style={{ flexShrink: 0 }}>
          <header className="mini-top-bar">
            <button
              type="button"
              className="mini-brand-btn"
              onClick={toggleMenuDrawer}
              aria-expanded={menuOpen}
            >
              {activePlayer ? (
                <img
                  className="mini-avatar"
                  src={activePlayer.avatar || DEFAULT_AVATAR}
                  alt={activePlayer.displayName}
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_AVATAR;
                  }}
                />
              ) : (
                <span className="mini-brand-emoji" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <Coffee {...ICON_BASE} size={18} />
                </span>
              )}
              <div className="mini-brand-text">
                <motion.span
                  key={activePlayer?.userId || 'guest'}
                  className="mini-name"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                >
                  {brandLabel}
                </motion.span>
                <span className="mini-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Coffee {...ICON_BASE} size={11} /> Horizon Slot
                </span>
              </div>
            </button>

            <div className="mini-right-group">
              {activePlayer && (
                <>
                  <button
                    type="button"
                    className="wallet-pill wallet-pill-btn wallet-pill-anchor"
                    onClick={() => openBankModal('STATEMENT')}
                    disabled={isBusy}
                    title="กระเป๋าตังค์ — คลิกเพื่อดูการเดินบัญชีล่าสุด 10 รายการ"
                  >
                    <span
                      className={`wallet-value ${activePlayer.walletBalance < 0 ? 'negative' : ''}`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <Wallet {...ICON_BASE} size={14} />
                      <NumberFlow value={Number(activePlayer.walletBalance || 0)} />
                      <Coins {...ICON_BASE} size={13} />
                    </span>

                    <AnimatePresence>
                      {floatingDelta && (
                        <motion.span
                          key={floatingDelta.id}
                          className={`wallet-delta-float ${floatingDelta.value > 0 ? 'pos' : 'neg'}`}
                          initial={{ opacity: 0, y: 6, scale: 0.75 }}
                          animate={{ opacity: 1, y: 30, scale: 1.05 }}
                          exit={{ opacity: 0, y: 44, scale: 0.9 }}
                          transition={{ duration: 0.55, ease: 'easeOut' }}
                        >
                          {floatingDelta.value > 0
                            ? `+${floatingDelta.value.toLocaleString()}`
                            : floatingDelta.value.toLocaleString()}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>

                  <button
                    type="button"
                    className="bank-top-btn"
                    onClick={() => openBankModal('BANK')}
                    disabled={isBusy}
                    title={`ธนาคารคาเฟ่ (ฝากอยู่ ${Number(activePlayer.bankBalance || 0).toLocaleString()} เหรียญ)`}
                    aria-label="เปิดธนาคารฝากถอนเงิน"
                  >
                    <Landmark {...ICON_BASE} size={14} />
                    <span className="bank-top-amount">
                      <NumberFlow value={Number(activePlayer.bankBalance || 0)} />
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                className={`drawer-toggle-btn ${menuOpen ? 'open' : ''}`}
                onClick={toggleMenuDrawer}
                aria-expanded={menuOpen}
                aria-label="เปิดหรือซ่อนลิ้นชักเมนู"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                <motion.span
                  animate={{ rotate: menuOpen ? 180 : 0 }}
                  transition={{ duration: 0.22 }}
                  style={{ display: 'inline-flex', alignItems: 'center' }}
                >
                  <ChevronDown {...ICON_BASE} size={14} />
                </motion.span>
                <span>{menuOpen ? 'ซ่อน' : 'เมนู'}</span>
              </button>
            </div>
          </header>
        </EntranceBlock>

        {/* 2. แถบลอยแลนด์มาร์ก 5 รูปทรง + ปุ่มลอยสมุดแสตมป์ + Leaderboard */}
        <EntranceBlock delay={0.08} from="top" style={{ flexShrink: 0 }}>
          <TopFloatingDeck
            landmarks={landmarks}
            players={players}
            activePlayerId={activePlayer?.userId || ''}
            selectedLmId={selectedLmId}
            ownedStampCount={ownedStampCount}
            totalStamps={stampCatalog.totalStamps || 200}
            onSelectLandmark={handleSelectLandmark}
            onCloseDrawers={closeAllDrawers}
            onOpenStampBook={() => openStampModal('ALL')}
            onRefreshPlayers={loadCasinoData}
          />
        </EntranceBlock>

        {/* ลิ้นชักเมนูโปรไฟล์ & ตั้งค่า */}
        <FloatingDrawer isOpen={menuOpen} onClose={() => setMenuOpen(false)}>
          <div className="drawer-section">
            <div className="drawer-row-between">
              <div className="brand-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Coffee {...ICON_BASE} size={16} />
                <span>Horizon Casino</span>
                <span className="brand-badge">Cafe Slot</span>
              </div>
              <button
                type="button"
                className="drawer-close-pill"
                onClick={() => setMenuOpen(false)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                <X {...ICON_BASE} size={13} /> พับเก็บ
              </button>
            </div>

            {activePlayer && (
              <>
                <div className="drawer-player-card">
                  <img
                    className="player-avatar"
                    src={activePlayer.avatar || DEFAULT_AVATAR}
                    alt={activePlayer.displayName}
                    onError={(e) => {
                      e.currentTarget.src = DEFAULT_AVATAR;
                    }}
                  />
                  <div className="player-meta">
                    <div className="player-name-row">
                      <span>{activePlayer.displayName}</span>
                      {activePlayer.nickname && (
                        <span className="player-nick-inline">(คุณ{activePlayer.nickname})</span>
                      )}
                      <span
                        className={`account-type-tag ${
                          activePlayer.accountType === 'web' ? 'web' : 'discord'
                        }`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
                      >
                        {activePlayer.accountType === 'web' ? (
                          <>
                            <Globe {...ICON_BASE} size={11} /> เว็บ
                          </>
                        ) : (
                          <>
                            <MessageCircle {...ICON_BASE} size={11} /> Discord
                          </>
                        )}
                      </span>
                    </div>
                    <div className="player-sub-row">
                      {statusPill && (
                        <span
                          className={`status-pill ${statusPill.cls}`}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
                        >
                          <StatusIcon {...ICON_BASE} size={12} /> {statusPill.text}
                        </span>
                      )}
                      <span>• ปั่นแล้ว {Number(activePlayer.scratchCount || 0).toLocaleString()} รอบ</span>
                    </div>
                  </div>
                </div>

                {/* ⏱️ แถบแสดงเวลาโยกสล็อตล่าสุด + Unix Timestamp */}
                <DrawerLastSpinRow lastScratchAt={activePlayer.lastScratchAt} />

                <div className="drawer-finance-strip">
                  <button
                    type="button"
                    className="drawer-finance-card"
                    onClick={() => openBankModal('STATEMENT')}
                    disabled={isBusy}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Wallet {...ICON_BASE} size={13} /> กระเป๋าตังค์
                    </span>
                    <strong className={activePlayer.walletBalance < 0 ? 'negative' : ''}>
                      {Number(activePlayer.walletBalance || 0).toLocaleString()}
                    </strong>
                  </button>

                  <button
                    type="button"
                    className="drawer-finance-card bank"
                    onClick={() => openBankModal('BANK')}
                    disabled={isBusy}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Landmark {...ICON_BASE} size={13} /> เงินฝากธนาคาร
                    </span>
                    <strong>{Number(activePlayer.bankBalance || 0).toLocaleString()}</strong>
                  </button>
                </div>
              </>
            )}

            <div className="drawer-tipjar-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <PiggyBank {...ICON_BASE} size={15} /> กระปุกหมูสะสมหน้าเคาน์เตอร์
              </span>
              <strong>
                <NumberFlow value={Number(tipJar || 0)} /> เหรียญ
              </strong>
            </div>
          </div>

          <div className="drawer-actions">
            <button
              type="button"
              className="btn-pill"
              onClick={() => openBankModal('BANK')}
              disabled={!activePlayer || isBusy}
            >
              <Landmark {...ICON_BASE} size={14} /> ฝาก / ถอนธนาคาร
            </button>

            <button
              type="button"
              className="btn-pill"
              onClick={() => openBankModal('STATEMENT')}
              disabled={!activePlayer || isBusy}
            >
              <ScrollText {...ICON_BASE} size={14} /> เดินบัญชี (10 รายการ)
            </button>

            <button
              type="button"
              className="btn-pill btn-stamp"
              onClick={() => openStampModal('ALL')}
            >
              <BookOpen {...ICON_BASE} size={14} />
              <span>สมุดแสตมป์</span>
              <span className="stamp-pill-count">
                {ownedStampCount}/{stampCatalog.totalStamps || 200}
              </span>
            </button>

            <button
              type="button"
              className="btn-pill"
              onClick={() => setSoundEnabled((v) => !v)}
            >
              {soundEnabled ? (
                <>
                  <Volume2 {...ICON_BASE} size={14} /> เสียงเปิด
                </>
              ) : (
                <>
                  <VolumeX {...ICON_BASE} size={14} /> ปิดเสียง
                </>
              )}
            </button>

            <button
              type="button"
              className="btn-pill"
              onClick={() => {
                closeAllDrawers();
                setAuthModalOpen(true);
              }}
              disabled={isBusy}
            >
              <UserRound {...ICON_BASE} size={14} /> เปลี่ยนผู้เล่น
            </button>
          </div>
        </FloatingDrawer>

        {/* 3. เวทีหลัก: ตู้สล็อต + กล่องอีเวนท์ (ฝังภาพอเลสเทียลางๆ ข้างในกรอบอีเวนท์) */}
        <main className="casino-stage">
          <SlotMachine
            spinPhase={spinPhase}
            spinProgress={spinProgress}
            menuRevealedCount={menuRevealedCount}
            flippedSlots={flippedSlots}
            cafeMenuItems={spinResult?.outcome?.cafeMenu?.items}
            slots={spinResult?.outcome?.slots}
            outcome={spinResult?.outcome}
            outcomeType={spinResult?.outcome?.outcomeType}
            soundEnabled={soundEnabled}
            disabled={!activePlayer}
            lastSpinAt={activePlayer?.lastScratchAt || null}
            latestGlobalSpin={latestGlobalSpin}
            onPullLever={handlePullLever}
            onFlipCard={handleFlipCard}
          />

          <EntranceBlock
            delay={0.18}
            from="bottom"
            style={{
              position: 'relative',
              flex: 1,
              minHeight: 0,
              width: '100%',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <EventDisplay
              spinPhase={spinPhase}
              spinProgress={spinProgress}
              menuRevealedCount={menuRevealedCount}
              flippedSlots={flippedSlots}
              spinResult={spinResult}
              isBrandNewStamp={isBrandNewStamp}
              matchedStamp={matchedStamp}
              errorMsg={spinError}
              onOpenStampBook={(cat) => openStampModal(cat || 'ALL')}
            />
            <AlestiaBackdrop
              mood={particleMood}
              spinPhase={spinPhase}
              spinResult={spinResult}
            />
          </EntranceBlock>
        </main>

        <AuthModal
          isOpen={authModalOpen}
          canClose={Boolean(activePlayer)}
          loadingPlayers={loadingInit}
          players={players}
          activePlayer={activePlayer}
          onClose={() => setAuthModalOpen(false)}
          onRefreshPlayers={loadCasinoData}
          onAuthenticated={handleAuthenticated}
        />

        <BankModal
          isOpen={bankModalState.open}
          initialTab={bankModalState.tab}
          depositFeePct={depositFeePct}
          activePlayer={activePlayer}
          verifiedPin={verifiedPin}
          onClose={() => setBankModalState((s) => ({ ...s, open: false }))}
          onBalancesUpdated={handleBalancesUpdated}
        />

        <StampBookModal
          isOpen={stampModalState.open}
          onClose={() => setStampModalState((s) => ({ ...s, open: false }))}
          stampCatalog={stampCatalog}
          activePlayer={activePlayer}
          initialCategory={stampModalState.category}
        />
      </div>
    </>
  );
}