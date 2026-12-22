# pdf-whiteout-audit

Zero-dependency Node.js CLI to audit PDFs for unsafe visual white-out rectangles layered over selectable text streams, multi-`%%EOF` incremental revision leaks, unflattened annotations, and embedded XMP metadata locally.

## Usage

```bash
node pdf-whiteout-audit/cli.mjs corrected-form.pdf
node pdf-whiteout-audit/cli.mjs corrected-form.pdf --json
```

## Browser Workbench

White out PDF text cleanly with optional typed replacement and permanent raster burn-in inside browser RAM at [PDFFields White Out PDF](https://www.pdffields.com/white-out-pdf).

## License

MIT
