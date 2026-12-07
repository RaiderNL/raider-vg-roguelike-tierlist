export function getSteamAppId(value) {
    const text = String(value ?? '').trim();
    if (/^\d+$/.test(text)) return text;

    const match = text.match(/\/app\/(\d+)/i);
    return match?.[1] ?? null;
}

export function getSteamAppIdFromGame(game) {
    if (!game) return null;

    for (const value of [
        game['App ID'], game.AppID, game.appid, game.appId,
        game['Steam Link'], game.steamLink, game.steam_link
    ]) {
        const appId = getSteamAppId(value);
        if (appId) return appId;
    }

    return null;
}
