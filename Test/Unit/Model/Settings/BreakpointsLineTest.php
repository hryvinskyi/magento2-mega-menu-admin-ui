<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Settings;

use Hryvinskyi\MegaMenuAdminUi\Model\Settings\BreakpointsLine;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\ListWording;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The "Breakpoints" row: for the themes of the scope's store views that share a family and its widths, those store
 * views, the breakpoints by name and smallest width, and where the menu is a bar, in the family's own words
 *
 * `classic` and `utility` are the two families a row may give a store view, and `classic_own` is a theme of the first
 * with a width of its own; a store view left out has none.
 */
class BreakpointsLineTest extends TestCase
{
    use ShopStoreViews;

    /**
     * @return array<string, array{array<int, string>, int|null, bool, list<string>}>
     */
    public static function shops(): array
    {
        return [
            'one family for every store view' => [
                [1 => 'classic', 2 => 'classic', 3 => 'classic', 4 => 'classic'],
                null,
                true,
                ['English, Deutsch, Polski, Trade: xs 480 · s 640 · m 768 · l 1024; a bar from m.'],
            ],
            'two families' => [
                [1 => 'utility', 2 => 'utility', 3 => 'utility', 4 => 'classic'],
                null,
                true,
                [
                    'English, Deutsch, Polski: sm 640 · lg 1024 · xl 1280; the header is a bar at lg.',
                    'Trade: xs 480 · s 640 · m 768 · l 1024; a bar from m.',
                ],
            ],
            'a store view whose theme no family matches' => [
                [1 => 'classic', 2 => 'classic', 3 => 'classic'],
                null,
                true,
                [
                    'English, Deutsch, Polski: xs 480 · s 640 · m 768 · l 1024; a bar from m.',
                    'Trade: a theme the module does not recognise, so it knows no breakpoints there.',
                ],
            ],
            'no storefront module registered a family' => [
                [],
                null,
                false,
                ['No storefront module has registered a theme family yet, so no breakpoints are known.'],
            ],
            'at a website\'s scope only its store views are named' => [
                [1 => 'utility', 2 => 'utility', 3 => 'utility', 4 => 'classic'],
                1,
                true,
                ['English, Deutsch, Polski: sm 640 · lg 1024 · xl 1280; the header is a bar at lg.'],
            ],
            'one family, a store view\'s theme with a width of its own' => [
                [1 => 'classic', 2 => 'classic_own', 3 => 'classic', 4 => 'classic_own'],
                null,
                true,
                [
                    'English, Polski: xs 480 · s 640 · m 768 · l 1024; a bar from m.',
                    'Deutsch, Trade: xs 480 · s 640 · m 900 · l 1024; a bar from m.',
                ],
            ],
        ];
    }

    /**
     * @param array<int, string> $familyOf Store view id → the code of its theme's family
     * @param int|null $websiteId The website of the scope shown
     * @param bool $registered Whether any storefront module registered a family
     * @param list<string> $expected
     */
    #[DataProvider('shops')]
    public function testEachFamilyListsItsStoreViewsItsBreakpointsAndWhereTheBarStarts(
        array $familyOf,
        ?int $websiteId,
        bool $registered,
        array $expected
    ): void {
        $known = [
            'classic' => $this->family(
                'classic',
                ['xs' => 480, 's' => 640, 'm' => 768, 'l' => 1024],
                '%s: %s; a bar from m.'
            ),
            'classic_own' => $this->family(
                'classic',
                ['xs' => 480, 's' => 640, 'm' => 900, 'l' => 1024],
                '%s: %s; a bar from m.'
            ),
            'utility' => $this->family(
                'utility',
                ['sm' => 640, 'lg' => 1024, 'xl' => 1280],
                '%s: %s; the header is a bar at lg.'
            ),
        ];
        $families = $this->createStub(ThemeFamiliesInterface::class);
        $families->method('all')->willReturn($registered ? array_values($known) : []);
        $families->method('ofStore')->willReturnCallback(
            static fn (int $storeId): ?ThemeFamilyInterface => isset($familyOf[$storeId])
                ? $known[$familyOf[$storeId]]
                : null
        );

        $line = new BreakpointsLine($this->scopeStoreViews($families), $families, new ListWording());

        self::assertSame($expected, $line->lines($websiteId, null));
    }

    /**
     * @param string $code
     * @param array<string, int> $breakpoints
     * @param string $sentence the family's sentence about its breakpoints
     * @return ThemeFamilyInterface
     */
    private function family(string $code, array $breakpoints, string $sentence): ThemeFamilyInterface
    {
        $family = $this->createStub(ThemeFamilyInterface::class);
        $family->method('getCode')->willReturn($code);
        $family->method('getLabel')->willReturn(ucfirst($code));
        $family->method('getBreakpoints')->willReturn($breakpoints);
        $family->method('describeBreakpoints')->willReturnCallback(
            static fn (string $storeViews, string $listed): string => sprintf($sentence, $storeViews, $listed)
        );

        return $family;
    }
}
