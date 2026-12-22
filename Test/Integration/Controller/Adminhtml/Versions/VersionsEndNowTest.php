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
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Ending a campaign from its address: only a campaign that runs now can end now, and one that does not is answered
 * with that reason rather than as a failure
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsEndNowTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/versions/endNow';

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

    public function testACampaignThatDoesNotRunNowIsRefusedWithThatReason(): void
    {
        $menu = $this->menu();
        $campaign = MenuCampaigns::save(
            $menu->getId(),
            'Black Friday',
            MenuCampaigns::STARTS_LATER,
            MenuCampaigns::ENDS_LATER
        );

        $answer = $this->post(self::ADDRESS . '/id/' . $menu->getId(), ['version' => $campaign->getId()], 422);

        self::assertSame(['refused' => 'campaign_not_live'], $answer);
        self::assertSame(MenuCampaigns::ENDS_LATER, MenuCampaigns::get($campaign->getId())->getEndsAt());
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
