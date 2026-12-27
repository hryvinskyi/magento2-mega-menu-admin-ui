# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-27

### Changed
- `hryvinskyi/magento2-storefront-preview-admin-ui` gives the editor's origin and measures the draft that is sent for the
  preview, and `hryvinskyi/magento2-storefront-preview` writes the token of a draft into an address. The endpoints
  answer as before.
- The scripts of the pages are built with the stage, the frames, the exchange of messages and the sending of drafts from
  `hryvinskyi/magento2-storefront-preview-admin-ui`. The class names, the attributes and the messages are the same.

### Removed
- `Model\Editor\EditorOrigin`. `EditorOriginInterface` of `hryvinskyi/magento2-storefront-preview-admin-ui` replaces it.

## [1.0.0] - 2026-12-22

### Added
- **Content** > **Elements** > **Mega Menu** with the tabs Overview, Menus, Versions, Suggestions and Clicks.
- The editor: the tree of the menu and the settings of each part, the design of the menu and of a single part, and its
  placement, beside a live preview of the storefront.
- **View as** in the preview: a customer group, a day and a type of page.
- A builder of display rules, and the days on which each customer group sees a part.
- Publishing now or at a set time, campaigns with dates, a comparison of two versions and restoring a version as the draft.
- Checks of the draft before it is published, among them the contrast of colours and a bar that takes a second line.
- **All icons**: a search over every icon of each set the shop offers.
- The Clicks report with a CSV export, and suggestions that a person accepts or dismisses.
- Export and import of menus.
- The section **Mega Menu** under **Stores** > **Settings** > **Configuration** > **Hryvinskyi Extensions**.
- Dictionaries for 26 locales. Most of the rows are machine-translated.
