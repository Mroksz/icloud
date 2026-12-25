// Recompensas de nivel: roles por umbral y anuncio de subida de nivel.
// Los roles se acumulan: alcanzar un umbral mayor no quita los de niveles
// menores, porque cada rol marca un logro ya conseguido.

// Permisos de Discord necesarios para anunciar (valores de PermissionsBitField).
const VIEW_CHANNEL = 1024n;
const SEND_MESSAGES = 2048n;

// Nivel según XP total: cada nivel pide 100 XP más que el anterior
// (nivel n empieza en n² · 100 XP).
function getChatLevel(xp) {
    const safeXp = Number.isFinite(xp) && xp > 0 ? xp : 0;
    return Math.floor(Math.sqrt(safeXp / 100));
}

function getLevelProgress(xp) {
    const safeXp = Number.isFinite(xp) && xp > 0 ? xp : 0;
    const level = getChatLevel(safeXp);
    const currentLevelXp = level ** 2 * 100;
    const nextLevelXp = (level + 1) ** 2 * 100;
    const current = safeXp - currentLevelXp;
    const required = nextLevelXp - currentLevelXp;

    return {
        level,
        current,
        required,
        remaining: required - current,
        percent: required > 0 ? Math.floor((current / required) * 100) : 0
    };
}

// Barra visual de progreso con bloques, ej. 🟩🟩🟩⬛⬛⬛⬛⬛⬛⬛.
function formatProgressBar(current, required, size = 10) {
    const blocks = Number.isSafeInteger(size) && size > 0 ? size : 10;
    const ratio = required > 0
        ? Math.min(1, Math.max(0, current / required))
        : 0;
    const filled = Math.floor(ratio * blocks);
    return `${"🟩".repeat(filled)}${"⬛".repeat(blocks - filled)}`;
}

// Próximo rol de recompensa por desbloquear, o null si ya tiene todos.
function getNextLevelRole(level, levelRoles) {
    const next = normalizeLevelRoles(levelRoles)
        .find(reward => level < reward.level);
    return next
        ? { ...next, levelsRemaining: next.level - level }
        : null;
}

// Ranking del servidor ordenado por XP (desempate: mensajes, luego ID
// para que el orden sea estable). Cada entrada trae su posición 1-based.
function rankLevelEntries(users = {}) {
    return Object.entries(users)
        .map(([userId, stats]) => ({
            userId,
            messages: stats?.messages || 0,
            xp: stats?.xp || 0,
            level: getChatLevel(stats?.xp || 0)
        }))
        .sort((first, second) =>
            second.xp - first.xp
            || second.messages - first.messages
            || first.userId.localeCompare(second.userId)
        )
        .map((entry, index) => ({ ...entry, position: index + 1 }));
}

// Posición de un usuario en el ranking: { position, total, ... } o null
// si todavía no tiene estadísticas registradas en el servidor.
function getUserRank(users, userId) {
    const entries = rankLevelEntries(users);
    const entry = entries.find(candidate => candidate.userId === userId);
    return entry ? { ...entry, total: entries.length } : null;
}

function getRankMedal(position) {
    return ["🥇", "🥈", "🥉"][position - 1] || `**${position}.**`;
}

function normalizeLevelRoles(levelRoles = {}) {
    return Object.entries(levelRoles)
        .map(([level, roleId]) => ({ level: Number(level), roleId: String(roleId) }))
        .filter(({ level, roleId }) =>
            Number.isSafeInteger(level) && level > 0 && /^\d{17,20}$/.test(roleId)
        )
        .sort((first, second) => first.level - second.level);
}

// Roles que corresponden a un nivel (todos los umbrales ya alcanzados).
function getLevelRolesForLevel(level, levelRoles) {
    return normalizeLevelRoles(levelRoles)
        .filter(reward => level >= reward.level);
}

// Umbrales cruzados al pasar de previousLevel a newLevel.
function getCrossedLevelRoles(previousLevel, newLevel, levelRoles) {
    return normalizeLevelRoles(levelRoles)
        .filter(reward => previousLevel < reward.level && newLevel >= reward.level);
}

