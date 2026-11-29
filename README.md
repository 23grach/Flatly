# Flatly

A Figma plugin that turns selected frames, components, and instances into a single image layer.

You use it when you want a flat picture of a design without rebuilding it by hand. Flatly takes the selection, makes a PNG, and puts that image back on the layer. You can keep the original layers, set them aside, or remove them.

![Flatly](assets/Flatly.png)

## Features

- Flatten frames, main components, and instances in one step
- Choose whether to keep, copy, or remove the original layers
- Pick an export scale that fits a size limit, including for rotated or mirrored layers
- Leave a failed layer alone and still finish the rest of the selection

## Install

[Open Flatly in the Figma Community](https://www.figma.com/community/plugin/1646194405555154995/flatly)

## How to use

1. In Figma, select one or more frames, main components, or instances.
2. Run Flatly and choose Flatten.
3. Open Settings first if you want to keep, copy, or remove the original layers.

## How it works

Flatly takes a picture of each selected layer and puts that picture back as one image fill. Frames and main components are flattened in place. Instances stay linked by default, and a flattened copy is placed beside them.

## Tech stack

- TypeScript — plugin source, compiled with `tsc`
- Figma Plugin API — runs inside Figma, with no network access

## Development

```bash
npm install
npm run build
npm test
npm run lint
```

`npm run verify` runs lint, tests, and a release check. To try a local build in Figma, open Plugins > Development > Import plugin from manifest... and select this project's `manifest.json`.
