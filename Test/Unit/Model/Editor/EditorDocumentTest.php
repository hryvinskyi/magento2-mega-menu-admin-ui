<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedKinds;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorOrigin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\HeaderTakeover;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StartingValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldChoiceInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldType;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\KindDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\ReferenceDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\SubmenuDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\KindDescriptionsInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Tree\Place;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\App\Request\Http;
use Magento\Framework\AuthorizationInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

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

    public function testAKindOfPartIsCarriedWithItsPlacesWhatItStartsWithAndEveryFieldItHas(): void
    {
        $this->parts = [
            $this->kind(
                'item',
                'Item',
                [
                    $this->field('t', 'Title', FieldType::Titles, group: 'Title and link'),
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

    public function testTheValuesAFieldOffersAreCarriedInTheirOrderEachNamingTheFieldItBelongsTo(): void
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
                ['in' => '', 'field' => 'sort', 'value' => 'position', 'label' => 'The catalogue’s own'],
                ['in' => 'ov', 'field' => 'show', 'value' => 'links', 'label' => 'Links'],
                ['in' => 'ov', 'field' => 'show', 'value' => 'tiles', 'label' => 'Tiles'],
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
                startingChildren: ['col']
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
                    'startingChildren' => ['col'],
                ],
                [
                    'code' => 'none',
                    'label' => 'Nothing',
                    'places' => ['top', 'dropdown'],
                    'maxDepth' => null,
                    'requiredFields' => [],
                    'placeOfChildren' => null,
                    'startingChildren' => [],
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

    /**
     * A menu of the shop, as the repository answers it
     *
     * @param list<int> $storeIds
     * @return MenuInterface
     */
    private function menu(array $storeIds): MenuInterface
    {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn(self::MENU);
        $menu->method('getCode')->willReturn('main-menu');
        $menu->method('getName')->willReturn('Main menu');
        $menu->method('getStoreIds')->willReturn($storeIds);

        return $menu;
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
        string $icon = ''
    ): KindDescriptionInterface {
        $kind = $this->createStub(KindDescriptionInterface::class);
        $kind->method('getCode')->willReturn($code);
        $kind->method('getLabel')->willReturn($label);
        $kind->method('getIcon')->willReturn($icon);
        $kind->method('getFields')->willReturn($fields);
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
     * @param list<string> $startingChildren
     * @return SubmenuDescriptionInterface
     */
    private function submenu(
        string $code,
        string $label,
        array $places,
        ?int $maxDepth = null,
        array $requiredFields = [],
        ?Place $placeOfChildren = null,
        array $startingChildren = []
    ): SubmenuDescriptionInterface {
        $submenu = $this->createStub(SubmenuDescriptionInterface::class);
        $submenu->method('getCode')->willReturn($code);
        $submenu->method('getLabel')->willReturn($label);
        $submenu->method('getPlaces')->willReturn($places);
        $submenu->method('getMaxDepth')->willReturn($maxDepth);
        $submenu->method('getRequiredFields')->willReturn($requiredFields);
        $submenu->method('getPlaceOfChildren')->willReturn($placeOfChildren);
        $submenu->method('getStartingChildren')->willReturn($startingChildren);

        return $submenu;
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
        string $group = ''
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
     * Build the document for a menu, from what the doubles of the engine answer
     *
     * @param MenuInterface $menu
     * @return DocumentShape
     */
    private function document(MenuInterface $menu): array
    {
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('get')->willReturn($menu);

        $draft = $this->createStub(VersionInterface::class);
        $draft->method('getId')->willReturn(31);
        $draft->method('getRevision')->willReturn(5);
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('draftOf')->willReturn($draft);

        $kinds = $this->createStub(KindDescriptionsInterface::class);
        $kinds->method('parts')->willReturn($this->parts);
        $kinds->method('submenus')->willReturn($this->submenus);
        $kinds->method('references')->willReturn($this->references);

        $allowed = [
            'Hryvinskyi_MegaMenu::menus' => $this->mayChange,
            'Hryvinskyi_MegaMenu::publish' => $this->mayPublish,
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

        return (new EditorDocument(
            $menus,
            $versions,
            new StoreViews($this->storeList(), $this->families(), $this->storeManager()),
            new DescribedKinds($kinds, new StartingValues()),
            $authorization,
            new PreviewAddresses($this->editorOrigin(), $this->addresses),
            new HeaderTakeover($outlook, $headers, $menus)
        ))->build(self::MENU);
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
        return $this->createStub(ThemeFamiliesInterface::class);
    }

    /**
     * @return StoreManagerInterface
     */
    private function storeManager(): StoreManagerInterface
    {
        $store = $this->createStub(StoreInterface::class);
        $store->method('getId')->willReturn(self::DEFAULT_STORE_VIEW);
        $manager = $this->createStub(StoreManagerInterface::class);
        $manager->method('getDefaultStoreView')->willReturn($store);

        return $manager;
    }
}
