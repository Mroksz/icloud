const assert = require("node:assert/strict");
const test = require("node:test");

const {
    getLevelRolesForLevel,
    getCrossedLevelRoles,
    getMissingLevelRoles,
    formatLevelUpMessage,
    chooseLevelUpChannel,
    syncLevelRoles
} = require("../levels");
const { loadConfig } = require("../config");

const LEVEL_ROLES = {
    5: "1531920995701755935",
    15: "1531920783415181393",
    25: "1586059494738239608",
    50: "1531921090698416219"
};

test("config trae los roles y el canal de niveles por defecto", () => {
    const config = loadConfig({ DISCORD_TOKEN: "test-token" });

    assert.equal(config.levelUpChannelId, "1561556754981191740");
    assert.deepEqual(config.levelRoles, LEVEL_ROLES);
});

test("config acepta overrides y rechaza IDs inválidos de nivel", () => {
    const config = loadConfig({
        DISCORD_TOKEN: "test-token",
        LEVEL_UP_CHANNEL_ID: "123456789012345678",
        LEVEL_ROLE_5: "987654321098765432"
    });

    assert.equal(config.levelUpChannelId, "123456789012345678");
    assert.equal(config.levelRoles[5], "987654321098765432");
    assert.equal(config.levelRoles[50], LEVEL_ROLES[50]);

    assert.throws(
        () => loadConfig({ DISCORD_TOKEN: "test-token", LEVEL_ROLE_15: "abc" }),
        /LEVEL_ROLE_15/
    );
    assert.throws(
        () => loadConfig({ DISCORD_TOKEN: "test-token", LEVEL_UP_CHANNEL_ID: "123" }),
        /LEVEL_UP_CHANNEL_ID/
    );
});

test("mapeo nivel → roles acumulados", () => {
    assert.deepEqual(getLevelRolesForLevel(4, LEVEL_ROLES), []);
    assert.deepEqual(
        getLevelRolesForLevel(5, LEVEL_ROLES).map(r => r.level),
        [5]
    );
    assert.deepEqual(
        getLevelRolesForLevel(20, LEVEL_ROLES).map(r => r.level),
        [5, 15]
    );
    assert.deepEqual(
        getLevelRolesForLevel(99, LEVEL_ROLES).map(r => r.level),
        [5, 15, 25, 50]
    );
});

test("umbrales cruzados al subir de nivel", () => {
    assert.deepEqual(getCrossedLevelRoles(4, 5, LEVEL_ROLES).map(r => r.level), [5]);
    assert.deepEqual(getCrossedLevelRoles(5, 6, LEVEL_ROLES), []);
    assert.deepEqual(
        getCrossedLevelRoles(14, 26, LEVEL_ROLES).map(r => r.level),
        [15, 25]
    );
    assert.deepEqual(getCrossedLevelRoles(50, 51, LEVEL_ROLES), []);
});

test("sincronización: solo faltan los roles que no tiene", () => {
    assert.deepEqual(
        getMissingLevelRoles(20, [LEVEL_ROLES[5]], LEVEL_ROLES).map(r => r.level),
        [15]
    );
    assert.deepEqual(
        getMissingLevelRoles(20, [LEVEL_ROLES[5], LEVEL_ROLES[15]], LEVEL_ROLES),
        []
    );
    assert.deepEqual(getMissingLevelRoles(3, [], LEVEL_ROLES), []);
});

test("mensaje de subida con mención, nivel y rol desbloqueado", () => {
    assert.equal(
        formatLevelUpMessage({ userId: "111", level: 6 }),
        "🎉 ¡<@111> subió al **nivel 6**!"
    );
    assert.equal(
        formatLevelUpMessage({
            userId: "111",
            level: 15,
            unlockedRoles: [{ level: 15, name: "Veterano" }]
        }),
        "🎉 ¡<@111> subió al **nivel 15**! Desbloqueó **Veterano**. 🏅"
    );
    assert.match(
        formatLevelUpMessage({
            userId: "111",
            level: 20,
            unlockedRoles: [{ level: 5 }, { level: 15 }]
        }),
        /el rol de nivel 5, el rol de nivel 15/
    );
});

