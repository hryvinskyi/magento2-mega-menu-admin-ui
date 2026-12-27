<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuApi\Api\Data\Preview\PreviewVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressProviderInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Hryvinskyi\StorefrontPreviewAdminUi\Model\EditorOrigin;
use Magento\Framework\App\Request\Http;
use PHPUnit\Framework\TestCase;

/**
 * The signed addresses the editor frames its preview from: one for each store view the menu is edited for, written
 * for the origin the editor is open on, and none at all in a shop that cannot write one
 */
class PreviewAddressesTest extends TestCase
{
    private const MENU = 7;

    public function testEachStoreSignsTheGuestHomeVisitForItsOwnDayAndTheEditorsOrigin(): void
    {
        $writer = $this->createStub(PreviewAddressInterface::class);
        $writer->method('urlOf')->willReturnCallback(
            static fn (int $menuId, int $storeId, string $origin, PreviewVisitInterface $as): string
                => "https://shop.test/preview/$menuId/$storeId?o=$origin&day=" . $as->getDate()
        );
        $provider = $this->createConfiguredStub(PreviewAddressProviderInterface::class, ['writer' => $writer]);
        $visits = $this->createStub(PreviewVisitFactoryInterface::class);
        $visits->method('create')->willReturnMap([
            [0, '2026-12-10', 'home', null, null, $this->visit('2026-12-10')],
            [0, '2026-12-11', 'home', null, null, $this->visit('2026-12-11')],
        ]);
        $previews = (new PreviewAddresses($this->origin(), $provider, $visits, 'home'))
            ->of(self::MENU, [2, 1], [1 => '2026-12-10', 2 => '2026-12-11']);

        self::assertSame(
            [
                ['storeId' => 2, 'address' => 'https://shop.test/preview/7/2?o=https://admin.shop.test&day=2026-12-11'],
                ['storeId' => 1, 'address' => 'https://shop.test/preview/7/1?o=https://admin.shop.test&day=2026-12-10'],
            ],
            $previews
        );
    }

    public function testTheGuestVisitsThePageTheShopNamesAsItsHomePage(): void
    {
        $writer = $this->createStub(PreviewAddressInterface::class);
        $writer->method('urlOf')->willReturnCallback(
            static fn (int $menuId, int $storeId, string $origin, PreviewVisitInterface $as): string
                => 'https://shop.test/preview?page=' . $as->getPageType()
        );
        $visits = $this->createStub(PreviewVisitFactoryInterface::class);
        $visits->method('create')->willReturnCallback(
            fn (int $group, string $day, string $page): PreviewVisitInterface
                => $this->createConfiguredStub(PreviewVisitInterface::class, ['getPageType' => $page])
        );
        $addresses = new PreviewAddresses(
            $this->origin(),
            $this->createConfiguredStub(PreviewAddressProviderInterface::class, ['writer' => $writer]),
            $visits,
            'landing'
        );

        self::assertSame(
            [['storeId' => 1, 'address' => 'https://shop.test/preview?page=landing']],
            $addresses->of(self::MENU, [1], [1 => '2026-12-10'])
        );
    }

    public function testAShopWithNothingToWriteAnAddressWithHasNoPreview(): void
    {
        $addresses = new PreviewAddresses(
            $this->origin(),
            $this->createConfiguredStub(PreviewAddressProviderInterface::class, ['writer' => null]),
            $this->createStub(PreviewVisitFactoryInterface::class),
            'home'
        );
        self::assertSame([], $addresses->of(self::MENU, [1], [1 => '2026-12-10']));
    }

    private function visit(string $day): PreviewVisitInterface
    {
        return $this->createConfiguredStub(PreviewVisitInterface::class, ['getDate' => $day]);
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
