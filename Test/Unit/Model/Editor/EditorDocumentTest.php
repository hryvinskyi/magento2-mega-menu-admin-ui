<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\AskedPublish;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\BarCategories;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedChanges;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedVersion;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\FirstPublishCount;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PendingPublish;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Version\CampaignVersionContent;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Version\DraftVersionContent;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\VersionChoices;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\ChangeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\FieldChangeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeChangeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeChangeKind;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Menu\DesignChangeListInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use Hryvinskyi\MegaMenuApi\Api\Tree\TreeChangeListInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeChangesInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\PublishingScheduleInterface;
use Hryvinskyi\StorefrontPreviewAdminUi\Model\EditorOrigin;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\Stdlib\DateTime\TimezoneInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedBarType;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedFamilies;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DesignAndPlacement;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorStores;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\MediaBrowser;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\ViewAsPages;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedKinds;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\LinkedNames;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\HeaderTakeover;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPreviews;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\RuledParts;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StartingValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StorefrontFileAddressInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuLoadingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldChoiceInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldConditionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldType;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\KindDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\ReferenceDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\StartingPartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\SubmenuDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\KindDescriptionsInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\PageTypesInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressProviderInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\LinkedThingInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\LinkedThingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Rule\RuleTryingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Storefront\BarTypeInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use Hryvinskyi\MegaMenuApi\Api\Tree\Place;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\UiFormElements\Api\CategoryTreeOptionsProviderInterface;
use Magento\Customer\Api\Data\GroupInterface;
use Magento\Customer\Api\GroupManagementInterface;
use Magento\Framework\App\Request\Http;
use Magento\Framework\AuthorizationInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Clock\ClockInterface;

/**
 * The document the editor's page hands its island: which menu is open and which draft of it is edited, what the
 * admin may do, and what every kind of the shop says about itself
 *
 * The engine's contracts are test doubles, so each case says what the engine answers and what the document then
 * carries. A description travels as plain data: the fields of a kind in one list, each saying which record it stands
 * inside, and the values a field offers in a list of their own, each naming its field — a shape that carries a
 * record nested however deeply without a nesting the document cannot hold.
 *
 * @phpstan-import-type DocumentShape from EditorDocument
 * @phpstan-import-type KindShape from DescribedKinds
 * @phpstan-import-type SubmenuShape from DescribedKinds
 * @phpstan-import-type ReferenceShape from DescribedKinds
 * @phpstan-import-type FieldShape from DescribedKinds
 */
class EditorDocumentTest extends TestCase
{
    private const MENU = 7;
    private const ENGLISH = 1;
    private const TRADE = 2;
    private const DEFAULT_STORE_VIEW = self::ENGLISH;
    private const NOW = '2026-11-20 12:00:00';
    private const COLOURS = [
        'ink' => '#231f1a',
        'bar' => '#f3eee6',
        'panel' => '#fbf8f3',
        'soft' => '#6f665b',
        'accent' => '#a13a1c',
    ];

    /** @var list<KindDescriptionInterface> */
    private array $parts = [];

    /** @var list<SubmenuDescriptionInterface> */
    private array $submenus = [];

    /** @var list<ReferenceDescriptionInterface> */
    private array $references = [];

    /**
     * Whether the admin may change menus
     *
     * @var bool
     */
    private bool $mayChange = true;

    /**
     * Whether the admin may publish menus
     *
     * @var bool
     */
    private bool $mayPublish = true;

    /**
     * The store views whose header publishing this menu would give it
     *
     * @var list<int>
     */
    private array $takenHeaders = [];

    /**
     * The menu whose header each store view shows now, by store view
     *
     * @var array<int, int|null>
     */
    private array $headerHolders = [];

    /**
     * What writes the preview addresses; none in a shop that has no storefront to render a draft
     *
     * @var PreviewAddressInterface|null
     */
    private ?PreviewAddressInterface $addresses = null;

    /**
     * What the draft links to, as each store view names it
     *
     * @var array<int, list<LinkedThingInterface>>
     */
    private array $linked = [];

    /** @var array<int, list<LinkedThingInterface>> */
    private array $campaignLinks = [];

    /**
     * The Design the draft holds, as stored
     *
     * @var array<string, string|bool|array<string, string>>
     */
    private array $draftDesign = ['align' => 'center'];

    /**
     * Where the draft places the menu; where the menu is now when a test says nothing
     *
     * @var MenuPlacementInterface|null
     */
    private ?MenuPlacementInterface $draftPlacement = null;

    /**
     * The Design of the regular version in effect; null for a menu never published
     *
     * @var array<string, string|bool|array<string, string>>|null
     */
    private ?array $liveDesign = ['align' => 'center'];

    /**
     * When the pictures of a panel load, by store view
     *
     * @var array<int, string>
     */
    private array $pictureSettings = [];

    /**
     * When the submenus load, by store view
     *
     * @var array<int, string>
     */
    private array $submenuSettings = [];

    /**
     * Whether the admin may use the media gallery
     *
     * @var bool
     */
    private bool $mayBrowseMedia = true;

    /**
     * The theme family of each store view
     *
     * @var array<int, ThemeFamilyInterface>
     */
    private array $familiesOfStores = [];

    /**
     * Every theme family of the shop
     *
     * @var list<ThemeFamilyInterface>
     */
    private array $allFamilies = [];

    /**
     * The instant each store view's clock reads, in that store view's own zone
     *
     * @var array<int, string>
     */
    private array $storeDays = [];

    /**
     * The accent swatches as configured, by name
     *
     * @var array<string, array{name: string, value: string}>
     */
    private array $swatches = [];

    /**
     * The versions of the shop a test names by id, besides the draft and the regular version in effect
     *
     * @var array<int, VersionInterface>
     */
    private array $versionsById = [];

    /**
     * Every version of the menu, as the engine lists them
     *
     * @var list<VersionInterface>
     */
    private array $allVersions = [];

    /**
     * The publish of the menu that waits for its time; none when a test gives none
     *
     * @var VersionInterface|null
     */
    private ?VersionInterface $pendingVersion = null;

    /**
     * The locale each store view is written in, by store view
     *
     * @var array<int, string>
     */
    private array $locales = [];

    /**
     * The name each tree of a test is known by, by the tree's object id
     *
     * @var array<int, string>
     */
    private array $treeNames = [];

    public function testTheDocumentNamesTheMenuAndTheDraftBeingEdited(): void
    {
        $document = $this->document($this->menu([self::TRADE, self::ENGLISH]));

        self::assertSame(
            [
                'id' => self::MENU,
                'code' => 'main-menu',
                'name' => 'Main menu',
                'storeIds' => [self::ENGLISH, self::TRADE],
            ],
            $document['menu']
        );
        self::assertSame(['version' => 31, 'revision' => 5], $document['draft']);
    }

    public function testAMenuThatServesNoStoreViewIsEditedForTheShopsDefaultStoreView(): void
    {
        $document = $this->document($this->menu([]));

        self::assertSame([self::DEFAULT_STORE_VIEW], $document['menu']['storeIds']);
    }

    public function testAStoreViewTheShopNoLongerHasIsNotOneTheMenuIsEditedFor(): void
    {
        $document = $this->document($this->menu([self::ENGLISH, 99]));

        self::assertSame([self::ENGLISH], $document['menu']['storeIds']);
    }

    /**
     * @return array<string, array{0: bool, 1: bool}>
     */
    public static function permissions(): array
    {
        return [
            'an admin who may change menus but not publish them' => [true, false],
            'an admin who may publish menus but not change them' => [false, true],
        ];
    }

    #[DataProvider('permissions')]
    public function testWhatTheAdminMayDoFollowsEachPermissionOnItsOwn(bool $mayChange, bool $mayPublish): void
    {
        $this->mayChange = $mayChange;
        $this->mayPublish = $mayPublish;

        $document = $this->document($this->menu([self::ENGLISH]));

        self::assertSame(['change' => $mayChange, 'publish' => $mayPublish], $document['may']);
    }

    public function testEachStoreViewPublishingWouldGiveTheMenuIsCarriedWithTheMenuThatHoldsItsHeaderNow(): void
    {
        $this->takenHeaders = [self::ENGLISH, self::TRADE];
        $this->headerHolders = [self::ENGLISH => null, self::TRADE => 9];

        $document = $this->document($this->menu([self::ENGLISH, self::TRADE]));

        self::assertSame(
            [
                ['storeId' => self::ENGLISH, 'heldBy' => null],
                ['storeId' => self::TRADE, 'heldBy' => ['id' => 9, 'name' => 'Main menu']],
            ],
            $document['headers']
        );
    }

