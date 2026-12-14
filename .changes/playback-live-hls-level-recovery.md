---
type: fix
area: playback
---

Live channels in Auto format can try the provider's advertised TS stream once if HLS stops with a fatal playlist parsing error after playback starts. Manual format choices remain respected, and other midstream failures keep the usual recovery controls.
