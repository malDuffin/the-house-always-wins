/** One-shot commands from touch UI → game loop (avoids gesture energy buildup) */
export type GameAction =
  | { type: "pull-lever" }
  | { type: "throw-dice" }
  | { type: "rake" };

const queue: GameAction[] = [];

export function pushAction(a: GameAction) {
  queue.push(a);
}

export function drainActions(): GameAction[] {
  if (queue.length === 0) return [];
  return queue.splice(0, queue.length);
}
