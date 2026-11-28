import { useEffect, useRef, useState } from 'react';

function resolveStreamUrl() {
  const base = String(
    import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || ''
  ).replace(/\/+$/, '');
  return `${base}/api/casino/stream`;
}

export function useCasinoLive({ onEvent, onReconnect }) {
  const [liveStatus, setLiveStatus] = useState('connecting'); // connecting | live | reconnecting
  const [onlineCount, setOnlineCount] = useState(1);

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

    const url = resolveStreamUrl();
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

    // เมื่อสลับแท็บกลับมาบนมือถือ หากสายเคยหลุดให้ซิงก์ข้อมูลล่าสุด
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && es.readyState === window.EventSource.OPEN && needsResyncRef.current) {
        needsResyncRef.current = false;
        onReconnectRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      es.close();
    };
  }, []);

  return { liveStatus, onlineCount };
}