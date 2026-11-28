import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Bot,
  UserPlus,
  Activity
} from 'lucide-react';
import '../styles/live-feed.css';
import { ICON_BASE } from './MotionPrimitives.jsx';

const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

function renderBadgeIcon(kind, isBot) {
  if (kind === 'money-in') return <TrendingUp {...ICON_BASE} size={11} />;
  if (kind === 'money-out') return <TrendingDown {...ICON_BASE} size={11} />;
  if (isBot) return <Bot {...ICON_BASE} size={11} />;
  if (kind === 'global-info') return <UserPlus {...ICON_BASE} size={11} />;
  if (kind === 'global-win') return <Sparkles {...ICON_BASE} size={11} />;
  return <Activity {...ICON_BASE} size={11} />;
}

export default function LiveToastStack({ toasts = [], onDismiss }) {
  if (!Array.isArray(toasts) || toasts.length === 0) return null;

  return (
    <div className="live-toast-stack" aria-live="polite" aria-label="การแจ้งเตือนสดจากคาเฟ่">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const amtClass = t.amount > 0 ? 'pos' : t.amount < 0 ? 'neg' : 'zero';
          const amtText =
            typeof t.amount === 'number' && t.amount !== 0
              ? `${t.amount > 0 ? '+' : ''}${t.amount.toLocaleString()}`
              : null;

          return (
            <motion.div
              key={t.id}
              layout
              className={`live-toast-card kind-${t.kind || 'global-info'}`}
              initial={{ opacity: 0, y: -16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 36, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            >
              <div className="live-toast-avatar-wrap">
                <img
                  className="live-toast-avatar"
                  src={t.avatar || DEFAULT_AVATAR}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_AVATAR;
                  }}
                />
                {t.emoji && <span className="live-toast-emoji-badge">{t.emoji}</span>}
              </div>

              <div className="live-toast-body">
                <div className="live-toast-head">
                  <span className="live-toast-tag">
                    {renderBadgeIcon(t.kind, t.isBot)}
                    <span>{t.tag}</span>
                  </span>
                  {amtText && <span className={`live-toast-amount ${amtClass}`}>{amtText}</span>}
                </div>
                <div className="live-toast-title">{t.title}</div>
                {t.sub && <div className="live-toast-sub">{t.sub}</div>}
              </div>

              <button
                type="button"
                className="live-toast-close"
                onClick={() => onDismiss?.(t.id)}
                aria-label="ปิดการแจ้งเตือน"
              >
                <X {...ICON_BASE} size={12} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}