# Visual deltas

The two reports record changed pixels, maximum channel delta, and pixels with
channel delta above 2 for the book comparison images. Each row names its image.

- [`1280.json`](1280.json): light theme at 1280 px, for whole maps and steps.
- [`390.json`](390.json): dark theme at 390 px, for whole maps and steps.

The reports preserve the rows from the original `visual-deltas.json`, split by
viewport width. To check the split against a saved copy of that file, combine
both arrays and sort the rows by the image names in the saved copy.
