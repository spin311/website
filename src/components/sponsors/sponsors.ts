import { Language } from "../../types/enums";

export type Sponsor = {
  name: string;
  /** The sponsor's line; a language without a translation shows the English one. */
  line: { en: string } & Partial<Record<Language, string>>;
  url: string;
  /** Image names in public/assets/images, for the light and the dark theme. */
  logo: string;
  logoDark: string;
};

export const MAX_SPONSORS = 3;

/** Shown on /donate and /free-games while they pay for the Sponsor tier. */
export const SPONSORS: Sponsor[] = [
  {
    name: "Neon Hyperdrive",
    line: {
      en: "An action game where every level is a playable music video. Wishlist it on Steam.",
      sl: "Akcijska igra, v kateri je vsaka stopnja glasbeni video, ki ga igraš. Dodaj jo na seznam želja na Steamu.",
      es: "Un juego de acción en el que cada nivel es un videoclip jugable. Añádelo a tu lista de deseados en Steam.",
      fr: "Un jeu d’action où chaque niveau est un clip musical jouable. Ajoutez-le à votre liste de souhaits sur Steam.",
      "pt-BR":
        "Um jogo de ação em que cada fase é um videoclipe jogável. Adicione à sua lista de desejos na Steam.",
      vi: "Một trò chơi hành động, nơi mỗi màn là một video ca nhạc chơi được. Hãy thêm vào danh sách ước trên Steam.",
      "zh-CN":
        "一款动作游戏，每一关都是可以玩的音乐视频。欢迎在 Steam 上加入愿望单。",
      "zh-TW":
        "一款動作遊戲，每一關都是可以玩的音樂影片。歡迎在 Steam 上加入願望清單。",
      pl: "Gra akcji, w której każdy poziom to grywalny teledysk. Dodaj ją do listy życzeń na Steamie.",
      it: "Un gioco d’azione in cui ogni livello è un video musicale giocabile. Aggiungilo alla lista dei desideri su Steam.",
      de: "Ein Actionspiel, in dem jedes Level ein spielbares Musikvideo ist. Setzen Sie es auf Steam auf Ihre Wunschliste.",
      ja: "すべてのステージが、プレイできるミュージックビデオになったアクションゲームです。Steam のウィッシュリストに追加できます。",
      th: "เกมแอ็กชันที่ทุกด่านคือมิวสิกวิดีโอที่เล่นได้ เพิ่มลงในสิ่งที่อยากได้บน Steam",
    },
    url: "https://store.steampowered.com/app/3422100/Neon_Hyperdrive/?utm_source=github&utm_medium=website&utm_campaign=sponsor&utm_content=spin311",
    logo: "sponsor-neon-hyperdrive.webp",
    logoDark: "sponsor-neon-hyperdrive-dark.webp",
  },
];

const DAY_MS = 86_400_000;

/** Moves the first sponsor to the end every day, so each one gets every position equally often. */
export function orderForDay<T>(sponsors: readonly T[], now: number): T[] {
  if (sponsors.length === 0) {
    return [];
  }
  const first = Math.floor(now / DAY_MS) % sponsors.length;
  return [...sponsors.slice(first), ...sponsors.slice(0, first)];
}
