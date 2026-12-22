<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;

/**
 * Every theme family the shop has, as the editor draws a menu for it: its breakpoints in ascending order, with the
 * widths it was registered with, the screens a part may be left off, the one its bar starts at, the colours of its
 * storefront, and the font and measures its bar is drawn with. A store view's theme may give the breakpoints widths
 * of its own, which EditorStores carries.
 *
 * The screens are the names a part's "not shown on" is stored under in the family's breakpoint set: the phone screen
 * below the bar first, then every breakpoint from the narrowest.
 *
 * @phpstan-import-type BarTypeShape from DescribedBarType
 * @phpstan-type FamilyShape array{
 *     code: string,
 *     label: string,
 *     breakpoints: list<array{name: string, width: int}>,
 *     screens: non-empty-list<string>,
 *     barFrom: string,
 *     colours: array{ink: string, bar: string, panel: string, soft: string, accent: string},
 *     barType: BarTypeShape
 * }
 */
class DescribedFamilies
{
    /**
     * @param ThemeFamiliesInterface $families
     * @param DescribedBarType $barType Describes each family's bar type
     */
    public function __construct(
        private readonly ThemeFamiliesInterface $families,
        private readonly DescribedBarType $barType
    ) {
    }

    /**
     * Every theme family, in the order the shop registers them
     *
     * @return list<FamilyShape>
     */
    public function all(): array
    {
        return array_map(
            function (ThemeFamilyInterface $family): array {
                $breakpoints = [];
                $screens = [ThemeFamilyInterface::PHONE_SCREEN];
                foreach ($family->getBreakpoints() as $name => $width) {
                    $breakpoints[] = ['name' => (string)$name, 'width' => $width];
                    $screens[] = (string)$name;
                }

                return [
                    'code' => $family->getCode(),
                    'label' => $family->getLabel(),
                    'breakpoints' => $breakpoints,
                    'screens' => $screens,
                    'barFrom' => $family->getBarFrom(),
                    'colours' => $family->getColours(),
                    'barType' => $this->barType->of($family),
                ];
            },
            $this->families->all()
        );
    }
}
