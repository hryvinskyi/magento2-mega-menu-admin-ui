<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Magento\Framework\App\Area;
use Magento\Store\Model\App\Emulation;

/**
 * Words a store view adds to a menu by itself, as its visitors read them
 *
 * The editor runs in the language of the person who edits, and the storefront in the language and the theme of the
 * store view, so the words are read as that storefront reads them.
 */
class StorefrontWords
{
    /**
     * @param Emulation $emulation
     */
    public function __construct(private readonly Emulation $emulation)
    {
    }

    /**
     * Get the text of the link that ends a group with the whole category
     *
     * @param int $storeId
     * @return string `%1` stands for the name of the category
     */
    public function categoryLink(int $storeId): string
    {
        $this->emulation->startEnvironmentEmulation($storeId, Area::AREA_FRONTEND, true);
        try {
            return (string)__('All %1');
        } finally {
            $this->emulation->stopEnvironmentEmulation();
        }
    }
}
