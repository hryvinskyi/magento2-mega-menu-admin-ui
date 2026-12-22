<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * What a products block would show today, through its address: the shop's engine is asked for the menu the address
 * names, and a source it does not have is answered with no products and the reason
 *
 * Seeing the module is enough to ask; the parent class adds the access tests, so an admin without that permission is
 * refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorRightNowTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const RIGHT_NOW = 'backend/hryvinskyi_mega_menu/editor/rightNow';
    private const DEFAULT_STORE_VIEW = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::RIGHT_NOW;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    public function testASourceTheShopDoesNotHaveIsAnsweredWithNoProductsAndItsReason(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        self::assertSame(
            ['products' => [], 'refusal' => 'unknown_source'],
            $this->post(
                self::RIGHT_NOW . '/id/' . $menu->getId(),
                ['storeId' => self::DEFAULT_STORE_VIEW, 'source' => 'no-such-source', 'categoryId' => null, 'count' => 2]
            )
        );
    }
}
