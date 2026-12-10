# Anthropic Theme for Zotero

A clean, zero-dependency theme plugin for **Zotero 7 / 8 / 10+** built directly from the **exact official design tokens** of `anthropic.com`:

- **Light mode (Anthropic Ivory)**: Warm paper `#faf9f5` background, `#f5f4ed` sidepane/toolbar, `#e8e6dc` tabbar, `#141413` charcoal text, and `#d97757` Clay accent.
- **Dark mode (Anthropic Slate)**: Deep warm charcoal `#141413` background, `#1f1e1d` sidepane/toolbar, `#30302e` surfaces, `#e8e6dc` body text, and `#d97757` Clay accent.
- **Reader Presets**: Automatically registers **Anthropic Ivory** (`#faf9f5` / `#141413`) and **Anthropic Slate** (`#141413` / `#e8e6dc`) in Zotero's built-in Reader Appearance menu, without touching your other custom themes.
- **Auto-Updates**: Uses GitHub Releases (`updates/update.json`) with SHA-512 checksum verification so Zotero updates automatically whenever a new version is published.

## Official Color Palette

| Role | Light (Ivory) | Dark (Slate) |
| --- | --- | --- |
| Primary Background | `#faf9f5` | `#141413` |
| Sidepane / Toolbar | `#f5f4ed` | `#1f1e1d` |
| Tabbar / Tertiary | `#e8e6dc` | `#30302e` |
| Primary Text | `#141413` | `#e8e6dc` |
| Secondary Text | `#5e5d59` | `#b0aea5` |
| Borders / Dividers | `#c2c0b6` / `#dedcd1` | `#3d3d3a` |
| Accent (Clay) | `#d97757` | `#d97757` |

## Installation

1. Download `zotero-anthropic-theme.xpi` from the [Releases](https://github.com/Zhangkuns/zotero-anthropic-theme/releases) page.
2. In Zotero, open **Tools → Plugins** (or **Add-ons**).
3. Click the gear icon → **Install Plugin From File...** and select `zotero-anthropic-theme.xpi`.
4. (Optional) Open any PDF/HTML in the Zotero Reader, click **Appearance**, and select **Anthropic Ivory** or **Anthropic Slate**.

## Development & Release

```bash
npm run build           # Build dist/zotero-anthropic-theme.xpi
npm test                # Validate manifest, CSS tokens, XPI archive, and update.json
npm run publish:update  # Dry-run: generate dist/update.json with SHA-512 hash
```

Publishing a new version:

1. Bump `version` in `package.json` and commit to `main`.
2. Push to GitHub and either trigger the **Publish plugin update** workflow (`workflow_dispatch`) or push a `v<version>` tag.
3. GitHub Actions builds the `.xpi`, publishes an immutable `v<version>` release, and updates the mutable `updates/update.json` channel for automatic Zotero updates.
