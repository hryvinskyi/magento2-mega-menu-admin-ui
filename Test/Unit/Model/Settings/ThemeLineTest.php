<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Settings;

use Hryvinskyi\MegaMenuAdminUi\Model\Settings\ListWording;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\ThemeLine;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdapterInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdaptersInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The "Theme" row: for each set of store views of the scope shown that share a theme family and a script, which
 * family their theme belongs to and which script opens the menu there
 *
 * Families and scripts are named by code in each row: `classic` and `utility` are families, `classic_script`,
 * `utility_script` and `none` are scripts; a store view left out of a map has no family, or no script.
 */
class ThemeLineTest extends TestCase
{
    use ShopStoreViews;

    private const NO_FAMILY_REGISTERED = 'No storefront module has registered a theme family yet, so no theme is '
        . 'recognised; choose how the menu is opened below.';

    /**
     * @return array<string, array{
     *     array<int, string>, array<int, string>, int|null, int|null, bool, list<string>
     * }>
     */
    public static function shops(): array
    {
        $all = [1 => 'classic', 2 => 'classic', 3 => 'classic', 4 => 'classic'];
        $scripts = [1 => 'classic_script', 2 => 'classic_script', 3 => 'classic_script', 4 => 'classic_script'];

        return [
            'one family for every store view' => [
                $all,
                $scripts,
                null,
                null,
                true,
                ['English, Deutsch, Polski, Trade: a Classic-based theme, opened with the classic script.'],
            ],
            'two families, each with its own script' => [
                [1 => 'utility', 2 => 'utility', 3 => 'utility', 4 => 'classic'],
                [1 => 'utility_script', 2 => 'utility_script', 3 => 'utility_script', 4 => 'classic_script'],
                null,
                null,
                true,
                [
                    'English, Deutsch, Polski: a Utility-based theme, opened with the utility script.',
                    'Trade: a Classic-based theme, opened with the classic script.',
                ],
            ],
            'one family, the script set to None for one store view' => [
                $all,
                [1 => 'classic_script', 2 => 'classic_script', 3 => 'classic_script', 4 => 'none'],
                null,
                null,
                true,
                [
                    'English, Deutsch, Polski: a Classic-based theme, opened with the classic script.',
                    'Trade: a Classic-based theme, opened with styles alone.',
                ],
            ],
            'a store view whose theme no family matches' => [
                [1 => 'classic', 2 => 'classic', 3 => 'classic'],
                [1 => 'classic_script', 2 => 'classic_script', 3 => 'classic_script'],
                null,
                null,
                true,
                [
                    'English, Deutsch, Polski: a Classic-based theme, opened with the classic script.',
                    'Trade: a theme the module does not recognise; choose how the menu is opened below.',
                ],
            ],
            'a theme no family matches, with a script chosen for it' => [
                [1 => 'classic', 2 => 'classic', 3 => 'classic'],
                $scripts,
                null,
                null,
                true,
                [
                    'English, Deutsch, Polski: a Classic-based theme, opened with the classic script.',
                    'Trade: a theme the module does not recognise, opened with the classic script.',
                ],
            ],
            'a family whose script no module registered' => [
                $all,
                [1 => 'classic_script', 2 => 'classic_script', 3 => 'classic_script'],
                null,
                null,
                true,
                [
                    'English, Deutsch, Polski: a Classic-based theme, opened with the classic script.',
                    'Trade: a Classic-based theme, with no script registered to open the menu; choose how it is '
                        . 'opened below.',
                ],
            ],
            'no storefront module registered a family' => [
                [],
                [],
                null,
                null,
                false,
                [self::NO_FAMILY_REGISTERED],
            ],
            'at a website\'s scope only its store views are named' => [
                [1 => 'utility', 2 => 'utility', 3 => 'utility', 4 => 'classic'],
                [1 => 'utility_script', 2 => 'utility_script', 3 => 'utility_script', 4 => 'classic_script'],
                2,
                null,
                true,
                ['Trade: a Classic-based theme, opened with the classic script.'],
            ],
            'at a store view\'s scope only that store view is named' => [
                $all,
                $scripts,
                1,
                2,
                true,
                ['Deutsch: a Classic-based theme, opened with the classic script.'],
            ],
        ];
    }

    /**
     * @param array<int, string> $familyOf Store view id → the code of its theme's family
     * @param array<int, string> $scriptOf Store view id → the code of the script that opens the menu there
     * @param int|null $websiteId The website of the scope shown
     * @param int|null $storeId The store view of the scope shown
     * @param bool $registered Whether any storefront module registered a family
     * @param list<string> $expected
     */
    #[DataProvider('shops')]
    public function testEachSetOfStoreViewsIsToldItsThemesFamilyAndTheScriptThatOpensTheMenu(
        array $familyOf,
        array $scriptOf,
        ?int $websiteId,
        ?int $storeId,
        bool $registered,
        array $expected
    ): void {
        $families = $this->families($familyOf, $registered);
        $line = new ThemeLine(
            $this->scopeStoreViews($families),
            $families,
            $this->adapters($scriptOf),
            new ListWording()
        );

        self::assertSame($expected, $line->lines($websiteId, $storeId));
    }

    /**
     * @param array<int, string> $familyOf
     * @param bool $registered
     * @return ThemeFamiliesInterface
     */
    private function families(array $familyOf, bool $registered): ThemeFamiliesInterface
    {
        $known = [
            'classic' => $this->family('classic', 'Classic-based'),
            'utility' => $this->family('utility', 'Utility-based'),
        ];
        $families = $this->createStub(ThemeFamiliesInterface::class);
        $families->method('all')->willReturn($registered ? array_values($known) : []);
        $families->method('ofStore')->willReturnCallback(
            static fn (int $storeId): ?ThemeFamilyInterface => isset($familyOf[$storeId])
                ? $known[$familyOf[$storeId]]
                : null
        );

        return $families;
    }

    /**
     * @param array<int, string> $scriptOf
     * @return ScriptAdaptersInterface
     */
    private function adapters(array $scriptOf): ScriptAdaptersInterface
    {
        $known = [
            'classic_script' => $this->adapter('classic_script', 'the classic script'),
            'utility_script' => $this->adapter('utility_script', 'the utility script'),
            'none' => $this->adapter('none', 'styles alone'),
        ];
        $adapters = $this->createStub(ScriptAdaptersInterface::class);
        $adapters->method('all')->willReturn(array_values($known));
        $adapters->method('ofStore')->willReturnCallback(
            static fn (int $storeId): ?ScriptAdapterInterface => isset($scriptOf[$storeId])
                ? $known[$scriptOf[$storeId]]
                : null
        );

        return $adapters;
    }

    private function family(string $code, string $label): ThemeFamilyInterface
    {
        $family = $this->createStub(ThemeFamilyInterface::class);
        $family->method('getCode')->willReturn($code);
        $family->method('getLabel')->willReturn($label);

        return $family;
    }

    private function adapter(string $code, string $inSentence): ScriptAdapterInterface
    {
        $adapter = $this->createStub(ScriptAdapterInterface::class);
        $adapter->method('getCode')->willReturn($code);
        $adapter->method('getNameInSentence')->willReturn($inSentence);

        return $adapter;
    }
}
