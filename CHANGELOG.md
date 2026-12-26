# Changelog

This project follows [Semantic Versioning](https://semver.org).

## 1.0.0

First release.

- Checksums: SHA-256 and SHA-512 in one pass, with a field to verify an expected value.
- Real file type: detected from the content, not from the name. A program called `invoice.pdf` stands out.
- Metadata: size, dates and format details such as image dimensions, program architecture, encoding and entropy.
- Duplicates: files with equal size and equal SHA-256 are grouped, with the space they waste.
- Folders: drop whole folders and filter by name, type or hash.
- Reports: CSV, JSON and a standard `SHA256SUMS` file.