    public function testAPreviewAddressIsCarriedForEachStoreViewTheMenuServesBesideTheMenuAndNotInsideIt(): void
    {
        $writer = $this->createStub(PreviewAddressInterface::class);
        $writer->method('urlOf')->willReturnCallback(
            static fn (int $menuId, int $storeId, string $origin): string
                => "https://shop.test/preview/$menuId/$storeId?o=$origin"
        );
        $this->addresses = $writer;

        $document = $this->document($this->menu([self::TRADE, self::ENGLISH]));

        self::assertSame(
            [
                ['storeId' => self::ENGLISH, 'address' => 'https://shop.test/preview/7/1?o=https://admin.shop.test'],
                ['storeId' => self::TRADE, 'address' => 'https://shop.test/preview/7/2?o=https://admin.shop.test'],
            ],
            $document['previews']
        );
        self::assertArrayNotHasKey('previews', $document['menu'], 'the document’s depth has no room for it there');
    }

    public function testWhatTheDraftLinksToIsCarriedAsEachStoreViewTheMenuServesNamesIt(): void
    {
        $this->linked = [
            self::ENGLISH => [$this->thing(['k' => 'cat', 'id' => 11], 'Bags', 'https://shop.test/bags.html', 92)],
            self::TRADE => [
                $this->thing(['k' => 'cat', 'id' => 11], 'Bulk bags', 'https://trade.test/bags.html', 40),
                $this->thing(['k' => 'cms', 'id' => 'about-us'], 'About us', 'https://trade.test/about-us', null),
            ],
        ];

        $document = $this->document($this->menu([self::TRADE, self::ENGLISH]));

        self::assertSame(
            [
                [
                    'storeId' => self::ENGLISH,
                    'reference' => ['k' => 'cat', 'id' => 11],
                    'name' => 'Bags',
                    'address' => 'https://shop.test/bags.html',
                    'products' => 92,
                ],
                [
                    'storeId' => self::TRADE,
                    'reference' => ['k' => 'cat', 'id' => 11],
                    'name' => 'Bulk bags',
                    'address' => 'https://trade.test/bags.html',
                    'products' => 40,
                ],
                [
                    'storeId' => self::TRADE,
                    'reference' => ['k' => 'cms', 'id' => 'about-us'],
                    'name' => 'About us',
                    'address' => 'https://trade.test/about-us',
                    'products' => null,
                ],
            ],
            $document['linked']
        );
    }

    public function testAKindOfPartIsCarriedWithItsPlacesWhatItStartsWithAndEveryFieldItHas(): void
    {
        $this->parts = [
            $this->kind(
                'item',
                'Item',
                [
                    $this->field('t', 'Title', FieldType::Titles, group: 'Title and link', fallbackField: 'link'),
                    $this->field(
                        'link',
                        'Leads to',
                        FieldType::Reference,
                        required: true,
                        accepts: ['cat', 'url'],
                        group: 'Title and link'
                    ),
                    $this->field('badge', 'Badge', FieldType::Text, maxLength: 40, group: 'Emphasis'),
                ],
                [Place::TopLevel, Place::Dropdown],
                submenuField: 'sub',
                startingValues: ['sub' => 'none'],
                startingChildren: ['col'],
                icon: 'label'
            ),
        ];

        $kind = $this->document($this->menu([self::ENGLISH]))['partKinds'][0];

        self::assertSame(
            [
                'code' => 'item',
                'label' => 'Item',
                'icon' => 'label',
                'places' => ['top', 'dropdown'],
                'placeOfChildren' => null,
                'submenuField' => 'sub',
                'startingValues' => ['sub' => 'none'],
                'startingChildren' => ['col'],
                'fields' => [
                    [
                        'in' => '',
                        'name' => 't',
                        'label' => 'Title',
                        'group' => 'Title and link',
                        'type' => 'titles',
                        'required' => false,
                        'maxLength' => null,
                        'minimum' => null,
                        'maximum' => null,
                        'keyField' => null,
                        'accepts' => [],
                        'fallbackField' => 'link',
                    ],
                    [
                        'in' => '',
                        'name' => 'link',
                        'label' => 'Leads to',
                        'group' => 'Title and link',
                        'type' => 'reference',
                        'required' => true,
                        'maxLength' => null,
                        'minimum' => null,
                        'maximum' => null,
                        'keyField' => null,
                        'accepts' => ['cat', 'url'],
                    ],
                    [
                        'in' => '',
                        'name' => 'badge',
                        'label' => 'Badge',
                        'group' => 'Emphasis',
                        'type' => 'text',
                        'required' => false,
                        'maxLength' => 40,
                        'minimum' => null,
                        'maximum' => null,
                        'keyField' => null,
                        'accepts' => [],
                    ],
                ],
                'choices' => [],
                'shownWhen' => [],
                'designFields' => [],
                'designChoices' => [],
                'designShownWhen' => [],
            ],
            $kind
        );
    }

    public function testTheFieldsOfARecordAreCarriedBesideTheirOwnersNamingTheRecordTheyStandIn(): void
    {
        $this->parts = [
            $this->kind(
                'cats',
                'Subcategories of a category',
                [
                    $this->field(
                        'ov',
                        'Categories given a title of their own',
                        FieldType::RecordList,
                        keyField: 'c',
                        fields: [
                            $this->field('c', 'Category', FieldType::Reference, accepts: ['cat']),
                            $this->field(
                                'style',
                                'Style',
                                FieldType::Record,
                                fields: [$this->field('bold', 'Bold', FieldType::Flag)]
                            ),
                        ]
                    ),
                ],
                [Place::Column]
            ),
        ];

        $fields = $this->document($this->menu([self::ENGLISH]))['partKinds'][0]['fields'];

        self::assertSame(
            [
                ['', 'ov', 'records', 'c'],
                ['ov', 'c', 'reference', null],
                ['ov', 'style', 'record', null],
                ['ov.style', 'bold', 'flag', null],
            ],
            array_map(
                static fn (array $field): array => [
                    $field['in'],
                    $field['name'],
                    $field['type'],
                    $field['keyField'],
                ],
                $fields
            )
        );
    }

    public function testTheValuesAFieldOffersAreCarriedInTheirOrderEachNamingTheFieldItBelongsToByItsPlace(): void
    {
        $this->parts = [
            $this->kind(
                'cats',
                'Subcategories of a category',
                [
                    $this->field('sort', 'Order', FieldType::Choice, choices: ['position' => 'The catalogue’s own']),
                    $this->field(
                        'ov',
                        'Categories given a title of their own',
                        FieldType::RecordList,
                        fields: [
                            $this->field('show', 'Shown as', FieldType::Choice, choices: [
                                'links' => 'Links',
                                'tiles' => 'Tiles',
                            ]),
                        ]
                    ),
                ],
                [Place::Column]
            ),
        ];

        $choices = $this->document($this->menu([self::ENGLISH]))['partKinds'][0]['choices'];

        self::assertSame(
            [
                ['at' => 0, 'in' => '', 'field' => 'sort', 'value' => 'position', 'label' => 'The catalogue’s own'],
                ['at' => 2, 'in' => 'ov', 'field' => 'show', 'value' => 'links', 'label' => 'Links'],
                ['at' => 2, 'in' => 'ov', 'field' => 'show', 'value' => 'tiles', 'label' => 'Tiles'],
            ],
            $choices
        );
    }

    public function testEachNumbersOwnRangeIsCarriedWithIt(): void
    {
        $this->parts = [
            $this->kind(
                'col',
                'Column',
                [$this->field('w', 'Width in twelfths', FieldType::Number, required: true, minimum: 1, maximum: 12)],
                [Place::Panel],
                placeOfChildren: Place::Column
            ),
        ];

        $kind = $this->document($this->menu([self::ENGLISH]))['partKinds'][0];

        self::assertSame(
            ['placeOfChildren' => 'column', 'minimum' => 1, 'maximum' => 12, 'required' => true],
            [
                'placeOfChildren' => $kind['placeOfChildren'],
                'minimum' => $kind['fields'][0]['minimum'],
                'maximum' => $kind['fields'][0]['maximum'],
                'required' => $kind['fields'][0]['required'],
            ]
        );
    }

    /**
     * What a starting value may hold, as the document carries it: a text, a number, a flag, and a nesting of those
     *
     * A value the document cannot hold is left out, so a kind whose starting values it cannot carry is still edited:
     * a new part of it starts without that field, and the engine refuses the save until the person fills it in.
     *
     * @return array<string, array{0: mixed, 1: bool}>
     */
    public static function startingValues(): array
    {
        return [
            'a text' => ['none', true],
            'a whole number' => [12, true],
            'a flag' => [false, true],
            'an object of texts' => [['*' => 'Sale'], true],
            'an object of objects' => [['wide' => ['lg' => true]], true],
            'an object' => [new \stdClass(), false],
            'an object inside an object of texts' => [['k' => new \stdClass()], false],
        ];
    }

