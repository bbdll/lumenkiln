# Lumenkiln

Lumenkiln is a browser tool that turns an image into black-and-white treatments. Processing stays on your machine. There is no upload step and no network call at runtime.

## Run

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
```

Then visit `http://127.0.0.1:8080`.

For a fixed demo state used in screenshots, open `index.html?demo=1`. That loads the still-life sample, applies Atkinson dither, and sets the comparison slider.

## Features

- Load an image by drag and drop or the file picker.
- Three built-in samples drawn with canvas: Still life, Ridge, and Figure.
- Treatments: threshold, Bayer 4x4, Bayer 8x8, Floyd-Steinberg, Atkinson, halftone dots, halftone lines, ASCII, scanlines, and crosshatch.
- Tone controls: brightness, contrast, gamma, invert, pixel size, and an optional pure black-and-white snap (`#000000` / `#ffffff`).
- Before/after comparison slider, zoom, and fit.
- Preset strip with live thumbnails of each treatment on the current image.
- PNG export at source, preview, or a custom width. ASCII can also export as `.txt`.

## Controls

| Action | Control |
| --- | --- |
| Switch treatment | Preset strip, or keys `1`–`9` and `0` |
| Reset tone and treatment values | Reset, or `R` |
| Invert | Invert checkbox, or `I` |
| Fit preview | Fit, or `F` |
| Zoom | Stage buttons, mouse wheel, or `+` / `-` |
| Pan | Drag the preview when zoomed |
| Compare | Drag the split handle, use the Compare slider, or arrow keys on the handle |
| Open file | Open image, or `O` |
| Export PNG | Export PNG, or `E` |

Treatment-specific sliders appear in the side panel. Values use a monospace readout.

## Tech notes

- Plain HTML, CSS, and JavaScript. No packages.
- Grayscale conversion, tone adjustment, threshold, Bayer dither, Floyd-Steinberg, and Atkinson run on typed arrays.
- Preview processing caps the long edge at 1200 px so slider moves stay responsive. Export can still use the source size.
- Pixel size averages blocks, runs the treatment on the smaller grid, then scales back with nearest-neighbor sampling.
- Samples are generated in the page. No image files ship with the app.
- System fonts only: `-apple-system`, `SF Pro`, Inter if installed, and `ui-monospace`.

## Files

- `index.html` — layout
- `styles.css` — interface
- `js/process.js` — treatments
- `js/samples.js` — procedural samples
- `js/app.js` — loading, preview, export, shortcuts

## License

MIT. See [LICENSE](LICENSE).

Part of my [portfolio](https://github.com/bbdll/portfolio).
