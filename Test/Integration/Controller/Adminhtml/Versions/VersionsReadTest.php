<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The versions of a menu read again after a publish, by whoever sees the module
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsReadTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/versions/read';

    /**
     * @var string
     */
    protected $resource = AdminResources::VIEW;

    /**
     * @var string
     */
    protected $uri = self::ADDRESS;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    /**
     * The access tests of the parent class dispatch this address as a POST, which the admin refuses without the
     * session's form key; what they read is the permission, so they are given one
     *
     * @return void
     */
    protected function setUp(): void
    {
        parent::setUp();

        $this->httpRequest()->setQueryValue('form_key', $this->formKey());
    }

    public function testTheDocumentIsReadAgainAsItIsNow(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [1]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $address = self::ADDRESS . '/id/' . $menu->getId();

        $before = $this->post($address, []);
        ShopMenus::publish($menu->getId());
        $after = $this->post($address, []);

        self::assertNull($this->at($before, 'document', 'liveVersion'));
        self::assertIsInt($this->at($after, 'document', 'liveVersion'));
    }
}
