const DEFAULT_CONFIG = {
    chatChannelId: "1530770440992194643",
    commandLogChannelId: "1557996473151651861",
    communityChannelId: "1558002369848016966",
    botPresentationChannelId: "1558385288877842453",
    suggestionsChannelId: "1558400450301005924",
    levelUpChannelId: "1561556754981191740",
    levelRoles: {
        5: "1531920995701755935",
        15: "1531920783415181393",
        25: "1586059494738239608",
        50: "1531921090698416219"
    },
    clientId: "1554656981502005268",
    botPresentationImageUrl: "https://cdn.discordapp.com/attachments/1531765941665398835/1558394743619059792/dd78b88c8f36d58fccde936067e339ee_1.PNG?ex=6acb47b4&is=6ac9f634&hm=c49d272e7b9d6d6d453be996bfcc07ccb8a5338d2598c7aef2a218b7011b02ff",
    twitchStreamUrl: "https://www.twitch.tv/soyja_20"
};

// Least-privilege permissions used by the bot:
// KickMembers, BanMembers, AddReactions, ViewChannel, SendMessages,
// ManageMessages, EmbedLinks, AttachFiles, ReadMessageHistory,
// UseExternalEmojis, ManageRoles, ModerateMembers and
// UseApplicationCommands. This intentionally excludes Administrator.
const BOT_PERMISSIONS = "1101927935046";

function readSnowflake(env, name, fallback) {
    const value = env[name]?.trim() || fallback;

    if (!/^\d{17,20}$/.test(value)) {
        throw new Error(`${name} debe contener un ID válido de Discord.`);
    }

    return value;
}

function readUrl(env, name, fallback) {
    const value = env[name]?.trim() || fallback;

    try {
        return new URL(value).toString();
    } catch {
        throw new Error(`${name} debe contener una URL válida.`);
    }
}

function buildBotInviteUrl(clientId) {
    const url = new URL("https://discord.com/oauth2/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("permissions", BOT_PERMISSIONS);
    url.searchParams.set("integration_type", "0");
    url.searchParams.set("scope", "bot applications.commands");
    return url.toString();
}

function loadConfig(env = process.env) {
    const token = env.DISCORD_TOKEN?.trim();

    if (!token) {
        throw new Error(
            "Falta DISCORD_TOKEN. Copia .env.example como .env y agrega el token del bot."
        );
    }

    const clientId = readSnowflake(
        env,
        "DISCORD_CLIENT_ID",
        DEFAULT_CONFIG.clientId
    );

    return {
        token,
        clientId,
        chatChannelId: readSnowflake(
            env,
            "CHAT_CHANNEL_ID",
            DEFAULT_CONFIG.chatChannelId
        ),
        commandLogChannelId: readSnowflake(
            env,
            "COMMAND_LOG_CHANNEL_ID",
            DEFAULT_CONFIG.commandLogChannelId
        ),
        communityChannelId: readSnowflake(
            env,
            "COMMUNITY_CHANNEL_ID",
            DEFAULT_CONFIG.communityChannelId
        ),
        botPresentationChannelId: readSnowflake(
            env,
            "BOT_PRESENTATION_CHANNEL_ID",
            DEFAULT_CONFIG.botPresentationChannelId
        ),
        suggestionsChannelId: readSnowflake(
            env,
            "SUGGESTIONS_CHANNEL_ID",
            DEFAULT_CONFIG.suggestionsChannelId
        ),
        levelUpChannelId: readSnowflake(
            env,
            "LEVEL_UP_CHANNEL_ID",
            DEFAULT_CONFIG.levelUpChannelId
        ),
        levelRoles: {
            5: readSnowflake(env, "LEVEL_ROLE_5", DEFAULT_CONFIG.levelRoles[5]),
            15: readSnowflake(env, "LEVEL_ROLE_15", DEFAULT_CONFIG.levelRoles[15]),
            25: readSnowflake(env, "LEVEL_ROLE_25", DEFAULT_CONFIG.levelRoles[25]),
            50: readSnowflake(env, "LEVEL_ROLE_50", DEFAULT_CONFIG.levelRoles[50])
        },
        botInviteUrl: buildBotInviteUrl(clientId),
        botPresentationImageUrl: readUrl(
            env,
            "BOT_PRESENTATION_IMAGE_URL",
            DEFAULT_CONFIG.botPresentationImageUrl
        ),
        twitchStreamUrl: readUrl(
            env,
            "TWITCH_STREAM_URL",
            DEFAULT_CONFIG.twitchStreamUrl
        ),
        geminiApiKey: env.GEMINI_API_KEY?.trim() || env.GOOGLE_API_KEY?.trim() || "",
        geminiModel: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite"
    };
}

module.exports = {
    BOT_PERMISSIONS,
    buildBotInviteUrl,
    loadConfig
};
