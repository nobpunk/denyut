// Tautan Spotify yang disalin pengguna, misalnya https://open.spotify.com/playlist/xxx?si=yyy atau spotify:album:xxx.
export const JENIS_TAUTAN = { playlist: 'Playlist', album: 'Album', artist: 'Artis', track: 'Lagu', show: 'Podcast', episode: 'Episode' };

/** @returns {{ jenis: string, id: string }|null} */
export function uraiTautan(teks) {
  const m = String(teks || '').trim().match(/^(?:https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(playlist|album|artist|track|show|episode)[/:]([A-Za-z0-9]{16,40})(?:[?#/].*)?$/);
  return m ? { jenis: m[1], id: m[2] } : null;
}

export function rapikanTautan(m) {
  return (Array.isArray(m) ? m : []).filter((t) => t && JENIS_TAUTAN[t.jenis] && /^[A-Za-z0-9]{16,40}$/.test(t.id)).slice(0, 40).map(({ jenis, id, nama }) => ({ jenis, id, nama: String(nama || JENIS_TAUTAN[jenis]).slice(0, 80) }));
}
