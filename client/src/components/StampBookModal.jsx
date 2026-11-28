import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  X,
  Search,
  Lock,
  Sparkles,
  Castle,
  Shuffle,
  Rainbow,
  Receipt,
  KeyRound,
  Layers
} from 'lucide-react';
import '../styles/stamp-book.css';
import { FOIL_TONES, resolveStampTone } from '../utils/eventTones';
import { AnimatedText, PopModal, PopItem, ICON_BASE } from './MotionPrimitives.jsx';

// มาตรฐานชื่อภาษาไทยและไอคอนครบทั้ง 6 หมวด (แก้ปัญหา 5 หมวดแรกหลุดเป็นภาษาอังกฤษ)
const CATEGORY_CONFIG = {
  ALL: { label: 'ทั้งหมด', Icon: BookOpen },
  LANDMARK: { label: 'แลนด์มาร์ก', Icon: Castle },
  MIRACLE: { label: 'ปาฏิหาริย์', Icon: Sparkles },
  ABSURD: { label: 'ตรรกะวิบัติ', Icon: Shuffle },
  BOON: { label: 'ลาภลอย', Icon: Rainbow },
  EXPENSE: { label: 'รายจ่าย', Icon: Receipt },
  CHAOS: { label: 'ตลาดมืด', Icon: KeyRound }
};

const DEFAULT_CATEGORY_ORDER = ['LANDMARK', 'MIRACLE', 'ABSURD', 'BOON', 'EXPENSE', 'CHAOS'];

function getCategoryMeta(catId) {
  return CATEGORY_CONFIG[catId] || { label: String(catId || 'อื่นๆ'), Icon: Layers };
}

