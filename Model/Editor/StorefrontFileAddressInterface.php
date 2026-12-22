<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

/**
 * The address a store view's storefront serves a file of its theme at, asked from an Admin page
 */
interface StorefrontFileAddressInterface
{
    /**
     * Get the address of a theme file as the store view's storefront serves it
     *
     * @param int $storeId
     * @param string $file A path in the theme's static files, such as `fonts/name/name-600.woff2`
     * @return string
     */
    public function of(int $storeId, string $file): string;
}
