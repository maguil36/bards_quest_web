// mapStrifeBridge.js: links the strife portfolio to the comic page around the game (the parent window). The page's
// rage sprite shows the playing character's portfolio, and dragging a weapon onto its PRIMARY slot picks the weapon
// that character starts a strife with. Changes are refused while a strife is on.
//
// game -> page: { type: 'SWITCH_STRIFE', character, primary, canChoose, locked, cards: [{ kind, weapons: [{ id, name }] }],
//                 changed?: weaponId, refused?: 'combat' | 'weapon' }
//   Sent when any of it changes (checked every CHECK_MS) and as the answer to every request.
// page -> game: { type: 'SWITCH_STRIFE_REQUEST' } (send the state now) and { type: 'SWITCH_STRIFE_SET', weapon }.
// game -> page: { type: 'SWITCH_SYLLADEX', character, modus: 'binary', gate, palette: { frame, shade, ink }, capacity,
//                 slots: [{ id, name, code, juju, bit, fetchable } | { bit, empty: true }], hand: [{ id, name, code, juju }],
//                 items: [{ id, name, code, juju }], potions: [{ id, name, code, count }] }
//   The playing character's binary deck, for the doom aspect's sylladex (src/components/SylladexSprite.astro): the slots in
//   ring order, then the hand. `items` lists every held item (deck then hand) for older readers. Sent the same way: when it
//   changes, and after every request.
// game -> page: { type: 'SWITCH_HEALTH', character, name, color, hp, maxHp }
//   The playing character's HP, as the stats window shows it (current HP, max from CHARACTER_STATS). The page draws it as
//   the HEALTH VIAL in the life sprite (src/components/SpriteRenderers.astro) and keeps the last one in localStorage.
//   Sent the same way: when it changes, and after every request.
// Both directions use the page's own origin, and the game only listens to its parent window.
import { strifeCards, strifeDeck, captchaCode } from './mapStrife.js';
import { canChooseStart } from './mapStrifeUI.js';
import { weaponInfo } from './mapItems.js';
import { POTIONS, POTION_IDS } from './mapGrist.js';
import { CHARACTERS, CHARACTER_BASE_HP } from './mapCharacters.js';
import { CHARACTER_STATS } from '../battle/battleCombatData.js';
import { SYLLADEX_GATE, SYLLADEX_PALETTES } from './sylladex/modi.js';

const CHECK_MS = 300;

export class StrifeBridge {
  constructor(game) {
    this.game = game;
    this.lastSent = null;
    this.lastSylladex = null;
    this.lastHealth = null;
    this.nextCheck = 0;
    this.embedded = typeof window !== 'undefined' && window.parent !== window;
    if (this.embedded) window.addEventListener('message', (e) => this.onMessage(e));
  }

  // A strife is on (the battle screen or its start-up).
  locked() {
    return !!(this.game.inCombat || this.game.gameOrchestrator?.currentMode === 'battle');
  }

  snapshot() {
    const gs = this.game.gameState;
    const character = gs.currentCharacter;
    return {
      type: 'SWITCH_STRIFE',
      character,
      primary: strifeDeck(gs, character).start,
      canChoose: canChooseStart(gs, character),
      locked: this.locked(),
      cards: strifeCards(gs, character).map((card) => ({
        kind: card.kind,
        weapons: card.weapons.map((id) => ({ id, name: weaponInfo(id)?.name || id }))
      }))
    };
  }

  sylladexSnapshot() {
    const gs = this.game.gameState;
    const character = gs.currentCharacter;
    const view = gs.sylladexView(character);
    const card = (c) => ({ id: c.item, name: c.name, code: c.code, juju: c.juju });
    const slots = view ? view.slots.map((s) => (s.empty
      ? { bit: s.bit, empty: true }
      : { id: s.item, name: s.name, code: s.code, juju: s.juju, bit: s.bit, fetchable: s.fetchable })) : [];
    const hand = view ? view.hand.map(card) : [];
    return {
      type: 'SWITCH_SYLLADEX',
      character,
      modus: 'binary',
      gate: view?.gate || SYLLADEX_GATE[character] || 'and',
      palette: { ...(SYLLADEX_PALETTES[view?.gate] || SYLLADEX_PALETTES.and) },
      capacity: view?.capacity || 0,
      slots,
      hand,
      items: [...slots.filter((s) => !s.empty), ...hand].map((c) => ({ id: c.id, name: c.name, code: c.code, juju: c.juju })),
      potions: POTION_IDS.filter((id) => gs.usablePotion(id) > 0)
        .map((id) => ({ id, name: POTIONS[id].name, code: captchaCode(`potion:${id}`), count: gs.usablePotion(id) }))
    };
  }

  healthSnapshot() {
    const gs = this.game.gameState;
    const id = gs.currentCharacter;
    return {
      type: 'SWITCH_HEALTH',
      character: id,
      name: CHARACTERS[id]?.name || id,
      color: CHARACTERS[id]?.color || '',
      hp: gs.characters?.[id]?.currentHp ?? CHARACTER_BASE_HP[id],
      maxHp: CHARACTER_STATS[id]?.maxHp
    };
  }

  // Posts the playing character's HP, unless it is the same as last time (`always` for answers to requests).
  sendHealth(always) {
    if (!this.embedded || !this.game.gameState?.currentCharacter) return;
    const message = this.healthSnapshot();
    const key = JSON.stringify(message);
    if (!always && key === this.lastHealth) return;
    this.lastHealth = key;
    try {
      window.parent.postMessage(message, window.location.origin);
    } catch (e) {
      // No page around the game.
    }
  }

  // Posts the captchalogue deck, unless it is the same as last time (`always` for answers to requests).
  sendSylladex(always) {
    if (!this.embedded || !this.game.gameState?.currentCharacter) return;
    const message = this.sylladexSnapshot();
    const key = JSON.stringify(message);
    if (!always && key === this.lastSylladex) return;
    this.lastSylladex = key;
    try {
      window.parent.postMessage(message, window.location.origin);
    } catch (e) {
      // No page around the game.
    }
  }

  // Posts the state, unless it is the same as last time (answers to requests always go).
  send(extra) {
    if (!this.embedded || !this.game.gameState?.currentCharacter) return;
    const message = { ...this.snapshot(), ...extra };
    const key = JSON.stringify(message);
    if (!extra && key === this.lastSent) return;
    this.lastSent = key;
    try {
      window.parent.postMessage(message, window.location.origin);
    } catch (e) {
      // No page around the game: nothing to tell.
    }
  }

  // Called from the game loop.
  tick(now) {
    if (!this.embedded || now < this.nextCheck) return;
    this.nextCheck = now + CHECK_MS;
    this.send();
    this.sendSylladex(false);
    this.sendHealth(false);
  }

  onMessage(event) {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'SWITCH_STRIFE_REQUEST') {
      this.send({});
      this.sendSylladex(true);
      this.sendHealth(true);
    }
    else if (data.type === 'SWITCH_STRIFE_SET' && typeof data.weapon === 'string') this.setPrimary(data.weapon);
  }

  setPrimary(weaponId) {
    const gs = this.game.gameState;
    if (!gs?.currentCharacter) return;
    const character = gs.currentCharacter;
    if (this.locked()) return this.send({ refused: 'combat' });
    if (!canChooseStart(gs, character) || !gs.setStartingWeapon(character, weaponId)) return this.send({ refused: 'weapon' });
    // The character window's strife portfolio shows the weapon held: redraw it when it is open.
    if (document.getElementById('characterStatsModal')?.style.display === 'block') this.game.characterStatsUI?.updateStatsModal();
    this.send({ changed: weaponId });
  }
}
