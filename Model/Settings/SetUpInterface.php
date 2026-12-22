<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

/**
 * Something a read-only row of the settings page is about that a shop may not have set up yet
 */
interface SetUpInterface
{
    /**
     * Whether it is set up
     *
     * @return bool
     */
    public function isSetUp(): bool;
}
