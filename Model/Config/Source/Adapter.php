<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Config\Source;

use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdaptersInterface;
use Magento\Framework\Data\OptionSourceInterface;
use Magento\Framework\Phrase;

/**
 * The scripts that can open and close a menu: "what the theme uses", then every adapter a module has registered, so
 * an adapter another module adds appears without a change here
 */
class Adapter implements OptionSourceInterface
{
    /**
     * @param ScriptAdaptersInterface $adapters
     */
    public function __construct(private readonly ScriptAdaptersInterface $adapters)
    {
    }

    /**
     * @inheritDoc
     *
     * @return list<array{value: string, label: Phrase|string}>
     */
    public function toOptionArray(): array
    {
        $options = [
            [
                'value' => ScriptAdaptersInterface::WHAT_THE_THEME_USES,
                'label' => __('What the theme uses (detected)'),
            ],
        ];
        foreach ($this->adapters->all() as $adapter) {
            $options[] = ['value' => $adapter->getCode(), 'label' => $adapter->getLabel()];
        }

        return $options;
    }
}
