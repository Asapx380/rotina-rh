export function createAutosave(write, delay = 600) {
  let timer,
    pending,
    queue = Promise.resolve();
  function commit() {
    clearTimeout(timer);
    if (!pending) return queue;
    const value = pending;
    pending = null;
    queue = queue.catch(() => {}).then(() => write(value));
    return queue;
  }
  return {
    schedule(value) {
      pending = structuredClone(value);
      clearTimeout(timer);
      timer = setTimeout(() => {
        commit().catch(() => {});
      }, delay);
    },
    flush: commit,
    async cancel() {
      clearTimeout(timer);
      pending = null;
      await queue.catch(() => {});
    },
  };
}
