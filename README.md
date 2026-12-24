<p align="center">
  <a href="https://github.com/LexCraft-IT">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/LexCraft-IT/.github/main/profile/assets/logo-scuro.svg">
      <img src="https://raw.githubusercontent.com/LexCraft-IT/.github/main/profile/assets/logo-chiaro.svg" alt="LexCraft" width="320">
    </picture>
  </a>
</p>

<h1 align="center">lexcraft-web</h1>

<p align="center">The interface, online and in the app</p>

<p align="center">
  <a href="https://app.lexcraft.it">Open LexCraft</a> ·
  <a href="https://lexcraft.it">lexcraft.it</a> ·
  <a href="app/CLAUDE.md">Guide to the code</a>
</p>

**In italiano.** Qui c’è ciò che vedi di LexCraft: l’interfaccia, la stessa su app.lexcraft.it e nell’app per computer, e il sito lexcraft.it. Se una schermata non funziona o non si capisce, [segnalalo](https://github.com/LexCraft-IT/lexcraft-web/issues/new/choose).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/LexCraft-IT/.github/main/profile/assets/lettura-scuro.webp">
  <img src="https://raw.githubusercontent.com/LexCraft-IT/.github/main/profile/assets/lettura-chiaro.webp" alt="Article 1453 of the Italian Civil Code open in LexCraft, with case law, glosses and notes in the margin">
</picture>

## What is here

| Path | What |
|---|---|
| [`app/`](app) | the React and TypeScript app (Vite): reader, dossiers, Learn, Forum and the practice of the desktop app |
| [`landing/`](landing) | the site of lexcraft.it |
| [`docs/`](docs) | how each surface of the app works, one file per topic |
| `conventions/` | submodule [lexcraft-contracts](https://github.com/LexCraft-IT/lexcraft-contracts), which the tests read |

[lexcraft-core](https://github.com/LexCraft-IT/lexcraft-core) and [lexcraft-app](https://github.com/LexCraft-IT/lexcraft-app) each pin this repository at one of its tags and ship its build.

## Start it

```bash
git clone --recurse-submodules https://github.com/LexCraft-IT/lexcraft-web.git
cd lexcraft-web/app
npm ci
npm run test -- --run && npm run build && npm run lint
```

To see it in a browser the app needs the core’s API and server. Clone [lexcraft-core](https://github.com/LexCraft-IT/lexcraft-core) beside this repository and run its `./start.sh --dev`: it takes `../lexcraft-web/app` by itself (`LEXCRAFT_WEB_DIR` names any other folder).

## Contributing

Errors and ideas are welcome, in Italian or English: [open an issue](https://github.com/LexCraft-IT/lexcraft-web/issues/new/choose) or write in the [Discussions](https://github.com/LexCraft-IT/.github/discussions). Never post client data. Before writing code, read [how to contribute](https://github.com/LexCraft-IT/.github/blob/main/CONTRIBUTING.md); report a vulnerability [in private](https://github.com/LexCraft-IT/.github/blob/main/SECURITY.md).

## Licence

The code in `app/` is [MPL-2.0](LICENSE). The LexCraft name, logo and images (in `app/` and `landing/`) are all rights reserved. The fonts keep their own licences (SIL Open Font License 1.1, whose texts travel with them).
