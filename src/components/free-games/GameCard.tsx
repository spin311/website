import React from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { useLanguage } from "../../context/LanguageContext";
import {
  claimLabel,
  endLabel,
  type GameState,
  giveawaySite,
  isGiveaway,
  lastDayLabel,
  startLabel,
} from "./schedule";

type GameCardProps = {
  game: FreeGame;
  state: GameState;
  /** Undefined for the visitor's own zone, "UTC" before the page knows it. */
  timeZone?: string;
  /** The visitor's clock, for a game that is free now. */
  now?: number;
  /** Left out where a game can't be marked as the visitor's. */
  owned?: { isOwned: boolean; onToggle: () => void };
};

// The pictures are 460x215 (Steam's and GamerPower's size); others are cropped to it.
const IMAGE_WIDTH = 460;
const IMAGE_HEIGHT = 215;

function GameCard({ game, state, timeZone, now, owned }: GameCardProps) {
  const { text: allText, language } = useLanguage();
  const text = allText.FREE_GAMES;
  const labels = { text, language };
  const when =
    state === "next"
      ? startLabel(game, labels, timeZone)
      : endLabel(game, labels, timeZone);
  const moment = state === "next" ? game.startsAt : game.endsAt;
  const lastDay = now ? lastDayLabel(game, labels, now) : null;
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
        {when && moment && (
          <p className={lastDay ? "fg-when fg-last-day" : "fg-when"}>
            <time
              dateTime={game.isEndDateOnly ? moment.slice(0, 10) : moment}
              title={lastDay ? when : undefined}
            >
              {lastDay ?? when}
            </time>
          </p>
        )}
        <div className="fg-buttons">
          <a
            className="fg-claim"
            href={game.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label}: ${game.title}`}
          >
            {label}
          </a>
          {owned && (
            <button
              type="button"
              className="fg-own"
              aria-label={`${owned.isOwned ? text.dont_own_it : text.own_it}: ${game.title}`}
              onClick={owned.onToggle}
            >
              {owned.isOwned ? text.dont_own_it : text.own_it}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export default GameCard;
