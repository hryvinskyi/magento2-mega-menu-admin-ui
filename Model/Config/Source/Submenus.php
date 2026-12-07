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
 * When the submenus of a bar reach the page
 */
class Submenus implements OptionSourceInterface
{
    /**
     * @inheritDoc
     *
     * @return list<array{value: string, label: Phrase}>
     */
    public function toOptionArray(): array
    {
        return [
            ['value' => MenuDesignInterface::SUBMENUS_PAGE, 'label' => __('With the page')],
            ['value' => MenuDesignInterface::SUBMENUS_NEEDED, 'label' => __('When first needed')],
        ];
    }
}