    /**
     * @param mixed $value
     * @param bool $carried
     * @return void
     */
    #[DataProvider('startingValues')]
    public function testAStartingValueTheDocumentCannotHoldIsLeftOut(mixed $value, bool $carried): void
    {
        $this->parts = [
            $this->kind('item', 'Item', [], [Place::TopLevel], startingValues: ['sub' => 'none', 'x' => $value]),
        ];

        $starting = $this->document($this->menu([self::ENGLISH]))['partKinds'][0]['startingValues'];

        self::assertSame($carried ? ['sub' => 'none', 'x' => $value] : ['sub' => 'none'], $starting);
    }

    public function testAShapeOfSubmenuIsCarriedWithWhereItOpensAndWhatItStartsOutHolding(): void
    {
        $this->submenus = [
            $this->submenu(
                'mega',
                'A panel',
                [Place::TopLevel],
                maxDepth: 1,
                requiredFields: ['src'],
                placeOfChildren: Place::Panel,
                startingParts: [
                    $this->startingPart('col', ['w' => 3], [
                        $this->startingPart('cats', ['t' => ['*' => 'Categories']], ofItemCategory: true),
                    ]),
                    $this->startingPart('col', ['w' => 9]),
                ]
            ),
            $this->submenu('none', 'Nothing', [Place::TopLevel, Place::Dropdown]),
        ];

        $shapes = $this->document($this->menu([self::ENGLISH]))['submenuShapes'];

        self::assertSame(
            [
                [
                    'code' => 'mega',
                    'label' => 'A panel',
                    'places' => ['top'],
                    'maxDepth' => 1,
                    'requiredFields' => ['src'],
                    'placeOfChildren' => 'panel',
                    'startingParts' => [
                        ['under' => null, 'kind' => 'col', 'values' => ['w' => 3], 'ofItemCategory' => false],
                        [
                            'under' => 0,
                            'kind' => 'cats',
                            'values' => ['t' => ['*' => 'Categories']],
                            'ofItemCategory' => true,
                        ],
                        ['under' => null, 'kind' => 'col', 'values' => ['w' => 9], 'ofItemCategory' => false],
                    ],
                ],
                [
                    'code' => 'none',
                    'label' => 'Nothing',
                    'places' => ['top', 'dropdown'],
                    'maxDepth' => null,
                    'requiredFields' => [],
                    'placeOfChildren' => null,
                    'startingParts' => [],
                ],
            ],
            $shapes
        );
    }

    public function testAKindOfReferenceIsCarriedWithTheFieldsItHasBesideTheOneNamingItsKind(): void
    {
        $this->references = [
            $this->reference('cat', 'A category', [
                $this->field('c', 'Category', FieldType::Text, required: true, maxLength: 20),
            ]),
            $this->reference('none', 'No link'),
        ];

        $kinds = $this->document($this->menu([self::ENGLISH]))['referenceKinds'];

        self::assertSame(
            [
                ['cat', 'A category', [['', 'c', 'text', true, 20]], []],
                ['none', 'No link', [], []],
            ],
            array_map(
                static fn (array $kind): array => [
                    $kind['code'],
                    $kind['label'],
                    array_map(
                        static fn (array $field): array => [
                            $field['in'],
                            $field['name'],
                            $field['type'],
                            $field['required'],
                            $field['maxLength'],
                        ],
                        $kind['fields']
                    ),
                    $kind['choices'],
                ],
                $kinds
            )
        );
    }

    public function testTheDraftsDesignAndPlacementAreCarriedWithTheSettingsOfWhatLoadsLater(): void
    {
        $this->draftDesign = ['align' => 'left', 'hl' => '#7a4b1f', 'images' => '', 'from' => ['hyva' => 'xl']];
        $this->draftPlacement = $this->placement(MenuInterface::PLACE_MANUAL, [self::TRADE]);
        $this->pictureSettings = [self::ENGLISH => 'page', self::TRADE => 'open'];
        $this->submenuSettings = [self::ENGLISH => 'needed', self::TRADE => 'page'];

        $document = $this->document($this->menu([self::ENGLISH, self::TRADE]));

        self::assertSame(
            [
                ['align' => 'left', 'hl' => '#7a4b1f', 'images' => '', 'from' => ['hyva' => 'xl']],
                ['place' => 'manual', 'storeIds' => [self::TRADE]],
                'page',
                'needed',
            ],
            [
                $document['design'],
                $document['placement'],
                $document['pictureLoading'],
                $document['submenuLoading'],
            ],
            'both settings are the ones of the first store view the menu is edited for'
        );
    }

    public function testTheLiveRegularVersionShowsItsDesignPlacementAuthorAndPublicationTime(): void
    {
        $this->draftPlacement = $this->placement(MenuInterface::PLACE_MANUAL, [self::TRADE]);
        $this->liveDesign = ['align' => 'center', 'hl' => ''];

        $document = $this->document($this->menu([self::ENGLISH], MenuInterface::PLACE_HEADER));

        self::assertSame(
            [
                'design' => ['align' => 'center', 'hl' => ''],
                'placement' => ['place' => 'header', 'storeIds' => [1]],
                'number' => 14,
                'liveFrom' => $this->moment('2026-11-03 09:12:00', '3 Nov', 'Tue 3 Nov', '09:12'),
                'savedBy' => 'admin',
            ],
            $document['live']
        );
    }

    public function testAMenuNeverPublishedHasNothingLiveAndNoChangesAgainstIt(): void
    {
        $this->liveDesign = null;

        $document = $this->document($this->menu([self::ENGLISH]));

        self::assertSame([null, ['tree' => [], 'design' => []]], [$document['live'], $document['changes']]);
        self::assertSame(6, $document['topCategories'], 'what a first publish would show in its first store view');
    }

    public function testWithNoVersionNamedTheDocumentOpensTheDraft(): void
    {
        self::assertSame(
            [
                'id' => 31,
                'kind' => 'draft',
                'name' => 'Regular menu',
                'startsAt' => null,
                'endsAt' => null,
                'revision' => 5,
                'note' => '',
            ],
            $this->document($this->menu([self::ENGLISH]))['version']
        );
    }

    public function testTheChangesOfTheDraftAreItsTreesAndItsDesignsAgainstTheRegularVersionInEffect(): void
    {
        $this->draftDesign = ['align' => 'left'];
        $this->liveDesign = ['align' => 'center'];

        self::assertSame(
            [
                'tree' => [
                    [
                        'kind' => 'changed',
                        'partId' => 'live>draft',
                        'holderId' => 'g_top',
                        'position' => 2,
                        'fields' => [['field' => 't', 'before' => '{"*":"Bags"}', 'after' => '{"*":"Luggage"}']],
                    ],
                ],
                'design' => [['field' => 'align', 'before' => '"center"', 'after' => '"left"']],
            ],
            $this->document($this->menu([self::ENGLISH]))['changes']
        );
    }

    public function testTheVersionsAreTheDraftThenEachCampaignNotOverYetByItsStartThenThoseWithoutDates(): void
    {
        $this->allVersions = [
            $this->campaign(41, 'Christmas gifting', '2026-12-01 00:00:00', '2026-12-27 00:00:00'),
            $this->campaign(42, 'Without dates', null, null),
            $this->campaign(43, 'Autumn sale', '2026-10-16 00:00:00', '2026-10-26 00:00:00'),
            $this->campaign(44, 'Ends now', '2026-11-10 00:00:00', self::NOW),
            $this->campaign(40, 'Black Friday', '2026-11-27 00:00:00', '2026-12-01 00:00:00'),
            $this->campaign(45, 'Running', '2026-11-15 00:00:00', '2026-11-25 00:00:00'),
            $this->regularVersion(30),
        ];

        self::assertSame(
            [
                [31, 'draft', 'Regular menu'],
                [45, 'campaign', 'Running'],
                [40, 'campaign', 'Black Friday'],
                [41, 'campaign', 'Christmas gifting'],
                [42, 'campaign', 'Without dates'],
            ],
            array_map(
                static fn (array $version): array => [$version['id'], $version['kind'], $version['name']],
                $this->document($this->menu([self::ENGLISH]))['versions']
            ),
            'a campaign whose end is now is over, as its end instant is no longer part of it'
        );
    }

