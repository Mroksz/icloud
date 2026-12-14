const assert = require("node:assert/strict");
const test = require("node:test");

const { BOT_PERMISSIONS, buildBotInviteUrl, loadConfig } = require("../config");

test("loadConfig requires a Discord token", () => {
    assert.throws(
        () => loadConfig({}),
        /Falta DISCORD_TOKEN/
    );
});

test("loadConfig accepts environment overrides", () => {
    const config = loadConfig({
        DISCORD_TOKEN: "test-token",
        DISCORD_CLIENT_ID: "123456789012345678",
        CHAT_CHANNEL_ID: "987654321098765432"
    });

    assert.equal(config.clientId, "123456789012345678");
    assert.equal(config.chatChannelId, "987654321098765432");
});

test("loadConfig rejects invalid Discord IDs", () => {
    assert.throws(
        () => loadConfig({
            DISCORD_TOKEN: "test-token",
            CHAT_CHANNEL_ID: "not-an-id"
        }),
        /CHAT_CHANNEL_ID/
    );
});

test("invite URL does not request Administrator", () => {
    const url = new URL(buildBotInviteUrl("123456789012345678"));

    assert.equal(url.searchParams.get("permissions"), BOT_PERMISSIONS);
    assert.notEqual(url.searchParams.get("permissions"), "8");
    assert.equal(
        url.searchParams.get("scope"),
        "bot applications.commands"
    );
});
