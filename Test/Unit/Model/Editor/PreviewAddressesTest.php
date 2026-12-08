<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorOrigin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressInterface;
use Magento\Framework\App\Request\Http;
use PHPUnit\Framework\TestCase;

/**
 * The signed addresses the editor frames its preview from: one for each store view the menu is edited for, written
 * for the origin the editor is open on, and none at all in a shop that cannot write one
 */
class PreviewAddressesTest extends TestCase
{
    private const MENU = 7;

    public function testEachStoreViewGetsTheAddressWrittenForTheMenuTheStoreViewAndTheEditorsOrigin(): void
    {
        $writer = $this->createStub(PreviewAddressInterface::class);
        $writer->method('urlOf')->willReturnCallback(
            static fn (int $menuId, int $storeId, string $origin): string
                => "https://shop.test/preview/$menuId/$storeId?o=$origin"
        );

        $previews = (new PreviewAddresses($this->origin(), $writer))->of(self::MENU, [2, 1]);

        self::assertSame(
            [
                ['storeId' => 2, 'address' => 'https://shop.test/preview/7/2?o=https://admin.shop.test'],
                ['storeId' => 1, 'address' => 'https://shop.test/preview/7/1?o=https://admin.shop.test'],
            ],
            $previews
        );
    }

    public function testAShopWithNothingToWriteAnAddressWithHasNoPreview(): void
    {
        self::assertSame([], (new PreviewAddresses($this->origin()))->of(self::MENU, [1, 2]));
    }

    /**
     * @return EditorOrigin
     */
    private function origin(): EditorOrigin
    {
        $request = $this->createStub(Http::class);
        $request->method('isSecure')->willReturn(true);
        $request->method('getHttpHost')->willReturn('admin.shop.test');

        return new EditorOrigin($request);
    }
}
