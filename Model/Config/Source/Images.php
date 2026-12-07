<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Config\Source;

use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Magento\Framework\Data\OptionSourceInterface;
use Magento\Framework\Phrase;

/**
 * When the pictures of a panel are loaded
 */
class Images implements OptionSourceInterface
{
    /**
     * @inheritDoc
     *
     * @return list<array{value: string, label: Phrase}>
     */
    public function toOptionArray(): array
    {
        return [
            ['value' => MenuDesignInterface::PICTURES_OPEN, 'label' => __('Load when the panel first opens')],
            ['value' => MenuDesignInterface::PICTURES_PAGE, 'label' => __('Load with the page')],
        ];
    }
}
