<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedBarType;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StorefrontFileAddressInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Storefront\BarTypeInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use PHPUnit\Framework\TestCase;

/**
 * The editor measures a family's bar in the font the storefront draws it with: the font file is addressed as a store
 * view of the family serves it, the first in the shop's order, and a family no store view uses, or one drawn in the
 * fonts of the visitor's system, has no font file to load
 */
class DescribedBarTypeTest extends TestCase
{
    private const FONT_FILE = 'fonts/opensans/semibold/opensans-600.woff2';

    public function testTheFontFileIsAddressedAsTheFirstStoreViewOfTheFamilyServesIt(): void
    {
        $described = $this->described([1 => 'hyva', 2 => 'standard', 3 => 'standard'])
            ->of($this->family('standard', self::FONT_FILE));

        self::assertSame(
            [
                'fontFamily' => "'Open Sans', Arial, sans-serif",
                'fontUrl' => 'https://shop.test/static/2/' . self::FONT_FILE,
                'weight' => 600,
                'size' => 14.0,
                'capsSize' => 12.5,
                'letterSpacing' => 0.0,
                'capsLetterSpacing' => 0.09,
                'gap' => 28.0,
                'toggleWidth' => 24.0,
                'openMark' => "\u{25BE}",
                'openMarkGap' => 6.0,
                'outsideMark' => "\u{2197}",
                'outsideMarkGap' => 4.0,
                'badgeBase' => 18.0,
                'badgeSize' => 10.0,
                'badgeWeight' => 600,
                'badgeLetterSpacing' => 0.06,
                'maxWidth' => 1280.0,
                'sideRoom' => 40.0,
            ],
            $described
        );
    }

    public function testAFamilyNoStoreViewUsesHasNoFontFileToLoad(): void
    {
        $described = $this->described([1 => 'hyva'])->of($this->family('standard', self::FONT_FILE));

        self::assertNull($described['fontUrl']);
    }

    public function testAFamilyDrawnInTheFontsOfTheVisitorsSystemHasNoFontFileToLoad(): void
    {
        $described = $this->described([1 => 'standard'])->of($this->family('standard', ''));

        self::assertNull($described['fontUrl']);
    }

    /**
     * @param array<int, string> $familyOfStore Store view id → the code of its family, in the shop's order
     * @return DescribedBarType
     */
    private function described(array $familyOfStore): DescribedBarType
    {
        $storeViews = $this->createStub(StoreViewListInterface::class);
        $storeViews->method('all')->willReturn(array_map(
            static fn (int $id): array => ['id' => $id, 'name' => 'Store ' . $id, 'home' => 'https://shop.test/'],
            array_keys($familyOfStore)
        ));
        $families = $this->createStub(ThemeFamiliesInterface::class);
        $families->method('ofStore')->willReturnCallback(
            fn (int $storeId): ThemeFamilyInterface => $this->family($familyOfStore[$storeId], self::FONT_FILE)
        );
        $addresses = $this->createStub(StorefrontFileAddressInterface::class);
        $addresses->method('of')->willReturnCallback(
            static fn (int $storeId, string $file): string => 'https://shop.test/static/' . $storeId . '/' . $file
        );

        return new DescribedBarType($storeViews, $families, $addresses);
    }

    /**
     * @param string $code
     * @param string $fontFile
     * @return ThemeFamilyInterface
     */
    private function family(string $code, string $fontFile): ThemeFamilyInterface
    {
        $type = $this->createStub(BarTypeInterface::class);
        $type->method('getFontFamily')->willReturn("'Open Sans', Arial, sans-serif");
        $type->method('getFontFile')->willReturn($fontFile);
        $type->method('getWeight')->willReturn(600);
        $type->method('getSize')->willReturn(14.0);
        $type->method('getCapsSize')->willReturn(12.5);
        $type->method('getLetterSpacing')->willReturn(0.0);
        $type->method('getCapsLetterSpacing')->willReturn(0.09);
        $type->method('getGap')->willReturn(28.0);
        $type->method('getToggleWidth')->willReturn(24.0);
        $type->method('getOpenMark')->willReturn("\u{25BE}");
        $type->method('getOpenMarkGap')->willReturn(6.0);
        $type->method('getOutsideMark')->willReturn("\u{2197}");
        $type->method('getOutsideMarkGap')->willReturn(4.0);
        $type->method('getBadgeBase')->willReturn(18.0);
        $type->method('getBadgeSize')->willReturn(10.0);
        $type->method('getBadgeWeight')->willReturn(600);
        $type->method('getBadgeLetterSpacing')->willReturn(0.06);
        $type->method('getMaxWidth')->willReturn(1280.0);
        $type->method('getSideRoom')->willReturn(40.0);
        $family = $this->createStub(ThemeFamilyInterface::class);
        $family->method('getCode')->willReturn($code);
        $family->method('getBarType')->willReturn($type);

        return $family;
    }
}
