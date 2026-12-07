# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-04

### Added
- The page **Menus** under **Content** > **Elements** > **Mega Menu**: the list of menus with their state, place,
  bar and schedule line, the store views' headers, what is coming up, and the drawers **New menu** and **Import**,
  with duplicate, rename, delete and export for each menu and **Export all**.
- The section **Mega Menu** under **Stores** > **Settings** > **Configuration** > **Hryvinskyi Extensions**, with the
  groups General, Categories and Links, Loading, Versions and Developer, a check of **Hover Opens After**, and four
  read-only rows (**Theme**, **Breakpoints**, **Page Cache**, **Schedule**).
- A reminder on the configuration page while the module is switched off in the scope shown.
- Endpoints for the page under the route `hryvinskyi_mega_menu`: `menus/index`, `content`, `create`, `rename`,
  `duplicate`, `delete`, `export`, `importPreview` and `importCommit`, each kept to `Hryvinskyi_MegaMenu::view` or
  `Hryvinskyi_MegaMenu::menus`; the section to `Hryvinskyi_MegaMenu::config`.