function fakeChannel(id, { canSend = true } = {}) {
    return {
        id,
        send: async () => {},
        isTextBased: () => true,
        permissionsFor: () => ({ has: () => canSend })
    };
}

test("canal de anuncio: usa el configurado si puede escribir", () => {
    const configured = fakeChannel("1561556754981191740");
    const fallback = fakeChannel("999");
    const guild = {
        members: { me: {} },
        channels: { cache: new Map([[configured.id, configured]]) }
    };

    const result = chooseLevelUpChannel({
        guild,
        channelId: configured.id,
        fallbackChannel: fallback
    });

    assert.equal(result.channel, configured);
    assert.equal(result.usedFallback, false);
});

test("canal de anuncio: fallback si no existe o no tiene permisos", () => {
    const fallback = fakeChannel("999");
    const sinCanal = {
        members: { me: {} },
        channels: { cache: new Map() }
    };
    assert.deepEqual(
        chooseLevelUpChannel({
            guild: sinCanal,
            channelId: "1561556754981191740",
            fallbackChannel: fallback
        }),
        { channel: fallback, usedFallback: true }
    );

    const sinPermiso = fakeChannel("1561556754981191740", { canSend: false });
    const guild = {
        members: { me: {} },
        channels: { cache: new Map([[sinPermiso.id, sinPermiso]]) }
    };
    assert.deepEqual(
        chooseLevelUpChannel({
            guild,
            channelId: sinPermiso.id,
            fallbackChannel: fallback
        }),
        { channel: fallback, usedFallback: true }
    );
});

function fakeMember({ level = 20, owned = [], botPosition = 100, failAdd = false } = {}) {
    const roles = new Map(
        Object.entries(LEVEL_ROLES).map(([lvl, id]) => [
            id,
            { id, name: `Rol ${lvl}`, position: Number(lvl), managed: false }
        ])
    );
    const added = [];
    const member = {
        id: "111",
        guild: {
            id: "222",
            roles: { cache: roles },
            members: { me: { roles: { highest: { position: botPosition } } } }
        },
        roles: {
            cache: new Map(owned.map(id => [id, roles.get(id)])),
            add: async role => {
                if (failAdd) throw new Error("Missing Permissions");
                added.push(role.id);
                member.roles.cache.set(role.id, role);
            }
        }
    };
    return { member, added };
}

const silentLogger = { error: () => {}, log: () => {} };

test("syncLevelRoles otorga los faltantes sin duplicar", async () => {
    const { member, added } = fakeMember({ owned: [LEVEL_ROLES[5]] });

    const granted = await syncLevelRoles({
        member,
        level: 20,
        levelRoles: LEVEL_ROLES,
        logger: silentLogger
    });

    assert.deepEqual(added, [LEVEL_ROLES[15]]);
    assert.deepEqual(granted.map(r => r.level), [15]);
    assert.equal(granted[0].name, "Rol 15");

    // Segunda pasada: ya los tiene, no vuelve a otorgar nada.
    const again = await syncLevelRoles({
        member,
        level: 20,
        levelRoles: LEVEL_ROLES,
        logger: silentLogger
    });
    assert.deepEqual(again, []);
    assert.deepEqual(added, [LEVEL_ROLES[15]]);
});

