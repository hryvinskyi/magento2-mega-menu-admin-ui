# Mega menu admin pages for Magento

The admin half of the mega menu: the **Menus** page, where menus are created, copied, renamed, deleted, exported and imported, and the **Mega Menu** section of the configuration, with its settings and four read-only rows that say what the shop's themes, breakpoints, page cache and cron are doing. The page is built on the admin UI kit (`hryvinskyi/magento2-admin-ui`) and calls only the contracts of `hryvinskyi/magento2-mega-menu-api`. It knows no storefront module.

## What the admin sees

### Menus

**Content** > **Elements** > **Mega Menu** opens the page **Menus**, under the tabs **Menus** and **Settings**. **Settings** opens the section in the configuration.

- **The list.** One row for each menu: its name and identifier, **Live** or **Draft**, `N changes not published` where the draft differs from what is live, where it is placed (**Header** with its store views and their theme, or **Placed by a widget**), its bar (the titles of the bar joined by " · "), and one line saying what is live, what comes next and who changed it last and when. A row's bar is read from the written menu of the first store view the menu serves where a live menu has one there, and from the menu's draft otherwise; opening the list writes no menu and throws no cached page away, and it costs only the bar — none of the categories, products, best sellers or filter values the panels under it would ask the shop for. A list with no menu says **No menu yet** and offers **Start from the catalogue**; a list that is loading is a skeleton; a list that could not be loaded says **The menus could not be loaded**.
- **The side column.** **In the header of each store view** says which menu each store view's header shows, or **The theme’s own menu**. **Coming up** lists what is scheduled, or says **Nothing is scheduled.** **Move a menu between shops** holds **Export all**.
- **New menu** (a drawer). A name, where the menu goes (**The header** with the store views ticked, or **Where I put it**), and what it starts from: the catalogue, a copy of a menu, or nothing. A store view whose header shows another menu says `Shows “‹menu›” now. Publishing this menu takes its place here.` The menu is created as a draft: `“‹name›” was created as a draft. The storefront is unchanged.`
- **A row's menu.** **Duplicate** (the copy is a draft, is named "‹name› (copy)", and is in no store view), **Rename** (the identifier stays as it is, so nothing that refers to it breaks), **Export** and **Delete**. Deleting a live menu first says which store views go back to the theme's own menu, and that its versions and its schedule go with it.
- **Import** (a drawer). Choose a file. The drawer says what the file holds and, for each link to a category or CMS page this shop does not have, offers **Leave the link out** or **Keep as an address**. A file that is not a menu export says `This is not a menu export.` and the button that runs the import is disabled. The menu arrives as "‹name› (imported)", as a draft in no store view.
- **Export** downloads `<identifier>-<host>.json`, and **Export all** downloads `mega-menu-<host>.json`, where `<host>` is the host of the default store view's address.

The page has no editor, no versions page, no placement screen and no publish button in this release. A menu is published and placed with `bin/magento hryvinskyi:mega-menu:publish` and `hryvinskyi:mega-menu:place`; the engine's README describes both.

### Settings

**Stores** > **Settings** > **Configuration** > **Hryvinskyi Extensions** > **Mega Menu** holds five groups: **General**, **Categories and Links**, **Loading**, **Versions** and **Developer**. The engine's README has the table of fields, with their paths, scopes and defaults. Four fields are read-only rows, not settings. Nothing is saved from them and they show no scope label:

| Row | Where | Says |
|---|---|---|
| **Theme** | **General**, every scope | For each family of themes in the scope, which store views belong to it and which script opens the menu there. With no family registered it says so in one sentence. |
| **Breakpoints** | **General**, every scope | The breakpoints of the family by name and width, and where its bar starts. |
| **Page Cache** | **Loading**, default scope | Which page cache is in use (off, built-in, Varnish, or one the module does not know) and what a publish has to rebuild. |
| **Schedule** | **Versions**, default scope | When cron last ran, and what switches next. |

