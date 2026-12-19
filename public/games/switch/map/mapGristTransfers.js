// mapGristTransfers.js: grist downloads between players, torrent style. A transfer moves grist from one player's cache
// to another's, a little at a time, in real time. Downloads are ONE-WAY: the receiver is always the character being
// played (gameState.currentCharacter), so a player can pull grist from the others into their own cache but never send
// their grist out. A receiver's download speed (GRIST_CACHES, mapGrist.js) is split evenly between all of that
// receiver's active downloads, so more downloads at once are each slower. Downloads keep running after a character
// switch and while the game window is closed, because the game loop ticks them (game.js) and they are saved.
// A method object (gristTransferMethods) that mapCharacters.js mixes into GameState, so `this` is the GameState.

import { GRIST_PLAYERS, GRIST_IDS, gristSpeed, gristType } from './mapGrist.js';

const STATES = ['active', 'paused', 'done', 'stopped'];
const FINISHED_KEEP = 12;
// While grist is moving, the save is written at most this often (a finished or stopped transfer saves at once).
const SAVE_EVERY_MS = 5000;

// Names are the ids with a capital, so this file does not import mapCharacters.js (which imports this file).
const nameOf = (charId) => charId[0].toUpperCase() + charId.slice(1);
const isFinished = (t) => t.state === 'done' || t.state === 'stopped';

// Keeps only well-formed transfers from a save. Running transfers resume; the carry (a part grist) is not saved.
export function normalizeGristTransfers(saved, savedSeq) {
  const transfers = [];
  if (Array.isArray(saved)) {
    saved.forEach((t) => {
      if (!t || typeof t !== 'object') return;
      if (!GRIST_PLAYERS.includes(t.from) || !GRIST_PLAYERS.includes(t.to) || !GRIST_IDS.includes(t.type)) return;
      if (!STATES.includes(t.state)) return;
      const id = Number(t.id);
      const total = Number(t.total);
      const moved = Number(t.moved);
      if (![id, total, moved].every(Number.isFinite)) return;
      transfers.push({
        id,
        from: t.from,
        to: t.to,
        type: t.type,
        total,
        moved,
        carry: 0,
        state: t.state,
        reason: typeof t.reason === 'string' ? t.reason : ''
      });
    });
  }
  const highest = transfers.reduce((max, t) => Math.max(max, t.id), 0);
  return { transfers, seq: Math.max(Number(savedSeq) || 0, highest) };
}

