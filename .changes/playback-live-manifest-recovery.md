---
type: fix
area: playback
---

Live Auto tries the channel's available TS alternative once if its initial HLS playlist cannot be read despite HTTP 200. Android handles redirected playlists and UTF-8 byte order marks and rejects empty or HTML responses before passing them to the player.
