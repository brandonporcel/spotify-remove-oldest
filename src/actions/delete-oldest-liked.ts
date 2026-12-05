import axios from "axios";
import { joinUrlParams } from "../utils";
import { SavedTrack, UserSavedTrackPagination } from "../types/definitions";

export interface DeletedLikedSong {
  name: string;
  addedAt: string;
}

const getOldestLikedSongs = async (params = {}, accessToken: string) => {
  try {
    let url = joinUrlParams(params, "https://api.spotify.com/v1/me/tracks");
    const options = {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    const { data } = (await axios(url, options)) as {
      data: UserSavedTrackPagination;
    };
    return data;
  } catch (error: any) {
    throw new Error(`Error getting liked songs: ${error.message}`);
  }
};

const getAllLikedSongs = async (accessToken: string) => {
  let allLikedSongs: SavedTrack[] = [];
  let limit = 50;

  const firstPage = await getOldestLikedSongs(
    { limit, offset: 0 },
    accessToken
  );
  allLikedSongs = allLikedSongs.concat(firstPage.items);

  const totalPages = Math.ceil(firstPage.total / limit);

  for (let page = 1; page < totalPages; page++) {
    const offset = page * limit;
    const pageData = await getOldestLikedSongs({ limit, offset }, accessToken);
    allLikedSongs = allLikedSongs.concat(pageData.items);
  }

  return allLikedSongs;
};

const deleteOldestLikedSong = async (id: string, accessToken: string) => {
  try {
    let url = "https://api.spotify.com/v1/me/tracks";
    const options = {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
      data: JSON.stringify({ ids: [id] }),
    };
    await axios(url, options);
  } catch (error: any) {
    throw Error("Error DELETING oldest song. " + error.message);
  }
};

const handleDeleteOldestLiked = async (
  accessToken: string
): Promise<DeletedLikedSong | null> => {
  const allLikedSongs = await getAllLikedSongs(accessToken);

  const sortableSongs = allLikedSongs
    .map((song, position) => ({ song, position }))
    .filter(({ song }) => Boolean(song.track && song.track.id));

  if (sortableSongs.length === 0) {
    return null;
  }

  // Oldest first. If two timestamps are identical (common in old libraries),
  // fall back to the original position so the result stays deterministic.
  sortableSongs.sort((a, b) => {
    const timeA = new Date(a.song.added_at).getTime() || 0;
    const timeB = new Date(b.song.added_at).getTime() || 0;
    return timeA !== timeB ? timeA - timeB : a.position - b.position;
  });

  const oldestLikedSong = sortableSongs[0].song;
  await deleteOldestLikedSong(oldestLikedSong.track.id, accessToken);

  return {
    name: oldestLikedSong.track.name,
    addedAt: oldestLikedSong.added_at,
  };
};

export default handleDeleteOldestLiked;
