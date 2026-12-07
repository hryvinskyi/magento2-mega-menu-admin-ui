<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Menus;

use Hryvinskyi\Clock\Test\Integration\Fixture\FixedUtcTime;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DbIsolation;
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

    public function testTheModulePageShowsMenusUnderTheMenusAndSettingsTabs(): void
    {
        $page = $this->openPage();

        self::assertSame('Mega Menu', $this->at($page, 'shell', 'module'));
        self::assertSame('Menus', $this->at($page, 'shell', 'page'));
        self::assertSame([['menus', true], ['settings', false]], $this->tabs($page));
        $settings = $this->at($page, 'shell', 'nav', 1, 'url');
        self::assertIsString($settings);
        self::assertStringContainsString('/system_config/edit/section/hryvinskyi_mega_menu/', $settings);

        $phrases = $this->at($page, 'phrases');
        self::assertIsArray($phrases);
        $contract = json_decode((string) file_get_contents(self::PHRASES), true);
        self::assertIsArray($contract);
        self::assertSame($contract['keys'] ?? null, array_keys($phrases));
    }

    public function testWithoutTheRightToChangeSettingsTheSettingsTabIsLeftOut(): void
    {
        $this->deny(self::CONFIG);

        $page = $this->openPage();

        self::assertSame([['menus', true]], $this->tabs($page));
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
                    'live' => true,
                    'changes' => 3,
                    'place' => ['header', ['Default Store View']],
                    'bar' => [
                        ['title' => 'Bags'],
                        ['title' => 'Sale'],
                        ['title' => 'Journal'],
                    ],
                    'line' => [
                        'live' => ['code' => 'since', 'name' => '', 'date' => '18 Nov'],
                        'next' => [
                            'code' => 'takesOver',
                            'name' => 'Black Friday',
                            'number' => null,
                            'day' => 'Fri 27 Nov',
                            'time' => '00:00',
                        ],
                        'changed' => ['on' => '18 Nov', 'by' => ShopMenus::ACTOR],
                    ],
                ],
                [
                    'id' => $trade->getId(),
                    'name' => 'Trade menu',
                    'code' => 'trade-menu',
                    'live' => false,
                    'changes' => 0,
                    'place' => ['manual', ['Default Store View']],
                    'bar' => [
                        ['title' => 'Quick order'],
                        ['title' => 'Price list'],
                    ],
                    'line' => [
                        'live' => ['code' => 'never', 'name' => '', 'date' => ''],
                        'next' => ['code' => 'notPlacedYet', 'name' => '', 'number' => null, 'day' => '', 'time' => ''],
                        'changed' => ['on' => '18 Nov', 'by' => ShopMenus::ACTOR],
                    ],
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
                [$main->getId(), 'takesOver', 'Black Friday', 'Fri 27 Nov', '00:00'],
                [$main->getId(), 'ends', 'Black Friday', 'Tue 1 Dec', '01:00'],
            ],
            array_map(
                fn (mixed $switch): array => [
                    $this->at($switch, 'menu', 'id'),
                    $this->at($switch, 'code'),
                    $this->at($switch, 'name'),
                    $this->at($switch, 'day'),
                    $this->at($switch, 'time'),
                ],
                (array) $this->at($data, 'upcoming')
            )
        );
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

    /**
     * Each row of the document as the page lists it, its place reduced to its code and its store views' names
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
                unset($row['may']);

                return $row;
            },
            $menus
        ));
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
        $xpath = $this->parse($html);
        $root = $this->element($xpath, '//div[@data-role="' . self::ISLAND . '"]');
        self::assertStringContainsString('mega-menu-page', $root->getAttribute('class'));
        self::assertNotSame('', $root->getAttribute('data-failed-text'));
        self::assertStringContainsString('Hryvinskyi_MegaMenuAdminUi/js/admin-pages/menus', $html);
        $document = json_decode(
            $this->element($xpath, '//script[@data-role="' . self::ISLAND . '-config"]')->textContent,
            true
        );
        $page = $this->at($document, 'page');
        self::assertIsArray($page);

        return $page;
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

    /**
     * @param string $html
     * @return \DOMXPath
     */
    private function parse(string $html): \DOMXPath
    {
        $document = new \DOMDocument();
        $errors = libxml_use_internal_errors(true);
        $document->loadHTML($html);
        libxml_clear_errors();
        libxml_use_internal_errors($errors);

        return new \DOMXPath($document);
    }

    /**
     * @param \DOMXPath $xpath
     * @param string $query
     * @return \DOMElement
     */
    private function element(\DOMXPath $xpath, string $query): \DOMElement
    {
        $nodes = $xpath->query($query);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);
        $node = $nodes->item(0);
        self::assertInstanceOf(\DOMElement::class, $node, $query);

        return $node;
    }
}