    public function testAPublishWaitingForItsTimeIsCarriedWithWhenItGoesLiveWhoSetItAndItsNote(): void
    {
        $pending = $this->createStub(VersionInterface::class);
        $pending->method('getId')->willReturn(50);
        $pending->method('getNumber')->willReturn(15);
        $pending->method('getLiveFrom')->willReturn('2026-11-27 06:30:00');
        $pending->method('getSavedBy')->willReturn('anna');
        $pending->method('getNote')->willReturn('Black Friday prices');
        $this->pendingVersion = $pending;

        self::assertSame(
            [
                'version' => 50,
                'number' => 15,
                'liveFrom' => $this->moment('2026-11-27 06:30:00', '27 Nov', 'Fri 27 Nov', '06:30'),
                'savedBy' => 'anna',
                'note' => 'Black Friday prices',
            ],
            $this->document($this->menu([self::ENGLISH]))['pending']
        );
    }

    public function testAMenuWithNoPublishWaitingHasNonePending(): void
    {
        self::assertNull($this->document($this->menu([self::ENGLISH]))['pending']);
    }

    public function testACampaignAppliesItsChangesToTheRegularMenuAndKeepsItsDesignAndPlacement(): void
    {
        $this->draftDesign = ['align' => 'left'];
        $this->liveDesign = ['align' => 'center'];
        $this->draftPlacement = $this->placement(MenuInterface::PLACE_MANUAL, [self::TRADE]);
        $this->versionsById[40] = $this->campaign(40, 'Black Friday', '2026-11-27 00:00:00', '2026-12-01 00:00:00');
        $this->allVersions = [$this->versionsById[40]];

        $document = $this->document($this->menu([self::ENGLISH], MenuInterface::PLACE_HEADER), 40);

        self::assertSame(
            [
                [
                    'id' => 40,
                    'kind' => 'campaign',
                    'name' => 'Black Friday',
                    'startsAt' => $this->moment('2026-11-27 00:00:00', '27 Nov', 'Fri 27 Nov', '00:00'),
                    'endsAt' => $this->moment('2026-12-01 00:00:00', '1 Dec', 'Tue 1 Dec', '00:00'),
                    'revision' => 3,
                    'note' => '',
                ],
                ['align' => 'center'],
                ['place' => 'header', 'storeIds' => [self::ENGLISH]],
                ['live>live+2'],
                [],
                ['version' => 31, 'revision' => 5],
            ],
            [
                $document['version'],
                $document['design'],
                $document['placement'],
                array_column($document['changes']['tree'], 'partId'),
                $document['changes']['design'],
                $document['draft'],
            ],
            'a campaign keeps no Design and no placement of its own; its changes are its own against the regular menu'
        );
    }

    public function testACampaignOfAMenuNeverPublishedIsLaidOverTheDraft(): void
    {
        $this->liveDesign = null;
        $this->draftDesign = ['align' => 'left'];
        $this->versionsById[40] = $this->campaign(40, 'Black Friday', null, null);
        $this->allVersions = [$this->versionsById[40]];

        $document = $this->document($this->menu([self::ENGLISH]), 40);

        self::assertSame(
            [['align' => 'left'], ['draft>draft+2']],
            [$document['design'], array_column($document['changes']['tree'], 'partId')]
        );
    }

    public function testTheCampaignNamesLinksFromItsEditedTreeInsteadOfTheRegularDraft(): void
    {
        $this->versionsById[40] = $this->campaign(40, 'Sale', null, null);
        $this->allVersions = [$this->versionsById[40]];
        $this->linked[self::ENGLISH] = [$this->thing(['k' => 'cat', 'id' => 11], 'Bags', null, 92)];
        $this->campaignLinks[self::ENGLISH] = [$this->thing(['k' => 'cat', 'id' => 12], 'Offers', null, 5)];

        $document = $this->document($this->menu([self::ENGLISH]), 40);

        self::assertSame(['Offers'], array_column($document['linked'], 'name'));
    }

    public function testTheShopClockCarriesTheUtcInstantAndItsDateDayAndTimeInTheDefaultZone(): void
    {
        $this->storeDays[0] = '2026-11-21 01:00:00 Pacific/Auckland';

        $document = $this->document($this->menu([self::ENGLISH]));

        self::assertSame(
            ['Pacific/Auckland', $this->moment(self::NOW, '21 Nov', 'Sat 21 Nov', '01:00')],
            [$document['zone'], $document['now']]
        );
    }

    public function testALaterSaveCannotPutANewerRevisionInTheChoiceThanInTheOpenedCampaign(): void
    {
        $this->versionsById[40] = $this->campaign(40, 'Offer', null, null);
        $this->allVersions = [$this->campaign(40, 'Renamed', null, null, revision: 4)];

        $document = $this->document($this->menu([self::ENGLISH]), 40);

        self::assertSame(['Offer', 3], [$document['versions'][1]['name'], $document['versions'][1]['revision']]);
    }

    public function testTheNamedDraftCarriesTheRevisionOfItsContentThroughoutTheDocument(): void
    {
        $menu = $this->menu([self::ENGLISH]);
        $this->versionsById[31] = $this->draft($menu, 4);

        $document = $this->document($menu, 31);

        self::assertSame(
            [4, 4, 4],
            [$document['version']['revision'], $document['draft']['revision'], $document['versions'][0]['revision']]
        );
    }

    /**
     * @return array<string, array{int}>
     */
    public static function versionsNotOpened(): array
    {
        return [
            'a campaign of another menu' => [60],
            'a published version of the menu' => [30],
            'a campaign at its hand-back instant' => [44],
        ];
    }

    #[DataProvider('versionsNotOpened')]
    public function testAVersionTheEditorDoesNotOpenIsNotFound(int $versionId): void
    {
        $this->versionsById[60] = $this->campaign(60, 'Elsewhere', null, null, self::MENU + 1);
        $this->versionsById[30] = $this->regularVersion(30);
        $this->versionsById[44] = $this->campaign(44, 'Ends now', '2026-11-10 00:00:00', self::NOW);
        $this->allVersions = [$this->versionsById[44]];

        $this->expectException(NoSuchEntityException::class);

        $this->document($this->menu([self::ENGLISH]), $versionId);
    }

    /**
     * @return array<string, array{bool, string|null}>
     */
    public static function mediaGalleryPermissions(): array
    {
        return [
            'an admin who may use the media gallery' => [true, 'https://admin.shop.test/cms/wysiwyg_images/index/'],
            'an admin who may not' => [false, null],
        ];
    }

    #[DataProvider('mediaGalleryPermissions')]
    public function testTheMediaBrowsersAddressIsCarriedOnlyForAnAdminWhoMayUseTheMediaGallery(
        bool $mayBrowse,
        ?string $address
    ): void {
        $this->mayBrowseMedia = $mayBrowse;

        self::assertSame($address, $this->document($this->menu([self::ENGLISH]))['mediaBrowserUrl']);
    }

    public function testAKindsOwnDesignIsCarriedAsItsFieldsAreEachValueAndConditionNamingItsFieldByItsPlace(): void
    {
        $this->parts = [
            $this->kind(
                'item',
                'Item',
                [],
                [Place::TopLevel],
                designFields: [
                    $this->field('c', 'Its own colour', FieldType::Colour, shownWhen: $this->when([Place::TopLevel])),
                    $this->field('ic', 'Beside the title', FieldType::Record, fields: [
                        $this->field('k', 'Beside the title', FieldType::Choice, choices: [
                            'icon' => 'An icon',
                            'img' => 'A picture',
                        ]),
                        $this->field(
                            'v',
                            'Icon',
                            FieldType::Icon,
                            choices: ['local_offer' => 'local offer'],
                            shownWhen: $this->when([], ['k' => ['icon']])
                        ),
                        $this->field(
                            'v',
                            'Picture, from the media gallery',
                            FieldType::Picture,
                            shownWhen: $this->when([Place::TopLevel, Place::Dropdown], ['k' => ['img'], 'pos' => []])
                        ),
                    ]),
                ]
            ),
        ];

        $kind = $this->document($this->menu([self::ENGLISH]))['partKinds'][0];

        self::assertSame(
            [
                [
                    ['', 'c', 'colour'],
                    ['', 'ic', 'record'],
                    ['ic', 'k', 'choice'],
                    ['ic', 'v', 'icon'],
                    ['ic', 'v', 'picture'],
                ],
                [
                    ['at' => 2, 'in' => 'ic', 'field' => 'k', 'value' => 'icon', 'label' => 'An icon'],
                    ['at' => 2, 'in' => 'ic', 'field' => 'k', 'value' => 'img', 'label' => 'A picture'],
                    ['at' => 3, 'in' => 'ic', 'field' => 'v', 'value' => 'local_offer', 'label' => 'local offer'],
                ],
                [
                    ['at' => 0, 'places' => ['top'], 'field' => null, 'values' => []],
                    ['at' => 3, 'places' => [], 'field' => 'k', 'values' => ['icon']],
                    ['at' => 4, 'places' => ['top', 'dropdown'], 'field' => 'k', 'values' => ['img']],
                    ['at' => 4, 'places' => ['top', 'dropdown'], 'field' => 'pos', 'values' => []],
                ],
            ],
            [
                array_map(
                    static fn (array $field): array => [$field['in'], $field['name'], $field['type']],
                    $kind['designFields']
                ),
                $kind['designChoices'],
                $kind['designShownWhen'],
            ]
        );
    }

