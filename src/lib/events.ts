type Listener = (payload: string) => void;

const globalForEvents = globalThis as unknown as {
  __bnExpenseListeners?: Set<Listener>;
};

const listeners = globalForEvents.__bnExpenseListeners ?? new Set<Listener>();
globalForEvents.__bnExpenseListeners = listeners;

export function subscribeWorkspaceEvents(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function broadcastWorkspaceChange(kind = 'ledger') {
  if (listeners.size === 0) return;
  const frame = `data: ${JSON.stringify({ type: 'workspace:changed', kind, ts: Date.now() })}\n\n`;
  for (const fn of listeners) {
    try {
      fn(frame);
    } catch {
      // Ignore closed streams
    }
  }
}
