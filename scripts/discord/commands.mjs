const CHANNEL = 7;
const STRING = 3;
const TEXT_CHANNEL = 0;
const ANNOUNCEMENT_CHANNEL = 5;

export const MANAGE_WEBHOOKS = 1n << 29n;
export const VIEW_CHANNEL = 1n << 10n;

const IN_SERVERS = { integration_types: [0], contexts: [0] };
const FOR_CHANNEL_MANAGERS = { ...IN_SERVERS, default_member_permissions: String(MANAGE_WEBHOOKS) };

/** @param {string} description */
const channelOption = (description) => ({
  type: CHANNEL,
  name: "channel",
  description,
  required: true,
  channel_types: [TEXT_CHANNEL, ANNOUNCEMENT_CHANNEL],
});

const STORE_CHOICES = ["Epic Games", "Steam", "GOG", "itch.io", "IndieGala"];

/** The bot's commands, as Discord wants them registered. */
export const COMMANDS = [
  {
    name: "free-games",
    description: "Games that are free to claim and keep right now",
    ...IN_SERVERS,
    options: [
      {
        type: STRING,
        name: "store",
        description: "Only this store",
        choices: STORE_CHOICES.map((store) => ({ name: store, value: store })),
      },
    ],
  },
  {
    name: "free-games-follow",
    description: "Post new free games from Epic Games, Steam and GOG in a channel",
    ...FOR_CHANNEL_MANAGERS,
    options: [channelOption("Where the games are posted")],
  },
  {
    name: "free-games-stop",
    description: "Stop posting free games in a channel",
    ...FOR_CHANNEL_MANAGERS,
    options: [channelOption("Where the games are posted now")],
  },
];

/**
 * Registers the commands, only when they differ from the ones registered last.
 * @param {{
 *   call: (method: string, path: string, body?: object) => Promise<unknown>,
 *   store: { get: (key: string) => Promise<string | null>, put: (key: string, value: string) => Promise<void> },
 *   appId: string,
 * }} options
 * @returns {Promise<boolean>} True when they were registered now.
 */
export async function registerCommands({ call, store, appId }) {
  const key = `commands:${appId}`;
  const wanted = JSON.stringify(COMMANDS);
  if ((await store.get(key)) === wanted) return false;
  await call("PUT", `/applications/${appId}/commands`, COMMANDS);
  await store.put(key, wanted);
  return true;
}