    public function testEachStoreViewIsCarriedWithItsCodeThemeFamilyItsThemesWidthsDayLocaleWhetherItIsTheDefaultAndItsHeader(): void
    {
        $this->allFamilies = [$this->family('hyva', 'Hyvä-based')];
        $this->familiesOfStores = [
            self::ENGLISH => $this->family('hyva', 'Hyvä-based', ['md' => 768, 'lg' => 1100]),
        ];
        $this->headerHolders = [self::ENGLISH => 9, self::TRADE => null];
        $this->storeDays = [self::ENGLISH => '2026-12-11 00:30:00', self::TRADE => '2026-12-10 22:30:00'];
        $this->locales = [self::ENGLISH => 'en_GB', self::TRADE => 'de_DE'];

        $stores = $this->document($this->menu([self::ENGLISH]))['stores'];

        self::assertSame(
            [
                [
                    'id' => self::ENGLISH,
                    'name' => 'English',
                    'family' => 'hyva',
                    'breakpoints' => [['name' => 'md', 'width' => 768], ['name' => 'lg', 'width' => 1100]],
                    'heldBy' => ['id' => 9, 'name' => 'Main menu'],
                    'today' => '2026-12-11',
                    'locale' => 'en_GB',
                    'isDefault' => true,
                    'code' => 'en',
                ],
                [
                    'id' => self::TRADE,
                    'name' => 'Trade',
                    'family' => null,
                    'breakpoints' => [],
                    'heldBy' => null,
                    'today' => '2026-12-10',
                    'locale' => 'de_DE',
                    'isDefault' => false,
                    'code' => 'trade',
                ],
            ],
            $stores
        );
    }

    public function testEachFamilyListsItsBreakpointsScreensPhoneFirstBarColoursAndBarType(): void
    {
        $this->allFamilies = [$this->family('hyva', 'Hyvä-based')];
        $this->familiesOfStores = [self::TRADE => $this->allFamilies[0]];

        self::assertSame(
            [
                [
                    'code' => 'hyva',
                    'label' => 'Hyvä-based',
                    'breakpoints' => [['name' => 'md', 'width' => 768], ['name' => 'lg', 'width' => 1024]],
                    'screens' => ['phone', 'md', 'lg'],
                    'barFrom' => 'lg',
                    'colours' => self::COLOURS,
                    'barType' => [
                        'fontFamily' => 'Arial, sans-serif',
                        'fontUrl' => 'https://shop.test/static/' . self::TRADE . '/fonts/bar.woff2',
                        'weight' => 600,
                        'size' => 14.0,
                        'capsSize' => 12.5,
                        'letterSpacing' => 0.0,
                        'capsLetterSpacing' => 0.09,
                        'gap' => 28.0,
                        'toggleWidth' => 24.0,
                        'openMark' => "\u{25BE}",
                        'openMarkGap' => 6.0,
                        'outsideMark' => "\u{2197}",
                        'outsideMarkGap' => 4.0,
                        'badgeBase' => 18.0,
                        'badgeSize' => 10.0,
                        'badgeWeight' => 600,
                        'badgeLetterSpacing' => 0.06,
                        'maxWidth' => 1280.0,
                        'sideRoom' => 40.0,
                    ],
                ],
            ],
            $this->document($this->menu([self::ENGLISH]))['families']
        );
    }

    public function testTheAccentSwatchesAreCarriedInTheOrderTheyAreConfigured(): void
    {
        $this->swatches = [
            'saddle' => ['name' => 'Saddle', 'value' => '#7a4b1f'],
            'bottle' => ['name' => 'Bottle green', 'value' => '#2f5d50'],
        ];

        self::assertSame(
            [['name' => 'Saddle', 'value' => '#7a4b1f'], ['name' => 'Bottle green', 'value' => '#2f5d50']],
            $this->document($this->menu([self::ENGLISH]))['accentSwatches']
        );
    }

    public function testTheCustomerGroupsAreCarriedGuestsFirstAndTheGuestsGroupIsTheDefault(): void
    {
        $document = $this->document($this->menu([self::ENGLISH]));

        self::assertSame(
            [
                [
                    ['id' => 0, 'code' => 'Not logged in'],
                    ['id' => 1, 'code' => 'General'],
                    ['id' => 2, 'code' => 'Wholesale'],
                ],
                0,
            ],
            [$document['customerGroups'], $document['defaultCustomerGroup']]
        );
    }

    public function testThePagesAViewAsChoiceCanBeAreCarriedForEachStoreViewTheMenuServesEachWithItsVisit(): void
    {
        $pages = [
            [
                'value' => 'home',
                'label' => 'Home page',
                'visit' => ['pageType' => 'home', 'categoryId' => null, 'cmsPage' => null],
            ],
            [
                'value' => 'cart',
                'label' => 'Cart',
                'visit' => ['pageType' => 'cart', 'categoryId' => null, 'cmsPage' => null],
            ],
        ];

        self::assertSame(
            [['storeId' => self::ENGLISH, 'pages' => $pages], ['storeId' => self::TRADE, 'pages' => $pages]],
            $this->document($this->menu([self::ENGLISH, self::TRADE]))['pages']
        );
    }

    /**
     * A menu of the shop, as the repository answers it
     *
     * @param list<int> $storeIds
     * @param string $place
     * @return MenuInterface
     */
    private function menu(array $storeIds, string $place = MenuInterface::PLACE_HEADER): MenuInterface
    {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn(self::MENU);
        $menu->method('getCode')->willReturn('main-menu');
        $menu->method('getName')->willReturn('Main menu');
        $menu->method('getPlace')->willReturn($place);
        $menu->method('getStoreIds')->willReturn($storeIds);

        return $menu;
    }

    /**
     * @param string $place
     * @param list<int> $storeIds
     * @return MenuPlacementInterface
     */
    private function placement(string $place, array $storeIds): MenuPlacementInterface
    {
        $placement = $this->createStub(MenuPlacementInterface::class);
        $placement->method('getPlace')->willReturn($place);
        $placement->method('getStoreIds')->willReturn($storeIds);

        return $placement;
    }

    /**
     * When a field shows
     *
     * @param list<Place> $places
     * @param array<string, list<string>> $values
     * @return FieldConditionInterface
     */
    private function when(array $places, array $values = []): FieldConditionInterface
    {
        $condition = $this->createStub(FieldConditionInterface::class);
        $condition->method('getPlaces')->willReturn($places);
        $condition->method('getValues')->willReturn($values);

        return $condition;
    }

    /**
     * A theme family with two breakpoints, its bar from the larger
     *
     * @param string $code
     * @param string $label
     * @param array<string,int> $breakpoints
     * @return ThemeFamilyInterface
     */
    private function family(
        string $code,
        string $label,
        array $breakpoints = ['md' => 768, 'lg' => 1024]
    ): ThemeFamilyInterface {
        $family = $this->createStub(ThemeFamilyInterface::class);
        $family->method('getCode')->willReturn($code);
        $family->method('getLabel')->willReturn($label);
        $family->method('getBreakpoints')->willReturn($breakpoints);
        $family->method('getBarFrom')->willReturn('lg');
        $family->method('getColours')->willReturn(self::COLOURS);
        $family->method('getBarType')->willReturn($this->barType());

        return $family;
    }

    /**
     * The bar type of a family whose bar is drawn in a font file of its own
     *
     * @return BarTypeInterface
     */
    private function barType(): BarTypeInterface
    {
        $type = $this->createStub(BarTypeInterface::class);
        $type->method('getFontFamily')->willReturn('Arial, sans-serif');
        $type->method('getFontFile')->willReturn('fonts/bar.woff2');
        $type->method('getWeight')->willReturn(600);
        $type->method('getSize')->willReturn(14.0);
        $type->method('getCapsSize')->willReturn(12.5);
        $type->method('getLetterSpacing')->willReturn(0.0);
        $type->method('getCapsLetterSpacing')->willReturn(0.09);
        $type->method('getGap')->willReturn(28.0);
        $type->method('getToggleWidth')->willReturn(24.0);
        $type->method('getOpenMark')->willReturn("\u{25BE}");
        $type->method('getOpenMarkGap')->willReturn(6.0);
        $type->method('getOutsideMark')->willReturn("\u{2197}");
        $type->method('getOutsideMarkGap')->willReturn(4.0);
        $type->method('getBadgeBase')->willReturn(18.0);
        $type->method('getBadgeSize')->willReturn(10.0);
        $type->method('getBadgeWeight')->willReturn(600);
        $type->method('getBadgeLetterSpacing')->willReturn(0.06);
        $type->method('getMaxWidth')->willReturn(1280.0);
        $type->method('getSideRoom')->willReturn(40.0);

        return $type;
    }

