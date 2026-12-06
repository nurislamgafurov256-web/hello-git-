# Offline Blender hero renders

These scripts produce approval stills and offline hero loops. They do not change
the site, hero, configurator or runtime assets. Rendered media stay outside git.
See [VIDEO.md](VIDEO.md) for resumable motion rendering and encoding.

## Environment and lighting asset

- Blender **4.2.23 LTS**, official Linux x64 portable tarball:
  <https://download.blender.org/release/Blender4.2/blender-4.2.23-linux-x64.tar.xz>.
  Verify against the adjacent `blender-4.2.23.sha256` file before use. The pinned
  archive SHA256 is
  `bea0eb3146be13eae6225409a117b215184f41b7f79e799f97cb3abb8f6dc404`.
- Local executable:
  `/home/ubuntu/appdata/blender/blender-4.2.23-linux-x64/blender`.
  Installation/licence notes: `/home/ubuntu/appdata/blender/README.txt`.
- CPU Cycles, six fixed threads (8-vCPU Xeon host), OpenImageDenoise, AgX with
  Medium High Contrast. No add-ons, GPU, display server, external models or pip
  dependencies. The render script uses Blender's bundled Python; the downloader
  uses ordinary Python 3.10+.
- **Kloppenheim 06 (Pure Sky)**, 4K HDRI, by Greg Zaal and Jarod Guest.
  <https://polyhaven.com/a/kloppenheim_06_puresky>.
  Poly Haven assets are **CC0 / public domain**:
  <https://polyhaven.com/license> / <https://creativecommons.org/publicdomain/zero/1.0/>.
  Source metadata and download URL come from the public `/info/` and `/files/`
  endpoints at `https://api.polyhaven.com/`. The pinned file is
  `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/kloppenheim_06_puresky_4k.hdr`
  (17,385,661 bytes; MD5 `63e9826c43b973f8b6ecb07cb6a89227`).

From the repository root, cache/verify the HDRI outside git:

```sh
mkdir -p /home/ubuntu/appdata/blender/assets
python3 tools/render/fetch_hdri.py /home/ubuntu/appdata/blender/assets
```

The downloader fails on missing destination, network errors, changed upstream
hash, or corrupt cached files rather than silently using different lighting.
Raw API metadata is retained beside the HDRI. Blender itself is GPL; its licence
is included in the official distribution. The gate models and landscape geometry
are procedural. Three additional CC0 Poly Haven surface sets add photographed
wear/grain without external models:

