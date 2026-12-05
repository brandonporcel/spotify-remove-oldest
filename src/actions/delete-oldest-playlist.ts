import axios from "axios";
import {
  Playlist,
  PlaylistTrack,
  UserPlaylistTrackPagination,
} from "../types/definitions";
import { joinUrlParams } from "../utils";

export interface DeletedPlaylistSong {
  playlist: string;
  name: string;
  addedAt: string;
}

const getPlaylist = async (playlistId: string, accessToken: string) => {
  try {
    const url = `https://api.spotify.com/v1/playlists/${playlistId}`;
    const options = {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    const { data } = (await axios(url, options)) as { data: Playlist };
    return data;
  } catch (error: any) {
    throw new Error(`Error getting playlist: ${error.message}`);
  }
};

const getPlaylistTracks = async (
  playlistId: string,
  params = {},
  accessToken: string
) => {
  try {
    const url = joinUrlParams(
      params,
      `https://api.spotify.com/v1/playlists/${playlistId}/tracks`
    );
    const options = {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    const { data } = (await axios(url, options)) as {
      data: UserPlaylistTrackPagination;
    };
    return data;
  } catch (error: any) {
    throw new Error(`Error getting playlist songs: ${error.message}`);
  }
};

const getAllPlaylistTracks = async (
  playlistId: string,
  accessToken: string
) => {
  let allTracks: PlaylistTrack[] = [];
  let limit = 100;

  const firstPage = await getPlaylistTracks(
    playlistId,
    { limit, offset: 0 },
    accessToken
  );
  allTracks = allTracks.concat(firstPage.items);

  const totalPages = Math.ceil(firstPage.total / limit);

  for (let page = 1; page < totalPages; page++) {
    const offset = page * limit;
    const pageData = await getPlaylistTracks(
      playlistId,
      { limit, offset },
      accessToken
    );
    allTracks = allTracks.concat(pageData.items);
  }

  return allTracks;
};

const deleteOldestPlaylistSong = async (
  playlistId: string,
  snapshotId: string,
  songURI: string,
  accessToken: string
) => {
  try {
    const url = `https://api.spotify.com/v1/playlists/${playlistId}/tracks`;
    const options = {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      data: JSON.stringify({
        tracks: [{ uri: songURI }],
        snapshot_id: snapshotId,
      }),
    };
    await axios(url, options);
  } catch (error: any) {
    throw new Error(
      "Error DELETING oldest song from playlist: " + error.message
    );
  }
};

const handleDeleteOldestPlaylist = async (
  accessToken: string,
  PLAYLIST_IDS: string[]
): Promise<DeletedPlaylistSong[]> => {
  const songs: DeletedPlaylistSong[] = [];

  for (const id of PLAYLIST_IDS) {
    try {
      const { snapshot_id, name } = await getPlaylist(id, accessToken);
      const allTracks = await getAllPlaylistTracks(id, accessToken);

      const sortableTracks = allTracks
        .map((item, position) => ({ item, position }))
        .filter(({ item }) => Boolean(item.track && item.track.uri));

      if (sortableTracks.length === 0) {
        console.warn(`⚠️  Playlist '${name}' has no playable tracks. Skipping.`);
        continue;
      }

      // Oldest first. `position` is the original playlist index, used only as
      // a deterministic tie-breaker when timestamps are identical.
      sortableTracks.sort((a, b) => {
        const timeA = new Date(a.item.added_at).getTime() || 0;
        const timeB = new Date(b.item.added_at).getTime() || 0;
        return timeA !== timeB ? timeA - timeB : a.position - b.position;
      });

      const oldestTrack = sortableTracks[0];
      await deleteOldestPlaylistSong(
        id,
        snapshot_id,
        oldestTrack.item.track.uri,
        accessToken
      );

      songs.push({
        name: oldestTrack.item.track.name,
        playlist: name,
        addedAt: oldestTrack.item.added_at,
      });
    } catch (error: any) {
      console.error(`❌ Error processing playlist '${id}': ${error.message}`);
    }
  }

  return songs;
};

export default handleDeleteOldestPlaylist;
