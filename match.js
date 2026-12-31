// Match play rules: legs of one match. No screen code here, so it can be tested.
// game.players = the order of play in the current leg. The first player moves to the end for each new leg.
// game.legs = the complete legs: { darts, winner }. The winner is the position in the order of leg 1.
import { orderFrom } from './rules.js';

export const legsToWin = bestOf => (bestOf + 1) / 2;

// The position in the order of leg 1, for a position in the current leg.
const firstPosition = (game, i) => (i + game.legs.length) % game.players.length;
export const firstOrder = game => game.players.map((_, i) => game.players[(i - game.legs.length % game.players.length + game.players.length) % game.players.length]);

// Legs won by each player, in the current order. The winner is null if the match is not complete.
export function standing(game, legWinner) {
  const wins = game.players.map((_, i) =>
    game.legs.filter(leg => leg.winner === firstPosition(game, i)).length + (legWinner === i ? 1 : 0));
  const winner = wins.findIndex(n => n >= legsToWin(game.bestOf));
  return { wins, winner: winner < 0 ? null : winner };
}

// All legs, with the current leg.
export const allLegs = (game, legWinner) => [...game.legs, { darts: game.darts, winner: firstPosition(game, legWinner) }];

export const nextLeg = (game, legWinner) =>
  ({ ...game, legs: allLegs(game, legWinner), players: orderFrom(game.players, 1), darts: [] });

// Undo at the start of a leg: go back to the end of the leg before it.
export const previousLeg = game => ({
  ...game,
  legs: game.legs.slice(0, -1),
  players: orderFrom(game.players, game.players.length - 1),
  darts: game.legs.at(-1).darts,
});

export const newMatch = (game, id) => ({ ...game, id, players: orderFrom(firstOrder(game), 1), legs: [], darts: [] });

// Results of all legs, for each player in the current order. `replay` calculates one leg.
export function legResults(game, replay) {
  const order = firstOrder(game), count = order.length;
  const results = game.players.map(() => []);
  [...game.legs, { darts: game.darts }].forEach((leg, k) => {
    const g = replay(orderFrom(order, k % count), leg.darts);
    // Player i of the current leg had the position (i + current leg - leg k) in leg k.
    results.forEach((list, i) => list.push({ g, i: (i + game.legs.length - k) % count }));
  });
  return results;
}
