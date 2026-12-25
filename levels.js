// Recompensas de nivel: roles por umbral y anuncio de subida de nivel.
// Los roles se acumulan: alcanzar un umbral mayor no quita los de niveles
// menores, porque cada rol marca un logro ya conseguido.

// Permisos de Discord necesarios para anunciar (valores de PermissionsBitField).
const VIEW_CHANNEL = 1024n;
const SEND_MESSAGES = 2048n;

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
    normalizeLevelRoles,
    getLevelRolesForLevel,
    getCrossedLevelRoles,
    getMissingLevelRoles,
    formatLevelUpMessage,
    chooseLevelUpChannel,
    syncLevelRoles
};
