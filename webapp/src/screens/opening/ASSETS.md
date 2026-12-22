# Files of the opening page

Made for this project unless a source is named. They come from two design studies kept outside this repository (`hem` for the alley, `giai-phau` for the bowl), each with its Blender and packing scripts. All are imported from code, so the build gives them hashed names; none is in the service worker's first download.

| Files | What | Source and licence |
|---|---|---|
| `assets/asm*.webp`, `beef*.webp`, `herbs*.webp`, `stills/{bowl,layers}-*.webp` | The bowl of phở, its beef and its herbs, rendered in Blender | Beef and herbs from ["Scan 2023-05-16T18:17:43.338Z"](https://sketchfab.com/3d-models/scan-2023-05-16t181743338z-669181a7d4554068ba4e43bfee948e1e) by EGFoodScans, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cut and recoloured. **Credit required**: `credits.ts`, shown at the end of the page and in Settings. The rest is ours |
| `assets/{bowl,broth,noodles,set,table}*.webp`, `env.webp` | Bowl, broth, noodles, the bar and its alley, light for the metal | Ours |
| `assets/alley.glb`, `lmA*.avif`, `lmB*.avif`, `signs.webp` | The alley, its baked lamps and signs | Ours: modelled and baked in Blender; the signs are invented names set in Anybody (SIL Open Font License) |
| `assets/{alb,nr,msk}-s.avif` | Twelve tiling surfaces | Ours: written with numpy |
| `stills/*.webp`, `stills/places.json` | The page without 3D, and where the layers are in the pictures | Photographed from this page's own scene |
| `scene/meta.json` | Brightness of the baked lamps | Ours |

`*-s` files are smaller copies for phones. `*_d.webp` hold four grey maps: inner structure, height, gloss and mask.

The stills must match the 3D camera exactly (it takes over from them without a jump). After changing `scene/poses.ts` or a framing in `scene/layers.ts`, photograph them again at the places in `story.ts`: 0, 2, 3.95, 4.98 and 5.9 screens, with less motion, at 403 x 650 and 552 x 650 as a touch device (it has fewer lamps in the haze) and at 1216 x 640 with a mouse.
