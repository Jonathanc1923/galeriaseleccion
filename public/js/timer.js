export function computeClockOffset(serverNowIso) {
  const serverMs = new Date(serverNowIso).getTime();
  if (Number.isNaN(serverMs)) return 0;
  return serverMs - Date.now();
}

export function splitDuration(ms) {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, '0');
  const hms = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const compact = days > 0 ? `${days}d ${hms}` : hms;

  return {
    days,
    hours,
    minutes,
    seconds,
    padDays: pad(days),
    padHours: pad(hours),
    padMinutes: pad(minutes),
    padSeconds: pad(seconds),
    compact,
    totalSeconds,
  };
}

export function formatLocalDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

export function toDateTimeLocalValue(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function createGalleryTimer({ startsAt, endsAt, serverNow, onTick, onTransition }) {
  const offset = computeClockOffset(serverNow);
  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();
  let lastStatus = null;
  let intervalId = null;

  function evaluate() {
    const nowMs = Date.now() + offset;
    let status = 'expired';
    let remainingMs = 0;

    if (nowMs < startMs) {
      status = 'scheduled';
      remainingMs = startMs - nowMs;
    } else if (nowMs < endMs) {
      status = 'active';
      remainingMs = endMs - nowMs;
    } else {
      status = 'expired';
      remainingMs = 0;
    }

    const parts = splitDuration(remainingMs);
    if (typeof onTick === 'function') {
      onTick({ status, remainingMs, parts });
    }

    if (lastStatus !== null && lastStatus !== status) {
      if (typeof onTransition === 'function') {
        onTransition(status, lastStatus);
      }
    }
    lastStatus = status;

    if (status === 'expired' && intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  evaluate();
  intervalId = setInterval(evaluate, 1000);

  return {
    stop() {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    },
  };
}
