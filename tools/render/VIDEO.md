# Six-second offline hero loops

`render_loop.py` reuses the approved scene builders without changing the still
script. It renders only 55 unique poses (0..54) at 1280×800. `loop_timeline.py`
defines the 24 fps / 144-frame cycle: 12 closed-hold frames, 54 opening frames,
24 open-hold frames and 54 closing frames. `encode_loop.py` reverses the opening
poses with FFmpeg, duplicates endpoint holds and resets timestamps to exact
1/24-second ticks. First/last source images are identical. No audio is encoded.

Camera, lighting, focus and seed are locked. Cycles CPU uses up to 64 samples,
adaptive threshold 0.02, minimum 16 samples, OIDN with **RGB + albedo + normal**
and accurate prefiltering. Moving materials use object-space coordinates to
prevent the powder-coat texture swimming. The sectional panels are rigid linked
segments whose shared endpoints follow the vertical/curved/horizontal tracks;
all 55 poses are checked for finite transforms and lintel/ceiling clearance.
Sliding rack/rollers travel with the leaf; swing leaves rotate about their own
hinges into the driveway. The garage has an interior floor, rear wall, guide
tracks, ceiling drive and soft interior fill for the opened view.

**Timing trade-off:** a full 4 m opening and closing in six seconds is accelerated
hero footage, not real-time motor speed. A real-speed full cycle would be much
longer. The motion has gentle cosine velocity ramps and constant-speed cruise.

## Reproduce and resume

Create only external working directories:

```sh
mkdir -p /home/ubuntu/appdata/blender/frames/{garage,sliding,swing}
BLENDER=/home/ubuntu/appdata/blender/blender-4.2.23-linux-x64/blender
ASSETS=/home/ubuntu/appdata/blender/assets
FRAMES=/home/ubuntu/appdata/blender/frames
OUT=/home/ubuntu/appdata/claude
```

Pilot before the long queue (eight consecutive frames, 1/3 second):

```sh
"$BLENDER" --background --factory-startup --python-exit-code 1 \
  --python tools/render/render_loop.py -- --type garage \
  --directory "$FRAMES/garage" --hdri "$ASSETS/kloppenheim_06_puresky_4k.hdr" \
  --surfaces "$ASSETS" --frames 23:30 > "$FRAMES/garage_pilot.log" 2>&1
.venv/bin/python tools/render/check_temporal.py \
  --directory "$FRAMES/garage" --output "$OUT"
```

`check_temporal.py` creates a preview MP4, contact sheet and JSON measurements of
consecutive-frame differences on two static facade regions. It rejects static
mean differences above 1.5/255 or 95th-percentile differences above 6/255. This
checks the pilot, not every possible lighting state; inspect the final clips too.
The checker and encoder require Pillow >=9.1 (available in the project's `.venv`).
It is an optional offline rendering dependency, not an app dependency. On a new
render host install it into that host's render environment; the app/CI can run the
pure timeline/cache tests without it, skipping only the three image-check tests.

Background queue; rerun exactly the same command after any interruption:

```sh
nohup .venv/bin/python -u tools/render/run_loops.py \
  --blender "$BLENDER" --root "$FRAMES" --assets "$ASSETS" --output "$OUT" \
  > "$FRAMES/queue.log" 2>&1 < /dev/null &
```

Each PNG is written to `.part.png`, checked for dimensions/chunk CRCs, then
atomically renamed. Valid frames are skipped on restart; partial/corrupt frames
are rerendered. The manifest pins settings, Blender version and SHA256 hashes of
scene/motion source and assets. Changed inputs fail safely: preserve the old
directory and choose a fresh one rather than mix incompatible frames.
Per-frame JSON records timing; per-type logs and `queue_status.json` survive
session interruptions. All three types run sequentially with six CPU threads.

## Encoded artifacts

The encoder requires FFmpeg/ffprobe with libx264 and libvpx-vp9. It creates:

- `blender_TYPE_loop.mp4`: H.264, yuv420p, faststart, two-pass ~2.5 Mbit/s
  (about 1.9 MB for 6 seconds).
- `blender_TYPE_loop.webm`: VP9, yuv420p, CRF 32.
- `blender_TYPE_loop_720.{mp4,webm}`: 720×450 reduced-size mobile versions.
- `blender_TYPE_poster.jpg`: 1280×800 first frame; `_poster_720.jpg` too.
- `blender_TYPE_{closed,half,open}.{png,jpg}`: three decoded MP4 review frames.
- `blender_TYPE_video.json`: render timing and encoded file sizes.

It verifies all variants decode, contain exactly 144 video frames at 24 fps,
have six-second duration and no audio, and that MP4 `moov` precedes `mdat`.
Autoplay/muted/loop HTML attributes are intentionally left for site integration.
