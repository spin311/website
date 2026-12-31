import { DiscordError } from "./api.mjs";
import { MANAGE_WEBHOOKS, VIEW_CHANNEL } from "./commands.mjs";

const FOLLOWER_WEBHOOK = 2;
const TOO_MANY_WEBHOOKS = 30007;

/**
 * A channel picked in a command, with the rights the person and the bot have in it.
 * @typedef {{ id: string, permissions: string, app_permissions: string }} PickedChannel
 */

/** @param {string} permissions @param {bigint} needed */
const has = (permissions, needed) => (BigInt(permissions) & needed) === needed;

/** What is missing before followChannel and stopChannel may run, or null. @param {PickedChannel} channel */
export function missingRights(channel) {
  // The command's own check looks at the server, not at this one channel
  if (!has(channel.permissions, MANAGE_WEBHOOKS)) {
    return `You need the Manage Webhooks permission in <#${channel.id}>.`;
  }
  if (!has(channel.app_permissions, MANAGE_WEBHOOKS | VIEW_CHANNEL)) {
    return `I need the View Channel and Manage Webhooks permissions in <#${channel.id}>. Add them in the channel's settings, then try again.`;
  }
  return null;
}

/** The webhooks through which this channel gets our posts. */
async function follows(call, channel, sourceId) {
  const webhooks = await call("GET", `/channels/${channel.id}/webhooks`);
  return webhooks.filter(
    (webhook) => webhook.type === FOLLOWER_WEBHOOK && webhook.source_channel?.id === sourceId,
  );
}

/**
 * Makes a channel in another server follow ours. Discord delivers the posts from then on.
 * @param {{
 *   call: (method: string, path: string, body?: object) => Promise<any>,
 *   channel: PickedChannel,
 *   sourceId: string,
 * }} options
 * @returns {Promise<string>} The answer to show.
 */
export async function followChannel({ call, channel, sourceId }) {
  if ((await follows(call, channel, sourceId)).length) {
    return `<#${channel.id}> already gets new free games.`;
  }
  try {
    await call("POST", `/channels/${sourceId}/followers`, { webhook_channel_id: channel.id });
  } catch (error) {
    if (error instanceof DiscordError && error.code === TOO_MANY_WEBHOOKS) {
      return `<#${channel.id}> has the most webhooks Discord allows. Remove one in the channel's settings, then try again.`;
    }
    throw error;
  }
  return `Done. New free games from Epic Games, Steam and GOG will be posted in <#${channel.id}>. To see what is free now, use /free-games. To stop, use /free-games-stop.`;
}

/** Stops what followChannel or Discord's own Follow button started. @param {Parameters<typeof followChannel>[0]} options */
export async function stopChannel({ call, channel, sourceId }) {
  const found = await follows(call, channel, sourceId);
  if (!found.length) {
    // Discord hides the source when the person who pressed Follow has left our server
    return `I found no free games in <#${channel.id}>. If they still arrive, remove them in the channel's settings, under Integrations.`;
  }
  for (const webhook of found) await call("DELETE", `/webhooks/${webhook.id}`);
  return `Done. Free games are no longer posted in <#${channel.id}>.`;
}
