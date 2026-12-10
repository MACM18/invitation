# Invitation garden films

Generated decorative scenery, not photographs of the couple or their wedding venue.

The opening reveals are 2.25 seconds. The landscape garden loop is 9.67 seconds
and the portrait loop is 12 seconds.
The landscape loop is edited from the final landscape opening scene; the portrait
loop uses a separately generated garden clip. Forward/reverse edits close the loops.
Each has a matching WebP poster and mobile (portrait) / desktop (landscape) version.
Files are silent H.264 MP4 with fast-start metadata.

Admin uploads override these bundled assets. Uploaded media is served through
/api/media from the private S3-compatible bucket. Empty media fields restore
the bundled artwork. Reduced-motion and save-data visitors see posters.

To replace a bundled film: encode H.264, yuv420p, no audio, +faststart;
keep opening clips below 5 MB and loops below 3 MB. Keep the matching poster name.

## Generated sources

- Portrait opening: https://www.canva.com/V/VAHdUedFa5U
- Landscape opening (also the landscape loop source): https://www.canva.com/V/VAHdUQ0few4
- Portrait loop: https://www.canva.com/V/VAHdUWmJyxU

The fourth generation was unavailable because of the Canva monthly AI limit.
No external media URLs are required at runtime.

## Mobile playback

Phones use `hero-portrait-mobile.mp4` (540 × 960, 24 fps, about 708 KB).
The original 720 × 1280 film is retained as the higher resolution source.
Generate the mobile derivative with:

```sh
ffmpeg -i public/art/films/hero-portrait.mp4 -vf scale=540:960 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart -an public/art/films/hero-portrait-mobile.mp4
```

The envelope downloads no video until clicked. Hero video mounts during the
opening crossfade and plays only while visible. Save-data, reported slow
connections (3G or below), and reduced-motion use the matching still image.
An opening playback error falls back to the poster; a 14-second deadline and
the always-visible skip control prevent a stalled film blocking the invitation.
