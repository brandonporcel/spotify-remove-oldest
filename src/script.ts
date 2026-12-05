import dotenv from "dotenv";
import axios from "axios";
import handleDeleteOldestLiked from "./actions/delete-oldest-liked";
import handleDeleteOldestPlaylist from "./actions/delete-oldest-playlist";
import { getIdFromURL } from "./utils";
dotenv.config();


// 🎧💿📀🎧💿📀🎧💿📀🎧💿📀🎧💿📀🎧💿📀🎧💿📀🎧💿📀🎧💿📀
const DEFAULT_PLAYLIST_IDS = ["2RG4fDzOyMtwdjmRJVKfkn"];

// Configurable through env vars so GitHub Actions can override them without
// touching the code. Empty values fall back to the defaults.
const DELETE_FROM_LIKED_SONGS =
  (process.env.DELETE_FROM_LIKED_SONGS?.trim() || "false").toLowerCase() ===
  "true";

const rawPlaylistIds = process.env.PLAYLIST_IDS?.trim();
const PLAYLIST_IDS: string[] = (
  rawPlaylistIds ? rawPlaylistIds.split(",") : DEFAULT_PLAYLIST_IDS
)
  .map((id) => id.trim())
  .filter(Boolean);

const credentials = {
  client_id: process.env.CLIENT_ID,
  client_secret: process.env.CLIENT_SECRET,
  refresh_token: process.env.REFRESH_TOKEN,
};
let accessToken = "";

const refreshToken = async () => {
  const { client_id, client_secret, refresh_token } = credentials;

  if (!client_id || !client_secret || !refresh_token) {
    throw new Error(
      "Missing CLIENT_ID, CLIENT_SECRET or REFRESH_TOKEN environment variables."
    );
  }

  const authOptions = {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(
        `${client_id}:${client_secret}`
      ).toString("base64")}`,
    },
    data: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refresh_token,
    }).toString(),
  };

  try {
    const { data } = await axios(
      "https://accounts.spotify.com/api/token",
      authOptions
    );
    if (!data.access_token) {
      throw new Error("No access token received.");
    }
    accessToken = data.access_token;
  } catch (error: any) {
    throw new Error("Error refreshing token: " + error.message);
  }
};

const main = async () => {
  await refreshToken();
  if (DELETE_FROM_LIKED_SONGS) {
    try {
      const deleted = await handleDeleteOldestLiked(accessToken);
      if (deleted) {
        console.log(
          `La canción '${deleted.name}' fue eliminada de 'liked songs' (agregada el ${deleted.addedAt}).`
        );
      } else {
        console.log("No hay canciones en 'liked songs' para eliminar.");
      }
    } catch (error: any) {
      console.log("DELETE_FROM_LIKED_SONGS ERROR: " + error.message);
    }
  }

  const ids = PLAYLIST_IDS.map(getIdFromURL).filter((el) => el !== null);
  if (ids.length > 0) {
    const deletedSongs = await handleDeleteOldestPlaylist(accessToken, ids);
    deletedSongs.forEach((song) => {
      console.log(
        `La canción '${song.name}' fue eliminada de la playlist ${song.playlist} (agregada el ${song.addedAt}).`
      );
    });
  }
};

main().catch((error: any) => {
  console.error(error.message);
  process.exit(1);
});
