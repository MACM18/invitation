# Invitation garden films

Generated decorative scenery, not photographs of the couple or their wedding venue.

The opening films are approximately 10 seconds. The garden loops are 6 seconds.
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
