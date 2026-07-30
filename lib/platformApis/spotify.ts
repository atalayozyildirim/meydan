export type SpotifyPlaylist = {
  kind: "playlist" | "track";
  url: string;
  embedUrl: string;
};

const SPOTIFY_ID_PATTERN = /^[A-Za-z0-9]{16,40}$/;
const SPOTIFY_URL_PATTERN =
  /https?:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(playlist|track)\/[A-Za-z0-9]{16,40}(?:\?[^\s<>"']*)?/i;

function normalizeSpotifyItem(
  kind: "playlist" | "track",
  id: string,
): SpotifyPlaylist | null {
  if (!SPOTIFY_ID_PATTERN.test(id)) return null;

  return {
    kind,
    url: `https://open.spotify.com/${kind}/${id}`,
    embedUrl: `https://open.spotify.com/embed/${kind}/${id}`,
  };
}

export function getSpotifyPlaylist(value: unknown): SpotifyPlaylist | null {
  if (typeof value !== "string") return null;

  const input = value.trim().match(SPOTIFY_URL_PATTERN)?.[0] ?? value.trim();
  if (!input) return null;

  if (input.startsWith("spotify:playlist:")) {
    const id = input.replace("spotify:playlist:", "").trim();
    return normalizeSpotifyItem("playlist", id);
  }

  if (input.startsWith("spotify:track:")) {
    const id = input.replace("spotify:track:", "").trim();
    return normalizeSpotifyItem("track", id);
  }

  try {
    const url = new URL(input);
    if (url.hostname !== "open.spotify.com") return null;

    const parts = url.pathname.split("/").filter(Boolean);
    const playlistIndex = parts.indexOf("playlist");
    if (playlistIndex >= 0) {
      return normalizeSpotifyItem("playlist", parts[playlistIndex + 1] ?? "");
    }

    const trackIndex = parts.indexOf("track");
    if (trackIndex >= 0) {
      return normalizeSpotifyItem("track", parts[trackIndex + 1] ?? "");
    }

    return null;
  } catch {
    return null;
  }
}

export function getSpotifyLabel(item?: SpotifyPlaylist | null) {
  return item?.kind === "track" ? "Spotify sarkisi" : "Spotify listesi";
}
