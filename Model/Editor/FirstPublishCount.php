<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StarterCatalogue;

/**
 * How many top-level categories a first publish of a menu that starts with the shop's catalogue makes live
 *
 * A menu that is live already shows its changes instead, so the catalogue is not read for it.
 */
class FirstPublishCount
{
    /**
     * @param StarterCatalogue $catalogue
     */
    public function __construct(private readonly StarterCatalogue $catalogue)
    {
    }

    /**
     * Count the top-level categories one store view's visitors would see
     *
     * @param int $storeId
     * @param bool $isLive Whether the menu has been published
     * @return int|null Null for a menu that is live, and when the catalogue cannot say which categories show
     */
    public function of(int $storeId, bool $isLive): ?int
    {
        return $isLive ? null : $this->catalogue->counts([$storeId])[0]['count'] ?? null;
    }
}
