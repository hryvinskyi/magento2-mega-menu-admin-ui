<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\AdminUi\Api\Page\AdminRoutesInterface;
use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuBar;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuRows;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreHeaders;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\SwitchFacts;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\DraftBarInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedsInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Stdlib\DateTime\TimezoneInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The Menus page's document, built from what the engine answers: each menu's row (its state, where it is placed, its
 * bar and its line of facts), the header of each store view, the switches coming up, the seeds and what the admin may
 * do
 *
 * The engine's contracts are test doubles. Instants are formatted by a stand-in that answers the pattern and the
 * instant it was given, so a row shows which instant it formats and how.
 *
 * @phpstan-import-type DocumentShape from MenusDocument
 * @phpstan-import-type RowShape from MenuRows
 */
class MenusDocumentTest extends TestCase
{
    private const NOW = '2026-11-18 09:42:00';
    private const ENGLISH = 1;
    private const TRADE = 2;
    private const DEFAULT_STORE_VIEW = self::ENGLISH;

    /** @var array<int, VersionInterface|null> menu id → the version live now */
    private array $live = [];

    /** @var array<int, int> menu id → its unpublished changes */
    private array $changes = [];

    /** @var list<SwitchInterface> */
    private array $upcoming = [];

    /** @var array<int, int> store view id → the menu its header shows */
    private array $headers = [];

    /** @var array<string, list<string>> "menu id/store view id" → the bar titles of its written menu */
    private array $written = [];

    /** @var array<string, list<string>> "menu id/store view id" → the bar titles of its draft's preview */
    private array $previews = [];

    /**
     * Whether the admin may change menus
     *
     * @var bool
     */
    private bool $mayChange = true;

    /**
     * The keyed address of the editor the admin's role may open; null when it may not
     *
     * @var string|null
     */
    private ?string $editor = 'https://admin.test/admin/hryvinskyi_mega_menu/editor/index/key/e1/';

