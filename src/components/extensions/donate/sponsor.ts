export type Sponsor = {
  name: string;
  /** The sponsor's own words, shown in English in every language. */
  line: string;
  url: string;
  /** Image names in public/assets/images, for the light and the dark theme. */
  logo: string;
  logoDark: string;
};

/** Shown on /donate while they pay for the Sponsor tier. Set to null when it ends. */
export const CURRENT_SPONSOR: Sponsor | null = {
  name: "Neon Hyperdrive",
  line: "An action game where every level is a playable music video. Wishlist it on Steam.",
  url: "https://store.steampowered.com/app/3422100/Neon_Hyperdrive/?utm_source=github&utm_medium=website&utm_campaign=sponsor&utm_content=spin311",
  logo: "sponsor-neon-hyperdrive.webp",
  logoDark: "sponsor-neon-hyperdrive-dark.webp",
};
