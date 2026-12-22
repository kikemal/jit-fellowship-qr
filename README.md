# JiT Fellowship QR story — Task 2

Text-first, mobile-first prototype. GitHub Pages deployment is configured. No 3D or QR generation yet.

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

Next: add 3D, water effects, performance checks and QR generation in separate tasks.
