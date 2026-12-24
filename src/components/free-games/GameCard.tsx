import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faThumbsUp } from "@fortawesome/free-solid-svg-icons";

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
  storeLabel,
} from "./schedule";

type GameCardProps = {
  game: FreeGame;
  state: GameState;
  /** Undefined for the visitor's own zone, "UTC" before the page knows it. */
  timeZone?: string;
  /** The visitor's clock, for a game that is free now. */
  now?: number;
};

// The pictures are 460x215 (Steam's and GamerPower's size); others are cropped to it.
const IMAGE_WIDTH = 460;
const IMAGE_HEIGHT = 215;
// More would wrap onto a second line
const MOST_CHIPS = 3;

/**
 * Every card has the same rows in the same order, also when one is empty: FreeGames.css lines
 * them up across the cards beside each other.
 */
function GameCard({ game, state, timeZone, now }: GameCardProps) {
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
  const { tags = [], usesAi, isMature, positivePercent } = game.details ?? {};
  const warnings = [
    ...(usesAi ? [text.uses_ai] : []),
    ...(isMature ? [text.mature] : []),
    ...(game.kind === "always-free" ? [text.always_free] : []),
  ];
  const store = storeLabel(game.store, text);
  const facts = [
    store,
    game.platforms,
    game.baseGame && text.dlc_needs.replace("{game}", game.baseGame),
  ].filter(Boolean);
  const reviews =
    typeof positivePercent === "number"
      ? text.reviews_positive.replace("{percent}", String(positivePercent))
      : null;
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
          {store}
        </div>
      )}
      <div className="fg-body">
        <p className="fg-store">{facts.join(" · ")}</p>
        <h3 className="fg-title">{game.title}</h3>
        <p className="fg-price">
          {isGiveaway(game) ? (
            <span>
              {text.price_giveaway.replace("{site}", giveawaySite(game))}
            </span>
          ) : (
            <span>
              {game.worth && (
                <>
                  <span className="fg-hidden">{text.price_normally} </span>
                  <s>{game.worth}</s>{" "}
                </>
              )}
              <strong>{text.price_free}</strong>
            </span>
          )}
          {reviews && (
            <span className="fg-reviews" title={reviews}>
              <FontAwesomeIcon icon={faThumbsUp} />{" "}
              <span aria-hidden="true">{positivePercent}%</span>
              <span className="fg-hidden">{reviews}</span>
            </span>
          )}
        </p>
        <p className={lastDay ? "fg-when fg-last-day" : "fg-when"}>
          {when && moment ? (
            <time
              dateTime={game.isEndDateOnly ? moment.slice(0, 10) : moment}
              title={lastDay ? when : undefined}
            >
              {lastDay ?? when}
            </time>
          ) : (
            text.no_end_date
          )}
        </p>
        <ul className="fg-tags">
          {warnings.map((warning) => (
            <li key={warning} className="fg-label">
              {warning}
            </li>
          ))}
          {tags.slice(0, MOST_CHIPS - warnings.length).map((tag) => (
            <li key={tag}>{text[`tag_${tag}`]}</li>
          ))}
        </ul>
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
