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
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\PublishingScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsDayTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ROUTE = 'backend/hryvinskyi_mega_menu/versions/day';

    /** @var string */
    protected $resource = AdminResources::VIEW;

    /** @var string */
    protected $uri = self::ROUTE;

    /** @var string */
    protected $httpMethod = HttpRequest::METHOD_POST;

    protected function setUp(): void
    {
        parent::setUp();
        $this->httpRequest()->setQueryValue('form_key', $this->formKey());
    }

    public function testADayIsAnsweredInTheTwoPartsACampaignCutsItInWithoutPublishingAnything(): void
    {
        $id = ShopMenus::create('Day preview', MenuInterface::PLACE_HEADER, [1])->getId();
        $route = self::ROUTE . '/id/' . $id;
        ShopMenus::draft($id, ['Bags' => []]);
        ShopMenus::publish($id);
        $written = $this->testObjects()->get(WrittenMenuLookupInterface::class);
        self::assertInstanceOf(WrittenMenuLookupInterface::class, $written);
        $before = $written->writtenMenuOf($id, 1)?->getHead()->getRevision();
        $parser = $this->testObjects()->get(TreeParserInterface::class);
        self::assertInstanceOf(TreeParserInterface::class, $parser);
        ShopMenus::saveDraft($id, $parser->parse(<<<'JSON'
            {"v":1,"kids":[
              {"id":"i_sale","k":"item","t":{"*":"Sale"},"link":{"k":"url","u":"/sale"},"badge":"New",
               "cond":{"type":"mega_menu/combine","aggregator":"all","conditions":[
                 {"type":"page_type","attribute":null,"operator":"==","value":"home"},
                 {"type":"date","attribute":null,"operator":">=","value":"2099-03-02"}]}},
              {"id":"i_trade","k":"item","t":{"*":"Trade"},"link":{"k":"url","u":"/trade"},
               "cond":{"type":"mega_menu/combine","aggregator":"all","conditions":[
                 {"type":"customer_group","attribute":null,"operator":"==","value":"1"}]}}
            ]}
            JSON));
        $publishes = $this->testObjects()->get(PublishingScheduleInterface::class);
        self::assertInstanceOf(PublishingScheduleInterface::class, $publishes);
        $midnight = MenuCampaigns::instantOf('2099-03-02T00:00');
        $pending = $publishes->publishAt($id, new \DateTimeImmutable($midnight . ' UTC'), ShopMenus::ACTOR);
        $starts = MenuCampaigns::instantOf('2099-03-02T10:00');
        $campaign = MenuCampaigns::save($id, 'Spring', $starts, MenuCampaigns::ENDS_LATER);
        ShopMenus::draft($id, ['Ideas' => []]);
        $this->deny(AdminResources::MENUS);

        $spans = $this->post($route, ['day' => '2099-03-02'])['spans'] ?? null;
        self::assertIsArray($spans);
        self::assertSame(
            [
                [$pending->getId(), [['title' => 'Sale', 'badge' => 'New']]],
                [$campaign->getId(), [['title' => 'Sale', 'badge' => 'New']]],
            ],
            array_map(fn (mixed $span): array => [$this->at($span, 'version', 'id'), $this->at($span, 'bar')], $spans)
        );
        self::assertIsString($this->at($spans, 0, 'until'));
        self::assertSame(
            [null, $this->at($spans, 0, 'until'), null],
            [$this->at($spans, 0, 'from'), $this->at($spans, 1, 'from'), $this->at($spans, 1, 'until')],
            'the hour that ends the first part starts the second'
        );
        self::assertSame(
            ['spans' => [['from' => null, 'until' => null, 'version' => null, 'bar' => [], 'kept' => true]]],
            $this->post($route, ['day' => '2000-01-01'])
        );
        self::assertSame(['error' => 'day'], $this->post($route, ['day' => '2099-02-29'], 400));
        self::assertSame(['Ideas'], ShopMenus::draftBar($id));
        self::assertSame($pending->getId(), $publishes->pendingOf($id)?->getId());
        self::assertSame($before, $written->writtenMenuOf($id, 1)?->getHead()->getRevision());
    }
}
