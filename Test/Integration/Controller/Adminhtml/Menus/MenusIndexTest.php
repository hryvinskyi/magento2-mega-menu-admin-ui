<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Menus;

use Hryvinskyi\Clock\Test\Integration\Fixture\FixedUtcTime;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\StandIn;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\WaitingSuggestionsInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Magento\Backend\Model\Menu\Config as AdminMenu;
use Magento\Backend\Model\Menu\Item;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The Menus page, rendered by the real admin: the island root with its document — the module's header, the tabs the
 * admin may open with Menus current, exactly the phrases the island asks for, and the menus of the shop as the engine
 * answers them — and the Settings tab only for an admin who may change the module's settings
 *
 * The parent class adds the access tests: an admin whose role lacks the module's view permission is refused the page.
 * The island's built file is not run here.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class MenusIndexTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    private const PAGE = 'backend/hryvinskyi_mega_menu/menus/index';
    private const ISLAND = 'mega-menu-menus';
    private const PHRASES = __DIR__ . '/../../../../_contract/admin-pages/menus-phrases.json';
    private const CONFIG = 'Hryvinskyi_MegaMenu::config';
    private const MENUS = 'Hryvinskyi_MegaMenu::menus';
    private const DEFAULT_STORE_VIEW = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::PAGE;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    /**
     * The clock a test fixed, put back after it
     *
     * @var FixedUtcTime|null
     */
    private ?FixedUtcTime $clock = null;

    protected function tearDown(): void
    {
        $this->clock?->restore();
        $this->clock = null;
        parent::tearDown();
    }

    public function testTheContentMenuOpensTheOverview(): void
    {
        $config = Bootstrap::getObjectManager()->get(AdminMenu::class);
        self::assertInstanceOf(AdminMenu::class, $config);
        $item = $config->getMenu()->get('Hryvinskyi_MegaMenuAdminUi::mega_menu');
        self::assertInstanceOf(Item::class, $item);
        self::assertSame('hryvinskyi_mega_menu/overview/index', $item->getAction());
    }

    public function testTheSuggestionsTabCountsWhatWaitsWhereItOpens(): void
    {
        $menu = ShopMenus::create('With suggestions', MenuInterface::PLACE_MANUAL, [])->getId();
        $waiting = $this->createStub(WaitingSuggestionsInterface::class);
        $waiting->method('byStoreView')->willReturn([$menu => [1 => 7]]);

        StandIn::during(WaitingSuggestionsInterface::class, $waiting, function (): void {
            self::assertSame(7, $this->at($this->openPage(), 'shell', 'nav', 3, 'count'));
        });
    }

    public function testTheMenusPageLinksToEveryModulePageAndMarksOnlyMenusAsCurrent(): void
    {
        $page = $this->openPage();

        self::assertSame('Mega Menu', $this->at($page, 'shell', 'module'));
        self::assertSame('Menus', $this->at($page, 'shell', 'page'));
        self::assertSame([
            ['overview', false],
            ['menus', true],
            ['versions', false],
            ['suggestions', false],
            ['clicks', false],
            ['settings', false],
        ], $this->tabs($page));
        foreach (['overview', 'menus', 'versions', 'suggestions', 'clicks'] as $position => $route) {
            $url = $this->at($page, 'shell', 'nav', $position, 'url');
            self::assertIsString($url);
            self::assertStringContainsString('/hryvinskyi_mega_menu/' . $route . '/index/', $url);
        }
        $settings = $this->at($page, 'shell', 'nav', 5, 'url');
        self::assertIsString($settings);
        self::assertStringContainsString('/system_config/edit/section/hryvinskyi_mega_menu/', $settings);

        $phrases = $this->at($page, 'phrases');
        self::assertIsArray($phrases);
        $contract = json_decode((string) file_get_contents(self::PHRASES), true);
        self::assertIsArray($contract);
        self::assertEqualsCanonicalizing($contract['keys'] ?? null, array_keys($phrases));
    }

    public function testWithoutTheRightToChangeSettingsTheSettingsTabIsLeftOut(): void
    {
        $this->deny(self::CONFIG);

        $page = $this->openPage();

        self::assertSame([
            ['overview', false],
            ['menus', true],
            ['versions', false],
            ['suggestions', false],
            ['clicks', false],
        ], $this->tabs($page));
    }

    /**
     * Two menus as the engine keeps them: one live with a draft three changes ahead and a campaign to come, one never
     * published; the row of each reads what the engine answers, the bar of the live one from its written menu and
     * the bar of the draft from a preview, the instants in the admin's time zone
     */
    #[Config('general/locale/timezone', 'Europe/Berlin')]
    public function testThePageListsEachMenuWithItsStateItsPlaceItsBarAndWhatIsLiveAndNext(): void
    {
        $this->clock = FixedUtcTime::setTo('2026-11-18 09:42:00');
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($main->getId(), ['Bags' => ['Totes'], 'Sale' => [], 'Journal' => []]);
        ShopMenus::publish($main->getId());
        ShopMenus::draft($main->getId(), ['Bags' => ['Totes', 'Weekenders'], 'Sale' => [], 'Stories' => []]);
        ShopMenus::campaign($main->getId(), 'Black Friday', 'Sale', '2026-11-26 23:00:00', '2026-12-01 00:00:00');
        $trade = ShopMenus::create('Trade menu', MenuInterface::PLACE_MANUAL, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($trade->getId(), ['Quick order' => [], 'Price list' => ['Retail', 'Wholesale']]);

        $data = $this->at($this->openPage(), 'data');

        self::assertSame(
            [
                [
                    'id' => $main->getId(),
                    'name' => 'Main menu',
                    'code' => 'main-menu',
                    'status' => 'live',
                    'changes' => 3,
                    'proposal' => 'none',
                    'place' => ['header', ['Default Store View']],
                    'bar' => [
                        ['title' => 'Bags'],
                        ['title' => 'Sale'],
                        ['title' => 'Journal'],
                    ],
                    'line' => [
                        'live' => ['code' => 'regular', 'name' => '', 'date' => '18 Nov'],
                        'next' => [
                            'code' => 'takesOver',
                            'name' => 'Black Friday',
                            'day' => 'Fri 27 Nov',
                            'time' => '00:00',
                        ],
                        'changed' => ['on' => '18 Nov', 'by' => ShopMenus::ACTOR],
                    ],
                    'notes' => [],
                ],
                [
                    'id' => $trade->getId(),
                    'name' => 'Trade menu',
                    'code' => 'trade-menu',
                    'status' => 'draft',
                    'changes' => 0,
                    'proposal' => 'none',
                    'place' => ['manual', ['Default Store View']],
                    'bar' => [
                        ['title' => 'Quick order'],
                        ['title' => 'Price list'],
                    ],
                    'line' => [
                        'live' => ['code' => 'never', 'name' => '', 'date' => ''],
                        'next' => ['code' => 'notPlacedYet', 'name' => '', 'day' => '', 'time' => ''],
                        'changed' => ['on' => '18 Nov', 'by' => ShopMenus::ACTOR],
                    ],
                    'notes' => [],
                ],
            ],
            $this->rows($data)
        );
        self::assertSame(
            ['Default Store View', ['id' => $main->getId(), 'name' => 'Main menu']],
            [$this->at($data, 'headers', 0, 'name'), $this->at($data, 'headers', 0, 'menu')]
        );
        self::assertSame(
            [
                [$main->getId(), 'takesOver', 'Black Friday', 'Fri 27 Nov', '00:00', false],
                [$main->getId(), 'regular', '', 'Tue 1 Dec', '01:00', true],
            ],
            array_map(
                fn (mixed $switch): array => [
                    $this->at($switch, 'menu', 'id'),
                    $this->at($switch, 'code'),
                    $this->at($switch, 'name'),
                    $this->at($switch, 'day'),
                    $this->at($switch, 'time'),
                    $this->at($switch, 'follows'),
                ],
                (array) $this->at($data, 'upcoming')
            )
        );
    }

    public function testAMenuWhoseHeaderAnotherOneTookIsListedAsNotShownAndNamesTheOtherOne(): void
    {
        $this->clock = FixedUtcTime::setTo('2026-11-18 09:42:00');
        $summer = ShopMenus::create('Summer menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($summer->getId(), ['Beach' => []]);
        ShopMenus::publish($summer->getId());
        $winter = ShopMenus::create('Winter menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($winter->getId(), ['Skiing' => []]);
        ShopMenus::publish($winter->getId());

        $data = $this->at($this->openPage(), 'data');

        self::assertSame(
            [
                'notShown',
                [
                    ['code' => 'published', 'name' => '', 'date' => '18 Nov', 'stores' => []],
                    ['code' => 'shown', 'name' => 'Winter menu', 'date' => '', 'stores' => ['Default Store View']],
                ],
                'live',
            ],
            [
                $this->at($data, 'menus', 0, 'status'),
                $this->at($data, 'menus', 0, 'notes'),
                $this->at($data, 'menus', 1, 'status'),
            ]
        );
    }

    public function testAColourNobodyCanReadIsCountedByTheListAsTheEditorCountsIt(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        $legible = $this->checksOf($menu->getId(), '#111111');

        self::assertSame(1, $this->checksOf($menu->getId(), '#ffffff') - $legible);
    }

    public function testGreyRowsStandInTheListsPlaceUntilTheIslandStarts(): void
    {
        $this->openPage();

        $rows = $this->element(
            $this->parse((string) $this->httpResponse()->getBody()),
            '//div[@data-role="' . self::ISLAND . '-rows"]'
        );
        self::assertSame('true', $rows->getAttribute('aria-hidden'));
    }

    public function testWithoutTheRightToChangeMenusThePageOffersNoChange(): void
    {
        ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        $this->deny(self::MENUS);

        $data = $this->at($this->openPage(), 'data');

        self::assertSame(
            [false, ['rename' => false, 'duplicate' => false, 'delete' => false]],
            [$this->at($data, 'may', 'change'), $this->at($data, 'menus', 0, 'may')]
        );
    }

    public function testCreateLinkOpensTheDrawerWithTheShopsStarterAndPageAddresses(): void
    {
        $this->httpRequest()->setQueryValue('create', '1');
        $data = $this->at($this->openPage(), 'data');
        self::assertTrue($this->at($data, 'create'));
        self::assertSame(self::DEFAULT_STORE_VIEW, $this->at($data, 'defaultStoreId'));
        self::assertIsInt($this->at($data, 'catalogue', 0, 'count'));
        self::assertFalse($this->at($data, 'ai'));
        foreach (['versions', 'suggestions'] as $name) {
            $address = $this->at($data, $name);
            self::assertIsString($address);
            self::assertStringContainsString('/hryvinskyi_mega_menu/' . $name . '/index/', $address);
        }
    }

    public function testThePageCarriesTheAddressOfTheEditorSoARowCanOpenIt(): void
    {
        $editor = $this->at($this->openPage(), 'data', 'editor');

        self::assertIsString($editor);
        self::assertStringContainsString('/hryvinskyi_mega_menu/editor/index/', $editor);
    }

    /**
     * Each row of the document as the page lists it, its place reduced to its code and its store views' names; what
     * its checks found is left out, since it depends on what the shop answers for each address
     *
     * @param mixed $data
     * @return list<array<mixed>>
     */
    private function rows(mixed $data): array
    {
        $menus = $this->at($data, 'menus');
        self::assertIsArray($menus);

        return array_values(array_map(
            function (mixed $row): array {
                self::assertIsArray($row);
                $stores = $this->at($row, 'place', 'stores');
                self::assertIsArray($stores);
                $row['place'] = [
                    $this->at($row, 'place', 'code'),
                    array_map(fn (mixed $store): mixed => $this->at($store, 'name'), $stores),
                ];
                unset($row['may'], $row['checks']);

                return $row;
            },
            $menus
        ));
    }

    /**
     * How many things the list counts in a draft of one item, written in a colour on white
     *
     * @param int $menuId
     * @param string $ink
     * @return int
     */
    private function checksOf(int $menuId, string $ink): int
    {
        $objects = Bootstrap::getObjectManager();
        $parser = $objects->get(TreeParserInterface::class);
        $document = $objects->get(MenusDocument::class);
        self::assertInstanceOf(TreeParserInterface::class, $parser);
        self::assertInstanceOf(MenusDocument::class, $document);
        ShopMenus::saveDraft($menuId, $parser->parse((string) json_encode(['v' => 1, 'kids' => [[
            'id' => 'i_home',
            'k' => 'item',
            't' => ['*' => 'Home'],
            'link' => ['k' => 'cms', 'id' => 'home'],
            'ds' => ['c' => $ink, 'ch' => $ink, 'bg' => '#ffffff', 'bgh' => '#ffffff'],
        ]]], JSON_THROW_ON_ERROR)));
        $count = $this->at($document->build(), 'menus', 0, 'checks', 'count');
        self::assertIsInt($count);

        return $count;
    }

    /**
     * Open the page as an admin does and read its island's document
     *
     * @return array<mixed> The page's part of the document
     */
    private function openPage(): array
    {
        $request = $this->httpRequest();
        $request->setMethod(HttpRequest::METHOD_GET);
        $this->dispatch(self::PAGE);

        $response = $this->httpResponse();
        $html = (string) $response->getBody();
        self::assertSame(200, $response->getHttpResponseCode());
        self::assertStringContainsString('Hryvinskyi_MegaMenuAdminUi/js/admin-pages/menus', $html);

        return $this->islandPage($html, self::ISLAND);
    }

    /**
     * Each tab the page draws, as its code and whether it is the current one
     *
     * @param array<mixed> $page
     * @return list<array{mixed, mixed}>
     */
    private function tabs(array $page): array
    {
        $nav = $this->at($page, 'shell', 'nav');
        self::assertIsArray($nav);

        return array_values(array_map(
            static fn (mixed $tab): array => [
                is_array($tab) ? $tab['code'] ?? null : null,
                is_array($tab) ? $tab['current'] ?? null : null,
            ],
            $nav
        ));
    }
}