When **Enabled** is **No** in the scope shown, the page opens with `Mega Menu is switched off. Every store view shows its theme’s own menu; the menus, their versions and their schedules are kept.` (with "of this website" at a website's scope). **Hover Opens After** is checked when it is saved: a value that is not a whole number of milliseconds from 0 to 1000 is not saved, and the field says `Enter a whole number of milliseconds from 0 to 1000.`

## Permissions

The permissions are declared by `hryvinskyi/magento2-mega-menu` and checked here. Give a role the ones it needs under **System** > **Permissions** > **User Roles** > **Role Resources**.

| Resource id | Title | Opens |
|---|---|---|
| `Hryvinskyi_MegaMenu::view` | **See the module** (**Content** > **Elements**) | The menu entry and the page **Menus** with its list. |
| `Hryvinskyi_MegaMenu::menus` | **Change menus** | New menu, Duplicate, Rename, Delete, Export, Export all and Import. A role without it sees the list with none of these, and the server refuses a call that creates, renames, copies, deletes, exports or imports. |
| `Hryvinskyi_MegaMenu::publish` | **Publish and schedule** | Nothing in this release: no page here publishes or schedules. |
| `Hryvinskyi_MegaMenu::config` | **Change the settings** (**Stores** > **Settings** > **Configuration**) | The section **Mega Menu**, and the tab **Settings** of the page. |

## Requirements

- Magento Open Source or Adobe Commerce 2.4.x. The family is built and tested on 2.4.9.
- PHP 8.1 to 8.5.
- `hryvinskyi/magento2-mega-menu` and `hryvinskyi/magento2-mega-menu-api`, each `^1.0`, `hryvinskyi/magento2-clock` `^1.0`, `hryvinskyi/magento2-admin-ui` `^1.0`, `hryvinskyi/magento2-admin-setup-wizard` `^1.0` and `hryvinskyi/magento2-base` `^3.1` (the tab **Hryvinskyi Extensions** of the configuration).
- The platform's Backend, Config, Page Cache, Store and User modules.

## Installation

Run from the Magento root. `hryvinskyi/magento2-mega-menu-pack` installs this package with the rest of the mega menu.

```bash
composer require hryvinskyi/magento2-mega-menu-admin-ui
bin/magento module:enable Hryvinskyi_Base Hryvinskyi_AdminUi Hryvinskyi_AdminSetupWizard Hryvinskyi_Clock Hryvinskyi_ExpressionTree Hryvinskyi_CategoryAvailability Hryvinskyi_MegaMenuApi Hryvinskyi_MegaMenu Hryvinskyi_MegaMenuAdminUi
bin/magento setup:upgrade
bin/magento setup:di:compile  # production mode only
bin/magento setup:static-content:deploy -f  # production mode only
bin/magento cache:flush
```

Verify: sign in to the admin as a user whose role holds **See the module**. **Content** > **Elements** lists **Mega Menu**, and the page opens.

## Configuration

The package declares the settings of the engine (`etc/adminhtml/system.xml`, section `hryvinskyi_mega_menu`); their paths, scopes and defaults are in the engine's README. A setting saved here cleans the cached pages of its scope and has the menus written again; a setting saved with `bin/magento config:set` does neither, so flush the page cache after it.

## Endpoints

The page's script calls these admin addresses, which the page's document gives it with the admin's secret key. Each checks the resource shown. A missing permission is the admin's own 403 page, not JSON.

| Route | Method | Resource | Body or query | Answers |
|---|---|---|---|---|
| `hryvinskyi_mega_menu/menus/index` | GET | `::view` | | The page. |
| `hryvinskyi_mega_menu/menus/content` | GET | `::view` | | The page's document: the menus, the store views' headers, what is coming up, the seeds and what the admin may do. |
| `hryvinskyi_mega_menu/menus/create` | POST | `::menus` | `{name, place, stores, seed, copyOf}` | `{document, id}` |
| `hryvinskyi_mega_menu/menus/rename` | POST | `::menus` | `{id, name}` | `{document}` |
| `hryvinskyi_mega_menu/menus/duplicate` | POST | `::menus` | `{id}` | `{document, id}` |
| `hryvinskyi_mega_menu/menus/delete` | POST | `::menus` | `{id}` | `{document, stores}` (the store views that went back to the theme's menu) |
| `hryvinskyi_mega_menu/menus/export` | GET | `::menus` | `?id=<id>` or `?all=1` | The file, as an attachment. |
| `hryvinskyi_mega_menu/menus/importPreview` | POST | `::menus` | `{file}` | `{menus, missing, shop, exported}`; writes nothing. |
| `hryvinskyi_mega_menu/menus/importCommit` | POST | `::menus` | `{file, choices}` | `{document, menus, links}` |

A write fails one way: an engine's refusal is 422 `{refused: "<reason>", identifier}` (`name_missing`, `name_too_long`, `identifier_taken`, `no_store_view`, `unknown_store_view`, `unknown_place`, `unknown_seed`, `unknown_source`), a bad body is 400 `{error: "<member>"}`, an unknown menu is 404 `{error: "unknown_menu"}`, and anything else is 500 `{error: "error"}` and is logged. An import refused as not a menu export is 422 `{refused: "not_export", firstMember}`, and one with a fault in the file is 422 `{refused: "invalid", path}`. The file travels as text inside the JSON body. A body over three times the engine's limit (`MenuImportInterface::MAX_BYTES`, 2 MiB) is refused before it is decoded, and the page refuses a larger file before it reads it. The actor recorded on a change is the signed-in admin's user name, never a value from the request.

## Registrations

| Where | What |
|---|---|
| Admin route | frontName `hryvinskyi_mega_menu`: `menus/index`, `content`, `create`, `rename`, `duplicate`, `delete`, `export`, `importPreview`, `importCommit`. |
| Admin menu | `Hryvinskyi_MegaMenuAdminUi::mega_menu` under **Content** > **Elements**, resource `Hryvinskyi_MegaMenu::view`. |
| Layout | `hryvinskyi_mega_menu_menus_index` and the shared handle `hryvinskyi_mega_menu_page`; the container `page.messages` of `adminhtml_system_config_edit` holds the switched-off reminder. |
| Configuration | `system.xml` section `hryvinskyi_mega_menu` in the tab `hryvinskyi` (**Hryvinskyi Extensions**), with the virtual types `HryvinskyiMegaMenuThemeStatusField`, `HryvinskyiMegaMenuBreakpointsStatusField`, `HryvinskyiMegaMenuPageCacheStatusField` and `HryvinskyiMegaMenuScheduleStatusField` as the frontend models of the four read-only rows. |
| Pool `Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer` | Argument `refusals`: the four answers (`menu`, `unknownMenu`, `notExport`, `invalidExport`) that turn a refusal into a status and a body. |

All wiring is in `etc/adminhtml/di.xml`: an area's array argument replaces the global one, so the module keeps its wiring in that one file. The package registers no table, cron job, command, event or storefront file. The island's script is `view/adminhtml/web/js/admin-pages/menus.js`, built from `frontend/admin-pages`. The page loads the stylesheet `view/adminhtml/web/css/admin-pages.css` and the configuration section loads `view/adminhtml/web/css/settings.css`; `bin/magento setup:static-content:deploy` publishes the script and both stylesheets.

## Limits

- **No placement screen and no editor.** A menu is moved to other store views with `hryvinskyi:mega-menu:place`, and a menu richer than the catalogue arrives by import.
- **A live menu's unpublished draft is not exported**, and a banner's picture is named by its path and does not travel in the file.
- **The admin kit's icon set has no glyph for the menu, for the "Coming up" panel or for a header menu's row**, so the kit draws its fallback glyph in those places. Its warning badge also draws a dot before `N changes not published`.

## Versioning

The package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html). What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

## Tests

Run from the Magento root.

- Unit: `vendor/bin/phpunit -c app/code/Hryvinskyi/MegaMenuAdminUi/phpunit.xml.dist`.
- Page script (Node 22.15 or later): in `app/code/Hryvinskyi/MegaMenuAdminUi/frontend/admin-pages`, `npm ci`, then `npm test` and `npm run check` (the type check), and `npm run build` then `npm run verify-build` after a change to a source.
- Integration: the platform's harness in `dev/tests/integration`, one run at a time against its own database. `cd dev/tests/integration && php -d memory_limit=4G ../../../vendor/bin/phpunit -c phpunit.xml ../../../app/code/Hryvinskyi/MegaMenuAdminUi/Test/Integration`.
- Static analysis: `vendor/bin/phpstan analyse -c app/code/Hryvinskyi/MegaMenuAdminUi/phpstan.neon.dist` and `vendor/bin/phpcs --standard=app/code/Hryvinskyi/MegaMenuAdminUi/phpcs.xml.dist app/code/Hryvinskyi/MegaMenuAdminUi`. The package's `phpstan.neon.dist` already sets level 10, which needs PHPStan 2.x: PHPStan 1.x has no level 10 and stops with `Level config file … config.level10.neon was not found`.

## Translations

The wording ships in `en_US` and 25 more locales: the official languages of the European Union, Norwegian Bokmål and Ukrainian. The translations are machine-made and no native speaker has read them. Override a phrase in a theme or a language pack.
