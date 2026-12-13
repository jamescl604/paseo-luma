# Luma Plus for Paseo

**[helloduke-live](https://github.com/helloduke-live) created [Paseo Luma](https://github.com/helloduke-live/paseo-luma) and wrote the upstream implementation in this repository.** Luma remains available under its original [Apache-2.0 license](../LICENSE).

## What this fork adds

This branch keeps Luma's composer lighting and New workspace animation with these personal changes.

- The composer pill row paints above Luma's animated glow, with a local backdrop filter that
  keeps the bright shader from washing out the controls.
- The initial appearance matches the saved `paseo-luma` settings captured on 2026-12-13.
- The runtime ID is `paseo-luma-plus`, so this fork can use separate settings from the original plugin.

The customizations live on `luma-plus`. The `main` branch tracks `upstream/main` from `helloduke-live/paseo-luma`.