| Asset                                                                      | Author                          | Use                  |
| -------------------------------------------------------------------------- | ------------------------------- | -------------------- |
| [Plastered Wall 04](https://polyhaven.com/a/plastered_wall_04)             | Rob Tuytel                      | plaster microdetail  |
| [Concrete Floor Worn 001](https://polyhaven.com/a/concrete_floor_worn_001) | Dimitrios Savva / Rico Cilliers | paver wear/aggregate |
| [Wood Table 001](https://polyhaven.com/a/wood_table_001)                   | Dimitrios Savva / Rico Cilliers | timber grain         |

Each uses 2K JPG diffuse, roughness and height maps. Hash pins are in
`fetch_surfaces.py`; raw API metadata records names, dimensions and authors.
All are covered by the same Poly Haven CC0 licence. Base colours are retained
and photographic luminance/height detail modulates them; gate powder coating
remains entirely procedural, not a recoloured photo.

```sh
python3 tools/render/fetch_surfaces.py /home/ubuntu/appdata/blender/assets
```

## Reproduction

```sh
BLENDER=/home/ubuntu/appdata/blender/blender-4.2.23-linux-x64/blender
HDRI=/home/ubuntu/appdata/blender/assets/kloppenheim_06_puresky_4k.hdr
OUT=/home/ubuntu/appdata/claude
for TYPE in sliding garage swing; do
  "$BLENDER" --background --factory-startup --python-exit-code 1 \
    --python tools/render/render_still.py -- \
    --type "$TYPE" --hdri "$HDRI" --surfaces /home/ubuntu/appdata/blender/assets \
    --output "$OUT/blender_$TYPE.png" \
    --width 1600 --height 1000 --samples 192 --threads 6 \
    > "$OUT/blender_$TYPE.log" 2>&1 || exit 1
done
```

Arguments after `--` belong to the script. `--python-exit-code 1` is important:
otherwise Blender can exit successfully even when a Python scene build fails.
Every still has a `.json` sidecar with build/render wall times, configuration,
camera, object count, output bytes and Blender version, also printed as a
`RENDER_RESULT` line. Render time includes BVH/shader setup, denoising and PNG
write; it is a conservative cold-frame estimate, not just sample tracing.
Missing HDRI, missing output parent, unknown type and nonpositive render settings
fail before building. Transforms and mesh coordinates are checked for finiteness.
Garage scenes additionally ray-test 15 points across the three inter-section
gaskets so unsealed joints cannot expose the sky through a closed door.

For a composition preview use 800×500 / 32 samples and a different output name.
For scene-only validation add `--validate-only` (no image; a timing sidecar is
still written). Optional `--save-blend /absolute/path/scene.blend` saves an
inspectable scene outside git; HDRI and surface-map paths remain external. Omit
`--surfaces` to compare against the procedural-only materials. Keep `.blend`, HDRI,
PNG, timing JSON, downloaded binaries and logs **outside this repository**.

## Scenes

Everything is in metres, fixed random seed `20261203`:

- **Sliding:** 4000×2000 mm, RAL 7016; folded trapezoid 0.7 mm steel with
  fasteners, 80×50 mm outer frame, lower guide beam, rollers/axles, two-jaw
  catchers, capped posts/base plates, photocells, rack/pinion and motor.
- **Garage:** 3000×2200 mm, RAL 7016; four insulated ribbed/stucco panels,
  section gaps, aluminium reveals, EPDM seals and handle. Recessed into a
  plaster house facade with real clinker plinth, lintel, entrance, windows,
  sconces, roof coping and house number.
- **Swing:** two 1970 mm leaves across a 4000×1900 mm opening, RAL 7016;
  profiled infill, steel frames, adjustable pin hinges, central lock, handle,
  drop bolt and capped posts. Set in a clinker/thermowood boundary fence.
- Real paver geometry, recessed joints, rounded curbs, procedural aggregate,
  roughness/dirt variation, grass blades, shrubs, branches and individual
  leaves. Background house/trees supply a suburban context rather than a void.
- Powder coating is low-metalness satin with 0.12 mm orange peel, aluminium
  and zinc are metallic. Manufactured edges have bevels; colours are converted
  from sRGB to linear values. HDRI-only natural light, camera at 1.62 m, 45 mm,
  f/5.6 for restrained depth of field. No photographic background composites.

## Loop budgeting (not an animation deliverable)

Repeat each render at **1280×800**, **192 samples**, same six threads, with
`--output "$OUT/blender_bench_$TYPE.png"`. Sum the measured `.json`
`render_seconds` values for all three types when budgeting all three loops.
At 24 fps, 6–8 seconds is **144–192 frames per type**. Per-type render budget:
`measured_seconds × 144` to `measured_seconds × 192`.
Serial total for three loops: `sum(measured_seconds) × 144..192`.
These are still-frame extrapolations; open-state geometry, denoising stability,
motion blur and temporal flicker have not been validated. No frame interpolation
or reverse-frame reuse is assumed. Warm persistent rendering may be faster;
an animation smoke test is still required after approval.

### Measured budget, 2026-12-03

Blender 4.2.23 / CPU Cycles, six render threads on the 8-vCPU Xeon host,
1280×800, up to 192 samples, threshold 0.012, OIDN, photographic surface maps:

| Type                  | Cold frame, seconds | 6 s / 144 frames | 8 s / 192 frames |
| --------------------- | ------------------: | ---------------: | ---------------: |
| Sliding               |             166.699 |           6.67 h |           8.89 h |
| Garage                |             189.658 |           7.59 h |          10.12 h |
| Swing                 |             171.853 |           6.87 h |           9.17 h |
| **All three, serial** |                     |      **21.13 h** |      **28.17 h** |

Sidecars/logs: `/home/ubuntu/appdata/claude/blender_bench_{sliding,garage,swing}.{json,log}`.
These are measured still frames, not measured animated sequences. Reserve
additional time for animation testing, temporal denoise inspection and encoding.
The 1600×1000 approval PNGs are stored in the same directory as
`blender_{sliding,garage,swing}.png`; no rendered binaries are committed.

Downloader regression tests (normal download/cache, absent arguments/destination,
corruption, changed pin, wrong size, network failure):

```sh
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -m unittest discover -s tools/render -p 'test_*.py' -v
```