    /**
     * Each kind of menu, as its row reads: whether it is live, how far its draft is ahead, where it is placed, and
     * the line that says what is live, what comes next and who changed it last
     *
     * @return array<string, array{0: \Closure(self): MenuInterface, 1: array<string, mixed>}>
     */
    public static function rows(): array
    {
        return [
            // A menu never published is a draft; placed in a header it will take that header when published.
            'never published, placed in the header of a store view' => [
                static fn (self $test): MenuInterface => $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]),
                [
                    'live' => false,
                    'changes' => 0,
                    'line' => [
                        'live' => ['code' => 'never', 'name' => '', 'date' => ''],
                        'next' => self::sentence('willTakeOver'),
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // A menu in no store view says so in place of what comes next, and its place lists no store view.
            'never published and placed nowhere' => [
                static fn (self $test): MenuInterface => $test->menu(MenuInterface::PLACE_HEADER, []),
                [
                    'place' => ['code' => 'header', 'stores' => []],
                    'line' => [
                        'live' => ['code' => 'never', 'name' => '', 'date' => ''],
                        'next' => self::sentence('notPlaced'),
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // A menu placed by hand takes no header: until it is published nothing has placed it.
            'placed by hand and never published' => [
                static fn (self $test): MenuInterface => $test->menu(MenuInterface::PLACE_MANUAL, [self::TRADE]),
                [
                    'place' => [
                        'code' => 'manual',
                        'stores' => [['id' => self::TRADE, 'name' => 'Trade', 'theme' => null]],
                    ],
                    'line' => [
                        'live' => ['code' => 'never', 'name' => '', 'date' => ''],
                        'next' => self::sentence('notPlacedYet'),
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // A live regular version says since when; nothing ahead says so.
            'live with nothing ahead' => [
                static function (self $test): MenuInterface {
                    $test->live[7] = $test->regular(14, '2026-10-14 08:00:00');

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'live' => true,
                    'changes' => 0,
                    'line' => [
                        'live' => ['code' => 'since', 'name' => '', 'date' => 'd MMM|2026-10-14 08:00:00'],
                        'next' => self::sentence('nothing'),
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // The draft's distance from what is live is the engine's count, passed on as it is.
            'live with three changes not published' => [
                static function (self $test): MenuInterface {
                    $test->live[7] = $test->regular(14, '2026-10-14 08:00:00');
                    $test->changes[7] = 3;

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                ['live' => true, 'changes' => 3],
            ],
            // A live campaign is named, with the instant it started.
            'a campaign live' => [
                static function (self $test): MenuInterface {
                    $test->live[7] = $test->campaign('Black Friday', '2026-11-27 00:00:00');

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'live' => true,
                    'line' => [
                        'live' => [
                            'code' => 'campaign',
                            'name' => 'Black Friday',
                            'date' => 'd MMM|2026-11-27 00:00:00',
                        ],
                        'next' => self::sentence('nothing'),
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // The next switch of a live menu: a campaign that takes over, with its day and its time.
            'a campaign takes over next' => [
                static function (self $test): MenuInterface {
                    $test->live[7] = $test->regular(14, '2026-10-14 08:00:00');
                    $test->upcoming = [$test->switch(7, '2026-11-26 23:00:00', $test->campaign('Black Friday'), true)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => [
                        'live' => ['code' => 'since', 'name' => '', 'date' => 'd MMM|2026-10-14 08:00:00'],
                        'next' => [
                            'code' => 'takesOver',
                            'name' => 'Black Friday',
                            'number' => null,
                            'day' => 'EEE d MMM|2026-11-26 23:00:00',
                            'time' => 'HH:mm|2026-11-26 23:00:00',
                        ],
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // A campaign that hands back is its end, not a campaign taking over.
            'a campaign ends next' => [
                static function (self $test): MenuInterface {
                    $test->live[7] = $test->campaign('Black Friday', '2026-11-27 00:00:00');
                    $test->upcoming = [$test->switch(7, '2026-12-01 00:00:00', $test->campaign('Black Friday'), false)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => [
                        'live' => [
                            'code' => 'campaign',
                            'name' => 'Black Friday',
                            'date' => 'd MMM|2026-11-27 00:00:00',
                        ],
                        'next' => [
                            'code' => 'ends',
                            'name' => 'Black Friday',
                            'number' => null,
                            'day' => 'EEE d MMM|2026-12-01 00:00:00',
                            'time' => 'HH:mm|2026-12-01 00:00:00',
                        ],
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // A regular version that goes live later is named by its number.
            'a regular version takes over next' => [
                static function (self $test): MenuInterface {
                    $test->live[7] = $test->regular(14, '2026-10-14 08:00:00');
                    $version = $test->regular(15, '2026-11-20 06:00:00');
                    $test->upcoming = [$test->switch(7, '2026-11-20 06:00:00', $version, true)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => [
                        'live' => ['code' => 'since', 'name' => '', 'date' => 'd MMM|2026-10-14 08:00:00'],
                        'next' => [
                            'code' => 'version',
                            'name' => '',
                            'number' => 15,
                            'day' => 'EEE d MMM|2026-11-20 06:00:00',
                            'time' => 'HH:mm|2026-11-20 06:00:00',
                        ],
                        'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
                    ],
                ],
            ],
            // Each store view it serves, by name, with the theme family of each, or none when no family matches.
            'placed in the header of two store views' => [
                static fn (self $test): MenuInterface => $test->menu(
                    MenuInterface::PLACE_HEADER,
                    [self::ENGLISH, self::TRADE]
                ),
                [
                    'place' => [
                        'code' => 'header',
                        'stores' => [
                            ['id' => self::ENGLISH, 'name' => 'English', 'theme' => 'Classic-based'],
                            ['id' => self::TRADE, 'name' => 'Trade', 'theme' => null],
                        ],
                    ],
                ],
            ],
        ];
    }

    /**
     * @param \Closure(self): MenuInterface $given
     * @param array<string, mixed> $expected The members of the row the case is about
     * @return void
     */
    #[DataProvider('rows')]
    public function testARowSaysWhatStateTheMenuIsInWhereItIsPlacedAndWhatIsLiveAndNext(
        \Closure $given,
        array $expected
    ): void {
        $menu = $given($this);

        $row = $this->onlyRow($this->document([$menu]));

        self::assertSame($expected, array_intersect_key($row, $expected));
    }

    /**
     * Where the bar a row shows is read from, as visitors read it: its titles, in their order
     *
     * @return array<string, array{0: bool, 1: list<int>, 2: string}>
     */
    public static function bars(): array
    {
        return [
            // A live menu shows what visitors are given: its written menu for the first store view it serves.
            'live: the written menu of the first store view it serves' => [
                true,
                [self::TRADE, self::ENGLISH],
                'written 7/2',
            ],
            // A draft shows its draft as it would be written there.
            'never published: a preview of the draft for the first store view it serves' => [
                false,
                [self::TRADE],
                'preview 7/2',
            ],
            // A menu that serves no store view is previewed for the default store view.
            'in no store view: a preview of the draft for the default store view' => [false, [], 'preview 7/1'],
            // A live menu in no store view has no written menu to read: its draft is previewed.
            'live in no store view: a preview for the default store view' => [true, [], 'preview 7/1'],
        ];
    }

    /**
     * @param bool $live
     * @param list<int> $storeIds
     * @param string $source
     * @return void
     */
    #[DataProvider('bars')]
    public function testTheBarIsReadFromTheWrittenMenuWhenLiveAndFromAPreviewOtherwise(
        bool $live,
        array $storeIds,
        string $source
    ): void {
        if ($live) {
            $this->live[7] = $this->regular(1, '2026-10-14 08:00:00');
        }
        $this->written = ['7/2' => ['written 7/2', 'Bags']];
        $this->previews = ['7/1' => ['preview 7/1', 'Bags'], '7/2' => ['preview 7/2', 'Bags']];

        $row = $this->onlyRow($this->document([$this->menu(MenuInterface::PLACE_HEADER, $storeIds)]));

        self::assertSame(
            [['title' => $source], ['title' => 'Bags']],
            $row['bar']
        );
    }

    public function testTheSideColumnSaysWhichMenuTheHeaderOfEachStoreViewShowsOrNone(): void
    {
        $this->headers = [self::ENGLISH => 7];

        $document = $this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 7, 'Main menu')]);

        self::assertSame(
            [
                [
                    'id' => self::ENGLISH,
                    'name' => 'English',
                    'theme' => 'Classic-based',
                    'menu' => ['id' => 7, 'name' => 'Main menu'],
                ],
                ['id' => self::TRADE, 'name' => 'Trade', 'theme' => null, 'menu' => null],
            ],
            $document['headers']
        );
    }

    public function testComingUpListsTheTenSoonestSwitchesAcrossMenusWithTheMenusName(): void
    {
        $main = $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 7, 'Main menu');
        $trade = $this->menu(MenuInterface::PLACE_HEADER, [self::TRADE], 8, 'Trade menu');
        $this->upcoming = [$this->switch(8, '2026-11-20 00:00:00', $this->campaign('Trade fair'), true)];
        for ($day = 21; $day <= 30; $day++) {
            $sale = $this->campaign('Sale ' . $day);
            $this->upcoming[] = $this->switch(7, '2026-11-' . $day . ' 00:00:00', $sale, true);
        }

        $upcoming = $this->document([$main, $trade])['upcoming'];

        self::assertCount(10, $upcoming);
        self::assertSame(
            [
                'menu' => ['id' => 8, 'name' => 'Trade menu'],
                'code' => 'takesOver',
                'name' => 'Trade fair',
                'number' => null,
                'day' => 'EEE d MMM|2026-11-20 00:00:00',
                'time' => 'HH:mm|2026-11-20 00:00:00',
            ],
            $upcoming[0]
        );
        self::assertSame('Sale 29', $upcoming[9]['name']);
    }

    public function testNothingComingUpIsAnEmptyList(): void
    {
        self::assertSame([], $this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH])])['upcoming']);
    }

    public function testTheSeedsAreOfferedInTheirOrderWithTheFirstRecommended(): void
    {
        $seeds = $this->document([])['seeds'];

        self::assertSame(
            [
                ['code' => 'catalogue', 'label' => 'The catalogue, as the theme shows it', 'recommended' => true],
                ['code' => 'empty', 'label' => 'Nothing', 'recommended' => false],
            ],
            $seeds
        );
    }

    /**
     * @return array<string, array{0: bool}>
     */
    public static function permissions(): array
    {
        return ['an admin who may change menus' => [true], 'an admin who may not' => [false]];
    }

    #[DataProvider('permissions')]
    public function testWhatTheAdminMayDoFollowsThePermissionToChangeMenus(bool $mayChange): void
    {
        $this->mayChange = $mayChange;

        $document = $this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH])]);

        self::assertSame(
            [['change' => $mayChange], ['rename' => $mayChange, 'duplicate' => $mayChange, 'delete' => $mayChange]],
            [$document['may'], $this->onlyRow($document)['may']]
        );
    }

    /**
     * @return array<string, array{0: string|null}>
     */
    public static function editors(): array
    {
        return [
            'an admin who may open the editor is given its keyed address' => [
                'https://admin.test/admin/hryvinskyi_mega_menu/editor/index/key/e1/',
            ],
            'an admin who may not is given none, so the page has nothing to open' => [null],
        ];
    }

    #[DataProvider('editors')]
    public function testTheEditorsAddressIsTheOneTheAdminsRoleMayOpenOrNone(?string $address): void
    {
        $this->editor = $address;

        $document = $this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH])]);

        self::assertSame($address, $document['editor']);
    }

    /**
     * A menu as the repository answers it
     *
     * @param string $place
     * @param list<int> $storeIds
     * @param int $id
     * @param string $name
     * @return MenuInterface
     */
    public function menu(string $place, array $storeIds, int $id = 7, string $name = 'Main menu'): MenuInterface
    {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn($id);
        $menu->method('getName')->willReturn($name);
        $menu->method('getCode')->willReturn('main-menu');
        $menu->method('getPlace')->willReturn($place);
        $menu->method('getStoreIds')->willReturn($storeIds);
        $menu->method('getUpdatedAt')->willReturn('2026-11-17 15:30:00');
        $menu->method('getUpdatedBy')->willReturn('anna');

        return $menu;
    }

    /**
     * @param int $number
     * @param string $liveFrom
     * @return VersionInterface
     */
    public function regular(int $number, string $liveFrom): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getKind')->willReturn(VersionInterface::KIND_REGULAR);
        $version->method('getNumber')->willReturn($number);
        $version->method('getName')->willReturn('');
        $version->method('getLiveFrom')->willReturn($liveFrom);

        return $version;
    }

    /**
     * @param string $name
     * @param string $startsAt
     * @return VersionInterface
     */
    public function campaign(string $name, string $startsAt = '2026-11-27 00:00:00'): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getKind')->willReturn(VersionInterface::KIND_CAMPAIGN);
        $version->method('getNumber')->willReturn(null);
        $version->method('getName')->willReturn($name);
        $version->method('getStartsAt')->willReturn($startsAt);

        return $version;
    }

    /**
     * @param int $menuId
     * @param string $at
     * @param VersionInterface $version
     * @param bool $start
     * @return SwitchInterface
     */
    public function switch(int $menuId, string $at, VersionInterface $version, bool $start): SwitchInterface
    {
        $switch = $this->createStub(SwitchInterface::class);
        $switch->method('getMenuId')->willReturn($menuId);
        $switch->method('getAt')->willReturn($at);
        $switch->method('getVersion')->willReturn($version);
        $switch->method('isStart')->willReturn($start);

        return $switch;
    }

    /**
     * The line's "what comes next" when it is a sentence without a switch
     *
     * @param string $code
     * @return array{code: string, name: string, number: null, day: string, time: string}
     */
    private static function sentence(string $code): array
    {
        return ['code' => $code, 'name' => '', 'number' => null, 'day' => '', 'time' => ''];
    }

    /**
     * @param DocumentShape $document
     * @return RowShape
     */
    private function onlyRow(array $document): array
    {
        self::assertCount(1, $document['menus']);

        return $document['menus'][0];
    }

    /**
     * Build the document for the menus given, from what the doubles of the engine answer
     *
     * @param list<MenuInterface> $menus
     * @return DocumentShape
     */
    private function document(array $menus): array
    {
        $repository = $this->createStub(MenuRepositoryInterface::class);
        $repository->method('getList')->willReturn($menus);

        $schedule = $this->createStub(ScheduleInterface::class);
        $schedule->method('liveAt')->willReturnCallback(
            fn (int $menuId, string $instant): ?VersionInterface => $instant === self::NOW
                ? $this->live[$menuId] ?? null
                : null
        );
        $schedule->method('upcoming')->willReturnCallback(
            fn (string $instant): array => $instant === self::NOW ? $this->upcoming : []
        );

        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('unpublishedChanges')->willReturnCallback(
            fn (int $menuId): int => $this->changes[$menuId] ?? 0
        );

        $headers = $this->createStub(HeaderPlacementInterface::class);
        $headers->method('menuIdOf')->willReturnCallback(fn (int $storeId): ?int => $this->headers[$storeId] ?? null);

        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturn(new \DateTimeImmutable(self::NOW, new \DateTimeZone('UTC')));

        $authorization = $this->createStub(AuthorizationInterface::class);
        $authorization->method('isAllowed')->willReturnCallback(
            fn (string $resource): bool => $resource === 'Hryvinskyi_MegaMenu::menus' && $this->mayChange
        );

        $routes = $this->createStub(AdminRoutesInterface::class);
        $routes->method('url')->willReturnCallback(
            fn (string $route): ?string => $route === 'hryvinskyi_mega_menu/editor/index' ? $this->editor : null
        );

        $dates = new AdminDates($this->timezone());
        $storeViews = new StoreViews($this->storeList(), $this->families(), $this->storeManager());
        $switches = new SwitchFacts($dates);

        return (new MenusDocument(
            $repository,
            $schedule,
            new MenuRows($versions, $schedule, new MenuBar($this->lookup(), $this->draftBar()), $switches, $dates),
            new StoreHeaders($headers),
            $this->seeds(),
            $switches,
            $storeViews,
            $authorization,
            $routes,
            $clock
        ))->build();
    }

    /**
     * Formats an instant as the pattern and the instant given, joined by a bar
     *
     * @return TimezoneInterface
     */
    private function timezone(): TimezoneInterface
    {
        $timezone = $this->createStub(TimezoneInterface::class);
        $timezone->method('formatDateTime')->willReturnCallback(
            static fn (
                mixed $date,
                mixed $dateType = null,
                mixed $timeType = null,
                mixed $locale = null,
                mixed $zone = null,
                mixed $pattern = null
            ): string => (is_string($pattern) ? $pattern : '') . '|' . (is_string($date) ? $date : '')
        );

        return $timezone;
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
     * The English store view's theme belongs to a family; no family matches the trade site's theme
     *
     * @return ThemeFamiliesInterface
     */
    private function families(): ThemeFamiliesInterface
    {
        $family = $this->createStub(ThemeFamilyInterface::class);
        $family->method('getLabel')->willReturn('Classic-based');
        $families = $this->createStub(ThemeFamiliesInterface::class);
        $families->method('ofStore')->willReturnCallback(
            static fn (int $storeId): ?ThemeFamilyInterface => $storeId === self::ENGLISH ? $family : null
        );

        return $families;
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

    /**
     * @return MenuSeedsInterface
     */
    private function seeds(): MenuSeedsInterface
    {
        $catalogue = $this->createStub(MenuSeedInterface::class);
        $catalogue->method('getCode')->willReturn('catalogue');
        $catalogue->method('getLabel')->willReturn('The catalogue, as the theme shows it');
        $empty = $this->createStub(MenuSeedInterface::class);
        $empty->method('getCode')->willReturn('empty');
        $empty->method('getLabel')->willReturn('Nothing');
        $seeds = $this->createStub(MenuSeedsInterface::class);
        $seeds->method('all')->willReturn([$catalogue, $empty]);

        return $seeds;
    }

    /**
     * Answers the written menus of $written, and writes none
     *
     * @return WrittenMenuLookupInterface
     */
    private function lookup(): WrittenMenuLookupInterface
    {
        $lookup = $this->createStub(WrittenMenuLookupInterface::class);
        $lookup->method('writtenMenuOf')->willReturnCallback(
            function (int $menuId, int $storeId): ?WrittenMenuInterface {
                $titles = $this->written[$menuId . '/' . $storeId] ?? null;

                return $titles === null ? null : $this->writtenMenu($titles);
            }
        );

        return $lookup;
    }

    /**
     * Answers the bars of the drafts of $previews
     *
     * @return DraftBarInterface
     */
    private function draftBar(): DraftBarInterface
    {
        $drafts = $this->createStub(DraftBarInterface::class);
        $drafts->method('barOf')->willReturnCallback(
            fn (int $menuId, int $storeId): array => $this->entries($this->previews[$menuId . '/' . $storeId] ?? [])
        );

        return $drafts;
    }

    /**
     * @param list<string> $titles
     * @return WrittenMenuInterface
     */
    private function writtenMenu(array $titles): WrittenMenuInterface
    {
        $menu = $this->createStub(WrittenMenuInterface::class);
        $menu->method('getEntries')->willReturn($this->entries($titles));

        return $menu;
    }

    /**
     * @param list<string> $titles
     * @return list<WrittenEntryInterface>
     */
    private function entries(array $titles): array
    {
        $entries = [];
        foreach ($titles as $title) {
            $entry = $this->createStub(WrittenEntryInterface::class);
            $entry->method('getTitle')->willReturn($title);
            $entries[] = $entry;
        }

        return $entries;
    }
}
