<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Magento\Framework\Phrase;
use Magento\PageCache\Model\Config;

/**
 * The "Page Cache" row: which page cache serves the shop's pages, as the platform's page-cache settings name it,
 * and what a publish of a menu has to rebuild in it
 *
 * Under Varnish the header menu is a fragment of its own; under the built-in page cache it is written into each page.
 * A caching application another module adds is named as one the module does not know.
 */
class PageCacheLine implements StatusLineInterface
{
    /**
     * @param Config $pageCache
     */
    public function __construct(private readonly Config $pageCache)
    {
    }

    /**
     * @inheritDoc
     */
    public function lines(?int $websiteId, ?int $storeId): array
    {
        if (!$this->pageCache->isEnabled()) {
            return [(string) __('The page cache is off. Every page is built when it is asked for.')];
        }

        /** @var array<int, Phrase> $sentences caching application → what a publish rebuilds there */
        $sentences = [
            Config::BUILT_IN => __(
                'The built-in page cache. A menu is written into each page, so a publish rebuilds the pages of the '
                . 'store views that show it. With submenus loaded when first needed, a change inside a submenu '
                . 'rebuilds one cached request and no page.'
            ),
            Config::VARNISH => __(
                'Varnish. A menu is cached as a fragment of its own, so a publish rebuilds that fragment and leaves '
                . 'the pages alone. A menu with a rule that looks at the page is written into each page instead.'
            ),
        ];

        return [
            (string) ($sentences[$this->pageCache->getType()] ?? __(
                'A page cache the module does not know. A publish cleans the cache tags of the menu, and that page '
                . 'cache decides what it rebuilds.'
            )),
        ];
    }
}
