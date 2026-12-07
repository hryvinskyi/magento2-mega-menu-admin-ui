<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

/**
 * The sentences of one read-only row of the module's settings page: what the module found in this shop, for the
 * scope the page shows
 *
 * A row is a field of the settings page whose block prints these sentences and stores nothing; each row's block is
 * given its own line in the module's adminhtml `di.xml`.
 */
interface StatusLineInterface
{
    /**
     * Get the row's sentences, translated, in the order they are read
     *
     * @param int|null $websiteId The website of the scope shown; null at the default scope
     * @param int|null $storeId The store view of the scope shown; null unless a store view is shown
     * @return list<string>
     */
    public function lines(?int $websiteId, ?int $storeId): array;
}
