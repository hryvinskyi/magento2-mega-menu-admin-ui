<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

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
 * Asking for a draft to be published, from the editor's address, by a role that may change menus and not publish them
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorAskPublishTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/editor/askPublish';

    /**
     * @var string
     */
    protected $resource = AdminResources::MENUS;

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

    public function testWithoutTheRightToPublishARequestIsLeftOnceUnderTheAdminsOwnName(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [1]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $this->deny(AdminResources::PUBLISH);
        $address = self::ADDRESS . '/id/' . $menu->getId();

        $first = $this->post($address, []);
        $second = $this->post($address, []);

        self::assertSame([false, true], [$first['already'] ?? null, $second['already'] ?? null]);
        self::assertTrue($this->at($first, 'asked', 'mine'));
        self::assertSame($first['asked'] ?? null, $second['asked'] ?? null);
    }

    public function testADraftWithNothingToPublishComesBackWithThatReason(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [1]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        ShopMenus::publish($menu->getId());

        $answer = $this->post(self::ADDRESS . '/id/' . $menu->getId(), [], 422);

        self::assertSame(['refused' => 'nothing_to_publish'], $answer);
    }
}
