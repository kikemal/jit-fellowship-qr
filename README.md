# JiT Fellowship QR story — Task 5

Text-first, mobile-first story with a 3D world and a living-water transformation behind it. No QR generation yet.

## 3D world

The world lives in `src/world/` and uses Three.js with simple shapes only. It loads after the text, and the gradient background stays if WebGL is unavailable.

- `shots.js`: camera and character positions for each scene. Edit this to change framing. Keep one entry per scene in `src/content.js`, in the same order.
- `landscape.js`, `well.js`, `figures.js`: the shapes.
- `mood.js`: when the burden, light, water and evening happen. Edit this to change timing.
- `burden.js`, `water.js`: the yoke, stream, fountain, spray and spreading color.
- `index.js`: lights, movement, and when to draw. `MOOD_SECONDS` sets the overall pace.

## Slow phones and missing 3D

- The text appears first. The 3D world then loads in its own file and fades in.
- Phones with 4 or fewer processor cores, or 4 GB of memory or less, get lighter shapes, shadows and particles. If drawing is still slow, the `QUALITY` steps in `src/world/index.js` lower the sharpness.
- If WebGL is missing or fails, the gradient background carries the story from ochre to teal. All text and buttons keep working.
- To test this, run `npm run dev` and add `?fallback=webgl` (no 3D) or `?fallback=lost` (3D stops after 3 seconds and returns after 8) to the address. These only work in development.

## Fonts

`src/fonts/` holds Noto Serif Ethiopic 400, taken from `@fontsource/noto-serif-ethiopic` 5.3.1 and reduced with `subset-font`. It keeps the full main Ethiopic block (U+1200 to U+137F), so any Amharic text can be edited safely, plus basic Latin. The font license is in the same folder.

## Local development

Install Node.js 20.19+ or 22.12+, then run `npm install` and `npm run dev`. Open the local URL printed in the terminal. Run `npm run build` to build into `dist` and `npm run preview` to preview. The Vite base is `/jit-fellowship-qr/` for GitHub Pages; use the URL printed by Vite.

Edit `src/content.js` to change story text and labels. The opening title is a suggested placeholder. The story text follows the supplied scene divisions. Review it with the fellowship before publishing. Navigation supports buttons, arrow keys and horizontal swipes. Text scrolls naturally. The end card offers replay and sharing.

## Deploy to GitHub Pages

Expected repository: [https://github.com/kikemal/jit-fellowship-qr](https://github.com/kikemal/jit-fellowship-qr)

Expected site URL: [https://kikemal.github.io/jit-fellowship-qr/](https://kikemal.github.io/jit-fellowship-qr/)

1. Create the GitHub repository `kikemal/jit-fellowship-qr` if it does not already exist.
2. Push this project to the `main` branch.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **GitHub Actions**.
5. After a push to `main`, the workflow in `.github/workflows/deploy.yml` installs dependencies with `npm ci`, runs `npm run build`, uploads the `dist` folder, and deploys with the official GitHub Pages actions.
6. When the workflow finishes, open `https://kikemal.github.io/jit-fellowship-qr/`.

The workflow needs these token permissions, which are already declared in `deploy.yml`:

- `contents: read`
- `pages: write`
- `id-token: write`

Do not push or deploy until you have reviewed the files and approved the Git commands.

Next: QR code generation, in a separate task.
