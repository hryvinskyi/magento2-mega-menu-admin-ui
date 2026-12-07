<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Magento\Framework\App\RequestInterface;

/**
 * The scope a configuration page shows, read from its address: the `website` and `store` parameters, each an id,
 * absent at the default scope
 */
class PageScope
{
    /**
     * Get the website the page shows
     *
     * @param RequestInterface $request
     * @return int|null Null at the default scope
     */
    public function websiteId(RequestInterface $request): ?int
    {
        return $this->id($request->getParam('website'));
    }

    /**
     * Get the store view the page shows
     *
     * @param RequestInterface $request
     * @return int|null Null unless a store view is shown
     */
    public function storeId(RequestInterface $request): ?int
    {
        return $this->id($request->getParam('store'));
    }

    /**
     * An id from a parameter of the address, or null when the parameter holds none
     *
     * @param mixed $param
     * @return int|null
     */
    private function id(mixed $param): ?int
    {
        return is_numeric($param) ? (int) $param : null;
    }
}
