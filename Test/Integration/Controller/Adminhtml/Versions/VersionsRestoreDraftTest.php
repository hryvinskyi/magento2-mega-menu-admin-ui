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
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\MenuCampaigns;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Restoring a published version from its address: its tree becomes the draft's, and nothing is published
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsRestoreDraftTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/versions/restoreDraft';

    /**
     * @var string
     */
    protected $resource = AdminResources::PUBLISH;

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

    public function testAPublishedVersionBecomesTheDraft(): void
    {
        $menu = $this->menu();
        ShopMenus::publish($menu->getId());
        $versions = Bootstrap::getObjectManager()->get(MenuVersionsInterface::class);
        self::assertInstanceOf(MenuVersionsInterface::class, $versions);
        $published = $versions->regularInEffect($menu->getId());
        self::assertNotNull($published);
        ShopMenus::draft($menu->getId(), ['Luggage' => []]);
        $draft = $versions->draftOf($menu->getId());

        $answer = $this->post(
            self::ADDRESS . '/id/' . $menu->getId(),
            ['version' => $published->getId(), 'revision' => $draft->getRevision()]
        );

        self::assertSame(['Bags'], ShopMenus::draftBar($menu->getId()));
        self::assertSame('draft', $this->at($answer, 'version', 'kind'));
    }

    /**
     * A menu with one item in its bar, in the default store view's header
     *
     * @return MenuInterface
     */
    private function menu(): MenuInterface
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [1]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);

        return $menu;
    }
}