    /**
     * The address a store view's storefront serves a theme file at
     *
     * @return StorefrontFileAddressInterface
     */
    private function storefrontFiles(): StorefrontFileAddressInterface
    {
        $addresses = $this->createStub(StorefrontFileAddressInterface::class);
        $addresses->method('of')->willReturnCallback(
            static fn (int $storeId, string $file): string => 'https://shop.test/static/' . $storeId . '/' . $file
        );

        return $addresses;
    }

    /**
     * @param string $code
     * @param string $label
     * @param list<FieldDescriptionInterface> $fields
     * @param list<Place> $places
     * @param Place|null $placeOfChildren
     * @param string|null $submenuField
     * @param array<string, mixed> $startingValues
     * @param list<string> $startingChildren
     * @param string $icon The glyph a screen draws a part of the kind with
     * @param list<FieldDescriptionInterface> $designFields
     * @return KindDescriptionInterface
     */
    private function kind(
        string $code,
        string $label,
        array $fields,
        array $places,
        ?Place $placeOfChildren = null,
        ?string $submenuField = null,
        array $startingValues = [],
        array $startingChildren = [],
        string $icon = '',
        array $designFields = []
    ): KindDescriptionInterface {
        $kind = $this->createStub(KindDescriptionInterface::class);
        $kind->method('getCode')->willReturn($code);
        $kind->method('getLabel')->willReturn($label);
        $kind->method('getIcon')->willReturn($icon);
        $kind->method('getFields')->willReturn($fields);
        $kind->method('getDesignFields')->willReturn($designFields);
        $kind->method('getPlaces')->willReturn($places);
        $kind->method('getPlaceOfChildren')->willReturn($placeOfChildren);
        $kind->method('getSubmenuField')->willReturn($submenuField);
        $kind->method('getStartingValues')->willReturn($startingValues);
        $kind->method('getStartingChildren')->willReturn($startingChildren);

        return $kind;
    }

    /**
     * @param string $code
     * @param string $label
     * @param list<Place> $places
     * @param int|null $maxDepth
     * @param list<string> $requiredFields
     * @param Place|null $placeOfChildren
     * @param list<StartingPartInterface> $startingParts
     * @return SubmenuDescriptionInterface
     */
    private function submenu(
        string $code,
        string $label,
        array $places,
        ?int $maxDepth = null,
        array $requiredFields = [],
        ?Place $placeOfChildren = null,
        array $startingParts = []
    ): SubmenuDescriptionInterface {
        $submenu = $this->createStub(SubmenuDescriptionInterface::class);
        $submenu->method('getCode')->willReturn($code);
        $submenu->method('getLabel')->willReturn($label);
        $submenu->method('getPlaces')->willReturn($places);
        $submenu->method('getMaxDepth')->willReturn($maxDepth);
        $submenu->method('getRequiredFields')->willReturn($requiredFields);
        $submenu->method('getPlaceOfChildren')->willReturn($placeOfChildren);
        $submenu->method('getStartingParts')->willReturn($startingParts);

        return $submenu;
    }

    /**
     * @param string $kind
     * @param array<string, mixed> $values
     * @param list<StartingPartInterface> $parts
     * @param bool $ofItemCategory
     * @return StartingPartInterface
     */
    private function startingPart(
        string $kind,
        array $values,
        array $parts = [],
        bool $ofItemCategory = false
    ): StartingPartInterface {
        $part = $this->createStub(StartingPartInterface::class);
        $part->method('getKind')->willReturn($kind);
        $part->method('getValues')->willReturn($values);
        $part->method('getParts')->willReturn($parts);
        $part->method('isOfItemCategory')->willReturn($ofItemCategory);

        return $part;
    }

    /**
     * @param string $code
     * @param string $label
     * @param list<FieldDescriptionInterface> $fields
     * @return ReferenceDescriptionInterface
     */
    private function reference(string $code, string $label, array $fields = []): ReferenceDescriptionInterface
    {
        $reference = $this->createStub(ReferenceDescriptionInterface::class);
        $reference->method('getCode')->willReturn($code);
        $reference->method('getLabel')->willReturn($label);
        $reference->method('getFields')->willReturn($fields);

        return $reference;
    }

    /**
     * @param string $name
     * @param string $label
     * @param FieldType $type
     * @param bool $required
     * @param int|null $maxLength
     * @param int|null $minimum
     * @param int|null $maximum
     * @param array<string, string> $choices Value → the wording it is read under, in the order offered
     * @param list<string> $accepts
     * @param list<FieldDescriptionInterface> $fields
     * @param string|null $keyField
     * @param string $group The section of a part's form the field stands in
     * @param FieldConditionInterface|null $shownWhen
     * @param string|null $fallbackField
     * @return FieldDescriptionInterface
     */
    private function field(
        string $name,
        string $label,
        FieldType $type,
        bool $required = false,
        ?int $maxLength = null,
        ?int $minimum = null,
        ?int $maximum = null,
        array $choices = [],
        array $accepts = [],
        array $fields = [],
        ?string $keyField = null,
        string $group = '',
        ?FieldConditionInterface $shownWhen = null,
        ?string $fallbackField = null
    ): FieldDescriptionInterface {
        $field = $this->createStub(FieldDescriptionInterface::class);
        $field->method('getName')->willReturn($name);
        $field->method('getLabel')->willReturn($label);
        $field->method('getGroup')->willReturn($group);
        $field->method('getType')->willReturn($type);
        $field->method('isRequired')->willReturn($required);
        $field->method('getMaxLength')->willReturn($maxLength);
        $field->method('getMinimum')->willReturn($minimum);
        $field->method('getMaximum')->willReturn($maximum);
        $field->method('getChoices')->willReturn($this->options($choices));
        $field->method('getReferenceKinds')->willReturn($accepts);
        $field->method('getFields')->willReturn($fields);
        $field->method('getKeyField')->willReturn($keyField);
        $field->method('getShownWhen')->willReturn($shownWhen);
        $field->method('getFallbackField')->willReturn($fallbackField);

        return $field;
    }

    /**
     * @param array<string, string> $choices
     * @return list<FieldChoiceInterface>
     */
    private function options(array $choices): array
    {
        $options = [];
        foreach ($choices as $value => $label) {
            $option = $this->createStub(FieldChoiceInterface::class);
            $option->method('getValue')->willReturn((string) $value);
            $option->method('getLabel')->willReturn($label);
            $options[] = $option;
        }

        return $options;
    }

    /**
     * @param MenuInterface $menu
     * @param int $revision
     * @return VersionInterface
     */
    private function draft(MenuInterface $menu, int $revision): VersionInterface
    {
        $design = $this->createStub(MenuDesignInterface::class);
        $design->method('toArray')->willReturn($this->draftDesign);
        $draft = $this->createStub(VersionInterface::class);
        $draft->method('getId')->willReturn(31);
        $draft->method('getMenuId')->willReturn(self::MENU);
        $draft->method('getKind')->willReturn(VersionInterface::KIND_DRAFT);
        $draft->method('getName')->willReturn('Regular menu');
        $draft->method('getRevision')->willReturn($revision);
        $draft->method('getDesign')->willReturn($design);
        $draft->method('getPlacement')->willReturn(
            $this->draftPlacement ?? $this->placement($menu->getPlace(), $menu->getStoreIds())
        );
        $draft->method('getTree')->willReturn($this->tree('draft'));

        return $draft;
    }

