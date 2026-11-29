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
  Clock,
  Scale
} from 'lucide-react';
import './styles/bank.css';
import './styles/theme-fx.css';
import './styles/spin-tracker.css';
import './styles/live-feed.css';
import './styles/court-duel.css';
import './styles/rps-duel.css';
import './styles/safe-cracker.css';
import './styles/micro-events.css';
import { casinoApi } from './api';
import { courtApi } from './utils/courtApi';
import { rpsApi } from './utils/rpsApi';
import { safeApi } from './utils/safeApi';
import { fireOutcomeEffect, fireStampUnlockBurst } from './utils/celebrationEffects';
import {
  formatRelativeThai,
  formatThaiDateTime,
  getUnixSeconds,
  useNowTick
} from './utils/timeFormat';
import { useCasinoLive } from './hooks/useCasinoLive';
import CafeParticles from './components/CafeParticles.jsx';
import TopFloatingDeck from './components/TopFloatingDeck.jsx';
import LiveToastStack from './components/LiveToastStack.jsx';
import CourtSummonsPicker from './components/CourtSummonsPicker.jsx';
import CourtDuelModal from './components/CourtDuelModal.jsx';
import RpsTargetPicker from './components/RpsTargetPicker.jsx';
import RpsDuelModal from './components/RpsDuelModal.jsx';
import SafeCrackerModal from './components/SafeCrackerModal.jsx';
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
  const [stampCatalog, setStampCatalog] = useState({ totalStamps: 205, categories: [], stamps: [] });
  const [loadingInit, setLoadingInit] = useState(true);

  const [activePlayer, setActivePlayer] = useState(null);
  const [verifiedPin, setVerifiedPin] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(true);
  const [stampModalState, setStampModalState] = useState({ open: false, category: 'ALL' });
  const [bankModalState, setBankModalState] = useState({ open: false, tab: 'BANK' });

  const [courtPickerOpen, setCourtPickerOpen] = useState(false);
  const [activeCourtMatch, setActiveCourtMatch] = useState(null);

  const [rpsPickerOpen, setRpsPickerOpen] = useState(false);
  const [rpsPendingDelay, setRpsPendingDelay] = useState(false);
  const [activeRpsMatch, setActiveRpsMatch] = useState(null);

  const [safePendingDelay, setSafePendingDelay] = useState(false);
  const [activeSafeSession, setActiveSafeSession] = useState(null);

  const [resolvedMicro, setResolvedMicro] = useState(null);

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
  const [liveToasts, setLiveToasts] = useState([]);

  const timersRef = useRef([]);
  const rpsDelayTimerRef = useRef(null);
  const safeDelayTimerRef = useRef(null);
  const toastTimersRef = useRef(new Map());
  const spinPhaseRef = useRef('IDLE');
  const activePlayerRef = useRef(null);
  const verifiedPinRef = useRef('');
  const flippedRef = useRef([false, false, false]);
  const revealDoneRef = useRef(false);
  const pendingPayloadRef = useRef(null);
  const lastExternalSelfTouchMsRef = useRef(0);
  const ownSpinStartedAtMsRef = useRef(0);

  useEffect(() => {
    activePlayerRef.current = activePlayer;
  }, [activePlayer]);

  useEffect(() => {
    verifiedPinRef.current = verifiedPin;
  }, [verifiedPin]);

  const syncCourtMatch = useCallback((nextMatch) => {
    if (!nextMatch?.matchId) return;
    setActiveCourtMatch((prev) => {
      if (prev && prev.matchId === nextMatch.matchId && prev.status === 'FINISHED' && nextMatch.status !== 'FINISHED') {
        return prev;
      }
      return nextMatch;
    });
  }, []);

  const syncRpsMatch = useCallback((nextMatch) => {
    if (!nextMatch?.matchId) return;
    setActiveRpsMatch((prev) => {
      if (prev && prev.matchId === nextMatch.matchId && prev.status === 'FINISHED' && nextMatch.status !== 'FINISHED') {
        return prev;
      }
      return nextMatch;
    });
  }, []);

  const syncSafeSession = useCallback((nextSession) => {
    if (!nextSession?.sessionId) return;
    setActiveSafeSession((prev) => {
      if (
        prev &&
        prev.sessionId === nextSession.sessionId &&
        prev.status === 'FINISHED' &&
        nextSession.status !== 'FINISHED'
      ) {
        return prev;
      }
      return nextSession;
    });
  }, []);

  const handleRpsChallengeStarted = useCallback(
    (match) => {
      if (rpsDelayTimerRef.current) {
        clearTimeout(rpsDelayTimerRef.current);
        rpsDelayTimerRef.current = null;
      }
      setRpsPickerOpen(false);
      setRpsPendingDelay(false);
      syncRpsMatch(match);
    },
    [syncRpsMatch]
  );

  const handleRpsForceDismiss = useCallback(() => {
    if (rpsDelayTimerRef.current) {
      clearTimeout(rpsDelayTimerRef.current);
      rpsDelayTimerRef.current = null;
    }
    setRpsPickerOpen(false);
    setRpsPendingDelay(false);
  }, []);

  const dismissToast = useCallback((id) => {
    const tid = toastTimersRef.current.get(id);
    if (tid) {
      clearTimeout(tid);
      toastTimersRef.current.delete(id);
    }
    setLiveToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushLiveToast = useCallback((toastObj, durationMs = 5600) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry = { id, ...toastObj };
    setLiveToasts((prev) => [entry, ...prev].slice(0, 3));
    const tid = setTimeout(() => {
      toastTimersRef.current.delete(id);
      setLiveToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
    toastTimersRef.current.set(id, tid);
  }, []);

  const triggerFloatingDelta = useCallback((deltaValue, prefix = '') => {
    if (!deltaValue) return;
    setFloatingDelta({ id: Date.now() + Math.random(), value: deltaValue, prefix });
    timersRef.current.push(setTimeout(() => setFloatingDelta(null), 1900));
  }, []);

  const handleMicroResolved = useCallback(
    (data) => {
      if (!data?.microId) return;
      setResolvedMicro(data);

      if (data.failedRequest) return;

      const myId = activePlayerRef.current?.userId;
      if (myId && typeof data.walletBalance === 'number') {
        lastExternalSelfTouchMsRef.current = Date.now();
        setActivePlayer((curr) =>
          curr && curr.userId === myId
            ? {
                ...curr,
                walletBalance: data.walletBalance,
                bankBalance:
                  typeof data.bankBalance === 'number' ? data.bankBalance : curr.bankBalance || 0
              }
            : curr
        );
        setPlayers((prev) =>
          prev.map((p) =>
            p.userId === myId
              ? {
                  ...p,
                  walletBalance: data.walletBalance,
                  bankBalance:
                    typeof data.bankBalance === 'number' ? data.bankBalance : p.bankBalance || 0
                }
              : p
          )
        );
      }

      if (typeof data.tipJar === 'number') setTipJar(data.tipJar);

      const totalDiff = Number(data.walletDelta || 0) + Number(data.bankDelta || 0);
      if (totalDiff !== 0) {
        triggerFloatingDelta(totalDiff);
      }
    },
    [triggerFloatingDelta]
  );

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

  const loadCasinoData = useCallback(async (opts = {}) => {
    const silent = Boolean(opts?.silent);
    if (!silent) setLoadingInit(true);
    const data = await casinoApi.init();
    if (!silent) setLoadingInit(false);
    if (data.ok) {
      const nextPlayers = data.players || [];
      setPlayers(nextPlayers);
      if (Array.isArray(data.landmarks) && data.landmarks.length === 5) {
        setLandmarks(data.landmarks);
      }
      if (typeof data.tipJar === 'number') setTipJar(data.tipJar);
      if (typeof data.depositFeePct === 'number') setDepositFeePct(data.depositFeePct);
      if (data.stampCatalog) setStampCatalog(data.stampCatalog);

      const myId = activePlayerRef.current?.userId;
      const busyNow = spinPhaseRef.current === 'SPINNING' || spinPhaseRef.current === 'MENU_SHOW';
      if (myId && !busyNow) {
        const freshMe = nextPlayers.find((p) => p.userId === myId);
        if (freshMe) {
          setActivePlayer((curr) => (curr && curr.userId === myId ? { ...curr, ...freshMe } : curr));
        }
      }
    }
  }, []);

  useEffect(() => {
    loadCasinoData();
    return () => {
      clearTimers();
      if (rpsDelayTimerRef.current) {
        clearTimeout(rpsDelayTimerRef.current);
        rpsDelayTimerRef.current = null;
      }
      if (safeDelayTimerRef.current) {
        clearTimeout(safeDelayTimerRef.current);
        safeDelayTimerRef.current = null;
      }
      toastTimersRef.current.forEach((tid) => clearTimeout(tid));
      toastTimersRef.current.clear();
    };
  }, [loadCasinoData, clearTimers]);

  const handleLiveEvent = useCallback(
    (payload) => {
      if (!payload || !payload.type) return;
      const myPlayer = activePlayerRef.current;
      const myId = myPlayer?.userId || '';
      const isCurrentlyBusy =
        spinPhaseRef.current === 'SPINNING' || spinPhaseRef.current === 'MENU_SHOW';

      // ⚖️ A. ห้องศาลเรียลไทม์
      if ((payload.type === 'COURT_STATE' || payload.type === 'COURT_RESULT') && payload.match) {
        const m = payload.match;
        if (myId && (m.plaintiff?.userId === myId || m.defendant?.userId === myId)) {
          setCourtPickerOpen(false);
          closeAllDrawers();
          syncCourtMatch(m);
        }
        return;
      }

      // ⚖️ B. คำพิพากษาศาลเสร็จสิ้น
      if (payload.type === 'COURT_SETTLED') {
        const updates = Array.isArray(payload.updates) ? payload.updates : [];
        const updateMap = new Map(updates.map((u) => [u.userId, u]));

        if (updateMap.size > 0) {
          setPlayers((prev) =>
            prev.map((p) => {
              const u = updateMap.get(p.userId);
              if (!u) return p;
              return { ...p, walletBalance: u.walletBalance, bankBalance: u.bankBalance };
            })
          );
        }

        const myUpdate = myId ? updateMap.get(myId) : null;
        if (myUpdate) {
          lastExternalSelfTouchMsRef.current = Date.now();
          const netDiff = Number(myUpdate.walletDelta || 0) + Number(myUpdate.bankDelta || 0);
          setActivePlayer((curr) =>
            curr && curr.userId === myId
              ? { ...curr, walletBalance: myUpdate.walletBalance, bankBalance: myUpdate.bankBalance }
              : curr
          );
          if (netDiff !== 0) triggerFloatingDelta(netDiff);
        } else if (payload.winnerRole && payload.winnerRole !== 'DRAW' && payload.amount > 0) {
          pushLiveToast(
            {
              kind: 'global-win',
              tag: 'ผลคำพิพากษาศาล',
              avatar: payload.plaintiff?.avatar || DEFAULT_AVATAR,
              emoji: '⚖️',
              amount: Number(payload.amount || 0),
              title: `${payload.winnerName} ชนะคดี ${payload.loserName}!`,
              sub: `คว้าค่าเสียหาย ${Number(payload.amount).toLocaleString()} เหรียญ (×${payload.multiplier} • ${payload.totalClicks} คลิก)`
            },
            6200
          );
        }
        return;
      }

      // ✊✌️✋ C. โต๊ะเป่ายิ้งฉุบเรียลไทม์
      if ((payload.type === 'RPS_STATE' || payload.type === 'RPS_RESULT') && payload.match) {
        const m = payload.match;
        if (myId && (m.challenger?.userId === myId || m.opponent?.userId === myId)) {
          if (rpsDelayTimerRef.current) {
            clearTimeout(rpsDelayTimerRef.current);
            rpsDelayTimerRef.current = null;
          }
          setRpsPickerOpen(false);
          setRpsPendingDelay(false);
          closeAllDrawers();
          syncRpsMatch(m);
        }
        return;
      }

      // ✊✌️✋ D. ผลโอนเงินเป่ายิ้งฉุบเสร็จสิ้น
      if (payload.type === 'RPS_SETTLED') {
        const updates = Array.isArray(payload.updates) ? payload.updates : [];
        const updateMap = new Map(updates.map((u) => [u.userId, u]));

        if (updateMap.size > 0) {
          setPlayers((prev) =>
            prev.map((p) => {
              const u = updateMap.get(p.userId);
              if (!u) return p;
              return { ...p, walletBalance: u.walletBalance, bankBalance: u.bankBalance };
            })
          );
        }

        const myUpdate = myId ? updateMap.get(myId) : null;
        if (myUpdate) {
          lastExternalSelfTouchMsRef.current = Date.now();
          const netDiff = Number(myUpdate.walletDelta || 0) + Number(myUpdate.bankDelta || 0);
          setActivePlayer((curr) =>
            curr && curr.userId === myId
              ? { ...curr, walletBalance: myUpdate.walletBalance, bankBalance: myUpdate.bankBalance }
              : curr
          );
          if (netDiff !== 0) triggerFloatingDelta(netDiff);
        } else if (payload.amount > 0) {
          pushLiveToast(
            {
              kind: 'global-win',
              tag: 'ผลศึกเป่ายิ้งฉุบ',
              avatar: payload.challenger?.avatar || DEFAULT_AVATAR,
              emoji: '✊',
              amount: Number(payload.amount || 0),
              title: `${payload.winnerName} ชนะเป่ายิ้งฉุบ ${payload.loserName}!`,
              sub: `คว้า ${payload.stakePct}% (${Number(payload.amount).toLocaleString()} เหรียญ • สกอร์ ${payload.challengerScore}-${payload.opponentScore})`
            },
            6200
          );
        }
        return;
      }

      // 🔐 E. สถานะตู้เซฟเรียลไทม์
      if ((payload.type === 'SAFE_STATE' || payload.type === 'SAFE_RESULT') && payload.session) {
        const s = payload.session;
        if (myId && s.thief?.userId === myId) {
          if (safeDelayTimerRef.current) {
            clearTimeout(safeDelayTimerRef.current);
            safeDelayTimerRef.current = null;
          }
          setSafePendingDelay(false);
          closeAllDrawers();
          syncSafeSession(s);
        }
        return;
      }

      // 🔐 F. ปฏิบัติการงัดตู้เซฟสุลต่านจบลง
      if (payload.type === 'SAFE_SETTLED') {
        const updates = Array.isArray(payload.updates) ? payload.updates : [];
        const updateMap = new Map(updates.map((u) => [u.userId, u]));

        if (updateMap.size > 0) {
          setPlayers((prev) =>
            prev.map((p) => {
              const u = updateMap.get(p.userId);
              if (!u) return p;
              return { ...p, walletBalance: u.walletBalance, bankBalance: u.bankBalance };
            })
          );
        }

        const myUpdate = myId ? updateMap.get(myId) : null;
        const amITargetSultan = Boolean(myId && payload.target?.userId === myId);
        if (myUpdate) {
          lastExternalSelfTouchMsRef.current = Date.now();
          const netDiff = Number(myUpdate.walletDelta || 0) + Number(myUpdate.bankDelta || 0);
          setActivePlayer((curr) =>
            curr && curr.userId === myId
              ? { ...curr, walletBalance: myUpdate.walletBalance, bankBalance: myUpdate.bankBalance }
              : curr
          );
          if (netDiff !== 0) triggerFloatingDelta(netDiff);

          if (amITargetSultan) {
            const thiefName = payload.thief?.displayName || 'จอมโจร';
            pushLiveToast(
              {
                kind: payload.succeeded ? 'money-out' : 'money-in',
                tag: payload.succeeded ? 'ตู้เซฟโดนงัด!' : 'จับโจรได้!',
                avatar: payload.thief?.avatar || DEFAULT_AVATAR,
                emoji: payload.succeeded ? '🥷' : '🚨',
                amount: netDiff,
                title: payload.succeeded
                  ? `${thiefName} งัดตู้เซฟของคุณฉกไป ${payload.finalPct}%!`
                  : `จับ ${thiefName} แอบงัดตู้เซฟได้! รับค่าทำขวัญ`,
                sub: payload.succeeded
                  ? `ผ่าน ${payload.clearedLayers}/3 ชั้น • ยอดกระเป๋าใหม่ ${Number(myUpdate.walletBalance || 0).toLocaleString()} เหรียญ`
                  : `สัญญาณกันขโมยดังลั่นห้อง VIP • รับ +${Number(payload.penalty || 250).toLocaleString()} เหรียญ`
              },
              7200
            );
          }
        } else {
          const thiefName = payload.thief?.displayName || 'จอมโจร';
          const targetName = payload.target?.displayName || 'สุลต่าน';
          pushLiveToast(
            {
              kind: payload.succeeded ? 'global-win' : 'global-bad',
              tag: payload.succeeded ? 'ปล้นสุลต่านสำเร็จ!' : 'สัญญาณกันขโมยดัง!',
              avatar: payload.thief?.avatar || DEFAULT_AVATAR,
              emoji: payload.succeeded ? '🔐' : '🚨',
              amount: payload.succeeded ? Number(payload.amount || 0) : -Number(payload.penalty || 250),
              title: payload.succeeded
                ? `${thiefName} งัดเซฟ ${targetName} คว้า ${payload.finalPct}%!`
                : `${thiefName} งัดเซฟ ${targetName} พลาดโดนปรับ!`,
              sub: payload.succeeded
                ? `ผ่าน ${payload.clearedLayers}/3 ชั้น ได้เงิน ${Number(payload.amount || 0).toLocaleString()} เหรียญ`
                : `จ่ายค่าทำขวัญ ${Number(payload.penalty || 250).toLocaleString()} เหรียญให้ ${targetName}`
            },
            6000
          );
        }
        return;
      }

      // ⚡ G. ผลไมโครอีเวนท์ 3 เกม (ตบยุง • ตู้กดน้ำปังย่า • แมวส้มเขี่ยแก้ว)
      if (payload.type === 'MICRO_RESOLVED' && payload.userId) {
        setPlayers((prev) =>
          prev.map((p) =>
            p.userId === payload.userId
              ? { ...p, walletBalance: payload.walletBalance, bankBalance: payload.bankBalance }
              : p
          )
        );
        if (typeof payload.tipJar === 'number') setTipJar(payload.tipJar);

        if (payload.userId !== myId) {
          const microEmoji =
            payload.kind === 'MOSQUITO' ? '🦟' : payload.kind === 'VENDING' ? '🥤' : '🐈';
          pushLiveToast(
            {
              kind: payload.delta >= 0 ? 'global-win' : 'global-bad',
              tag: `${payload.displayName} เล่นไมโครเกม`,
              avatar: payload.avatar || DEFAULT_AVATAR,
              emoji: microEmoji,
              amount: Number(payload.delta || 0),
              title: payload.badge || payload.headline || 'ผลไมโครอีเวนท์คาเฟ่',
              sub: payload.headline || ''
            },
            4800
          );
        }
        return;
      }

      // 1. สมาชิกใหม่
      if (payload.type === 'PLAYER_REGISTERED' && payload.player) {
        const np = payload.player;
        setPlayers((prev) => {
          if (prev.some((p) => p.userId === np.userId)) return prev;
          return [...prev, np].sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
        });
        if (np.userId !== myId) {
          pushLiveToast({
            kind: 'global-info',
            tag: 'สมาชิกใหม่',
            avatar: np.avatar,
            emoji: '✨',
            title: `${np.displayName} เข้าร่วมคาเฟ่แล้ว!`,
            sub: 'ยินดีต้อนรับสู่ Horizon Casino ค่ะ'
          });
        }
        return;
      }

      // 2. ธนาคาร
      if (payload.type === 'BANK_UPDATE' && payload.userId) {
        setPlayers((prev) =>
          prev.map((p) =>
            p.userId === payload.userId
              ? { ...p, walletBalance: payload.walletBalance, bankBalance: payload.bankBalance }
              : p
          )
        );
        if (payload.userId === myId && !isCurrentlyBusy) {
          setActivePlayer((curr) =>
            curr && curr.userId === myId
              ? { ...curr, walletBalance: payload.walletBalance, bankBalance: payload.bankBalance }
              : curr
          );
        }
        return;
      }

      // 3. สล็อต
      if (payload.type === 'SPIN_RESULT' && payload.actor) {
        const { actor, actorDelta, event, affectedFriends = [], landmarks: nextLms, tipJar: nextJar } = payload;
        const isMyOwnSpin = Boolean(myId && actor.userId === myId);

        if (isMyOwnSpin && isCurrentlyBusy) {
          return;
        }

        const friendMap = new Map(affectedFriends.map((f) => [f.userId, f]));

        setPlayers((prev) => {
          let actorFound = false;
          const updated = prev.map((p) => {
            if (p.userId === actor.userId) {
              actorFound = true;
              return {
                ...p,
                walletBalance: actor.walletBalance,
                bankBalance: actor.bankBalance,
                scratchCount: actor.scratchCount,
                courtSummonsCount:
                  typeof actor.courtSummonsCount === 'number'
                    ? actor.courtSummonsCount
                    : p.courtSummonsCount || 0,
                lastScratchAt: actor.lastScratchAt,
                collectedStamps: actor.collectedStamps || p.collectedStamps
              };
            }
            if (friendMap.has(p.userId)) {
              const fm = friendMap.get(p.userId);
              return {
                ...p,
                walletBalance: fm.newBalance,
                bankBalance: typeof fm.newBankBalance === 'number' ? fm.newBankBalance : p.bankBalance || 0
              };
            }
            return p;
          });
          if (!actorFound) {
            updated.push({
              ...actor,
              username: actor.userId,
              hasPin: true
            });
            updated.sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
          }
          return updated;
        });

        if (Array.isArray(nextLms) && nextLms.length === 5) setLandmarks(nextLms);
        if (typeof nextJar === 'number') setTipJar(nextJar);

        if (isMyOwnSpin && !isCurrentlyBusy) {
          setActivePlayer((curr) =>
            curr && curr.userId === myId
              ? {
                  ...curr,
                  walletBalance: actor.walletBalance,
                  bankBalance: actor.bankBalance,
                  scratchCount: actor.scratchCount,
                  courtSummonsCount:
                    typeof actor.courtSummonsCount === 'number'
                      ? actor.courtSummonsCount
                      : curr.courtSummonsCount || 0,
                  lastScratchAt: actor.lastScratchAt,
                  collectedStamps: actor.collectedStamps || curr.collectedStamps
                }
              : curr
          );
          return;
        }

        const actorShortName = actor.nickname?.trim() ? actor.nickname.trim() : actor.displayName;
        const isBot = actor.accountType === 'bot';

        const myImpact = myId ? friendMap.get(myId) : null;
        if (myImpact) {
          lastExternalSelfTouchMsRef.current = Date.now();
          const totalDiff = Number(myImpact.walletDelta || 0) + Number(myImpact.bankDelta || 0);

          setActivePlayer((curr) =>
            curr && curr.userId === myId
              ? {
                  ...curr,
                  walletBalance: myImpact.newBalance,
                  bankBalance:
                    typeof myImpact.newBankBalance === 'number'
                      ? myImpact.newBankBalance
                      : curr.bankBalance || 0
                }
              : curr
          );

          if (totalDiff !== 0) {
            triggerFloatingDelta(totalDiff);
          }

          const isGain = totalDiff >= 0;
          pushLiveToast(
            {
              kind: isGain ? 'money-in' : 'money-out',
              tag: isGain ? 'เงินเข้า!' : 'เงินหาย!',
              avatar: actor.avatar,
              emoji: event?.icon || (isGain ? '💰' : '💸'),
              amount: totalDiff,
              isBot,
              title: myImpact.reason || `${actorShortName} ส่งผลต่อบัญชีของคุณ`,
              sub: `จากรอบปั่นของ ${actorShortName} • ยอดกระเป๋าใหม่ ${Number(myImpact.newBalance || 0).toLocaleString()} เหรียญ`
            },
            7200
          );
          return;
        }

        const actorNet = Number(actorDelta?.walletDelta || 0) + Number(actorDelta?.bankDelta || 0);
        const kind =
          actorNet > 0 || ['JACKPOT', 'WIN', 'MIRACLE'].includes(event?.outcomeType)
            ? 'global-win'
            : actorNet < 0 || ['TAX', 'THEFT', 'DIVIDER'].includes(event?.outcomeType)
              ? 'global-bad'
              : 'global-info';

        pushLiveToast(
          {
            kind,
            tag: isBot ? 'น้องคอร์นจ๊อบโยกสด' : `${actorShortName} โยกสด`,
            avatar: actor.avatar,
            emoji: event?.icon || '🎰',
            amount: actorNet,
            isBot,
            title: event?.headline || event?.categoryHeader || 'ปั่นสล็อตคาเฟ่',
            sub: event?.categoryHeader || ''
          },
          5200
        );
      }
    },
    [pushLiveToast, triggerFloatingDelta, closeAllDrawers, syncCourtMatch, syncRpsMatch, syncSafeSession]
  );

  const { liveStatus, onlineCount, onlineUserIds } = useCasinoLive({
    userId: activePlayer?.userId || '',
    onEvent: handleLiveEvent,
    onReconnect: () => loadCasinoData({ silent: true })
  });

  const maxNetWorth = useMemo(
    () =>
      Math.max(
        0,
        ...players.map((p) => Number(p.walletBalance || 0) + Math.max(0, Number(p.bankBalance || 0)))
      ),
    [players]
  );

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

  const hasPendingMicro = Boolean(
    spinPhase === 'REVEALED' &&
      spinResult?.microEvent?.microId &&
      (!resolvedMicro || resolvedMicro.microId !== spinResult.microEvent.microId)
  );

  const isBusy =
    spinPhase === 'SPINNING' ||
    spinPhase === 'MENU_SHOW' ||
    rpsPendingDelay ||
    safePendingDelay ||
    hasPendingMicro;
  const mySummonsCount = Math.max(0, Number(activePlayer?.courtSummonsCount || 0));

  const openBankModal = (tab = 'BANK') => {
    if (!activePlayer || isBusy) return;
    closeAllDrawers();
    setBankModalState({ open: true, tab });
  };

  const openStampModal = (category = 'ALL') => {
    closeAllDrawers();
    setStampModalState({ open: true, category });
  };

  const openCourtPicker = () => {
    if (!activePlayer || isBusy || mySummonsCount <= 0) return;
    closeAllDrawers();
    setCourtPickerOpen(true);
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
    if (rpsDelayTimerRef.current) {
      clearTimeout(rpsDelayTimerRef.current);
      rpsDelayTimerRef.current = null;
    }
    if (safeDelayTimerRef.current) {
      clearTimeout(safeDelayTimerRef.current);
      safeDelayTimerRef.current = null;
    }
    revealDoneRef.current = false;
    pendingPayloadRef.current = null;
    flippedRef.current = [false, false, false];

    const normalized = {
      ...player,
      bankBalance: Math.max(0, Number(player.bankBalance || 0)),
      courtSummonsCount: Math.max(0, Number(player.courtSummonsCount || 0)),
      lastScratchAt: player.lastScratchAt || null
    };

    setActivePlayer(normalized);
    setVerifiedPin(pin);
    verifiedPinRef.current = pin;
    setAuthModalOpen(false);
    closeAllDrawers();
    setCourtPickerOpen(false);
    setRpsPickerOpen(false);
    setRpsPendingDelay(false);
    setSafePendingDelay(false);
    setResolvedMicro(null);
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

    courtApi.getActive(normalized.userId).then((res) => {
      if (res?.ok && res.match) {
        syncCourtMatch(res.match);
      }
    });
    rpsApi.getActive(normalized.userId).then((res) => {
      if (res?.ok && res.match) {
        syncRpsMatch(res.match);
      }
    });
    safeApi.getActive(normalized.userId).then(async (res) => {
      if (!res?.ok) return;
      if (res.session) {
        syncSafeSession(res.session);
      } else if (res.hasPendingHeist) {
        const started = await safeApi.start({ userId: normalized.userId, pin });
        if (started?.ok && started.session) {
          syncSafeSession(started.session);
        }
      }
    });
  };

  const finalizeOutcomeReveal = useCallback(
    (res, brandNew) => {
      if (!res || revealDoneRef.current) return;
      revealDoneRef.current = true;
      updateSpinPhase('REVEALED');

      const spunTimestamp = res.lastScratchAt || new Date().toISOString();
      const hadNewerExternalTouch = lastExternalSelfTouchMsRef.current > ownSpinStartedAtMsRef.current;

      setActivePlayer((curr) =>
        curr
          ? {
              ...curr,
              walletBalance: hadNewerExternalTouch ? curr.walletBalance : res.newBalance,
              bankBalance: hadNewerExternalTouch
                ? curr.bankBalance
                : typeof res.newBankBalance === 'number'
                  ? res.newBankBalance
                  : curr.bankBalance || 0,
              scratchCount: res.scratchCount,
              courtSummonsCount:
                typeof res.courtSummonsCount === 'number'
                  ? res.courtSummonsCount
                  : curr.courtSummonsCount || 0,
              lastScratchAt: spunTimestamp,
              collectedStamps: res.collectedStamps || curr.collectedStamps
            }
          : curr
      );

      const combinedDelta =
        (typeof res.outcomeWalletDelta === 'number'
          ? res.outcomeWalletDelta
          : typeof res.walletDelta === 'number'
            ? res.walletDelta
            : Number(res.outcome?.delta || 0)) +
        (typeof res.outcomeBankDelta === 'number'
          ? res.outcomeBankDelta
          : typeof res.bankDelta === 'number'
            ? res.bankDelta
            : 0);

      if (combinedDelta !== 0) {
        triggerFloatingDelta(combinedDelta);
      }

      if (!res.microEvent) {
        fireOutcomeEffect(res.outcome?.outcomeType, brandNew, res.outcome?.slots?.[0]?.icon || '');
      }
      if (brandNew) {
        timersRef.current.push(setTimeout(() => fireStampUnlockBurst(), 340));
      }

      // ✊✌️✋ ปั่นเจอ ค้อน-กรรไกร-กระดาษ -> หน่วง 3.5 วิ แล้วเด้งเลือกคู่ท้าชิง
      const isRpsTrigger = Boolean(
        res.triggerRpsShowdown ||
          res.outcome?.triggerRpsShowdown ||
          res.unlockedStampId === 'MC_RPS_SHOWDOWN' ||
          res.outcome?.stampId === 'MC_RPS_SHOWDOWN'
      );
      if (isRpsTrigger) {
        if (rpsDelayTimerRef.current) clearTimeout(rpsDelayTimerRef.current);
        setRpsPendingDelay(true);
        pushLiveToast(
          {
            kind: 'global-win',
            tag: '✊✌️✋ เป่ายิ้งฉุบสายฟ้า!',
            avatar: activePlayerRef.current?.avatar || DEFAULT_AVATAR,
            emoji: '⚡',
            title: 'เตรียมเลือกผู้ท้าชิงใน 3.5 วินาที...',
            sub: 'ดวล Best of 3 ชิงทรัพย์ 25%+ (เสมอเดิมพันพุ่ง +25%)'
          },
          3600
        );
        rpsDelayTimerRef.current = setTimeout(() => {
          rpsDelayTimerRef.current = null;
          setRpsPendingDelay(false);
          closeAllDrawers();
          setRpsPickerOpen(true);
        }, 3500);
      }

      // 🔐 ปั่นเจอ STEAL_SULTAN -> หน่วง 2.8 วิ แล้วเปิดหน้าต่างงัดตู้เซฟสุลต่าน 3 ชั้นทันที
      const isSafeTrigger = Boolean(res.triggerSafeCracker || res.outcome?.triggerSafeCracker);
      if (isSafeTrigger) {
        if (safeDelayTimerRef.current) clearTimeout(safeDelayTimerRef.current);
        setSafePendingDelay(true);
        const targetLabel =
          res.safeTarget?.nickname?.trim() ||
          res.safeTarget?.displayName ||
          res.outcome?.safeTarget?.displayName ||
          'สุลต่าน';
        pushLiveToast(
          {
            kind: 'global-win',
            tag: '🔐 พบตู้เซฟสุลต่าน!',
            avatar: res.safeTarget?.avatar || DEFAULT_AVATAR,
            emoji: '🥷',
            title: `กำลังแอบย่องเข้าห้อง VIP ของ ${targetLabel}...`,
            sub: 'เตรียมงัดล็อก 3 ชั้น (20% ➔ 35% ➔ 55%) ใน 2.8 วินาที!'
          },
          3000
        );
        const targetUserId = res.userId || activePlayerRef.current?.userId;
        safeDelayTimerRef.current = setTimeout(async () => {
          safeDelayTimerRef.current = null;
          setSafePendingDelay(false);
          closeAllDrawers();
          if (!targetUserId) return;
          const started = await safeApi.start({
            userId: targetUserId,
            pin: verifiedPinRef.current
          });
          if (started?.ok && started.session) {
            syncSafeSession(started.session);
          } else if (started?.error) {
            setSpinError(started.error);
          }
        }, 2800);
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
              walletBalance: hadNewerExternalTouch ? p.walletBalance : res.newBalance,
              bankBalance: hadNewerExternalTouch
                ? p.bankBalance
                : typeof res.newBankBalance === 'number'
                  ? res.newBankBalance
                  : p.bankBalance || 0,
              scratchCount: res.scratchCount,
              courtSummonsCount:
                typeof res.courtSummonsCount === 'number'
                  ? res.courtSummonsCount
                  : p.courtSummonsCount || 0,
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

      if (hadNewerExternalTouch) {
        loadCasinoData({ silent: true });
      }
    },
    [updateSpinPhase, triggerFloatingDelta, loadCasinoData, closeAllDrawers, pushLiveToast, syncSafeSession]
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
    ownSpinStartedAtMsRef.current = Date.now();
    closeAllDrawers();

    setSpinError('');
    setIsBrandNewStamp(false);
    setFloatingDelta(null);
    setResolvedMicro(null);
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

    if (res.spinFee > 0 && typeof res.balanceAfterFee === 'number') {
      setActivePlayer((curr) =>
        curr && curr.userId === res.userId
          ? {
              ...curr,
              walletBalance: res.balanceAfterFee,
              bankBalance:
                typeof res.bankAfterFee === 'number' ? res.bankAfterFee : curr.bankBalance || 0
            }
          : curr
      );
      triggerFloatingDelta(-res.spinFee, '🎟️ ');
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
      <LiveToastStack toasts={liveToasts} onDismiss={dismissToast} />

      <div className="cafe-app">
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
              <span
                className={`live-status-pill is-${liveStatus}`}
                title={
                  liveStatus === 'live'
                    ? `เชื่อมต่อไลฟ์เรียลไทม์แล้ว • ออนไลน์ในร้าน ${onlineCount} คน`
                    : 'กำลังเชื่อมต่อสัญญาณไลฟ์เรียลไทม์...'
                }
              >
                <span className="live-dot" aria-hidden="true" />
                <span className="live-status-text">{liveStatus === 'live' ? 'LIVE' : 'ซิงก์'}</span>
                <span>{onlineCount}</span>
              </span>

              {activePlayer && mySummonsCount > 0 && (
                <button
                  type="button"
                  className="court-card-top-btn"
                  onClick={openCourtPicker}
                  disabled={isBusy}
                  title={`ใช้การ์ดหมายศาลสั่งฟ้อง (ถืออยู่ ${mySummonsCount}/3 ใบ)`}
                >
                  <Scale {...ICON_BASE} size={13} />
                  <span className="court-card-top-label">หมายศาล</span>
                  <span>×{mySummonsCount}</span>
                </button>
              )}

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
                          {floatingDelta.prefix || ''}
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

        <EntranceBlock delay={0.08} from="top" style={{ flexShrink: 0 }}>
          <TopFloatingDeck
            landmarks={landmarks}
            players={players}
            activePlayerId={activePlayer?.userId || ''}
            selectedLmId={selectedLmId}
            ownedStampCount={ownedStampCount}
            totalStamps={stampCatalog.totalStamps || 205}
            onSelectLandmark={handleSelectLandmark}
            onCloseDrawers={closeAllDrawers}
            onOpenStampBook={() => openStampModal('ALL')}
            onRefreshPlayers={() => loadCasinoData()}
          />
        </EntranceBlock>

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
              className="btn-pill btn-court-drawer"
              onClick={openCourtPicker}
              disabled={!activePlayer || isBusy || mySummonsCount <= 0}
              title={
                mySummonsCount > 0
                  ? 'กดเลือกเพื่อนออนไลน์หรือบอสน้องคอร์นจ๊อบเพื่อยื่นฟ้องศาล'
                  : 'ยังไม่มีการ์ดหมายศาล (ปั่นสล็อตเพื่อสุ่มรับการ์ด)'
              }
            >
              <Scale {...ICON_BASE} size={14} />
              <span>หมายศาล</span>
              <span className="stamp-pill-count">{mySummonsCount}/3</span>
            </button>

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
                {ownedStampCount}/{stampCatalog.totalStamps || 205}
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

        <main className="casino-stage">
          <SlotMachine
            spinPhase={spinPhase}
            spinProgress={spinProgress}
            menuRevealedCount={menuRevealedCount}
            flippedSlots={flippedSlots}
            cafeMenuItems={spinResult?.outcome?.cafeMenu?.items}
            slots={spinResult?.outcome?.slots}
            spinResult={spinResult}
            outcome={spinResult?.outcome}
            outcomeType={spinResult?.outcome?.outcomeType}
            soundEnabled={soundEnabled}
            disabled={!activePlayer || rpsPendingDelay || safePendingDelay || hasPendingMicro}
            lastSpinAt={activePlayer?.lastScratchAt || null}
            latestGlobalSpin={latestGlobalSpin}
            onPullLever={handlePullLever}
            onFlipCard={handleFlipCard}
          />

          <EntranceBlock
            delay={0.18}
            from="bottom"
            style={{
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
              activePlayer={activePlayer}
              verifiedPin={verifiedPin}
              resolvedMicro={resolvedMicro}
              onMicroResolved={handleMicroResolved}
              isBrandNewStamp={isBrandNewStamp}
              matchedStamp={matchedStamp}
              errorMsg={spinError}
              onOpenStampBook={(cat) => openStampModal(cat || 'ALL')}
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
          onRefreshPlayers={() => loadCasinoData()}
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

        <CourtSummonsPicker
          isOpen={courtPickerOpen}
          activePlayer={activePlayer}
          verifiedPin={verifiedPin}
          onlineUserIds={onlineUserIds}
          onClose={() => setCourtPickerOpen(false)}
          onChallengeStarted={(match, nextCount) => {
            setCourtPickerOpen(false);
            if (typeof nextCount === 'number' && activePlayer?.userId) {
              setActivePlayer((curr) =>
                curr ? { ...curr, courtSummonsCount: nextCount } : curr
              );
              setPlayers((prev) =>
                prev.map((p) =>
                  p.userId === activePlayer.userId ? { ...p, courtSummonsCount: nextCount } : p
                )
              );
            }
            syncCourtMatch(match);
          }}
        />

        <CourtDuelModal
          match={activeCourtMatch}
          activePlayerId={activePlayer?.userId || ''}
          verifiedPin={verifiedPin}
          onMatchSync={syncCourtMatch}
          onCloseFinished={() => setActiveCourtMatch(null)}
        />

        <RpsTargetPicker
          isOpen={rpsPickerOpen}
          activePlayer={activePlayer}
          verifiedPin={verifiedPin}
          onlineUserIds={onlineUserIds}
          onChallengeStarted={handleRpsChallengeStarted}
          onForceDismiss={handleRpsForceDismiss}
        />

        <RpsDuelModal
          match={activeRpsMatch}
          activePlayerId={activePlayer?.userId || ''}
          onMatchSync={syncRpsMatch}
          onCloseFinished={() => setActiveRpsMatch(null)}
        />

        <SafeCrackerModal
          session={activeSafeSession}
          activePlayerId={activePlayer?.userId || ''}
          onSessionSync={syncSafeSession}
          onCloseFinished={() => setActiveSafeSession(null)}
        />
      </div>
    </>
  );
}