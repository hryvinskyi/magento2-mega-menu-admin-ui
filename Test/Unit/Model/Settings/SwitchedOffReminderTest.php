<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\SwitchedOffReminder;
use Magento\Framework\App\Config\ScopeConfigInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The reminder at the top of the module's settings page: said when "Enabled" is No in the scope shown, worded for
 * the whole shop at the default scope and for one website at a website's or a store view's scope, and never said on
 * another section's page
 *
 * The shop has the main website (1) with its store view 1, and the trade website (2) with its store view 4.
 */
class SwitchedOffReminderTest extends TestCase
{
    private const SECTION = 'hryvinskyi_mega_menu';
    private const EVERY_STORE_VIEW = 'Mega Menu is switched off. Every store view shows its theme’s own menu; the '
        . 'menus, their versions and their schedules are kept.';
    private const EVERY_STORE_VIEW_OF_THE_WEBSITE = 'Mega Menu is switched off. Every store view of this website '
        . 'shows its theme’s own menu; the menus, their versions and their schedules are kept.';

    /**
     * @return array<string, array{string, array<string, string>, int|null, int|null, string|null}>
     */
    public static function scopes(): array
    {
        $tradeOff = ['default/' => '1', 'websites/1' => '1', 'websites/2' => '0', 'stores/1' => '1', 'stores/4' => '0'];

        return [
            'switched off for the whole shop, at the default scope' => [
                self::SECTION,
                ['default/' => '0', 'websites/1' => '0', 'websites/2' => '0', 'stores/1' => '0', 'stores/4' => '0'],
                null,
                null,
                self::EVERY_STORE_VIEW,
            ],
            'off by default with a website override' => [
                self::SECTION,
                ['default/' => '0', 'stores/1' => '0', 'stores/4' => '1'],
                null,
                null,
                'Mega Menu is switched off by default. Websites that enable it still show their menus.',
            ],
            'switched on at the default scope, off for one website' => [self::SECTION, $tradeOff, null, null, null],
            'switched off at the website shown' => [
                self::SECTION,
                $tradeOff,
                2,
                null,
                self::EVERY_STORE_VIEW_OF_THE_WEBSITE,
            ],
            'switched on at the website shown, off at another' => [self::SECTION, $tradeOff, 1, null, null],
            'switched off for the website of the store view shown' => [
                self::SECTION,
                $tradeOff,
                2,
                4,
                self::EVERY_STORE_VIEW_OF_THE_WEBSITE,
            ],
            'another section\'s page' => [
                'general',
                ['default/' => '0', 'websites/1' => '0', 'websites/2' => '0', 'stores/1' => '0', 'stores/4' => '0'],
                null,
                null,
                null,
            ],
        ];
    }

    /**
     * @param string $section The section of the page shown
     * @param array<string, string> $enabled "scope type/scope id" → the value of "Enabled" there
     * @param int|null $websiteId
     * @param int|null $storeId
     * @param string|null $expected
     */
    #[DataProvider('scopes')]
    public function testTheReminderIsSaidWhenTheModuleIsSwitchedOffInTheScopeShown(
        string $section,
        array $enabled,
        ?int $websiteId,
        ?int $storeId,
        ?string $expected
    ): void {
        $config = $this->createStub(ScopeConfigInterface::class);
        $value = static function (string $path, string $type, mixed $code) use ($enabled): ?string {
            $types = ['default' => 'default', 'website' => 'websites', 'websites' => 'websites',
                'store' => 'stores', 'stores' => 'stores'];
            $key = ($types[$type] ?? $type) . '/' . (is_scalar($code) ? (string) $code : '');

            return $path === 'hryvinskyi_mega_menu/general/enabled' ? $enabled[$key] ?? null : null;
        };
        $config->method('getValue')->willReturnCallback(
            static fn (string $path, string $type = 'default', mixed $code = null): ?string => $value(
                $path,
                $type,
                $code
            )
        );
        $config->method('isSetFlag')->willReturnCallback(
            static fn (string $path, string $type = 'default', mixed $code = null): bool => (bool) $value(
                $path,
                $type,
                $code
            )
        );

        $stores = $this->createStub(StoreViewListInterface::class);
        $stores->method('all')->willReturn([
            ['id' => 1, 'name' => 'Main', 'home' => ''],
            ['id' => 4, 'name' => 'Trade', 'home' => ''],
        ]);
        $reminder = new SwitchedOffReminder($config, $stores);
        self::assertSame($expected, $reminder->sentence($section, $websiteId, $storeId));
    }
}
