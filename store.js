// Saved data: players and settings. No screen code here, so it can be tested.
export const KEY = 'dart-score:v1';
export const MAX_PLAYERS = 8;
export const START_SCORES = [101, 201, 301, 501];

export function defaults() {
  return { players: [], settings: { cricketPoints: true, killerLives: 3, killerSelfHit: false, speech: true, silentMode: false, keepAwake: true } };
}

// Read saved text. Damaged or unknown values go back to the defaults.
export function parse(text) {
  const state = defaults();
  let data;
  try { data = JSON.parse(text); } catch { return state; }
  if (!data || typeof data !== 'object') return state;
  if (Array.isArray(data.players)) {
    state.players = data.players
      .filter(p => p && typeof p.name === 'string' && p.name.trim())
      .slice(0, MAX_PLAYERS)
      .map(p => ({
        id: String(p.id),
        name: p.name.trim().slice(0, 16),
        start: START_SCORES.includes(p.start) ? p.start : 501,
        doubleOut: p.doubleOut === true,
      }));
  }
  const s = data.settings ?? {};
  if (typeof s.cricketPoints === 'boolean') state.settings.cricketPoints = s.cricketPoints;
  if ([1, 2, 3, 4, 5].includes(s.killerLives)) state.settings.killerLives = s.killerLives;
  if (typeof s.killerSelfHit === 'boolean') state.settings.killerSelfHit = s.killerSelfHit;
  if (typeof s.speech === 'boolean') state.settings.speech = s.speech;
  if (typeof s.silentMode === 'boolean') state.settings.silentMode = s.silentMode;
  if (typeof s.keepAwake === 'boolean') state.settings.keepAwake = s.keepAwake;
  return state;
}

export function addPlayer(state, name, id) {
  const clean = String(name).trim().slice(0, 16);
  if (!clean) return 'Type a name.';
  if (state.players.length >= MAX_PLAYERS) return `The limit is ${MAX_PLAYERS} players.`;
  if (state.players.some(p => p.name.toLowerCase() === clean.toLowerCase())) return 'That name is in the list.';
  state.players.push({ id, name: clean, start: 501, doubleOut: false });
  return '';
}
