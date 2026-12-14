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

## Datos locales

El bot guarda economía, roles temporales, canales conectados y configuración
de servidores en archivos JSON locales. Esos archivos están excluidos de Git.
Haz copias de seguridad si el bot se ejecuta en un servidor importante.

## IA con Gemini

Si defines `GEMINI_API_KEY`, el bot activa el comando `/ia` y también responde cuando lo mencionan en un servidor. La clave se obtiene en Google AI Studio y debe guardarse solo como variable de entorno en el hosting, nunca en GitHub. Puedes cambiar el modelo con `GEMINI_MODEL`.
