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
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\ComingUp;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuBar;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuLine;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuRows;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuStanding;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuStarter;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuWarnings;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StarterCatalogue;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreHeaders;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\SwitchFacts;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuSwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\DraftBarInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedsInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\FirstDraftStateInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ScheduledMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\Stdlib\DateTime\TimezoneInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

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
    private const LIVE_VERSION = 42;
    private const NEVER = ['code' => 'never', 'name' => '', 'date' => ''];
    private const BLACK_FRIDAY = ['code' => 'campaign', 'name' => 'Black Friday', 'date' => 'd MMM|2026-11-27 00:00:00'];

    /** @var array<int, VersionInterface|null> menu id → the version live now */
    private array $live = [];

    /** @var array<string, VersionInterface> */
    private array $atSwitch = [];

    /** @var list<VersionInterface> */
    private array $history = [];

    /** @var array<int, int> menu id → its unpublished changes */
    private array $changes = [];

    /** @var list<SwitchInterface> */
    private array $upcoming = [];

    /** @var array<int, int> store view id → the menu its header shows */
    private array $headers = [];

    /** @var list<int> */
    private array $enabled = [self::ENGLISH];

    /** @var int Version that produced the written copy */
    private int $writtenWinner = self::LIVE_VERSION;

    /** @var string Hash of the written bar */
    private string $writtenBar = 'current';

    /** @var string Where the first proposal of each draft stands */
    private string $proposal = FirstDraftStateInterface::NONE;

    /** @var list<int> The menus whose stored draft does not read */
    private array $unreadable = [];

    /** @var list<int> The menus removed after they were listed */
    private array $removed = [];

    /** @var list<string> */
    private array $logged = [];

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
     * Each kind of menu, as its row reads: where it stands, how far its draft is ahead, where it is placed, and the
     * line that says what is live, what comes next and who changed it last
     *
     * @return array<string, array{0: \Closure(self): MenuInterface, 1: array<string, mixed>}>
     */
    public static function rows(): array
    {
        return [
            // Placed in a header, it will take that header when published.
            'never published, placed in the header of a store view' => [
                static fn (self $test): MenuInterface => $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]),
                [
                    'status' => 'draft',
                    'changes' => 0,
                    'line' => self::line(self::NEVER, self::sentence('willTakeOver')),
                    'notes' => [],
                ],
            ],
            // A menu in no store view says so in place of what comes next, and its place lists no store view.
            'never published and placed nowhere' => [
                static fn (self $test): MenuInterface => $test->menu(MenuInterface::PLACE_HEADER, []),
                [
                    'place' => ['code' => 'header', 'stores' => []],
                    'line' => self::line(self::NEVER, self::sentence('notPlaced')),
                ],
            ],
            // A menu placed by hand takes no header: until it is published nothing has placed it.
            'placed by hand and never published' => [
                static fn (self $test): MenuInterface => $test->menu(MenuInterface::PLACE_MANUAL, [self::TRADE]),
                [
                    'place' => [
                        'code' => 'manual',
                        'stores' => [['id' => self::TRADE, 'name' => 'Trade', 'theme' => null, 'active' => true]],
                    ],
                    'line' => self::line(self::NEVER, self::sentence('notPlacedYet')),
                ],
            ],
            // It waits for the widget that prints it, whatever store views it names.
            'placed by hand, in no store view, and never published' => [
                static fn (self $test): MenuInterface => $test->menu(MenuInterface::PLACE_MANUAL, []),
                ['line' => self::line(self::NEVER, self::sentence('notPlacedYet'))],
            ],
            // A menu without campaigns says since when it is live; nothing ahead says so.
            'live with nothing ahead' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->regular('2026-10-14 08:00:00'));

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'status' => 'live',
                    'line' => self::line(
                        ['code' => 'since', 'name' => '', 'date' => 'd MMM|2026-10-14 08:00:00'],
                        self::sentence('nothing')
                    ),
                    'notes' => [],
                ],
            ],
            // A menu with campaigns says which of its versions is the one live.
            'the regular version of a menu with campaigns live' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->regular('2026-11-03 09:12:00'));
                    $test->history = [$test->campaign('Black Friday'), $test->regular('2026-11-03 09:12:00')];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => self::line(
                        ['code' => 'regular', 'name' => '', 'date' => 'd MMM|2026-11-03 09:12:00'],
                        self::sentence('nothing')
                    ),
                ],
            ],
            // The draft's distance from what is live is the engine's count, passed on as it is.
            'live with three changes not published' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->regular('2026-10-14 08:00:00'));
                    $test->changes[7] = 3;

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                ['status' => 'live', 'changes' => 3],
            ],
            // A live campaign is named, with the instant it started.
            'a campaign live' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->campaign('Black Friday', '2026-11-27 00:00:00'));

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'status' => 'live',
                    'line' => self::line(self::BLACK_FRIDAY, self::sentence('nothing')),
                ],
            ],
            // Published and shown nowhere: what stands there says it, and nothing is said to be live or to come.
            'published, and another menu holds its header' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->regular('2026-11-03 09:12:00'));
                    $test->headers = [self::ENGLISH => 8];
                    $test->upcoming = [$test->switch(7, '2026-11-26 23:00:00', $test->campaign('Black Friday'), true)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'status' => 'notShown',
                    'line' => self::line(null, null),
                    'notes' => [
                        ['code' => 'published', 'name' => '', 'date' => 'd MMM|2026-11-03 09:12:00', 'stores' => []],
                        ['code' => 'theme', 'name' => '', 'date' => '', 'stores' => ['English']],
                    ],
                ],
            ],
            // The first publication still to come is no switch between two versions.
            'its first publication is scheduled' => [
                static function (self $test): MenuInterface {
                    $at = '2026-11-20 06:00:00';
                    $test->upcoming = [$test->switch(7, $at, $test->regular($at), true)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'status' => 'scheduled',
                    'line' => self::line(self::NEVER, self::moment('first', '', '2026-11-20 06:00:00')),
                ],
            ],
            // The next switch of a live menu: a campaign that takes over, with its day and its time.
            'a campaign takes over next' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->regular('2026-10-14 08:00:00'));
                    $test->upcoming = [$test->switch(7, '2026-11-26 23:00:00', $test->campaign('Black Friday'), true)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => self::line(
                        ['code' => 'since', 'name' => '', 'date' => 'd MMM|2026-10-14 08:00:00'],
                        self::moment('takesOver', 'Black Friday', '2026-11-26 23:00:00')
                    ),
                ],
            ],
            // A campaign that hands back is its end, not a campaign taking over.
            'a campaign ends next' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->campaign('Black Friday', '2026-11-27 00:00:00'));
                    $test->upcoming = [$test->switch(7, '2026-12-01 00:00:00', $test->campaign('Black Friday'), false)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => self::line(
                        self::BLACK_FRIDAY,
                        self::moment('ends', 'Black Friday', '2026-12-01 00:00:00')
                    ),
                ],
            ],
            // What the end of a campaign gives the bar back to is what the row is about.
            'the regular menu is back next' => [
                static function (self $test): MenuInterface {
                    $at = '2026-12-01 00:00:00';
                    $test->publish($test->campaign('Black Friday', '2026-11-27 00:00:00'));
                    $test->upcoming = [$test->switch(7, $at, $test->campaign('Black Friday'), false)];
                    $test->atSwitch[$at] = $test->regular('2026-11-03 09:12:00');

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => self::line(
                        self::BLACK_FRIDAY,
                        self::moment('regular', '', '2026-12-01 00:00:00')
                    ),
                ],
            ],
            'a new regular version is live next' => [
                static function (self $test): MenuInterface {
                    $test->publish($test->regular('2026-10-14 08:00:00'));
                    $at = '2026-11-20 06:00:00';
                    $test->upcoming = [$test->switch(7, $at, $test->regular($at), true)];

                    return $test->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]);
                },
                [
                    'line' => self::line(
                        ['code' => 'since', 'name' => '', 'date' => 'd MMM|2026-10-14 08:00:00'],
                        self::moment('version', '', '2026-11-20 06:00:00')
                    ),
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
                            ['id' => self::ENGLISH, 'name' => 'English', 'theme' => 'Classic-based', 'active' => true],
                            ['id' => self::TRADE, 'name' => 'Trade', 'theme' => null, 'active' => true],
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

    public function testTheBarIsTheOneOfTheFirstStoreViewThatShowsTheMenu(): void
    {
        $this->publish($this->campaign('Flash', self::NOW));
        $this->headers = [self::TRADE => 7, self::ENGLISH => 7];
        $this->written = ['7/2' => ['Trade'], '7/1' => ['Flash sale']];
        $menu = $this->menu(MenuInterface::PLACE_HEADER, [self::TRADE, self::ENGLISH]);

        self::assertSame([['title' => 'Flash sale']], $this->onlyRow($this->document([$menu]))['bar']);
    }

    /**
     * @return array<string, array{\Closure(self): VersionInterface, array<string, mixed>}>
     */
    public static function onTheirWay(): array
    {
        return [
            'a campaign that has started' => [
                static fn (self $test): VersionInterface => $test->campaign('Flash', '2026-11-18 09:40:00'),
                [
                    'code' => 'waitingCampaign',
                    'name' => 'Flash',
                    'date' => 'd MMM|2026-11-18 09:40:00',
                    'stores' => [],
                ],
            ],
            'a published regular version' => [
                static fn (self $test): VersionInterface => $test->regular('2026-11-18 09:41:00'),
                [
                    'code' => 'waitingRegular',
                    'name' => '',
                    'date' => 'd MMM|2026-11-18 09:41:00',
                    'stores' => [],
                ],
            ],
        ];
    }

    /**
     * @param \Closure(self): VersionInterface $live
     * @param array<string, mixed> $note
     * @return void
     */
    #[DataProvider('onTheirWay')]
    public function testARowSaysThatThePageStillShowsTheVersionBefore(\Closure $live, array $note): void
    {
        $this->publish($live($this));
        $this->written = ['7/1' => ['Regular']];
        $this->writtenWinner = 41;
        $this->writtenBar = 'previous';

        $row = $this->onlyRow($this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH])]));

        self::assertSame([$note], $row['notes']);
    }

    public function testADraftSaysWhereItsFirstProposalStands(): void
    {
        $this->proposal = FirstDraftStateInterface::ASKED;

        $row = $this->onlyRow($this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH])]));

        self::assertSame('asked', $row['proposal']);
    }

    public function testAMenuWhoseDraftCannotBeReadKeepsItsRowAndHidesNoOther(): void
    {
        $this->unreadable = [7];
        $this->previews = ['8/1' => ['Bags']];

        $rows = $this->document([
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]),
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 8, 'Trade menu'),
        ])['menus'];

        self::assertSame(
            [
                ['Main menu', null, null],
                ['Trade menu', ['count' => 2, 'links' => 1], [['title' => 'Bags']]],
            ],
            array_map(static fn (array $row): array => [$row['name'], $row['checks'], $row['bar']], $rows)
        );
        self::assertSame(
            ['The checks of a menu could not be run.', 'The bar of a menu could not be read.'],
            $this->logged
        );
    }

    public function testAMenuRemovedWhileTheListIsReadIsLeftOut(): void
    {
        $this->removed = [7];

        $document = $this->document([
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]),
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 8, 'Trade menu'),
        ]);

        self::assertSame(['Trade menu'], array_column($document['menus'], 'name'));
    }

    public function testTheSideColumnKeepsTheAssignmentSeparateFromStoreEnablement(): void
    {
        $this->headers = [self::ENGLISH => 7, self::TRADE => 7];

        $document = $this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH, self::TRADE])]);

        self::assertSame(
            [
                [
                    'id' => self::ENGLISH,
                    'name' => 'English',
                    'theme' => 'Classic-based',
                    'active' => true,
                    'enabled' => true,
                    'menu' => ['id' => 7, 'name' => 'Main menu'],
                ],
                [
                    'id' => self::TRADE,
                    'name' => 'Trade',
                    'theme' => null,
                    'active' => true,
                    'enabled' => false,
                    'menu' => ['id' => 7, 'name' => 'Main menu'],
                ],
            ],
            $document['headers']
        );
    }

    public function testComingUpListsTheTenSoonestSwitchesAcrossMenusWithTheMenusName(): void
    {
        $this->live = [7 => $this->regular('2026-10-14 08:00:00'), 8 => $this->regular('2026-10-14 08:00:00')];
        $this->headers = [self::ENGLISH => 7];
        $main = $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 7, 'Main menu');
        $trade = $this->menu(MenuInterface::PLACE_MANUAL, [self::ENGLISH], 8, 'Trade menu');
        $this->upcoming = [$this->switch(8, '2026-11-20 00:00:00', $this->campaign('Trade fair'), true)];
        for ($day = 21; $day <= 30; $day++) {
            $sale = $this->campaign('Sale ' . $day);
            $this->upcoming[] = $this->switch(7, '2026-11-' . $day . ' 00:00:00', $sale, true);
        }

        $upcoming = $this->document([$main, $trade])['upcoming'];

        self::assertCount(10, $upcoming);
        self::assertSame(
            ['menu' => ['id' => 8, 'name' => 'Trade menu']]
                + self::moment('takesOver', 'Trade fair', '2026-11-20 00:00:00')
                + ['follows' => false],
            $upcoming[0]
        );
        self::assertSame('Sale 29', $upcoming[9]['name']);
    }

    public function testComingUpLeavesOutAMenuNobodyWillSee(): void
    {
        $this->live = [
            7 => $this->regular('2026-10-14 08:00:00'),
            8 => $this->regular('2026-10-14 08:00:00'),
        ];
        $this->headers = [self::ENGLISH => 7];
        $at = '2026-11-20 00:00:00';
        $this->upcoming = [
            $this->switch(8, $at, $this->campaign('Lost its header'), true),
            $this->switch(9, $at, $this->publication($at, []), true),
            $this->switch(7, $at, $this->campaign('Black Friday'), true),
            $this->switch(10, $at, $this->publication($at, [self::ENGLISH]), true),
        ];

        $upcoming = $this->document([
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 7, 'Main menu'),
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 8, 'Summer menu'),
            $this->menu(MenuInterface::PLACE_HEADER, [], 9, 'Placed nowhere'),
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH], 10, 'First publication'),
        ])['upcoming'];

        self::assertSame(
            [['Main menu', 'takesOver'], ['First publication', 'first']],
            array_map(static fn (array $entry): array => [$entry['menu']['name'], $entry['code']], $upcoming)
        );
    }

    public function testComingUpTellsOfAMenuNobodySeesFromThePublicationThatShowsIt(): void
    {
        $this->live = [8 => $this->regular('2026-10-14 08:00:00')];
        $this->upcoming = [
            $this->switch(8, '2026-11-20 00:00:00', $this->campaign('Before it'), true),
            $this->switch(8, '2026-11-21 00:00:00', $this->publication('2026-11-21 00:00:00', [self::ENGLISH]), true),
            $this->switch(8, '2026-11-22 00:00:00', $this->campaign('After it'), true),
        ];

        $upcoming = $this->document([$this->menu(MenuInterface::PLACE_HEADER, [], 8, 'Summer menu')])['upcoming'];

        self::assertSame(
            ['EEE d MMM|2026-11-21 00:00:00', 'EEE d MMM|2026-11-22 00:00:00'],
            array_column($upcoming, 'day')
        );
    }

    public function testComingUpTellsASwitchThatFollowsACampaignOfTheSameMenu(): void
    {
        $this->live = [7 => $this->regular('2026-10-14 08:00:00'), 8 => $this->regular('2026-10-14 08:00:00')];
        $this->headers = [self::ENGLISH => 7];
        $regular = $this->regular('2026-10-14 08:00:00');
        $this->atSwitch = ['2026-12-27 00:00:00' => $regular, '2026-12-28 00:00:00' => $regular];
        $this->upcoming = [
            $this->switch(7, '2026-11-27 00:00:00', $this->campaign('Black Friday'), true),
            $this->switch(7, '2026-12-01 00:00:00', $this->campaign('Christmas gifting'), true),
            $this->switch(7, '2026-12-27 00:00:00', $this->campaign('Christmas gifting'), false),
            $this->switch(7, '2027-01-10 00:00:00', $this->campaign('Winter sale'), true),
            $this->switch(8, '2027-01-11 00:00:00', $this->campaign('Trade fair'), true),
        ];

        $upcoming = $this->document([
            $this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH]),
            $this->menu(MenuInterface::PLACE_MANUAL, [self::ENGLISH], 8, 'Trade menu'),
        ])['upcoming'];

        self::assertSame(
            [
                ['takesOver', false],
                ['takesOver', true],
                ['regular', true],
                ['takesOver', false],
                ['takesOver', false],
            ],
            array_map(static fn (array $entry): array => [$entry['code'], $entry['follows']], $upcoming)
        );
    }

    public function testAHandbackNamesTheStillRunningCampaign(): void
    {
        $at = '2026-11-20 00:00:00';
        $this->publish($this->campaign('Flash', self::NOW));
        $this->atSwitch[$at] = $this->campaign('Winter', '2026-11-01 00:00:00');
        $this->upcoming = [$this->switch(7, $at, $this->campaign('Flash', self::NOW), false)];

        $document = $this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH])]);
        $next = self::moment('resumes', 'Winter', $at);
        self::assertSame($next, $this->onlyRow($document)['line']['next']);
        self::assertSame($next, array_intersect_key($document['upcoming'][0], $next));
    }

    public function testARegularStartUnderACampaignNamesTheCampaignThatGoesOn(): void
    {
        $at = '2026-11-20 00:00:00';
        $this->publish($this->campaign('Winter', self::NOW));
        $this->atSwitch[$at] = $this->campaign('Winter', self::NOW);
        $this->upcoming = [$this->switch(7, $at, $this->regular($at), true)];

        $row = $this->onlyRow($this->document([$this->menu(MenuInterface::PLACE_HEADER, [self::ENGLISH])]));

        self::assertSame(self::moment('base', 'Winter', $at), $row['line']['next']);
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
     * Put a version of the menu 7 in effect, in the header of the first store view
     *
     * @param VersionInterface $version
     * @return void
     */
    public function publish(VersionInterface $version): void
    {
        $this->live[7] = $version;
        $this->headers = [self::ENGLISH => 7];
    }

    /**
     * @param string $liveFrom
     * @return VersionInterface
     */
    public function regular(string $liveFrom): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn(self::LIVE_VERSION);
        $version->method('getKind')->willReturn(VersionInterface::KIND_REGULAR);
        $version->method('getName')->willReturn('');
        $version->method('getLiveFrom')->willReturn($liveFrom);

        return $version;
    }

    /**
     * @param int $menuId
     * @return VersionInterface
     */
    private function draft(int $menuId): VersionInterface
    {
        $draft = $this->createStub(VersionInterface::class);
        $draft->method('getMenuId')->willReturn($menuId);

        return $draft;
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
        $version->method('getId')->willReturn(self::LIVE_VERSION);
        $version->method('getName')->willReturn($name);
        $version->method('getStartsAt')->willReturn($startsAt);

        return $version;
    }

    /**
     * A regular version whose placement waits for its time
     *
     * @param string $liveFrom
     * @param list<int> $storeIds Where it places the menu
     * @return VersionInterface
     */
    private function publication(string $liveFrom, array $storeIds): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getKind')->willReturn(VersionInterface::KIND_REGULAR);
        $version->method('getLiveFrom')->willReturn($liveFrom);
        $version->method('getUnappliedPlacement')->willReturn($this->createConfiguredStub(
            MenuPlacementInterface::class,
            ['getPlace' => MenuInterface::PLACE_HEADER, 'getStoreIds' => $storeIds]
        ));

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
     * @return array{code: string, name: string, day: string, time: string}
     */
    private static function sentence(string $code): array
    {
        return ['code' => $code, 'name' => '', 'day' => '', 'time' => ''];
    }

    /**
     * A switch, with its day and its time
     *
     * @param string $code
     * @param string $name
     * @param string $at
     * @return array{code: string, name: string, day: string, time: string}
     */
    private static function moment(string $code, string $name, string $at): array
    {
        return ['code' => $code, 'name' => $name, 'day' => 'EEE d MMM|' . $at, 'time' => 'HH:mm|' . $at];
    }

    /**
     * The line of a menu anna changed last
     *
     * @param array{code: string, name: string, date: string}|null $live
     * @param array{code: string, name: string, day: string, time: string}|null $next
     * @return array<string, mixed>
     */
    private static function line(?array $live, ?array $next): array
    {
        return [
            'live' => $live,
            'next' => $next,
            'changed' => ['on' => 'd MMM|2026-11-17 15:30:00', 'by' => 'anna'],
        ];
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
                : $this->atSwitch[$instant] ?? null
        );
        $schedule->method('upcoming')->willReturnCallback(
            fn (string $instant): array => $instant === self::NOW ? $this->upcoming : []
        );

        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('listOf')->willReturn($this->history);
        $versions->method('draftOf')->willReturnCallback(
            fn (int $menuId): VersionInterface => in_array($menuId, $this->removed, true)
                ? throw new NoSuchEntityException(__('Gone.'))
                : $this->draft($menuId)
        );
        $versions->method('unpublishedChanges')->willReturnCallback(
            fn (int $menuId): int => $this->changes[$menuId] ?? 0
        );

        $headers = $this->createStub(HeaderPlacementInterface::class);
        $headers->method('menuIdOf')->willReturnCallback(fn (int $storeId): ?int => $this->headers[$storeId] ?? null);
        $enabled = $this->createStub(MenuSwitchInterface::class);
        $enabled->method('isEnabled')->willReturnCallback(fn (int $id): bool => in_array($id, $this->enabled, true));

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

        $dates = new AdminDates($this->timezone(), $clock);
        $storeViews = new StoreViews($this->storeList(), $this->families(), $this->storeManager());
        $switches = new SwitchFacts($dates);
        $standing = new MenuStanding($dates);
        $scheduled = $this->createStub(ScheduledMenuInterface::class);
        $scheduled->method('at')->willReturnCallback(
            function (MenuInterface $menu, int $storeId, string $instant): ?array {
                $live = $this->live[$menu->getId()] ?? null;
                return $live === null || $storeId !== self::ENGLISH || $instant !== self::NOW
                    ? null
                    : ['version' => $live, 'menu' => $this->writtenMenu(['Flash sale'])];
            }
        );

        $winner = $this->createStub(ClickVersionInterface::class);
        $winner->method('current')->willReturn($this->writtenWinner);
        $warnings = $this->createStub(MenuWarnings::class);
        $warnings->method('of')->willReturnCallback(
            fn (VersionInterface $draft): array => in_array($draft->getMenuId(), $this->unreadable, true)
                ? throw new \RuntimeException('The draft does not read.')
                : ['count' => 2, 'links' => 1]
        );
        $proposals = $this->createStub(FirstDraftStateInterface::class);
        $proposals->method('of')->willReturnCallback(fn (): string => $this->proposal);
        $logger = $this->createStub(LoggerInterface::class);
        $logger->method('error')->willReturnCallback(function (string|\Stringable $message): void {
            $this->logged[] = (string)$message;
        });

        return (new MenusDocument(
            $repository,
            $schedule,
            new MenuRows(
                $versions,
                $schedule,
                $standing,
                new MenuLine($versions, $schedule, $switches, $dates),
                new MenuBar($this->lookup(), $this->draftBar(), $scheduled, new HeaderState(), $winner),
                $warnings,
                $proposals,
                $logger
            ),
            new StoreHeaders($headers, $enabled),
            $this->seeds(),
            new ComingUp($schedule, $switches, $standing),
            $storeViews,
            $authorization,
            $routes,
            $clock,
            $this->createStub(StarterCatalogue::class),
            $this->createStub(MenuStarter::class)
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
            ): string => $pattern === 'y' && is_string($date)
                ? substr($date, 0, 4)
                : (is_string($pattern) ? $pattern : '') . '|' . (is_string($date) ? $date : '')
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
        $store->method('getIsActive')->willReturn(1);
        $manager = $this->createStub(StoreManagerInterface::class);
        $manager->method('getStore')->willReturn($store);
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

                return $titles === null ? null : $this->writtenMenu($titles, $this->writtenBar);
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
            fn (int $menuId, int $storeId): array => in_array($menuId, $this->unreadable, true)
                ? throw new \RuntimeException('The draft does not read.')
                : $this->entries($this->previews[$menuId . '/' . $storeId] ?? [])
        );

        return $drafts;
    }

    /**
     * @param list<string> $titles
     * @param string $barHash
     * @return WrittenMenuInterface
     */
    private function writtenMenu(array $titles, string $barHash = 'current'): WrittenMenuInterface
    {
        $head = $this->createStub(WrittenHeadInterface::class);
        $head->method('getBarHash')->willReturn($barHash);
        $menu = $this->createStub(WrittenMenuInterface::class);
        $menu->method('getHead')->willReturn($head);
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
