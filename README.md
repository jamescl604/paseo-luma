# Paseo Luma Plus

Luma adds a moving halo and a fine illuminated border to the agent composer in Paseo. Open **New workspace** to see rows of characters drift into place above a band of colored light. Move the pointer to leave a wake, or click or tap to send a ripple through the letters.

[简体中文](README.zh-CN.md) · [Composer screenshot](marketplace/screenshots/composer.png) · [Settings screenshot](marketplace/screenshots/settings-en.png)

**Platform support.** Desktop and web support composer lighting. Mobile browsers with WebGL2 also support the interactive New workspace background. In the native iOS and Android apps, the only animation is a sweep across the Luma button when an agent starts running and motion is enabled.

![Interactive letters and colored light in New workspace](marketplace/screenshots/new-workspace.png)

## Try Luma Plus

On desktop and web, click **Luma** at the bottom of the sidebar. Choose an effect, shuffle to a different one or toggle **React to music** without leaving the chat. **All Luma settings** opens the full panel. You can also open **Settings → Plugins → Luma Plus**. Position, glow height, animation speed and intensity sit below the preview. The Luma shortcut above the composer is optional and hidden by default.

- **Effects** offers 19 styles. Try Nebula or Smoke for drifting clouds, Liquid Silk or Ocean for smooth waves, and Northern Lights or Light Beams for shafts of color. Embers, Plasma and Bokeh emphasize bright details. Move your pointer through Fluid Simulation to stir its three colors. Snowfall layers drifting flakes, Code Rain draws cascading digits, and Flames sends warm plumes up from the composer. Equalizer mirrors six measured frequency bands from bass at the center to treble at the edges. These effects require WebGL2.
- **Colors** lets you save a custom three-color gradient or extract colors from an image.
- **Music** offers a silent 120 BPM test in the preview. For live playback, enable **React to music** and check the meter. Start with Electronic for Fluid Simulation, Dance for Plasma, Rock for Embers, Jazz for Liquid Silk, Ambient for Nebula or Lo-fi for Bokeh. These shortcuts set the effect, bass lift, brightness pulse, motion and smoothing. They preserve your palette, sensitivity and audio switch.
- **Workspace** controls the separate New workspace background and its gradient.

### Mouse interaction

Move the pointer through the composer glow or its settings preview. Fireflies shimmer, Fluid Simulation stirs, and the other effects follow a short, fading wake. Equalizer raises nearby bars and Code Rain highlights nearby glyphs while keeping their columns straight. The effect works without music. The glow ignores touch scrolling and pauses with animation playback.

**Effects → Mouse interaction** is on by default. Turn it off to disable pointer reactions in the composer and preview. New workspace has its own interactions.

### Place and pace the effect

All 19 composer styles share the same sliders. **Position** sets the bottom edge of the glow. At 0% it sits at the bottom of the chat pane, at 100% it aligns with the top of the composer, and at 150% it starts above the composer. **Glow height** sets the vertical space above that edge, from 0% (hidden) to 150%. The composer and its border stay fixed. Bounce can temporarily extend the height on beats.

**Animation speed** ranges from 1% for a very slow drift to 100% for the former Fast setting. The previous Slow and Standard speeds correspond to 33% and 51%. Music still follows playback in real time.

### Choose a reaction in Music

**Flow** gently bends the light and keeps the glow anchored. It is the new default, including when upgrading. Try it with Smoke or Liquid Silk. **Ripple** sends a wave outward on each beat. **Prism** changes the color mix at a steady speed. **Bounce** restores the original vertical movement and acceleration.

Equalizer bars use the same frequency data in every style. Flow changes the bar heights and Code Rain trail lengths while keeping columns straight. Use **Preview a test beat** to try the bars without enabling live music.

### How music works

Music is off by default. While enabled and animating, Luma samples the **Windows daemon host's default playback device** through WASAPI loopback. This includes calls, notifications and any other apps using that output. The helper processes samples in memory, never uses the microphone and sends only numeric levels and beat pulses to Paseo. It stops when the last listener disconnects. It detects bass attacks, without identifying songs, tempo or genre.

The first use builds a temporary helper using the 64-bit .NET Framework C# compiler on the host. If the meter is unavailable, check the compiler and default output. If it stays quiet, check where your music app is playing and choose **Always animate** under Effects. Increase sensitivity for soft passages or smoothing for a gentler response. In Bounce mode, leave some room below 150% height for bass lift.

## Install from GitHub

Run this command on the machine that hosts your Paseo daemon.

```sh
git clone --branch luma-plus https://github.com/jamescl604/paseo-luma.git
cd paseo-luma
paseo plugin install .
```

If you enabled the shortcut, open an agent conversation and click **Luma** above the composer. You can also open **Settings → Plugins → paseo-luma-plus**. If Paseo asks you to allow plugin execution, check that the ID is `paseo-luma-plus`.

## Appearance

The halo spans the width of the chat pane while the border follows the rounded edges of the composer. The desktop and web settings panel previews both the composer and the interactive New workspace background. Click the workspace preview to try a ripple. Settings follow Paseo’s interface language, with English and Simplified Chinese available. Other languages use English. Paseo saves your preferences on each device.

- **Effect.** Fireflies combines a field of fine dots with a moving highlight along the border. It uses WebGL2 for the glow and Canvas 2D for the border, with a soft background gradient on devices without WebGL2. Gradient blends bands of color, Breathing expands and contracts the glow, and Waves sends crests across the composer. Aurora curtains layers softly folded light behind the composer and across the bottom of New workspace. These four effects require WebGL2.
- **Color and motion.** Choose from six composer color cards (Aurora, Sunset, Lagoon, Glacier, Gilded and Orchid), set the intensity, and adjust the animation speed from 1% to 100%. The glow, animated border and interactive background each have their own switch. Agent animation defaults to Always animate and can follow the system’s reduced-motion setting. Choose **Only while the agent is running** to pause each chat’s lighting when its turn finishes or stops. Agent drafts and the composer preview stay still in this mode. You can also choose **Always animate** or **Always still**.
- **New workspace.** Leave the gradient on **Match palette** or choose Neon sky, Amber dusk, Forest mist or Indigo moon. Each time you return, the letters slide for about 2.6 seconds before settling, while colored light continues to move beneath them. New workspace and its preview always animate while the interactive background is enabled. The background requires WebGL2. Wide layouts also show it in new agent drafts.

## Install from a local directory

Keep the plugin directory on the daemon host. Enable plugins in Paseo settings and replace the path below with the absolute path to your copy.

```sh
paseo plugin install /absolute/path/to/paseo-luma
paseo plugin ls paseo-luma-plus
```

## Manage the plugin

```sh
paseo plugin reload paseo-luma-plus
paseo plugin disable paseo-luma-plus
paseo plugin enable paseo-luma-plus
paseo plugin remove paseo-luma-plus
```

A directory installation points directly to your source files. Removing the plugin keeps that directory, so you can install it again from the same path.

## Data and license

Luma renders on the client. Optional music analysis runs on the Windows host. It uses agent IDs, workspace membership, archive state and running status from the connected host to place and animate its button. Pointer interactions and graphics are processed on the device. The desktop and web effects depend on the current structure of Paseo’s composer. Luma attaches decorations when it recognizes the composer and removes them when it unmounts.

Luma is distributed under the [Apache-2.0 license](LICENSE).
