<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Settings;

use Hryvinskyi\MegaMenuAdminUi\Model\Settings\PageCacheLine;
use Magento\PageCache\Model\Config;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The "Page Cache" row: which page cache serves the shop's pages, and what a publish of a menu has to rebuild in it
 */
class PageCacheLineTest extends TestCase
{
    /**
     * @return array<string, array{bool, int, string}>
     */
    public static function pageCaches(): array
    {
        return [
            'Varnish' => [
                true,
                Config::VARNISH,
                'Varnish. A menu is cached as a fragment of its own, so a publish rebuilds that fragment and leaves '
                    . 'the pages alone. A menu with a rule that looks at the page is written into each page instead.',
            ],
            'the built-in page cache' => [
                true,
                Config::BUILT_IN,
                'The built-in page cache. A menu is written into each page, so a publish rebuilds the pages of the '
                    . 'store views that show it. With submenus loaded when first needed, a change inside a submenu '
                    . 'rebuilds one cached request and no page.',
            ],
            'the page cache switched off' => [
                false,
                Config::VARNISH,
                'The page cache is off. Every page is built when it is asked for.',
            ],
            'a page cache of a kind the module does not know' => [
                true,
                3,
                'A page cache the module does not know. A publish cleans the cache tags of the menu, and that page '
                    . 'cache decides what it rebuilds.',
            ],
        ];
    }

    #[DataProvider('pageCaches')]
    public function testTheRowSaysWhichPageCacheIsInUseAndWhatAPublishRebuilds(
        bool $enabled,
        int $application,
        string $expected
    ): void {
        $config = $this->createStub(Config::class);
        $config->method('isEnabled')->willReturn($enabled);
        $config->method('getType')->willReturn($application);

        self::assertSame([$expected], (new PageCacheLine($config))->lines(null, null));
    }
}
