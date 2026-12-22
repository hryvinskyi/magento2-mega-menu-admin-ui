<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Suggestions;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\ModelPages;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\OpenedReview;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\SuggestionsPageContent;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\AuthorizationInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class SuggestionsPageContentTest extends TestCase
{
    /** @return iterable<string,array{string|null,string|null,int}> */
    public static function addresses(): iterable
    {
        yield 'nothing is named' => [null, null, 7];
        yield 'a menu and a store view' => ['9', '2', 9];
        yield 'a text that is no id is a menu that is not there, never the usual one' => ['9x', null, 0];
    }

    #[DataProvider('addresses')]
    public function testTheAddressDecidesWhatIsOpened(?string $menu, ?string $store, int $expected): void
    {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnMap([['menu', null, $menu], ['store', null, $store]]);
        $opened = $this->createStub(OpenedReview::class);
        $opened->method('of')->willReturnMap([
            [null, null, ['menu' => 7, 'store' => 3]],
            [9, 2, ['menu' => 9, 'store' => 2]],
            [0, null, ['menu' => 0, 'store' => null]],
        ]);
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('getList')->willReturn([]);
        $page = new SuggestionsPageContent(
            $this->createStub(KeyedAdminUrlInterface::class),
            $request,
            $menus,
            $this->createStub(SuggestionsInterface::class),
            $this->createStub(AuthorizationInterface::class),
            $opened,
            $this->createStub(ModelPages::class),
            $this->createStub(ShopTime::class)
        );

        self::assertSame($expected, $page->getData()['menu']);
    }
}
