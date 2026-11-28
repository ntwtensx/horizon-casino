import { useEffect, useRef, useState } from 'react';

function resolveStreamUrl(userId = '') {
  const base = String(
    import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || ''
  ).replace(/\/+$/, '');
  const cleanId = String(userId || '').trim();
  return cleanId
    ? `${base}/api/casino/stream?userId=${encodeURIComponent(cleanId)}`
    : `${base}/api/casino/stream`;
}

export function useCasinoLive({ userId = '', onEvent, onReconnect }) {
  const [liveStatus, setLiveStatus] = useState('connecting'); // connecting | live | reconnecting
  const [onlineCount, setOnlineCount] = useState(1);
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  const onEventRef = useRef(onEvent);
  const onReconnectRef = useRef(onReconnect);
  const hasConnectedOnceRef = useRef(false);
  const needsResyncRef = useRef(false);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.EventSource === 'undefined') {
      return undefined;
    }

    hasConnectedOnceRef.current = false;
    needsResyncRef.current = false;
    setLiveStatus('connecting');

    const url = resolveStreamUrl(userId);
    const es = new window.EventSource(url);

    es.onopen = () => {
      setLiveStatus('live');
      if (hasConnectedOnceRef.current && needsResyncRef.current) {
        needsResyncRef.current = false;
        onReconnectRef.current?.();
      }
      hasConnectedOnceRef.current = true;
    };

    es.onmessage = (e) => {
      if (!e?.data) return;
      try {
        const payload = JSON.parse(e.data);
        if (typeof payload.onlineCount === 'number') {
          setOnlineCount(Math.max(1, payload.onlineCount));
        }
        if (Array.isArray(payload.onlineUserIds)) {
          setOnlineUserIds(payload.onlineUserIds);
        }
        if (payload.type === 'CONNECTED') {
          setLiveStatus('live');
        }
        onEventRef.current?.(payload);
      } catch {
        // ข้ามแพ็กเก็ตที่ไม่ใช่ JSON
      }
    };

    es.onerror = () => {
      setLiveStatus('reconnecting');
      needsResyncRef.current = true;
    };

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        es.readyState === window.EventSource.OPEN &&
        needsResyncRef.current
      ) {
        needsResyncRef.current = false;
        onReconnectRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      es.close();
    };
  }, [userId]);

  return { liveStatus, onlineCount, onlineUserIds };
}