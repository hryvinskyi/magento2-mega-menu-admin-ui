<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Admin;

/**
 * The access rules the mega menu's admin pages check, as the engine declares them in its acl.xml
 *
 * Seeing the module opens its pages; changing menus, publishing them and the settings section are rules of their
 * own, so a role may see the menus without changing them, change menus without publishing them, and publish
 * without changing the settings.
 */
class AdminResources
{
    /** Seeing the module: Content › Elements › Mega Menu and every page under it */
    public const VIEW = 'Hryvinskyi_MegaMenu::view';

    /** Changing menus: creating, renaming, copying and deleting them, and moving them between shops */
    public const MENUS = 'Hryvinskyi_MegaMenu::menus';

    /** Making a menu's draft live, scheduling when a version takes effect and putting an earlier one back */
    public const PUBLISH = 'Hryvinskyi_MegaMenu::publish';

    /** Reviewing proposed changes and applying them to drafts */
    public const SUGGESTIONS = 'Hryvinskyi_MegaMenu::suggestions';

    /** The module's section under Stores › Configuration */
    public const CONFIG = 'Hryvinskyi_MegaMenu::config';
}
