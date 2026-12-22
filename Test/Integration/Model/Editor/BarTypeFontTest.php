<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Editor;

use Hryvinskyi\MegaMenu\Test\Integration\Fixture\Objects;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedFamilies;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Magento\Framework\View\DesignInterface;
use Magento\TestFramework\Fixture\AppArea;
use PHPUnit\Framework\TestCase;

/**
 * The editor, an Admin page, loads the font a family's bar is drawn with from the storefront: the address is the one
 * the storefront's own theme serves the file at, never the Admin theme's
 */
#[AppArea('adminhtml')]
class BarTypeFontTest extends TestCase
{
    private const STORE_VIEW = 1;

    public function testTheFontOfTheStoreViewsFamilyIsAddressedInItsStorefrontTheme(): void
    {
        $code = Objects::get(ThemeFamiliesInterface::class)->ofStore(self::STORE_VIEW)?->getCode();
        $fontUrl = '';
        foreach (Objects::get(DescribedFamilies::class)->all() as $family) {
            if ($family['code'] === $code) {
                $fontUrl = (string)$family['barType']['fontUrl'];
            }
        }

        self::assertMatchesRegularExpression(
            '#/static/(version\d+/)?frontend/[^/]+/[^/]+/[a-z]{2}_[A-Z]{2}/fonts/opensans/semibold/opensans-600\.woff2$#',
            $fontUrl
        );
        self::assertSame('adminhtml', Objects::get(DesignInterface::class)->getArea());
    }
}
