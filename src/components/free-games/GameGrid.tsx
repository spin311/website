import React from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import GameCard from "./GameCard";
import type { GameState } from "./schedule";
import type { Clock } from "./useClock";

type GameGridProps = { games: FreeGame[]; state: GameState; clock: Clock };

function GameGrid({ games, state, clock: { now, timeZone } }: GameGridProps) {
  return (
    <div className="fg-grid-box">
      <ul className="fg-grid">
        {games.map((game) => (
          <GameCard
            key={game.id}
            game={game}
            state={state}
            timeZone={timeZone}
            now={timeZone || state !== "now" ? undefined : now}
          />
        ))}
      </ul>
    </div>
  );
}

export default GameGrid;
