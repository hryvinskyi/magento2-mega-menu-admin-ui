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
 * Scheduling a campaign from its address: the dates the admin picks are the shop's own time, kept as the instants
 * the shop's clocks show them; the campaign keeps its name and its changes
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsScheduleCampaignTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/versions/scheduleCampaign';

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

    public function testACampaignIsGivenTheDatesTheShopsClocksShow(): void
    {
        $menu = $this->menu();
        $campaign = MenuCampaigns::save($menu->getId(), 'Black Friday', null, null);

        $answer = $this->post(self::ADDRESS . '/id/' . $menu->getId(), [
            'version' => $campaign->getId(),
            'revision' => $campaign->getRevision(),
            'startsAt' => '2099-03-02T10:30',
            'endsAt' => '2099-03-09T00:00',
            'note' => ' Agreed with the buyers ',
        ]);

        $stored = MenuCampaigns::get($campaign->getId());
        self::assertSame(
            [
                MenuCampaigns::instantOf('2099-03-02 10:30'),
                MenuCampaigns::instantOf('2099-03-09 00:00'),
                'Black Friday',
                'Agreed with the buyers',
            ],
            [$stored->getStartsAt(), $stored->getEndsAt(), $stored->getName(), $stored->getNote()]
        );
        self::assertSame($stored->getStartsAt(), $this->at($answer, 'version', 'startsAt', 'at'));
        self::assertSame($menu->getId(), $this->at($answer, 'document', 'menu', 'id'), 'the page draws itself again');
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
