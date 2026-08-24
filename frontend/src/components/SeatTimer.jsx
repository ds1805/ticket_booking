import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

export default function SeatTimer({ expiresAt, onExpire }) {
  const [timeLeft, setTimeLeft] = useState({ minutes: 0, seconds: 0, totalSeconds: 0 });

  useEffect(() => {
    if (!expiresAt) return;

    const interval = setInterval(() => {
      const target = new Date(expiresAt).getTime();
      const now = new Date().getTime();
      const diff = Math.max(0, Math.floor((target - now) / 1000));

      const minutes = Math.floor(diff / 60);
      const seconds = diff % 60;

      setTimeLeft({ minutes, seconds, totalSeconds: diff });

      if (diff <= 0) {
        clearInterval(interval);
        if (onExpire) onExpire();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  const formattedMin = String(timeLeft.minutes).padStart(2, '0');
  const formattedSec = String(timeLeft.seconds).padStart(2, '0');

  const isLowTime = timeLeft.totalSeconds < 120 && timeLeft.totalSeconds > 0;

  return (
    <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-bold transition-all ${
      isLowTime
        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
    }`}>
      <Clock className="w-3.5 h-3.5" />
      <span>Seat Hold Expires in {formattedMin}:{formattedSec}</span>
    </div>
  );
}
