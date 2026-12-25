# iCloud

Bot de Discord en JavaScript con juegos, economía, niveles, moderación,
sugerencias y funciones de comunidad.

## Requisitos

- Node.js 18 o superior
- Una aplicación y un bot creados en el
  [Discord Developer Portal](https://discord.com/developers/applications)
- Los intents **Server Members** y **Message Content** activados para el bot

## Instalación

```bash
npm install
cp .env.example .env
```

Edita `.env` y agrega el token del bot:

```dotenv
DISCORD_TOKEN=tu_token_aqui
```

Nunca compartas el token ni subas el archivo `.env` al repositorio.

## Uso

```bash
npm start
```

Para revisar la sintaxis de los archivos principales:

```bash
npm run check
```

Para ejecutar las pruebas:

```bash
npm test
```

## Configuración

Además de `DISCORD_TOKEN`, puedes cambiar los IDs de canales, el ID de
cliente, la imagen de presentación y la URL de Twitch desde `.env`.
Consulta [`.env.example`](.env.example) para ver todas las variables.

La invitación generada por el bot solicita solo los permisos que utiliza;
no solicita el permiso de administrador.

## Niveles y roles de recompensa

Con las estadísticas de chat activadas (`/chatstats activado:true`), cada
mensaje da 15 a 25 XP con un cooldown de 60 segundos y el nivel es
`floor(sqrt(xp / 100))`.

Comandos para consultarlos:

- `/nivel [usuario]` — embed con avatar, nivel, XP total, barra de
  progreso al siguiente nivel, mensajes, posición en el ranking del
  servidor (`#X de Y`), roles de recompensa ya desbloqueados y el
  próximo rol por desbloquear con los niveles que faltan. Si la persona
  aún no tiene XP, explica cómo ganar.
- `/topniveles` — top 10 del servidor con medallas 🥇🥈🥉, nivel y XP;
  si quien consulta no está en el top 10, su posición aparece al final.
- `/topchat` — ranking por cantidad de mensajes.
Cada vez que alguien sube de nivel, el bot lo anuncia con mención en el
canal de niveles (`1561556754981191740` por defecto). Si ese canal no
existe en el servidor o el bot no puede escribir ahí, el anuncio cae al
canal donde se ganó el XP y queda registrado en el log.

Al alcanzar ciertos niveles se otorga un rol de recompensa:

| Nivel | Rol |
| --- | --- |
| 5 | `1531920995701755935` |
| 15 | `1531920783415181393` |
| 25 | `1586059494738239608` |
| 50 | `1531921090698416219` |

Los roles **se acumulan**: llegar a un umbral mayor no quita los de
niveles menores. Quien ya tenía nivel antes de esta función recibe los
roles que le falten la próxima vez que gane XP, sin anuncio extra. El rol
del bot debe estar por encima de estos roles en la jerarquía del servidor
y el bot necesita el permiso **Gestionar roles**; si no puede asignar un
rol, lo registra en el log y el XP/anuncio siguen funcionando.

El canal y los roles se pueden cambiar desde `.env` con
`LEVEL_UP_CHANNEL_ID`, `LEVEL_ROLE_5`, `LEVEL_ROLE_15`, `LEVEL_ROLE_25`
y `LEVEL_ROLE_50`.

## Datos locales

El bot guarda economía, roles temporales, canales conectados y configuración
de servidores en archivos JSON locales. Esos archivos están excluidos de Git.
Haz copias de seguridad si el bot se ejecuta en un servidor importante.

## IA con Gemini

Si defines `GEMINI_API_KEY`, el bot activa el comando `/ia` y también responde cuando lo mencionan en un servidor. La clave se obtiene en Google AI Studio y debe guardarse solo como variable de entorno en el hosting, nunca en GitHub. Puedes cambiar el modelo con `GEMINI_MODEL`.
