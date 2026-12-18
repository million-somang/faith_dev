export interface PrecisionTickerHandle {
  start: () => void;
  stop: () => void;
  dispose: () => void;
}

export function createPrecisionTicker(
  onTick: (nowMs: number) => void,
  intervalMs = 200
): PrecisionTickerHandle {
  let worker: Worker | null = null;
  let blobUrl: string | null = null;
  let fallbackInterval: ReturnType<typeof setInterval> | null = null;
  let disposed = false;

  const start = () => {
    if (disposed) return;
    if (worker || fallbackInterval) return;

    if (typeof window !== 'undefined' && typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
      try {
        const workerCode = `
          let timerId = null;
          self.onmessage = function(e) {
            if (e.data && e.data.cmd === 'start') {
              if (timerId !== null) clearInterval(timerId);
              const ms = Number(e.data.intervalMs) || 200;
              timerId = setInterval(function() {
                self.postMessage({ nowMs: Date.now() });
              }, ms);
            } else if (e.data && e.data.cmd === 'stop') {
              if (timerId !== null) {
                clearInterval(timerId);
                timerId = null;
              }
            }
          };
        `;
        const blob = new Blob([workerCode], { type: 'application/javascript' });
        blobUrl = URL.createObjectURL(blob);
        worker = new Worker(blobUrl);
        worker.onmessage = (ev: MessageEvent<{ nowMs?: number }>) => {
          if (!disposed) {
            onTick(typeof ev.data?.nowMs === 'number' ? ev.data.nowMs : Date.now());
          }
        };
        worker.postMessage({ cmd: 'start', intervalMs });
        return;
      } catch {
        // CSP 등으로 Worker 생성 실패 시 setInterval 폴백
        if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
          blobUrl = null;
        }
        worker = null;
      }
    }

    fallbackInterval = setInterval(() => {
      if (!disposed) {
        onTick(Date.now());
      }
    }, intervalMs);
  };

  const stop = () => {
    if (worker) {
      try {
        worker.postMessage({ cmd: 'stop' });
      } catch {
        // ignore
      }
    }
    if (fallbackInterval) {
      clearInterval(fallbackInterval);
      fallbackInterval = null;
    }
  };

  const dispose = () => {
    disposed = true;
    stop();
    if (worker) {
      worker.terminate();
      worker = null;
    }
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      blobUrl = null;
    }
  };

  return { start, stop, dispose };
}