test("syncLevelRoles respeta jerarquía y errores sin lanzar", async () => {
    const errors = [];
    const logger = { error: (...args) => errors.push(args.join(" ")), log: () => {} };

    const low = fakeMember({ botPosition: 10 });
    const grantedLow = await syncLevelRoles({
        member: low.member,
        level: 20,
        levelRoles: LEVEL_ROLES,
        logger
    });
    // El rol de nivel 5 (posición 5) sí; el de 15 (posición 15) no.
    assert.deepEqual(grantedLow.map(r => r.level), [5]);
    assert.match(errors.join("\n"), /jerarquía/);

    const failing = fakeMember({ failAdd: true });
    const grantedFail = await syncLevelRoles({
        member: failing.member,
        level: 5,
        levelRoles: LEVEL_ROLES,
        logger
    });
    assert.deepEqual(grantedFail, []);
});

const {
    getChatLevel,
    getLevelProgress,
    formatProgressBar,
    getNextLevelRole,
    rankLevelEntries,
    getUserRank,
    getRankMedal
} = require("../levels");

test("nivel y progreso según XP", () => {
    assert.equal(getChatLevel(0), 0);
    assert.equal(getChatLevel(99), 0);
    assert.equal(getChatLevel(100), 1);
    assert.equal(getChatLevel(2500), 5);
    assert.equal(getChatLevel(-50), 0);

    assert.deepEqual(getLevelProgress(0), {
        level: 0, current: 0, required: 100, remaining: 100, percent: 0
    });
    // Nivel 5 empieza en 2500 XP; el 6 pide 3600: van 550 de 1100.
    assert.deepEqual(getLevelProgress(3050), {
        level: 5, current: 550, required: 1100, remaining: 550, percent: 50
    });
});

test("barra de progreso con bloques", () => {
    assert.equal(formatProgressBar(0, 100), "⬛".repeat(10));
    assert.equal(formatProgressBar(50, 100), "🟩".repeat(5) + "⬛".repeat(5));
    assert.equal(formatProgressBar(100, 100), "🟩".repeat(10));
    // Se limita a la barra aunque el progreso pase del total.
    assert.equal(formatProgressBar(999, 100), "🟩".repeat(10));
    assert.equal(formatProgressBar(1, 0), "⬛".repeat(10));
    assert.equal(formatProgressBar(3, 4, 4), "🟩🟩🟩⬛");
});

test("próximo rol por desbloquear", () => {
    assert.deepEqual(getNextLevelRole(0, LEVEL_ROLES), {
        level: 5, roleId: LEVEL_ROLES[5], levelsRemaining: 5
    });
    assert.deepEqual(getNextLevelRole(14, LEVEL_ROLES), {
        level: 15, roleId: LEVEL_ROLES[15], levelsRemaining: 1
    });
    assert.deepEqual(getNextLevelRole(49, LEVEL_ROLES), {
        level: 50, roleId: LEVEL_ROLES[50], levelsRemaining: 1
    });
    assert.equal(getNextLevelRole(50, LEVEL_ROLES), null);
    assert.equal(getNextLevelRole(99, LEVEL_ROLES), null);
});

test("ranking por XP con posición y desempate por mensajes", () => {
    const users = {
        "111": { messages: 10, xp: 2500 },
        "222": { messages: 90, xp: 900 },
        "333": { messages: 50, xp: 900 },
        "444": { messages: 1, xp: 0 }
    };

    const entries = rankLevelEntries(users);
    assert.deepEqual(
        entries.map(e => [e.userId, e.position, e.level]),
        [["111", 1, 5], ["222", 2, 3], ["333", 3, 3], ["444", 4, 0]]
    );

    assert.deepEqual(getUserRank(users, "333"), {
        userId: "333", messages: 50, xp: 900, level: 3, position: 3, total: 4
    });
    assert.equal(getUserRank(users, "999"), null);
    assert.equal(getUserRank({}, "111"), null);
});

test("medallas del top", () => {
    assert.equal(getRankMedal(1), "🥇");
    assert.equal(getRankMedal(2), "🥈");
    assert.equal(getRankMedal(3), "🥉");
    assert.equal(getRankMedal(4), "**4.**");
    assert.equal(getRankMedal(11), "**11.**");
});
