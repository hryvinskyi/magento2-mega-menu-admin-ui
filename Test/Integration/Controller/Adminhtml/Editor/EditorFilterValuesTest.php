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

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorFilterValuesTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const VALUES = 'backend/hryvinskyi_mega_menu/editor/filterValues';
    private const SELECTION = '/storeId/1/categoryId/2/attribute/mm_retired';

    /** @var string */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /** @var string */
    protected $uri = self::VALUES;

    /** @var string */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testAnUnavailableSelectionHasNoValuesAndAMalformedSelectionNamesTheFault(): void
    {
        $menu = ShopMenus::create('Filter menu', MenuInterface::PLACE_HEADER, [1]);
        $path = self::VALUES . '/id/' . $menu->getId();

        self::assertSame(['values' => []], $this->read($path . self::SELECTION));
        self::assertSame(['error' => 'attribute'], $this->read($path . '/storeId/1/categoryId/2', 400));
    }

    public function testAnUnknownMenuIsRefusedEvenWhenTheSelectionWouldGiveNoValues(): void
    {
        self::assertSame(['error' => 'unknown_menu'], $this->read(self::VALUES . '/id/0' . self::SELECTION, 404));
    }
}