export default function StampBookModal({
  isOpen,
  onClose,
  stampCatalog,
  activePlayer,
  initialCategory = 'ALL'
}) {
  const [activeCat, setActiveCat] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | OWNED | LOCKED
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveCat(initialCategory || 'ALL');
    setStatusFilter('ALL');
    setSearch('');
  }, [isOpen, initialCategory]);

  // ใส่เลขลำดับถาวร 001 - 200 ตามตำแหน่งในสมุดแสตมป์หลักก่อนกรอง
  const indexedStamps = useMemo(() => {
    const list = Array.isArray(stampCatalog?.stamps) ? stampCatalog.stamps : [];
    return list.map((s, idx) => ({
      ...s,
      serialNum: String(idx + 1).padStart(3, '0')
    }));
  }, [stampCatalog]);

  const ownedSet = useMemo(
    () => new Set(activePlayer?.collectedStamps || []),
    [activePlayer]
  );

  const categoryIds = useMemo(() => {
    const fromApi = Array.isArray(stampCatalog?.categories)
      ? stampCatalog.categories.map((c) => c.id || c.key).filter(Boolean)
      : [];
    const merged = fromApi.length > 0 ? fromApi : DEFAULT_CATEGORY_ORDER;
    const unique = [];
    merged.forEach((id) => {
      if (!unique.includes(id)) unique.push(id);
    });
    return ['ALL', ...unique];
  }, [stampCatalog]);

  // นับจำนวนเก็บแล้ว/ทั้งหมดแยกตามหมวด
  const categoryStats = useMemo(() => {
    const stats = { ALL: { owned: 0, total: indexedStamps.length } };
    indexedStamps.forEach((s) => {
      if (!stats[s.category]) stats[s.category] = { owned: 0, total: 0 };
      stats[s.category].total += 1;
      if (ownedSet.has(s.id)) {
        stats.ALL.owned += 1;
        stats[s.category].owned += 1;
      }
    });
    return stats;
  }, [indexedStamps, ownedSet]);

  const totalCount = stampCatalog?.totalStamps || indexedStamps.length || 200;
  const ownedCount = categoryStats.ALL?.owned || 0;
  const progressPct = totalCount > 0 ? Math.min(100, Math.round((ownedCount / totalCount) * 100)) : 0;

  const filteredStamps = useMemo(() => {
    const kw = search.trim().toLowerCase().replace(/^#/, '');
    return indexedStamps.filter((s) => {
      if (activeCat !== 'ALL' && s.category !== activeCat) return false;
      const isOwned = ownedSet.has(s.id);
      if (statusFilter === 'OWNED' && !isOwned) return false;
      if (statusFilter === 'LOCKED' && isOwned) return false;
      if (!kw) return true;
      // ค้นหาด้วยเลข 001 - 200 ได้ทั้งดวงที่ปลดล็อกแล้วและยังล็อกอยู่
      if (s.serialNum.includes(kw)) return true;
      if (!isOwned) return false;
      const catLabel = getCategoryMeta(s.category).label;
      return `${s.title || ''} ${s.desc || ''} ${s.icon || ''} ${catLabel}`.toLowerCase().includes(kw);
    });
  }, [indexedStamps, activeCat, statusFilter, search, ownedSet]);

  return (
    <PopModal
      isOpen={isOpen}
      onClose={onClose}
      cardClassName="sb-floating-modal"
    >
      {/* 📘 ส่วนหัวหน้าต่างลอยสมุดแสตมป์ (Bluebell Magic & Wildflower) */}
      <div className="sb-hero-header">
        <div className="sb-hero-top">
          <div>
            <span className="sb-hero-badge">
              <Sparkles {...ICON_BASE} size={11} /> Horizon Stamp Collection • 001–{String(totalCount).padStart(3, '0')}
            </span>
            <h2 className="sb-hero-title">
              <BookOpen {...ICON_BASE} size={19} />
              <AnimatedText
                text="สมุดสะสมแสตมป์ Horizon Cafe"
                variant="pop"
                by="word"
                stagger={0.028}
              />
            </h2>
            <p className="sb-hero-sub">
              สะสมแล้ว <strong>{ownedCount}/{totalCount}</strong> ดวง • ครบทั้ง 6 หมวดเหตุการณ์
            </p>
          </div>
          <button type="button" className="sb-close-btn" onClick={onClose} aria-label="ปิดหน้าต่างสมุดแสตมป์">
            <X {...ICON_BASE} size={16} />
          </button>
        </div>

        <div className="sb-progress-row">
          <div className="sb-progress-track" aria-hidden="true">
            <motion.div
              className="sb-progress-fill"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>
          <span className="sb-progress-pct">{progressPct}%</span>
        </div>
      </div>

      {/* 🏷️ แถบหมวดหมู่ 6 หมวดภาษาไทย + ช่องค้นหาและตัวกรอง */}
      <div className="sb-toolbar">
        <div className="sb-cat-strip" role="tablist" aria-label="เลือกหมวดสมุดแสตมป์">
          {categoryIds.map((catId) => {
            const { label, Icon: CatIcon } = getCategoryMeta(catId);
            const isActive = activeCat === catId;
            const st = categoryStats[catId] || { owned: 0, total: 0 };
            return (
              <button
                key={catId}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`sb-cat-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => setActiveCat(catId)}
              >
                <CatIcon {...ICON_BASE} size={12} />
                <span>{label}</span>
                <span className="sb-cat-tab-num">
                  {st.owned}/{st.total}
                </span>
              </button>
            );
          })}
        </div>

        <div className="sb-filter-row">
          <div className="sb-search-box">
            <Search {...ICON_BASE} size={14} className="sb-search-icon" />
            <input
              type="text"
              className="sb-search-input"
              placeholder="ค้นหาชื่อแสตมป์ หรือเลข 001–200..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="sb-status-group" role="group" aria-label="กรองสถานะแสตมป์">
            {[
              { id: 'ALL', label: 'ทั้งหมด', Icon: null },
              { id: 'OWNED', label: 'เก็บแล้ว', Icon: Sparkles },
              { id: 'LOCKED', label: 'ยังไม่เจอ', Icon: Lock }
            ].map((f) => {
              const FilterIcon = f.Icon;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`sb-status-btn ${statusFilter === f.id ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter(f.id)}
                >
                  {FilterIcon && <FilterIcon {...ICON_BASE} size={11} />}
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 🃏 กริดการ์ดแสตมป์ 001 - 200 */}
      <div className="sb-body-viewport">
        {filteredStamps.length === 0 ? (
          <div className="statement-empty">
            ไม่พบแสตมป์ตามเงื่อนไขที่เลือกค่ะ ลองเปลี่ยนหมวดหรือปั่นสล็อตเพื่อปลดล็อกดวงใหม่ๆ ดูนะคะ
          </div>
        ) : (
          <div className="sb-grid">
            {filteredStamps.map((stamp, idx) => {
              const isOwned = ownedSet.has(stamp.id);
              const tone = isOwned ? resolveStampTone(stamp) : undefined;
              const hasFoil = Boolean(isOwned && tone && FOIL_TONES.has(tone));
              const { label: catLabel, Icon: BadgeIcon } = getCategoryMeta(stamp.category);

              return (
                <PopItem
                  key={stamp.id}
                  index={idx}
                  step={0.018}
                  maxStagger={15}
                  baseDelay={0.01}
                  data-tone={tone}
                  className={`sb-card ${isOwned ? 'is-owned' : 'is-locked'} ${hasFoil ? 'foil-sheen' : ''}`}
                >
                  {/* แถวบน: เลข 001–200 + ป้ายหมวดภาษาไทย (ขนาดคงที่ตรงเป๊ะทุกใบ) */}
                  <div className="sb-card-top">
                    <span className="sb-serial">#{stamp.serialNum}</span>
                    <span className="sb-cat-pill">
                      <BadgeIcon {...ICON_BASE} size={10} />
                      <span>{catLabel}</span>
                    </span>
                  </div>

                  {/* แถวกลาง: กล่องไอคอน 38x38 เท่ากันเป๊ะ + ชื่อแสตมป์ */}
                  <div className="sb-card-head">
                    <span className="sb-icon-box" aria-hidden="true">
                      {isOwned ? stamp.icon : <Lock {...ICON_BASE} size={15} />}
                    </span>
                    <div className="sb-title">
                      {isOwned ? stamp.title : 'ยังไม่ค้นพบ'}
                    </div>
                  </div>

                  {/* คำอธิบาย */}
                  <div className="sb-desc">
                    {isOwned
                      ? stamp.desc
                      : 'ปั่นสล็อตลุ้นเจอเหตุการณ์นี้เพื่อปลดล็อกสีสันและรายละเอียดของแสตมป์ค่ะ'}
                  </div>
                </PopItem>
              );
            })}
          </div>
        )}
      </div>
    </PopModal>
  );
}