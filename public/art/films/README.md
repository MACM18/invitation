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

Phones use `opening-portrait-mobile.mp4` (432 × 768, 24 fps, about 184 KB)
and `hero-portrait-mobile-lite-pingpong.mp4` (432 × 768, 24 fps, about 719 KB).
Both are silent H.264 MP4 with `+faststart`. The original portrait films remain
in the repository as higher resolution sources. Generate these derivatives with:

```sh
ffmpeg -i public/art/films/opening-portrait.mp4 -vf scale=432:768:flags=lanczos -an -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -profile:v main -level 3.1 -movflags +faststart public/art/films/opening-portrait-mobile.mp4
ffmpeg -i public/art/films/hero-portrait-mobile-pingpong.mp4 -vf scale=432:768:flags=lanczos -an -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p -profile:v main -level 3.1 -movflags +faststart public/art/films/hero-portrait-mobile-lite-pingpong.mp4
```

On mobile the cover appears immediately after hydration. The opening film
streams directly through the video element while the guest sees the envelope.
The hero film begins warming only after the opening film can play, so it does
not compete with the first scene. Desktop retains the full loading sequence.
Admin-uploaded films override the bundled versions and keep their uploaded size.

## Opening sequence

The opening roses use a responsive transparent WebP with preload. The blurred
placeholder is intentionally disabled so it cannot paint an opaque box behind
the transparent floral cutout. Desktop shows a short illustrated loading screen
until the rose art and opening film are ready. It explicitly downloads the short
opening film before assigning it to the video element, avoiding browsers that
defer background video preloads. Mobile displays the envelope at once and streams
its smaller film through the video element. The hero poster and loop warm in the
background after the opening film can play on mobile; desktop begins warming
them when the envelope becomes clickable.
The click primes playback and draws two separate rose-gold strokes outward from
the wax seal toward the envelope's upper corners. There is no center stroke.
Small roses and sage leaves bloom along both paths as they draw. When the strokes
reach the corners, the flap opens and the entrance film begins.
The letter-to-film sequence completes within ten seconds. No second envelope or
door overlay is added. The invitation begins loading after the opening media is
ready, then fades in during the film transition. On desktop, the opening video
must be ready to play before the envelope becomes clickable. Download or decode timeouts use
the still poster so the loading screen cannot remain blocked.

Reduced-motion skips the entrance; save-data uses a brief poster transition.
Reported slow connections suppress only the looping hero, not the clicked entrance.
Uploaded opening-video failures retry the bundled film. Blocked playback offers
a play button; eight seconds without progress triggers a poster fallback. Hero
video plays only while visible.
Background music is prepared only after the invitation opens.
