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

## Opening sequence

The opening roses use a responsive transparent WebP with preload. The blurred
placeholder is intentionally disabled so it cannot paint an opaque box behind
the transparent floral cutout. A short illustrated loading screen appears until
the rose art, opening poster and opening film, plus the hero poster, are ready.
The app explicitly downloads the short opening film while the loading screen is
visible, then assigns it to the video element after the bytes are cached. This
avoids browsers that defer background video preloads. The next hero poster is
also warmed; the longer hero loop loads when the invitation is revealed.
The click primes playback and draws two separate rose-gold strokes outward from
the wax seal toward the envelope's upper corners. There is no center stroke.
Small roses and sage leaves bloom along both paths as they draw. When the strokes
reach the corners, the flap opens and the entrance film begins.
The letter-to-film sequence completes within ten seconds. No second envelope or
door overlay is added. The invitation begins loading after the opening media is
ready, then fades in during the film transition. The opening video must be ready
to play before the envelope becomes clickable. Download or decode timeouts use
the still poster so the loading screen cannot remain blocked.

Reduced-motion skips the entrance; save-data uses a brief poster transition.
Reported slow connections suppress only the looping hero, not the clicked entrance.
Uploaded opening-video failures retry the bundled film. Blocked playback offers
a play button; eight seconds without progress triggers a poster fallback. Hero
video plays only while visible.
Background music is prepared only after the invitation opens.
