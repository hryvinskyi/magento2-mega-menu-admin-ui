<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;

/**
 * A family's bar type as the editor measures a bar with it, the font it loads included
 *
 * The font file is addressed as the first store view of the family, in the shop's order, serves it. A family no store
 * view uses has no store view to address it in, and a family drawn in the fonts of the visitor's own system has no
 * file: either way the editor loads no font, and measures in the font family as the browser has it.
 *
 * @phpstan-type BarTypeShape array{
 *     fontFamily: string,
 *     fontUrl: string|null,
 *     weight: int,
 *     size: float,
 *     capsSize: float,
 *     letterSpacing: float,
 *     capsLetterSpacing: float,
 *     gap: float,
 *     toggleWidth: float,
 *     openMark: string,
 *     openMarkGap: float,
 *     outsideMark: string,
 *     outsideMarkGap: float,
 *     badgeBase: float,
 *     badgeSize: float,
 *     badgeWeight: int,
 *     badgeLetterSpacing: float,
 *     maxWidth: float,
 *     sideRoom: float
 * }
 */
class DescribedBarType
{
    /**
     * @param StoreViewListInterface $storeViews
     * @param ThemeFamiliesInterface $families
     * @param StorefrontFileAddressInterface $files
     */
    public function __construct(
        private readonly StoreViewListInterface $storeViews,
        private readonly ThemeFamiliesInterface $families,
        private readonly StorefrontFileAddressInterface $files
    ) {
    }

    /**
     * The bar type of a family, with the address of its font file
     *
     * @param ThemeFamilyInterface $family
     * @return BarTypeShape
     */
    public function of(ThemeFamilyInterface $family): array
    {
        $type = $family->getBarType();

        return [
            'fontFamily' => $type->getFontFamily(),
            'fontUrl' => $this->fontUrl($family, $type->getFontFile()),
            'weight' => $type->getWeight(),
            'size' => $type->getSize(),
            'capsSize' => $type->getCapsSize(),
            'letterSpacing' => $type->getLetterSpacing(),
            'capsLetterSpacing' => $type->getCapsLetterSpacing(),
            'gap' => $type->getGap(),
            'toggleWidth' => $type->getToggleWidth(),
            'openMark' => $type->getOpenMark(),
            'openMarkGap' => $type->getOpenMarkGap(),
            'outsideMark' => $type->getOutsideMark(),
            'outsideMarkGap' => $type->getOutsideMarkGap(),
            'badgeBase' => $type->getBadgeBase(),
            'badgeSize' => $type->getBadgeSize(),
            'badgeWeight' => $type->getBadgeWeight(),
            'badgeLetterSpacing' => $type->getBadgeLetterSpacing(),
            'maxWidth' => $type->getMaxWidth(),
            'sideRoom' => $type->getSideRoom(),
        ];
    }

    /**
     * The address of the family's font file in the first store view of the family
     *
     * @param ThemeFamilyInterface $family
     * @param string $fontFile
     * @return string|null Null when the family has no font file, or no store view uses the family
     */
    private function fontUrl(ThemeFamilyInterface $family, string $fontFile): ?string
    {
        if ($fontFile === '') {
            return null;
        }
        foreach ($this->storeViews->all() as $storeView) {
            if ($this->families->ofStore($storeView['id'])?->getCode() === $family->getCode()) {
                return $this->files->of($storeView['id'], $fontFile);
            }
        }

        return null;
    }
}
