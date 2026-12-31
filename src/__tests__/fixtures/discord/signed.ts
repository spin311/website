const hex = (buffer: ArrayBuffer) => Buffer.from(buffer).toString("hex");

/** A key pair like Discord's, and requests signed with it. */
export async function discordSigner() {
  const keys = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const publicKey = hex(await crypto.subtle.exportKey("raw", keys.publicKey));

  async function signed(interaction: object, sentBody?: string) {
    const body = JSON.stringify(interaction);
    const timestamp = "1798716000";
    const signature = await crypto.subtle.sign(
      "Ed25519",
      keys.privateKey,
      new TextEncoder().encode(timestamp + body),
    );
    return new Request("https://svitspindler.com/discord/interactions", {
      method: "POST",
      headers: {
        "x-signature-ed25519": hex(signature),
        "x-signature-timestamp": timestamp,
      },
      body: sentBody ?? body,
    });
  }
  return { publicKey, signed };
}
