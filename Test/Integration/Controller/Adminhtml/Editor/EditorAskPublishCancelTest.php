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
use Hryvinskyi\MegaMenuApi\Api\Version\PublishRequestingInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Taking back a request to publish, from the editor's address: only the admin who asked takes it away
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorAskPublishCancelTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/editor/askPublishCancel';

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

    public function testTheAdminsOwnRequestIsTakenBackAndAnotherOnesStands(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [1]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $this->post('backend/hryvinskyi_mega_menu/editor/askPublish/id/' . $menu->getId(), []);
        $address = self::ADDRESS . '/id/' . $menu->getId();

        self::assertSame(['asked' => null], $this->post($address, []));

        $requesting = $this->testObjects()->get(PublishRequestingInterface::class);
        self::assertInstanceOf(PublishRequestingInterface::class, $requesting);
        $requesting->ask($menu->getId(), ShopMenus::ACTOR);
        $answer = $this->post($address, []);

        self::assertSame(
            [ShopMenus::ACTOR, false],
            [$this->at($answer, 'asked', 'by'), $this->at($answer, 'asked', 'mine')]
        );
    }
}