// Roles que el usuario ya debería tener por su nivel pero aún no tiene.
// Sirve para sincronizar a quienes ya tenían nivel antes de esta función.
function getMissingLevelRoles(level, ownedRoleIds, levelRoles) {
    const owned = new Set(ownedRoleIds || []);
    return getLevelRolesForLevel(level, levelRoles)
        .filter(reward => !owned.has(reward.roleId));
}

function formatLevelUpMessage({ userId, level, unlockedRoles = [] }) {
    let message = `🎉 ¡<@${userId}> subió al **nivel ${level}**!`;

    if (unlockedRoles.length) {
        const names = unlockedRoles.map(reward =>
            reward.name ? `**${reward.name}**` : `el rol de nivel ${reward.level}`
        );
        message += unlockedRoles.length === 1
            ? ` Desbloqueó ${names[0]}. 🏅`
            : ` Desbloqueó ${names.join(", ")}. 🏅`;
    }

    return message;
}

function canSendInChannel(channel, guild) {
    if (!channel || typeof channel.send !== "function") return false;
    if (typeof channel.isTextBased === "function" && !channel.isTextBased()) {
        return false;
    }

    const me = guild?.members?.me;
    if (me && typeof channel.permissionsFor === "function") {
        const permissions = channel.permissionsFor(me);
        if (!permissions || typeof permissions.has !== "function") return false;
        return permissions.has(VIEW_CHANNEL) && permissions.has(SEND_MESSAGES);
    }

    return true;
}

// Elige el canal de anuncios configurado si existe en el guild y el bot
// puede escribir ahí; si no, usa el canal actual como respaldo.
function chooseLevelUpChannel({ guild, channelId, fallbackChannel }) {
    const configured = channelId
        ? guild?.channels?.cache?.get(channelId)
        : null;

    if (configured && canSendInChannel(configured, guild)) {
        return { channel: configured, usedFallback: false };
    }

    return { channel: fallbackChannel || null, usedFallback: true };
}

// Da al miembro los roles de nivel que le faltan. Nunca lanza: los errores
// de permisos/jerarquía se registran y se devuelve lo que sí se otorgó.
async function syncLevelRoles({ member, level, levelRoles, logger = console }) {
    const granted = [];
    if (!member?.guild || !member.roles) return granted;

    const ownedRoleIds = member.roles.cache
        ? [...member.roles.cache.keys()]
        : [];
    const missing = getMissingLevelRoles(level, ownedRoleIds, levelRoles);
    const me = member.guild.members?.me;

    for (const reward of missing) {
        const role = member.guild.roles?.cache?.get(reward.roleId);

        if (!role) {
            logger.error(
                `Rol de nivel ${reward.level} (${reward.roleId}) no existe en el servidor ${member.guild.id}; no se pudo asignar.`
            );
            continue;
        }

        if (role.managed) {
            logger.error(
                `El rol ${role.name} (${role.id}) es administrado por una integración y no se puede asignar manualmente.`
            );
            continue;
        }

        if (me && me.roles?.highest && me.roles.highest.position <= role.position) {
            logger.error(
                `Sin jerarquía para dar el rol ${role.name} (${role.id}): el rol del bot debe estar por encima en la lista de roles del servidor.`
            );
            continue;
        }

        try {
            await member.roles.add(
                role,
                `Recompensa por alcanzar el nivel ${reward.level}`
            );
            granted.push({ ...reward, name: role.name });
        } catch (error) {
            logger.error(
                `No pude dar el rol de nivel ${reward.level} (${reward.roleId}) a ${member.id}:`,
                error
            );
        }
    }

    return granted;
}

module.exports = {
    getChatLevel,
    getLevelProgress,
    formatProgressBar,
    normalizeLevelRoles,
    getLevelRolesForLevel,
    getCrossedLevelRoles,
    getMissingLevelRoles,
    getNextLevelRole,
    rankLevelEntries,
    getUserRank,
    getRankMedal,
    formatLevelUpMessage,
    chooseLevelUpChannel,
    syncLevelRoles
};
