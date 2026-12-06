/**
 * Runs async writes one at a time, in the order they were added, so quick taps can't
 * race each other on the server. `clear()` drops the writes that haven't started yet
 * (used after a failed save, because the later writes were based on it).
 */
export type WriteQueue = {
  enqueue: (task: () => Promise<void>) => void;
  clear: () => void;
  /** Resolves when everything queued so far has finished. For tests. */
  idle: () => Promise<void>;
};

export function createWriteQueue(): WriteQueue {
  let waiting: Array<() => Promise<void>> = [];
  let running: Promise<void> | null = null;

  const drain = async () => {
    while (waiting.length > 0) {
      const task = waiting.shift()!;
      try {
        await task();
      } catch (e) {
        // A task handles its own errors; this only keeps the queue going.
        console.error(e);
      }
    }
    running = null;
  };

  return {
    enqueue(task) {
      waiting.push(task);
      running ??= drain();
    },
    clear() {
      waiting = [];
    },
    idle() {
      return running ?? Promise.resolve();
    },
  };
}
