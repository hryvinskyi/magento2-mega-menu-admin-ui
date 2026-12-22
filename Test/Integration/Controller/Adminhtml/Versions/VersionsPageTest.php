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
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Config\VersionKeepingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\Cms\Test\Fixture\Page as PageFixture;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The Versions page of a menu, rendered by the real admin: the island root with its document — the menu, every
 * version of it with what the draft and each campaign change, how many published versions are kept, and the
 * addresses of that menu's version endpoints — under the Versions tab; an address naming a menu the shop does not
 * have is not found
 *
 * Seeing the module opens the page; the parent class adds the access tests, so a role without it is refused. The
 * island's built file is not run here.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsPageTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    private const PAGE = 'backend/hryvinskyi_mega_menu/versions/index';
    private const ISLAND = 'mega-menu-versions';
    private const NOT_FOUND = 404;

    /**
     * @var string
     */
    protected $resource = AdminResources::VIEW;

    /**
     * @var string
     */
    protected $uri = self::PAGE;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    /**
     * The menu the page is opened for
     *
     * @var MenuInterface|null
     */
    private ?MenuInterface $menu = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->menu = ShopMenus::create(
            'Menu ' . substr(sha1($this->name()), 0, 8),
            MenuInterface::PLACE_HEADER,
            [1]
        );
        ShopMenus::draft($this->menu->getId(), ['Bags' => []]);
        $this->uri = self::PAGE . '/menu/' . $this->menu->getId();
    }

    #[DataFixture(PageFixture::class, ['identifier' => 'mm-guide', 'title' => 'Bag guide'])]
    #[DataFixture(PageFixture::class, ['identifier' => 'mm-event', 'title' => 'Live event'])]
    public function testThePageNamesRemovedAndAddedPartsAndKeepsLinksSeparateWhenAnIdIsReused(): void
    {
        $id = $this->openedMenu()->getId();
        $parser = $this->testObjects()->get(TreeParserInterface::class);
        $versions = $this->testObjects()->get(MenuVersionsInterface::class);
        $editing = $this->testObjects()->get(VersionEditingInterface::class);
        self::assertInstanceOf(TreeParserInterface::class, $parser);
        self::assertInstanceOf(MenuVersionsInterface::class, $versions);
        self::assertInstanceOf(VersionEditingInterface::class, $editing);
        ShopMenus::saveDraft($id, $parser->parse(
            '{"v":1,"kids":[{"id":"guide","k":"item","t":{},"link":{"k":"cms","id":"mm-guide"}}]}'
        ));
        ShopMenus::publish($id);
        $regular = $versions->regularInEffect($id);
        self::assertNotNull($regular);
        $campaign = $editing->saveCampaign(
            $id,
            'Event',
            $parser->parseChanges('[{"op":"set","id":"guide","link":{"k":"cms","id":"mm-event"}}]'),
            null,
            null,
            ShopMenus::ACTOR
        );
        ShopMenus::draft($id, ['Bags' => []]);
        $draft = $versions->draftOf($id);

        $page = $this->open($this->uri);
        self::assertSame(1, $this->at($page, 'data', 'storeId'));
        self::assertIsString($this->at($page, 'data', 'storeCode'));
        $today = $this->at($page, 'data', 'today');
        self::assertIsString($today);
        self::assertMatchesRegularExpression('/^\d{4}-\d\d-\d\d$/D', $today);
        $kinds = $this->at($page, 'data', 'partKinds');
        self::assertIsArray($kinds);
        self::assertContains('item', array_column($kinds, 'code'));
        $linked = $this->at($page, 'data', 'linked');
        self::assertIsArray($linked);
        self::assertEqualsCanonicalizing(
            ['Bag guide', 'Live event'],
            array_map(fn (mixed $link): mixed => $this->at($link, 'name'), $linked)
        );
        $trees = $this->at($page, 'data', 'trees');
        self::assertIsArray($trees);
        $byVersion = array_column($trees, 'tree', 'version');
        $expected = [$regular->getId() => 'mm-guide', $campaign->getId() => 'mm-event', $draft->getId() => 'Bags'];
        foreach ($expected as $key => $name) {
            $tree = $byVersion[$key] ?? null;
            self::assertIsString($tree);
            self::assertStringContainsString($name, $tree);
        }
        foreach (['day', 'compare', 'read', 'review'] as $name) {
            $address = $this->at($page, 'urls', $name);
            self::assertTrue(is_string($address) && str_contains($address, '/versions/' . $name . '/id/' . $id . '/'));
        }
    }

    public function testThePageCarriesEveryVersionOfTheMenuWithItsOwnEndpointsUnderTheVersionsTab(): void
    {
        $this->httpRequest()->setQueryValue('store', '1');
        $menu = $this->openedMenu();
        ShopMenus::publish($menu->getId());
        ShopMenus::draft($menu->getId(), ['Bags' => [], 'Sale' => []]);
        $campaign = MenuCampaigns::save(
            $menu->getId(),
            'Black Friday',
            MenuCampaigns::STARTS_LATER,
            MenuCampaigns::ENDS_LATER
        );

        $page = $this->open($this->uri);

        self::assertSame([$menu->getId(), $menu->getName()], [
            $this->at($page, 'data', 'menu', 'id'),
            $this->at($page, 'data', 'menu', 'name'),
        ]);
        $versions = $this->at($page, 'data', 'versions');
        self::assertIsArray($versions);
        self::assertEqualsCanonicalizing(
            [['draft', ['added']], ['campaign', []], ['regular', null]],
            array_map(fn (mixed $version): array => [
                $this->at($version, 'kind'),
                $this->kindsOfChange($page, $version),
            ], $versions),
            'the draft with what it adds to what is live, the campaign with what it changes, the published version '
            . 'with nothing to compare'
        );
        self::assertContains(
            $campaign->getId(),
            array_map(fn (mixed $one): mixed => $this->at($one, 'id'), $versions)
        );
        $keeping = Bootstrap::getObjectManager()->get(VersionKeepingInterface::class);
        self::assertInstanceOf(VersionKeepingInterface::class, $keeping);
        self::assertSame($keeping->getKeptVersions(), $this->at($page, 'data', 'kept'));
        foreach (['scheduleCampaign', 'endNow', 'unschedule', 'runAgain', 'deleteCampaign', 'restoreDraft'] as $name) {
            $address = $this->at($page, 'urls', $name);
            self::assertIsString($address, $name);
            self::assertStringContainsString('/versions/' . $name . '/id/' . $menu->getId() . '/', $address);
        }
        self::assertSame('Versions', $this->at($page, 'shell', 'page'));
        self::assertSame(1, $this->at($page, 'data', 'selectedStore'));
        self::assertStringContainsString('Hryvinskyi_MegaMenuAdminUi/js/admin-pages/versions', $this->html());
    }

    public function testWithoutAMenuInTheAddressThePageOpensForAMenuOfTheShop(): void
    {
        $page = $this->open(self::PAGE);

        self::assertContains($this->at($page, 'data', 'menu', 'name'), ShopMenus::names());
    }

    public function testAnAddressNamingAMenuTheShopDoesNotHaveIsNotFound(): void
    {
        $this->httpRequest()->setMethod(HttpRequest::METHOD_GET);
        $this->dispatch(self::PAGE . '/menu/987654321');

        self::assertSame(self::NOT_FOUND, $this->httpResponse()->getHttpResponseCode());
    }

    /**
     * The kind of each change of the tree the document lists for a version, or null when it compares the version
     * with nothing
     *
     * @param array<mixed> $page
     * @param mixed $version
     * @return list<mixed>|null
     */
    private function kindsOfChange(array $page, mixed $version): ?array
    {
        if ($this->at($version, 'comparedWith') === null) {
            return null;
        }
        $changes = $this->at($page, 'data', 'changes');
        self::assertIsArray($changes);
        $own = array_filter(
            $changes,
            fn (mixed $change): bool => $this->at($change, 'version') === $this->at($version, 'id')
        );

        return array_values(array_map(fn (mixed $change): mixed => $this->at($change, 'kind'), $own));
    }

    /**
     * Open the page at an address and read its island's document
     *
     * @param string $address
     * @return array<mixed>
     */
    private function open(string $address): array
    {
        $this->httpRequest()->setMethod(HttpRequest::METHOD_GET);
        $this->dispatch($address);
        self::assertSame(200, $this->httpResponse()->getHttpResponseCode(), $this->html());

        return $this->islandPage($this->html(), self::ISLAND);
    }

    /**
     * The menu this test's page is opened for
     *
     * @return MenuInterface
     */
    private function openedMenu(): MenuInterface
    {
        self::assertInstanceOf(MenuInterface::class, $this->menu);

        return $this->menu;
    }

    /**
     * The page as the last request rendered it
     *
     * @return string
     */
    private function html(): string
    {
        return (string) $this->httpResponse()->getBody();
    }
}
