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
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\MenuCampaigns;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * An admin link to one version selects it for both the page and the first tree read.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorVersionLinkTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    private const PAGE = 'backend/hryvinskyi_mega_menu/editor/index';
    private const ISLAND = 'mega-menu-editor';

    /** @var string */
    protected $resource = AdminResources::VIEW;

    /** @var string */
    protected $uri = self::PAGE;

    /** @var string */
    protected $httpMethod = HttpRequest::METHOD_GET;

    /** @var VersionInterface */
    private VersionInterface $campaign;

    protected function setUp(): void
    {
        parent::setUp();
        $menuId = ShopMenus::create('Offers', MenuInterface::PLACE_MANUAL, [1])->getId();
        ShopMenus::draft($menuId, ['Bags' => []]);
        $this->campaign = MenuCampaigns::save($menuId, 'Weekend', null, null);
        $this->uri = self::PAGE . '/id/' . $menuId . '/version/' . $this->campaign->getId();
        $this->newExchange();
        $this->httpRequest()->setMethod(HttpRequest::METHOD_GET);
    }

    public function testTheCampaignLinkSelectsItsRevisionAndAnOverridableInitialLoad(): void
    {
        $this->httpRequest()->setQueryValue('store', '1');
        $this->dispatch($this->uri);

        self::assertSame(200, $this->httpResponse()->getHttpResponseCode());
        $page = $this->islandPage((string)$this->httpResponse()->getBody(), self::ISLAND);
        $load = $this->at($page, 'urls', 'load');
        self::assertIsString($load);
        parse_str((string)parse_url($load, PHP_URL_QUERY), $query);
        self::assertSame(
            [$this->campaign->getId(), 'campaign', $this->campaign->getRevision(), (string)$this->campaign->getId()],
            [
                $this->at($page, 'data', 'version', 'id'),
                $this->at($page, 'data', 'version', 'kind'),
                $this->at($page, 'data', 'version', 'revision'),
                $query['version'] ?? null,
            ]
        );
        self::assertStringNotContainsString('/version/', (string)parse_url($load, PHP_URL_PATH));
        self::assertIsString($this->at($page, 'data', 'now', 'at'));
        self::assertIsString($this->at($page, 'data', 'zone'));
        self::assertSame(1, $this->at($page, 'data', 'selectedStore'));
    }

    public function testAnotherMenusCampaignAnswersNotFoundWithoutAnEditor(): void
    {
        $other = ShopMenus::create('Other offers', MenuInterface::PLACE_MANUAL, [1]);
        $this->dispatch(self::PAGE . '/id/' . $other->getId() . '/version/' . $this->campaign->getId());

        self::assertSame(404, $this->httpResponse()->getHttpResponseCode());
        self::assertFalse($this->islandIsPrinted((string)$this->httpResponse()->getBody(), self::ISLAND));
    }

    public function testAnEmptyVersionParameterIsNotAnInvitationToEditTheDraft(): void
    {
        $this->httpRequest()->setQueryValue('version', '');
        $this->dispatch(self::PAGE . '/id/' . $this->campaign->getMenuId());

        self::assertSame(404, $this->httpResponse()->getHttpResponseCode());
        self::assertFalse($this->islandIsPrinted((string)$this->httpResponse()->getBody(), self::ISLAND));
    }
}
