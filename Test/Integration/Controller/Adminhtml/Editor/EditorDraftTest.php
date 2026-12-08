<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The editor's two endpoints, through their addresses: the draft of a menu is answered with the revision a save
 * must carry, a save made against that revision is stored and answers the next one, and the two refusals a screen
 * that saves by itself must tell apart come back as their own codes
 *
 * A save writes a draft and nothing else: what the storefront is given stays what was published. An admin who may
 * see the module but not change menus is refused the save; the parent class adds the access tests of the load.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorDraftTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const LOAD = 'backend/hryvinskyi_mega_menu/editor/load';
    private const SAVE = 'backend/hryvinskyi_mega_menu/editor/save';
    private const MENUS = 'Hryvinskyi_MegaMenu::menus';
    private const DEFAULT_STORE_VIEW = 1;
    private const NO_ACCESS = 403;
    private const REFUSED = 422;
    private const SAVED_BY_SOMEONE_ELSE = 409;

    /** A bar of one item, titled */
    private const BAR = '{"v":1,"kids":[{"id":"i_bags","k":"item","t":{"*":"%s"},"link":{"k":"none"}}]}';

    /** A panel holding a CMS block that names no block: a tree the engine refuses */
    private const EMPTY_REQUIRED_FIELD = '{"v":1,"kids":[{"id":"i_bags","k":"item","link":{"k":"none"},'
        . '"sub":"mega","kids":[{"id":"c_1","k":"col","w":12,"kids":[{"id":"b_1","k":"cms"}]}]}]}';

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::LOAD;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testADraftLoadsWithItsRevisionAndASaveMadeAgainstItIsWhatLoadsNext(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);

        $loaded = $this->read($this->address(self::LOAD, $menu->getId()));
        $revision = $this->at($loaded, 'revision');
        self::assertIsInt($revision, (string) json_encode($loaded));
        $saved = $this->post($this->address(self::SAVE, $menu->getId()), [
            'tree' => sprintf(self::BAR, 'Luggage'),
            'revision' => $revision,
        ]);

        $again = $this->read($this->address(self::LOAD, $menu->getId()));
        self::assertSame(
            ['Bags', $revision + 1, $revision + 1, ['Luggage']],
            [
                $this->titleIn($loaded),
                $this->at($saved, 'revision'),
                $this->at($again, 'revision'),
                ShopMenus::draftBar($menu->getId()),
            ]
        );
        self::assertSame('Luggage', $this->titleIn($again));
    }

    public function testASaveAgainstARevisionAnotherSaveHasUsedIsRefusedAndTheOtherOneStands(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');
        $this->post($this->address(self::SAVE, $menu->getId()), [
            'tree' => sprintf(self::BAR, 'Luggage'),
            'revision' => $revision,
        ]);

        $answer = $this->post(
            $this->address(self::SAVE, $menu->getId()),
            ['tree' => sprintf(self::BAR, 'Rucksacks'), 'revision' => $revision],
            self::SAVED_BY_SOMEONE_ELSE
        );

        self::assertSame(['refused' => 'stale_draft'], $answer);
        self::assertSame(['Luggage'], ShopMenus::draftBar($menu->getId()));
    }

    public function testATreeTheEngineRefusesIsAnsweredWithThePlaceOfTheFaultAndNothingIsStored(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');

        $answer = $this->post(
            $this->address(self::SAVE, $menu->getId()),
            ['tree' => self::EMPTY_REQUIRED_FIELD, 'revision' => $revision],
            self::REFUSED
        );

        self::assertSame(
            ['refused' => 'invalid_tree', 'path' => 'kids[0].kids[0].kids[0].ident'],
            $answer
        );
        self::assertSame(['Bags'], ShopMenus::draftBar($menu->getId()));
    }

    public function testASavedDraftLeavesTheStorefrontPrintingWhatWasPublished(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        ShopMenus::publish($menu->getId());
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');

        $this->post($this->address(self::SAVE, $menu->getId()), [
            'tree' => sprintf(self::BAR, 'Luggage'),
            'revision' => $revision,
        ]);

        self::assertSame(
            [['Bags'], ['Luggage']],
            [$this->printedBar($menu->getId()), ShopMenus::draftBar($menu->getId())],
            'the storefront is given the published bar while the draft holds what was just saved'
        );
    }

    public function testAnAdminWhoMayNotChangeMenusIsRefusedTheSaveAndNothingIsStored(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');
        $this->deny(self::MENUS);

        $response = $this->send($this->address(self::SAVE, $menu->getId()), [
            'tree' => sprintf(self::BAR, 'Luggage'),
            'revision' => $revision,
        ]);

        self::assertSame(self::NO_ACCESS, $response->getHttpResponseCode());
        self::assertSame(['Bags'], ShopMenus::draftBar($menu->getId()));
    }

    /**
     * A menu in the header of the default store view
     *
     * @return MenuInterface
     */
    private function menu(): MenuInterface
    {
        return ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
    }

    /**
     * An endpoint's address for one menu, as the page builds it: the menu's id a segment of the path
     *
     * @param string $endpoint
     * @param int $menuId
     * @return string
     */
    private function address(string $endpoint, int $menuId): string
    {
        return $endpoint . '/id/' . $menuId;
    }

    /**
     * The title of the first item of the tree an answer carries
     *
     * @param array<mixed> $answer
     * @return mixed
     */
    private function titleIn(array $answer): mixed
    {
        $tree = $this->at($answer, 'tree');
        self::assertIsString($tree, (string) json_encode($answer));

        return $this->at(json_decode($tree, true), 'kids', 0, 't', '*');
    }

    /**
     * The titles of the bar the storefront is given for the default store view, in their order
     *
     * @param int $menuId
     * @return list<string>
     */
    private function printedBar(int $menuId): array
    {
        $lookup = Bootstrap::getObjectManager()->get(WrittenMenuLookupInterface::class);
        self::assertInstanceOf(WrittenMenuLookupInterface::class, $lookup);
        $written = $lookup->writtenMenuOf($menuId, self::DEFAULT_STORE_VIEW);
        self::assertNotNull($written, 'the published menu was written for the store view it serves');

        return array_map(
            static fn (WrittenEntryInterface $entry): string => $entry->getTitle(),
            $written->getEntries()
        );
    }
}
