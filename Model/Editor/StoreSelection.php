<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Magento\Framework\App\RequestInterface;

/** The optional store view in a menu link, restricted to the views offered by that menu. */
class StoreSelection
{
    /**
     * @param RequestInterface $request
     */
    public function __construct(private readonly RequestInterface $request)
    {
    }

    /**
     * Read an explicit selection only when the menu serves that view.
     *
     * @param list<int> $storeIds
     * @return int|null
     */
    public function among(array $storeIds): ?int
    {
        $raw = $this->request->getParam('store');
        if (!is_int($raw) && !is_string($raw)) {
            return null;
        }

        $id = (int)$raw;

        return $id > 0 && (string)$id === (string)$raw && in_array($id, $storeIds, true) ? $id : null;
    }
}
