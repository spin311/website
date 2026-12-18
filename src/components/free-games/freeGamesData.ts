import type { FreeGamesData } from "../../../scripts/free-games/model.mjs";

// Written before every build by scripts/free-games/fetch.mjs and gitignored. A glob, unlike an
// import, doesn't break a local checkout that hasn't fetched it yet (`npm run free-games`).
const files = import.meta.glob<FreeGamesData>(
  "../../generated/free-games.json",
  {
    eager: true,
    import: "default",
  },
);

export const FREE_GAMES_DATA: FreeGamesData | null =
  Object.values(files)[0] ?? null;