export const gristTransferMethods = {
  // A player can take part once they have been unlocked (joined the party or been played).
  gristPeerOnline(charId) {
    return this.unlockedCharacters.has(charId);
  },

  // Why a transfer cannot start, or { ok: true }. The reasons are shown to the player as they are.
  canTransferGrist(from, to, type) {
    const name = gristType(type)?.name;
    if (!name) return { ok: false, reason: 'Unknown grist' };
    if (to !== this.currentCharacter) return { ok: false, reason: `You can only download to ${nameOf(this.currentCharacter)}` };
    if (from === to) return { ok: false, reason: 'Pick another player' };
    if (!this.gristPeerOnline(from)) return { ok: false, reason: `${nameOf(from)} is offline` };
    if (!this.gristPeerOnline(to)) return { ok: false, reason: `${nameOf(to)} is offline` };
    if (this.getGrist(type, from) <= 0) return { ok: false, reason: `${nameOf(from)} has no ${name}` };
    if (this.gristRoom(to, type) <= 0) return { ok: false, reason: `${nameOf(to)}'s ${name} cache is full` };
    return { ok: true };
  },

  // Starts moving grist. `amount` defaults to all the sender holds; it is clamped to what the sender holds and what the
  // receiver's cache can take. A running or paused download of the same type between the same two players is topped
  // up instead of making a second one.
  startGristTransfer(from, to, type, amount) {
    const can = this.canTransferGrist(from, to, type);
    if (!can.ok) return can;
    const held = this.getGrist(type, from);
    const wanted = amount === undefined || amount === null ? held : Math.floor(Number(amount));
    const size = Math.max(0, Math.min(wanted, held, this.gristRoom(to, type)));
    if (!(size > 0)) return { ok: false, reason: 'Nothing to send' };

    const existing = this.gristTransfers.find((t) => (t.state === 'active' || t.state === 'paused') &&
      t.from === from && t.to === to && t.type === type);
    if (existing) {
      existing.total = existing.moved + size;
      existing.state = 'active';
      this.save();
      return { ok: true, transfer: existing };
    }
    this.gristTransferSeq += 1;
    const transfer = { id: this.gristTransferSeq, from, to, type, total: size, moved: 0, carry: 0, state: 'active', reason: '' };
    this.gristTransfers.push(transfer);
    this.save();
    return { ok: true, transfer };
  },

  findGristTransfer(id) {
    return this.gristTransfers.find((t) => t.id === id) || null;
  },

  pauseGristTransfer(id) {
    const t = this.findGristTransfer(id);
    if (!t || t.state !== 'active') return false;
    t.state = 'paused';
    this.save();
    return true;
  },

  resumeGristTransfer(id) {
    const t = this.findGristTransfer(id);
    if (!t || t.state !== 'paused') return false;
    t.state = 'active';
    this.save();
    return true;
  },

  cancelGristTransfer(id) {
    const t = this.findGristTransfer(id);
    if (!t || (t.state !== 'active' && t.state !== 'paused')) return false;
    t.state = 'stopped';
    t.reason = 'Cancelled';
    this.save();
    return true;
  },

  // Drops a finished transfer from the list (its grist has already moved or stopped).
  removeGristTransfer(id) {
    const t = this.findGristTransfer(id);
    if (!t || !isFinished(t)) return false;
    this.gristTransfers = this.gristTransfers.filter((x) => x !== t);
    this.save();
    return true;
  },

  clearFinishedGristTransfers() {
    this.gristTransfers = this.gristTransfers.filter((t) => !isFinished(t));
    this.save();
  },

  // Grist per second a transfer moves right now: 0 unless active, else the receiver's speed split between its active downloads.
  gristTransferRate(t) {
    if (t.state !== 'active') return 0;
    const sharing = this.gristTransfers.filter((x) => x.state === 'active' && x.to === t.to).length;
    return gristSpeed(t.to) / Math.max(1, sharing);
  },

  gristDownloadRate(charId) {
    return this.gristTransfers
      .filter((t) => t.state === 'active' && t.to === charId)
      .reduce((sum, t) => sum + this.gristTransferRate(t), 0);
  },

  gristUploadRate(charId) {
    return this.gristTransfers
      .filter((t) => t.state === 'active' && t.from === charId)
      .reduce((sum, t) => sum + this.gristTransferRate(t), 0);
  },

  // 'offline', 'leeching' (downloading into this player), 'seeding' (sending out of this player) or 'idle'.
  gristPeerStatus(charId) {
    if (!this.gristPeerOnline(charId)) return 'offline';
    if (this.gristTransfers.some((t) => t.state === 'active' && t.to === charId)) return 'leeching';
    if (this.gristTransfers.some((t) => t.state === 'active' && t.from === charId)) return 'seeding';
    return 'idle';
  },

  // Moves grist for the active transfers by `ms` milliseconds of real time (capped at a quarter second, so a stalled
  // tab does not dump a lot at once). Returns true when grist moved or a transfer changed state.
  tickGristTransfers(ms) {
    const dt = Math.min(Math.max(Number(ms) || 0, 0), 250) / 1000;
    const active = this.gristTransfers.filter((t) => t.state === 'active');
    if (!active.length) return false;
    // Rates come from the set of downloads at the start of the tick, so a finished one does not speed up the rest early.
    const rates = new Map(active.map((t) => [t, this.gristTransferRate(t)]));

    let moved = false;
    let changed = false;
    for (const t of active) {
      t.carry += rates.get(t) * dt;
      const whole = Math.floor(t.carry);
      t.carry -= whole;
      const n = Math.min(whole, t.total - t.moved, this.getGrist(t.type, t.from), this.gristRoom(t.to, t.type));
      if (n > 0) {
        this.grist[t.from][t.type] -= n;
        this.grist[t.to][t.type] += n;
        t.moved += n;
        moved = true;
      }

      if (t.moved >= t.total) {
        t.state = 'done';
        t.reason = '';
        changed = true;
      } else if (!this.gristPeerOnline(t.from) || !this.gristPeerOnline(t.to)) {
        t.state = 'stopped';
        t.reason = 'Offline';
        changed = true;
      } else if (this.getGrist(t.type, t.from) === 0) {
        t.state = 'stopped';
        t.reason = 'Nothing left to send';
        changed = true;
      } else if (this.gristRoom(t.to, t.type) === 0) {
        t.state = 'stopped';
        t.reason = 'Cache full';
        changed = true;
      }
    }

    if (changed) {
      this.dropOldFinishedGristTransfers();
      this.save();
      this._gristSaveAt = performance.now();
    } else if (moved && performance.now() - (this._gristSaveAt || 0) >= SAVE_EVERY_MS) {
      this.save();
      this._gristSaveAt = performance.now();
    }
    return moved || changed;
  },

  // The list keeps the last few finished transfers; the list is in the order they were started, so the oldest come first.
  dropOldFinishedGristTransfers() {
    const finished = this.gristTransfers.filter(isFinished);
    if (finished.length <= FINISHED_KEEP) return;
    const drop = new Set(finished.slice(0, finished.length - FINISHED_KEEP));
    this.gristTransfers = this.gristTransfers.filter((t) => !drop.has(t));
  }
};
