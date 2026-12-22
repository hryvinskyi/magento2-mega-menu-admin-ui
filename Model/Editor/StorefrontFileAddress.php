<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Magento\Framework\App\Area;
use Magento\Framework\View\Asset\Repository;
use Magento\Store\Model\App\Emulation;

/**
 * Addresses a theme file as the store view's storefront serves it, from an Admin request
 *
 * An Admin request draws with the Admin theme, so the file is addressed while the store view's storefront design is
 * emulated: its theme, its locale and its static address. The Admin's own design is back in place before the
 * address is answered, whether it could be made or not.
 */
class StorefrontFileAddress implements StorefrontFileAddressInterface
{
    /**
     * @param Emulation $emulation
     * @param Repository $assets
     */
    public function __construct(
        private readonly Emulation $emulation,
        private readonly Repository $assets
    ) {
    }

    /**
     * @inheritDoc
     */
    public function of(int $storeId, string $file): string
    {
        $this->emulation->startEnvironmentEmulation($storeId, Area::AREA_FRONTEND, true);
        try {
            return $this->assets->getUrl($file);
        } finally {
            $this->emulation->stopEnvironmentEmulation();
        }
    }
}
