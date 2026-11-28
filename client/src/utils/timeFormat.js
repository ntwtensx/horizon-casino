import { useEffect, useState } from 'react';

export function toValidDate(raw) {
  if (!raw) return null;
  const d = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getUnixSeconds(raw) {
  const d = toValidDate(raw);
  return d ? Math.floor(d.getTime() / 1000) : null;
}

export function formatRelativeThai(raw, nowMs = Date.now()) {
  const d = toValidDate(raw);
  if (!d) return 'ยังไม่เคยปั่น';
  const diffSec = Math.max(0, Math.floor((nowMs - d.getTime()) / 1000));
  if (diffSec < 10) return 'เมื่อสักครู่';
  if (diffSec < 60) return `${diffSec} วิที่แล้ว`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ชม. ที่แล้ว`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} วันที่แล้ว`;
}

export function formatThaiDateTime(raw) {
  const d = toValidDate(raw);
  if (!d) return '—';
  return d.toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
}

export function formatThaiClock(raw, nowMs = Date.now()) {
  const d = toValidDate(raw);
  if (!d) return '—';
  const now = new Date(nowMs);
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (sameDay) {
    return `${d.toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    })} น.`;
  }

  return d.toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

// รีเฟรชเวลาสัมพัทธ์ ("เมื่อสักครู่" -> "1 นาทีที่แล้ว") อัตโนมัติ
export function useNowTick(intervalMs = 15000) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return nowMs;
}