    /**
     * Build the document for a menu, from what the doubles of the engine and of the shop answer, opened at the
     * version a test names, or at the draft
     *
     * @param MenuInterface $menu
     * @param int|null $versionId
     * @return DocumentShape
     */
    private function document(MenuInterface $menu, ?int $versionId = null): array
    {
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('get')->willReturn($menu);

        $draft = $this->draft($menu, 5);
        $byId = $this->versionsById + [31 => $draft];
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('draftOf')->willReturn($draft);
        $versions->method('regularInEffect')->willReturn($this->regular());
        $versions->method('listOf')->willReturn([$draft, ...$this->allVersions]);
        $versions->method('get')->willReturnCallback(
            static fn (int $id): VersionInterface => $byId[$id]
                ?? throw new NoSuchEntityException(__('No version has the id %1.', $id))
        );

        $kinds = $this->createStub(KindDescriptionsInterface::class);
        $kinds->method('parts')->willReturn($this->parts);
        $kinds->method('submenus')->willReturn($this->submenus);
        $kinds->method('references')->willReturn($this->references);

        $allowed = [
            'Hryvinskyi_MegaMenu::menus' => $this->mayChange,
            'Hryvinskyi_MegaMenu::publish' => $this->mayPublish,
            'Magento_Cms::media_gallery' => $this->mayBrowseMedia,
        ];
        $authorization = $this->createStub(AuthorizationInterface::class);
        $authorization->method('isAllowed')->willReturnCallback(
            static fn (string $resource): bool => $allowed[$resource] ?? false
        );

        $outlook = $this->createStub(PublishingOutlookInterface::class);
        $outlook->method('headersTakenBy')->willReturn($this->takenHeaders);
        $holders = $this->headerHolders;
        $headers = $this->createStub(HeaderPlacementInterface::class);
        $headers->method('menuIdOf')->willReturnCallback(
            static fn (int $storeId): ?int => $holders[$storeId] ?? null
        );
        $takeover = new HeaderTakeover($outlook, $headers, $menus);

        $pictures = $this->pictureSettings;
        $loading = $this->createStub(MenuLoadingInterface::class);
        $loading->method('getPictures')->willReturnCallback(
            static fn (int $storeId): string => $pictures[$storeId] ?? 'open'
        );
        $submenus = $this->submenuSettings;
        $loading->method('getSubmenus')->willReturnCallback(
            static fn (int $storeId): string => $submenus[$storeId] ?? 'page'
        );

        $urls = $this->createStub(KeyedAdminUrlInterface::class);
        $urls->method('getUrl')->willReturnCallback(
            static fn (string $route): string => 'https://admin.shop.test/' . $route . '/'
        );

        $schedule = $this->createStub(PublishingScheduleInterface::class);
        $schedule->method('pendingOf')->willReturn($this->pendingVersion);

        $moments = new Moments(new AdminDates($this->shopTimezone(), $this->utcClock()));
        $designAndPlacement = new DesignAndPlacement($versions, $loading, $moments);
        $described = new DescribedVersion($moments);
        $storeViews = new StoreViews($this->storeList(), $this->families(), $this->storeManager());
        $stores = new EditorStores(
            $this->storeList(),
            $this->families(),
            $takeover,
            $this->clocks(),
            $storeViews,
            $this->localeSettings()
        );
        $linkedNames = new LinkedNames($this->treeLinks());
        $first = $this->createStub(FirstPublishCount::class);
        $first->method('of')->willReturnMap([[self::ENGLISH, false, 6]]);

        return (new EditorDocument(
            $menus,
            $this->utcClock(),
            $moments,
            new ShopTime($this->clocks(), $this->utcClock()),
            new DescribedKinds($kinds, new StartingValues()),
            $authorization,
            new PreviewAddresses(
                $this->editorOrigin(),
                $this->createConfiguredStub(PreviewAddressProviderInterface::class, ['writer' => $this->addresses]),
                $this->createStub(PreviewVisitFactoryInterface::class),
                'home'
            ),
            $takeover,
            $designAndPlacement,
            new MediaBrowser($authorization, $urls),
            $stores,
            new DescribedFamilies(
                $this->families(),
                new DescribedBarType($this->storeList(), $this->families(), $this->storefrontFiles())
            ),
            new CustomerGroups($this->customerGroups()),
            $this->viewAsPages($versions, $kinds),
            $linkedNames,
            new EditedVersions(
                $menus,
                $versions,
                $described,
                new DescribedChanges($this->treeChanges(), $this->designChanges()),
                $this->createStub(TreeParserInterface::class),
                [
                    VersionInterface::KIND_DRAFT => new DraftVersionContent($versions, $designAndPlacement),
                    VersionInterface::KIND_CAMPAIGN => new CampaignVersionContent(
                        $versions,
                        $this->changesLaidOver(),
                        $designAndPlacement
                    ),
                ],
                $stores,
                $linkedNames,
                $authorization,
                $this->createStub(DraftPreviews::class)
            ),
            new VersionChoices($versions, $described),
            new PendingPublish($schedule, $moments),
            $this->createStub(AskedPublish::class),
            $first,
            $this->swatches
        ))->build(self::MENU, $versionId);
    }

    /**
     * A tree known by a name, which the changes between trees and the changes laid over one say
     *
     * @param string $name
     * @return TreeInterface
     */
    private function tree(string $name): TreeInterface
    {
        $tree = $this->createStub(TreeInterface::class);
        $tree->method('getParts')->willReturn([]);
        $this->treeNames[spl_object_id($tree)] = $name;

        return $tree;
    }

    /**
     * The engine's changes between two trees: one change of a title, its part named after the two trees
     *
     * @return TreeChangeListInterface
     */
    private function treeChanges(): TreeChangeListInterface
    {
        $field = $this->createStub(FieldChangeInterface::class);
        $field->method('getField')->willReturn('t');
        $field->method('getBefore')->willReturn(['*' => 'Bags']);
        $field->method('getAfter')->willReturn(['*' => 'Luggage']);
        $list = $this->createStub(TreeChangeListInterface::class);
        $list->method('between')->willReturnCallback(
            function (TreeInterface $from, TreeInterface $to) use ($field): array {
                $change = $this->createStub(TreeChangeInterface::class);
                $change->method('getKind')->willReturn(TreeChangeKind::Changed);
                $change->method('getPartId')->willReturn(
                    $this->treeNames[spl_object_id($from)] . '>' . $this->treeNames[spl_object_id($to)]
                );
                $change->method('getHolderId')->willReturn('g_top');
                $change->method('getPosition')->willReturn(2);
                $change->method('getFieldChanges')->willReturn([$field]);

                return [$change];
            }
        );

        return $list;
    }

    /**
     * The engine's changes between two Designs: each field whose value differs
     *
     * @return DesignChangeListInterface
     */
    private function designChanges(): DesignChangeListInterface
    {
        $list = $this->createStub(DesignChangeListInterface::class);
        $list->method('between')->willReturnCallback(function (array $from, array $to): array {
            $changes = [];
            foreach (array_keys($to + $from) as $name) {
                if (($from[$name] ?? null) !== ($to[$name] ?? null)) {
                    $change = $this->createStub(FieldChangeInterface::class);
                    $change->method('getField')->willReturn((string)$name);
                    $change->method('getBefore')->willReturn($from[$name] ?? null);
                    $change->method('getAfter')->willReturn($to[$name] ?? null);
                    $changes[] = $change;
                }
            }

            return $changes;
        });

        return $list;
    }

    /**
     * The engine laying changes over a tree: the tree it gives is named after the one given and how many changes
     *
     * @return TreeChangesInterface
     */
    private function changesLaidOver(): TreeChangesInterface
    {
        $changes = $this->createStub(TreeChangesInterface::class);
        $changes->method('apply')->willReturnCallback(
            fn (TreeInterface $tree, array $laid): TreeInterface => $this->tree(
                $this->treeNames[spl_object_id($tree)] . '+' . count($laid)
            )
        );

        return $changes;
    }

    /**
     * A campaign holding two changes
     *
     * @param int $id
     * @param string $name
     * @param string|null $startsAt
     * @param string|null $endsAt
     * @param int $menuId
     * @param int $revision
     * @return VersionInterface
     */
    private function campaign(
        int $id,
        string $name,
        ?string $startsAt,
        ?string $endsAt,
        int $menuId = self::MENU,
        int $revision = 3
    ): VersionInterface {
        $campaign = $this->createStub(VersionInterface::class);
        $campaign->method('getId')->willReturn($id);
        $campaign->method('getMenuId')->willReturn($menuId);
        $campaign->method('getKind')->willReturn(VersionInterface::KIND_CAMPAIGN);
        $campaign->method('getName')->willReturn($name);
        $campaign->method('getRevision')->willReturn($revision);
        $campaign->method('getStartsAt')->willReturn($startsAt);
        $campaign->method('getEndsAt')->willReturn($endsAt);
        $campaign->method('getChanges')->willReturn([
            $this->createStub(ChangeInterface::class),
            $this->createStub(ChangeInterface::class),
        ]);

        return $campaign;
    }

    /**
     * A published version of the menu
     *
     * @param int $id
     * @return VersionInterface
     */
    private function regularVersion(int $id): VersionInterface
    {
        $regular = $this->createStub(VersionInterface::class);
        $regular->method('getId')->willReturn($id);
        $regular->method('getMenuId')->willReturn(self::MENU);
        $regular->method('getKind')->willReturn(VersionInterface::KIND_REGULAR);
        $regular->method('getName')->willReturn('Regular menu');

        return $regular;
    }

    /**
     * An instant as the document carries it, the shop's time zone being UTC in these tests
     *
     * @param string $at
     * @param string $date
     * @param string $day
     * @param string $time
     * @return array{at: string, date: string, day: string, time: string}
     */
    private function moment(string $at, string $date, string $day, string $time): array
    {
        return ['at' => $at, 'date' => $date, 'day' => $day, 'time' => $time];
    }

