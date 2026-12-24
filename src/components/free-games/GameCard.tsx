import React from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { useLanguage } from "../../context/LanguageContext";
import {
  claimLabel,
  endLabel,
  type GameState,
  giveawaySite,
  isGiveaway,
  startLabel,
} from "./schedule";

type GameCardProps = {
  game: FreeGame;
  state: GameState;
  /** Undefined for the visitor's own zone, "UTC" before the page knows it. */
  timeZone?: string;
};

// The pictures are 460x215 (Steam's and GamerPower's size); others are cropped to it.
const IMAGE_WIDTH = 460;
const IMAGE_HEIGHT = 215;

function GameCard({ game, state, timeZone }: GameCardProps) {
  const { text: allText, language } = useLanguage();
  const text = allText.FREE_GAMES;
  const labels = { text, language };
  const when =
    state === "next"
      ? startLabel(game, labels, timeZone)
      : endLabel(game, labels, timeZone);
  const label = claimLabel(game, state, labels);
  return (
    <li className="fg-card">
      {game.image ? (
        <img
          className="fg-image"
          src={game.image}
          alt=""
          loading="lazy"
          width={IMAGE_WIDTH}
          height={IMAGE_HEIGHT}
        />
      ) : (
        <div className="fg-image fg-image-empty" aria-hidden="true">
          {game.store}
        </div>
      )}
      <div className="fg-body">
        <p className="fg-store">
          {game.platforms ? `${game.store} · ${game.platforms}` : game.store}
        </p>
        <h3 className="fg-title">{game.title}</h3>
        {isGiveaway(game) ? (
          <p className="fg-price">
            {text.price_giveaway.replace("{site}", giveawaySite(game))}
          </p>
        ) : (
          <p className="fg-price">
            {game.worth && (
              <>
                <span className="fg-hidden">{text.price_normally} </span>
                <s>{game.worth}</s>{" "}
              </>
            )}
            <strong>{text.price_free}</strong>
          </p>
        )}
        {when && <p className="fg-when">{when}</p>}
        <a
          className="fg-claim"
          href={game.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${label}: ${game.title}`}
        >
          {label}
        </a>
      </div>
    </li>
  );
}

export default GameCard;
