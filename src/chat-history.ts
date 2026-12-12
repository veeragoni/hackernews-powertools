// One entry per turn lets two tabs add replies to the same discussion independently.
export interface ChatTurn {
  id: string;
  time: number;
  question: string;
  provider: string;
  answer: string;
  state: 'interrupted' | 'complete' | 'canceled' | 'failed';
}

export function discussionHistory(itemID: string | null) {
  if (!itemID || !/^\d+$/.test(itemID)) return;
  const prefix = 'hn-tools-chat:v1:' + itemID + ':';
  function keys() {
    return Object.keys(localStorage).filter(key => key.startsWith(prefix));
  }
  function read(): ChatTurn[] {
    const turns: ChatTurn[] = [];
    for (const key of keys()) {
      let turn;
      try { turn = JSON.parse(localStorage.getItem(key) || 'null'); } catch { continue; }
      if (turn?.id !== key.slice(prefix.length) || !Number.isFinite(turn.time) ||
          typeof turn.question !== 'string' || typeof turn.provider !== 'string' || typeof turn.answer !== 'string' ||
          !['complete', 'interrupted', 'canceled', 'failed'].includes(turn.state)) continue;
      turns.push(turn);
    }
    return turns.sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  }
  return {
    read,
    prefix,
    save(turn: ChatTurn, create = false) {
      const key = prefix + turn.id;
      // Clearing the discussion in another tab also clears its in-flight turns.
      if (create || localStorage.getItem(key) !== null) localStorage.setItem(key, JSON.stringify(turn));
    },
    clear() { for (const key of keys()) localStorage.removeItem(key); },
  };
}