    /**
     * The admin's dates in the shop's default zone, each pattern written in English
     *
     * @return TimezoneInterface
     */
    private function shopTimezone(): TimezoneInterface
    {
        $formats = ['d MMM' => 'j M', 'd MMM y' => 'j M Y', 'EEE d MMM' => 'D j M', 'HH:mm' => 'H:i', 'y' => 'Y'];
        $shopZone = (new \DateTimeImmutable($this->storeDays[0] ?? 'now UTC'))->getTimezone();
        $timezone = $this->createStub(TimezoneInterface::class);
        $timezone->method('formatDateTime')->willReturnCallback(
            static fn (string $instant, int $date, int $time, ?string $locale, ?string $zone, string $pattern): string
                => (new \DateTimeImmutable($instant, new \DateTimeZone('UTC')))
                    ->setTimezone($shopZone)->format($formats[$pattern])
        );

        return $timezone;
    }

    /**
     * The UTC clock, at the instant these tests take as now
     *
     * @return UtcClockInterface
     */
    private function utcClock(): UtcClockInterface
    {
        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturn(new \DateTimeImmutable(self::NOW, new \DateTimeZone('UTC')));

        return $clock;
    }

    /**
     * The locale setting of each store view a test gives
     *
     * @return ScopeConfigInterface
     */
    private function localeSettings(): ScopeConfigInterface
    {
        $locales = $this->locales;
        $config = $this->createStub(ScopeConfigInterface::class);
        $config->method('getValue')->willReturnCallback(
            static fn (string $path, string $scope, int $storeId): ?string =>
                $path === 'general/locale/code' && $scope === 'store' ? $locales[$storeId] ?? null : null
        );

        return $config;
    }

    /**
     * @return TreeLinksInterface
     */
    private function treeLinks(): TreeLinksInterface
    {
        $things = $this->createStub(TreeLinksInterface::class);
        $things->method('inTree')->willReturnCallback(function (TreeInterface $tree, int $storeId): array {
            $name = $this->treeNames[spl_object_id($tree)];
            $links = str_contains($name, '+') ? $this->campaignLinks : $this->linked;

            return $links[$storeId] ?? [];
        });

        return $things;
    }

    /**
     * The engine's answer of what the draft links to, in each store view a test gives
     *
     * @return LinkedThingsInterface
     */
    private function linkedThings(): LinkedThingsInterface
    {
        $linked = $this->linked;
        $things = $this->createStub(LinkedThingsInterface::class);
        $things->method('inDraft')->willReturnCallback(
            static fn (int $menuId, int $storeId): array => $linked[$storeId] ?? []
        );

        return $things;
    }

    /**
     * One thing the draft links to
     *
     * @param array<string, string|int> $reference
     * @param string $name
     * @param string|null $address
     * @param int|null $products
     * @return LinkedThingInterface
     */
    private function thing(array $reference, string $name, ?string $address, ?int $products): LinkedThingInterface
    {
        $thing = $this->createStub(LinkedThingInterface::class);
        $thing->method('getReference')->willReturn($reference);
        $thing->method('getName')->willReturn($name);
        $thing->method('getAddress')->willReturn($address);
        $thing->method('getProductCount')->willReturn($products);

        return $thing;
    }

    /**
     * The regular version in effect, holding the Design a test gives; none when it gives none
     *
     * @return VersionInterface|null
     */
    private function regular(): ?VersionInterface
    {
        if ($this->liveDesign === null) {
            return null;
        }
        $design = $this->createStub(MenuDesignInterface::class);
        $design->method('toArray')->willReturn($this->liveDesign);
        $regular = $this->createStub(VersionInterface::class);
        $regular->method('getId')->willReturn(30);
        $regular->method('getMenuId')->willReturn(self::MENU);
        $regular->method('getKind')->willReturn(VersionInterface::KIND_REGULAR);
        $regular->method('getNumber')->willReturn(14);
        $regular->method('getLiveFrom')->willReturn('2026-11-03 09:12:00');
        $regular->method('getSavedBy')->willReturn('admin');
        $regular->method('getDesign')->willReturn($design);
        $regular->method('getTree')->willReturn($this->tree('live'));

        return $regular;
    }

    /**
     * The pages of a shop whose registry knows the home page, the category and CMS pages, and the cart
     *
     * @param MenuVersionsInterface $versions
     * @param KindDescriptionsInterface $kinds
     * @return ViewAsPages
     */
    private function viewAsPages(MenuVersionsInterface $versions, KindDescriptionsInterface $kinds): ViewAsPages
    {
        $types = $this->createStub(PageTypesInterface::class);
        $types->method('all')->willReturn([
            'home' => 'Home',
            'category' => 'Category',
            'cms' => 'CMS',
            'cart' => 'Cart',
        ]);

        $catalogue = $this->createStub(CatalogueListInterface::class);
        $catalogue->method('of')->willReturn($this->createStub(CatalogueInterface::class));

        return new ViewAsPages(
            $versions,
            new RuledParts($kinds),
            $this->createStub(RuleTryingInterface::class),
            $types,
            $this->createStub(CategoryTreeOptionsProviderInterface::class),
            $catalogue,
            $this->linkedThings(),
            new BarCategories($kinds, 'cat', 'id'),
            'home',
            'category',
            'cms',
            'category_page',
            'cms_page',
            'cms',
            'id'
        );
    }

    /**
     * The clock of each store view, at the instant a test gives in that store view's own zone
     *
     * @return StoreClocksInterface
     */
    private function clocks(): StoreClocksInterface
    {
        $days = $this->storeDays;
        $clocks = $this->createStub(StoreClocksInterface::class);
        $clocks->method('forStore')->willReturnCallback(function (int $storeId) use ($days): ClockInterface {
            $clock = $this->createStub(ClockInterface::class);
            $clock->method('now')->willReturn(new \DateTimeImmutable($days[$storeId] ?? '2026-12-10 12:00:00'));

            return $clock;
        });

        return $clocks;
    }

    /**
     * The customer groups of the shop: guests, then General and Wholesale
     *
     * @return GroupManagementInterface
     */
    private function customerGroups(): GroupManagementInterface
    {
        $group = function (int $id, string $code): GroupInterface {
            $group = $this->createStub(GroupInterface::class);
            $group->method('getId')->willReturn($id);
            $group->method('getCode')->willReturn($code);

            return $group;
        };
        $groups = $this->createStub(GroupManagementInterface::class);
        $groups->method('getNotLoggedInGroup')->willReturn($group(0, 'NOT LOGGED IN'));
        $groups->method('getLoggedInGroups')->willReturn([$group(1, 'General'), $group(2, 'Wholesale')]);

        return $groups;
    }

    /**
     * @return EditorOrigin
     */
    private function editorOrigin(): EditorOrigin
    {
        $request = $this->createStub(Http::class);
        $request->method('isSecure')->willReturn(true);
        $request->method('getHttpHost')->willReturn('admin.shop.test');

        return new EditorOrigin($request);
    }

    /**
     * @return StoreViewListInterface
     */
    private function storeList(): StoreViewListInterface
    {
        $list = $this->createStub(StoreViewListInterface::class);
        $list->method('all')->willReturn([
            ['id' => self::ENGLISH, 'name' => 'English', 'home' => 'https://shop.test/en/'],
            ['id' => self::TRADE, 'name' => 'Trade', 'home' => 'https://trade.shop.test/'],
        ]);

        return $list;
    }

    /**
     * @return ThemeFamiliesInterface
     */
    private function families(): ThemeFamiliesInterface
    {
        $ofStores = $this->familiesOfStores;
        $families = $this->createStub(ThemeFamiliesInterface::class);
        $families->method('ofStore')->willReturnCallback(
            static fn (int $storeId): ?ThemeFamilyInterface => $ofStores[$storeId] ?? null
        );
        $families->method('all')->willReturn($this->allFamilies);

        return $families;
    }

    /**
     * @return StoreManagerInterface
     */
    private function storeManager(): StoreManagerInterface
    {
        $store = $this->createStub(StoreInterface::class);
        $store->method('getId')->willReturn(self::DEFAULT_STORE_VIEW);
        $codes = [self::ENGLISH => 'en', self::TRADE => 'trade'];
        $manager = $this->createStub(StoreManagerInterface::class);
        $manager->method('getDefaultStoreView')->willReturn($store);
        $manager->method('getStore')->willReturnCallback(function (int $storeId) use ($codes): StoreInterface {
            $store = $this->createStub(StoreInterface::class);
            $store->method('getCode')->willReturn($codes[$storeId]);

            return $store;
        });

        return $manager;
    }
}
