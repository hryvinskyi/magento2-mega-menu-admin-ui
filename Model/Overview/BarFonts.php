<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedBarType;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;

/**
 * The fonts the bars of some store views are drawn in, for a browser to load before it measures them
 *
 * @phpstan-type FontShape array{fontFamily: string, fontUrl: string|null, weight: int}
 */
class BarFonts
{
    /**
     * @param ThemeFamiliesInterface $families
     * @param DescribedBarType $types
     */
    public function __construct(
        private readonly ThemeFamiliesInterface $families,
        private readonly DescribedBarType $types
    ) {
    }

    /**
     * List the fonts, each theme family's once
     *
     * @param list<int> $storeIds
     * @return list<FontShape>
     */
    public function of(array $storeIds): array
    {
        $fonts = [];
        foreach ($storeIds as $storeId) {
            $family = $this->families->ofStore($storeId);
            if ($family !== null && !isset($fonts[$family->getCode()])) {
                $type = $this->types->of($family);
                $fonts[$family->getCode()] = [
                    'fontFamily' => $type['fontFamily'], 'fontUrl' => $type['fontUrl'], 'weight' => $type['weight'],
                ];
            }
        }

        return array_values($fonts);
    }
}
