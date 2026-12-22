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
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\Cms\Test\Fixture\Page as PageFixture;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The editor's two endpoints, through their addresses: the draft of a menu is answered with the revision a save
 * must carry, a save made against that revision is stored and answers the next one with the headers a publish would
 * now take, and the refusals a screen that saves by itself must tell apart come back as their own codes, a refused
 * tree, Design or placement with the path of the value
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
    private const DESIGN = ['align' => 'left'];
    private const IN_THE_HEADER = ['place' => MenuInterface::PLACE_HEADER, 'storeIds' => [self::DEFAULT_STORE_VIEW]];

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
            'design' => self::DESIGN,
            'placement' => self::IN_THE_HEADER,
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
        self::assertSame(
            ['left', self::IN_THE_HEADER],
            [$this->at($again, 'design', 'align'), $this->at($again, 'placement')],
            'the Design and the placement load as they were saved, beside the tree'
        );
    }

    #[DataFixture(PageFixture::class, ['identifier' => 'mm-size-guide', 'title' => 'Size guide'])]
    public function testReloadAfterSaveNamesARemovedPageInItsOriginalDropdownUntilPublication(): void
    {
        $id = $this->menu()->getId();
        $parser = $this->testObjects()->get(TreeParserInterface::class);
        self::assertInstanceOf(TreeParserInterface::class, $parser);
        $first = '{"id":"i_totes","k":"item","t":{"*":"Totes"},"link":{"k":"none"}}';
        $guide = '{"id":"i_42","k":"item","link":{"k":"cms","id":"mm-size-guide"}}';
        $bar = '{"v":1,"kids":[{"id":"i_bags","k":"item","t":{"*":"%s"},"link":{"k":"none"},'
            . '"sub":"drop","kids":[%s]}]}';
        ShopMenus::saveDraft($id, $parser->parse(sprintf($bar, 'Bags', $first . ',' . $guide)));
        ShopMenus::publish($id);
        $draft = $this->read($this->address(self::LOAD, $id));
        $this->post($this->address(self::SAVE, $id), $this->body(
            sprintf($bar, 'Luggage', $first),
            self::DESIGN,
            self::IN_THE_HEADER,
            $this->at($draft, 'revision')
        ));

        $versionId = $this->at($draft, 'version', 'id');
        self::assertIsInt($versionId);
        $address = $this->address(self::LOAD, $id) . '/version/' . $versionId;
        $loaded = $this->read($address);
        $base = $this->at($loaded, 'comparisonBase');
        self::assertSame('Size guide', $this->at($base, 'linked', 0, 'name'));
        self::assertIsArray($base);
        self::assertSame('Bags', $this->titleIn($base));
        $before = $this->at($base, 'tree');
        self::assertIsString($before);
        self::assertSame('i_42', $this->at(json_decode($before, true), 'kids', 0, 'kids', 1, 'id'));
        $changes = $this->at($loaded, 'changes', 'tree');
        self::assertIsArray($changes);
        $removed = array_column($changes, null, 'kind');
        self::assertSame(
            ['i_42', 'i_bags', 1],
            [
                $this->at($removed, 'removed', 'partId'),
                $this->at($removed, 'removed', 'holderId'),
                $this->at($removed, 'removed', 'position'),
            ]
        );

        ShopMenus::publish($id);
        $published = $this->read($address);
        self::assertSame([], $this->at($published, 'changes', 'tree'));
        self::assertSame($this->at($loaded, 'tree'), $this->at($published, 'comparisonBase', 'tree'));
        self::assertSame([], $this->at($published, 'comparisonBase', 'linked'));
    }

    public function testACampaignLoadsAsTheRegularMenuWithItsChangesLaidOverItAndItsOwnRevision(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => [], 'Wallets' => []]);
        ShopMenus::publish($menu->getId());
        ShopMenus::campaign($menu->getId(), 'Black Friday', 'Wallets', '2030-11-27 00:00:00', '2030-12-01 00:00:00');
        $campaign = $this->campaignOf($menu->getId());

        $loaded = $this->read(
            $this->address(self::LOAD, $menu->getId()) . '/version/' . $campaign->getId()
        );

        $tree = $this->at($loaded, 'tree');
        self::assertIsString($tree, (string) json_encode($loaded));
        $changes = $this->at($loaded, 'changes', 'tree');
        self::assertIsArray($changes, (string) json_encode($loaded));
        self::assertSame(
            [
                ['Wallets', 'Bags'],
                ['id' => $campaign->getId(), 'kind' => 'campaign', 'name' => 'Black Friday'],
                $campaign->getRevision(),
                ['moved'],
            ],
            [
                array_column(array_column((array) $this->at(json_decode($tree, true), 'kids'), 't'), '*'),
                [
                    'id' => $this->at($loaded, 'version', 'id'),
                    'kind' => $this->at($loaded, 'version', 'kind'),
                    'name' => $this->at($loaded, 'version', 'name'),
                ],
                $this->at($loaded, 'revision'),
                array_column($changes, 'kind'),
            ]
        );
    }

    public function testAViewerGetsAPreviewOfTheLoadedCampaignWithoutChangingTheDraft(): void
    {
        $id = $this->menu()->getId();
        ShopMenus::draft($id, ['Bags' => [], 'Wallets' => []]);
        ShopMenus::publish($id);
        ShopMenus::campaign($id, 'Sale', 'Wallets', '2030-11-27 00:00:00', '2030-12-01 00:00:00');
        ShopMenus::draft($id, ['Unpublished' => []]);
        $this->deny(self::MENUS);

        $loaded = $this->read($this->address(self::LOAD, $id) . '/version/' . $this->campaignOf($id)->getId());
        $token = $this->at($loaded, 'previewToken');
        self::assertIsString($token);
        $drafts = Bootstrap::getObjectManager()->get(KeptDraftsInterface::class);
        self::assertInstanceOf(KeptDraftsInterface::class, $drafts);
        $content = $drafts->contentOf($token, $id);
        self::assertNotNull($content);
        $parser = Bootstrap::getObjectManager()->get(TreeParserInterface::class);
        self::assertInstanceOf(TreeParserInterface::class, $parser);
        self::assertSame($this->at($loaded, 'tree'), $parser->print($content->getTree()));
        self::assertSame($this->at($loaded, 'design'), $content->getDesign()->toArray());
        self::assertSame($this->at($loaded, 'placement', 'storeIds'), $content->getPlacement()?->getStoreIds());
        self::assertSame(['Unpublished'], ShopMenus::draftBar($id));
    }

    public function testASaveAgainstARevisionAnotherSaveHasUsedIsRefusedAndTheOtherOneStands(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');
        $this->post($this->address(self::SAVE, $menu->getId()), [
            'tree' => sprintf(self::BAR, 'Luggage'),
            'design' => self::DESIGN,
            'placement' => self::IN_THE_HEADER,
            'revision' => $revision,
        ]);

        $answer = $this->post(
            $this->address(self::SAVE, $menu->getId()),
            $this->body(sprintf(self::BAR, 'Rucksacks'), self::DESIGN, self::IN_THE_HEADER, $revision),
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
            $this->body(self::EMPTY_REQUIRED_FIELD, self::DESIGN, self::IN_THE_HEADER, $revision),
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
            'design' => self::DESIGN,
            'placement' => self::IN_THE_HEADER,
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
            'design' => self::DESIGN,
            'placement' => self::IN_THE_HEADER,
            'revision' => $revision,
        ]);

        self::assertSame(self::NO_ACCESS, $response->getHttpResponseCode());
        self::assertSame(['Bags'], ShopMenus::draftBar($menu->getId()));
    }

    public function testADesignTheEngineRefusesIsAnsweredWithThePathOfTheValueAndNothingIsStored(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');

        $answer = $this->post(
            $this->address(self::SAVE, $menu->getId()),
            $this->body(sprintf(self::BAR, 'Luggage'), ['hl' => 'red'], self::IN_THE_HEADER, $revision),
            self::REFUSED
        );

        self::assertSame(
            [['refused' => 'invalid_design', 'path' => 'design.hl'], ['Bags']],
            [$answer, ShopMenus::draftBar($menu->getId())]
        );
    }

    public function testAPlacementTheEngineRefusesIsAnsweredWithThePathOfTheValueAndNothingIsStored(): void
    {
        $menu = $this->menu();
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');

        $answer = $this->post(
            $this->address(self::SAVE, $menu->getId()),
            $this->body(
                sprintf(self::BAR, 'Luggage'),
                self::DESIGN,
                ['place' => MenuInterface::PLACE_HEADER, 'storeIds' => []],
                $revision
            ),
            self::REFUSED
        );

        self::assertSame(
            [['refused' => 'invalid_placement', 'path' => 'placement.stores'], ['Bags']],
            [$answer, ShopMenus::draftBar($menu->getId())]
        );
    }

    public function testASaveAnswersTheHeadersAPublishWouldTakeWithTheMenuThatHoldsEachNow(): void
    {
        $holder = $this->menu();
        ShopMenus::draft($holder->getId(), ['Bags' => []]);
        ShopMenus::publish($holder->getId());
        $menu = ShopMenus::create('Sale menu', MenuInterface::PLACE_MANUAL, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($menu->getId(), ['Sale' => []]);
        $revision = $this->at($this->read($this->address(self::LOAD, $menu->getId())), 'revision');

        $saved = $this->post(
            $this->address(self::SAVE, $menu->getId()),
            $this->body(sprintf(self::BAR, 'Sale'), self::DESIGN, self::IN_THE_HEADER, $revision)
        );

        self::assertSame(
            [['storeId' => self::DEFAULT_STORE_VIEW, 'heldBy' => ['id' => $holder->getId(), 'name' => 'Main menu']]],
            $this->at($saved, 'headers'),
            (string) json_encode($saved)
        );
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
     * The one campaign of a menu
     *
     * @param int $menuId
     * @return VersionInterface
     */
    private function campaignOf(int $menuId): VersionInterface
    {
        $versions = Bootstrap::getObjectManager()->get(MenuVersionsInterface::class);
        self::assertInstanceOf(MenuVersionsInterface::class, $versions);
        $campaigns = array_values(array_filter(
            $versions->listOf($menuId),
            static fn (VersionInterface $version): bool => $version->getKind() === VersionInterface::KIND_CAMPAIGN
        ));
        self::assertCount(1, $campaigns);

        return $campaigns[0];
    }

    /**
     * The body of a save: the tree, the Design and the placement the editor holds, and the revision it read
     *
     * @param string $tree
     * @param array<string, mixed> $design
     * @param array{place: string, storeIds: list<int>} $placement
     * @param mixed $revision
     * @return array<string, mixed>
     */
    private function body(string $tree, array $design, array $placement, mixed $revision): array
    {
        return ['tree' => $tree, 'design' => $design, 'placement' => $placement, 'revision' => $revision];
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
