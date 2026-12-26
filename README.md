<div align="center">
  <img src="app/favicon.svg" width="72" height="72" alt="">
  <h1>DestructWar File Analyzer</h1>
  <p>SHA-256 and SHA-512 checksums, signature based type detection, metadata and duplicate finding, entirely on your device.</p>
  <p><a href="https://destructwar.github.io/destructwar-file-analyzer/"><strong>Open the tool</strong></a> &nbsp;|&nbsp; <a href="#use">How to use it</a> &nbsp;|&nbsp; <a href="CHANGELOG.md">Changelog</a></p>
</div>

![A program that pretends to be a PDF is flagged](docs/screenshots/files.png)

## What it does

| | |
|---|---|
| **Checksums** | SHA-256 and SHA-512 in one pass, with a field to verify an expected value |
| **Real file type** | Detected from the content, not from the name. A program called `invoice.pdf` stands out |
| **Metadata** | Size, dates and format details such as image dimensions, program architecture, encoding and entropy |
| **Duplicates** | Files with equal size and equal SHA-256 are grouped, with the space they waste |
| **Folders** | Drop whole folders and filter by name, type or hash |
| **Reports** | CSV, JSON and a standard `SHA256SUMS` file |

## Install

Nothing to install. [Open the tool](https://destructwar.github.io/destructwar-file-analyzer/) in a current browser. The automated tests run in Chromium based browsers such as Chrome and Edge. Firefox and Safari are not part of them.

To run your own copy you need [Node.js](https://nodejs.org) 22 or newer:

```sh
git clone https://github.com/DestructWar/destructwar-file-analyzer.git
cd destructwar-file-analyzer
npm start
```

Then open the address shown in the terminal. The `app` folder is a complete static site and can be hosted anywhere.

## Use

1. Drop files or folders on the page, or press **Add files**.
2. Select a file to see its checksums, type and metadata.
3. Paste a published checksum into **Verify** to compare it.
4. Use **Duplicates** or **Type mismatch** to narrow the list, then **Export**.

![Groups of identical files](docs/screenshots/duplicates.png)

## Limits

- Selections over 2 GB are hashed on request, starting with files that share a size.
- A detected type or a present signature is not a virus check.
- A web page cannot see file owners or permissions.

## Privacy

Everything runs in your browser. The page makes no request outside its own origin, which a Content Security Policy enforces. It has no account, cookie, analytics or storage. Details are in [SECURITY.md](SECURITY.md).

## Development

```sh
npm install        # type checker for development only
npm test           # unit tests and browser tests, need Chrome or Edge
npm run typecheck
npm run screenshots
```

Plain ES modules without a build step. `app/lib` holds the logic, `app/ds` the shared DestructWar design system, and `test` the tests.

## License

[MIT](LICENSE). The bundled Onest and JetBrains Mono fonts are under the [SIL Open Font License](app/ds/fonts).
