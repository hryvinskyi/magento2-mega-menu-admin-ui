<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuStanding;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Where a menu stands: a draft, waiting for its first publication, shown on the storefront, or published and shown
 * nowhere — and, for a menu that is not shown everywhere it is placed, what stands there in its place
 *
 * @phpstan-type HeaderCase array{0: bool, 1: string|null, 2?: bool}
 */
class MenuStandingTest extends TestCase
{
    private const HEADER = MenuInterface::PLACE_HEADER;
    private const BY_HAND = MenuInterface::PLACE_MANUAL;
    private const THIS_MENU = 'Main menu';
    private const PUBLISHED = ['code' => 'published', 'name' => '', 'date' => 'date|2026-11-03 09:12:00', 'stores' => []];

    /**
     * The menu's place and store views, whether it is published, each store view's header (whether Mega Menu is on
     * there, the menu the header shows, and false when the store view is disabled), and where the menu then stands
     *
     * @return array<string, array{string, list<int>, string, array<int, HeaderCase>, string, list<int>, list<array{
     *     code: string, name: string, date: string, stores: list<string>
     * }>}>
     */
    public static function standings(): array
    {
        $on = [1 => [true, self::THIS_MENU], 2 => [true, self::THIS_MENU], 3 => [true, self::THIS_MENU]];

        return [
            'never published' => [self::HEADER, [1], 'never', [1 => [true, null]], 'draft', [], []],
            'its first publication is still to come' => [
                self::HEADER, [1], 'coming', [1 => [true, null]], 'scheduled', [], [],
            ],
            'published in the headers it holds, in the order the menu names them' => [
                self::HEADER, [3, 1], 'regular', $on, 'live', [3, 1], [],
            ],
            'published and placed by hand, whatever menu the header shows' => [
                self::BY_HAND, [1], 'regular', [1 => [true, 'Summer menu']], 'live', [1], [],
            ],
            'published, and another menu has taken its header' => [
                self::HEADER, [1], 'regular', [1 => [true, 'Summer menu']], 'notShown', [],
                [self::PUBLISHED, self::note('shown', 'Summer menu', ['English'])],
            ],
            'published, and nothing holds the header' => [
                self::HEADER, [1], 'regular', [1 => [true, null]], 'notShown', [],
                [self::PUBLISHED, self::note('theme', '', ['English'])],
            ],
            'published and placed in no store view' => [
                self::HEADER, [], 'regular', $on, 'notShown', [], [self::PUBLISHED, self::note('nowhere', '', [])],
            ],
            'published where Mega Menu is switched off' => [
                self::BY_HAND, [1], 'regular', [1 => [false, null]], 'notShown', [],
                [self::PUBLISHED, self::note('off', '', ['English'])],
            ],
            'published in the header of a store view that is disabled' => [
                self::HEADER, [1, 2], 'regular', [1 => [true, self::THIS_MENU, false], 2 => [true, self::THIS_MENU, false]],
                'notShown', [], [self::PUBLISHED, self::note('closed', '', ['English', 'Deutsch'])],
            ],
            'a campaign has started, and the menu is shown nowhere' => [
                self::HEADER, [], 'campaign', $on, 'notShown', [],
                [
                    [
                        'code' => 'campaign',
                        'name' => 'Black Friday',
                        'date' => 'date|2026-11-27 00:00:00',
                        'stores' => [],
                    ],
                    self::note('nowhere', '', []),
                ],
            ],
            'shown in one store view, while another menu holds the header of the second' => [
                self::HEADER, [1, 2], 'regular', [1 => [true, self::THIS_MENU], 2 => [true, 'Summer menu']],
                'live', [1], [self::note('shown', 'Summer menu', ['Deutsch'])],
            ],
            'the store views one menu has taken are named together, those of another apart' => [
                self::HEADER, [1, 2, 3], 'regular',
                [1 => [true, 'Summer menu'], 2 => [true, 'Winter menu'], 3 => [true, 'Summer menu']], 'notShown', [],
                [
                    self::PUBLISHED,
                    self::note('shown', 'Summer menu', ['English', 'Polski']),
                    self::note('shown', 'Winter menu', ['Deutsch']),
                ],
            ],
        ];
    }

    /**
     * @param string $place
     * @param list<int> $storeIds
     * @param string $publication
     * @param array<int, HeaderCase> $headers
     * @param string $status
     * @param list<int> $shownIn
     * @param list<array{code: string, name: string, date: string, stores: list<string>}> $notes
     * @return void
     */
    #[DataProvider('standings')]
    public function testWhereAMenuStandsFollowsWhatIsPublishedAndWhatEachHeaderShows(
        string $place,
        array $storeIds,
        string $publication,
        array $headers,
        string $status,
        array $shownIn,
        array $notes
    ): void {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn(7);
        $menu->method('getPlace')->willReturn($place);
        $menu->method('getStoreIds')->willReturn($storeIds);

        $standing = (new MenuStanding(new PlainDates()))->of(
            $menu,
            $this->live($publication),
            $publication === 'coming' ? $this->createStub(SwitchInterface::class) : null,
            $this->headers($headers)
        );

        self::assertSame(['status' => $status, 'shownIn' => $shownIn, 'notes' => $notes], $standing);
    }

    /**
     * @param string $code
     * @param string $name
     * @param list<string> $stores
     * @return array{code: string, name: string, date: string, stores: list<string>}
     */
    private static function note(string $code, string $name, array $stores): array
    {
        return ['code' => $code, 'name' => $name, 'date' => '', 'stores' => $stores];
    }

    /**
     * @param string $publication
     * @return VersionInterface|null The version in effect; null for a menu never published
     */
    private function live(string $publication): ?VersionInterface
    {
        if (!in_array($publication, [VersionInterface::KIND_REGULAR, VersionInterface::KIND_CAMPAIGN], true)) {
            return null;
        }
        $version = $this->createStub(VersionInterface::class);
        $version->method('getKind')->willReturn($publication);
        $version->method('getName')->willReturn('Black Friday');
        $version->method('getLiveFrom')->willReturn('2026-11-03 09:12:00');
        $version->method('getStartsAt')->willReturn('2026-11-27 00:00:00');

        return $version;
    }

    /**
     * @param array<int, HeaderCase> $headers
     * @return array<int, array{
     *     id: int, name: string, theme: string|null, active: bool, enabled: bool,
     *     menu: array{id: int, name: string}|null
     * }>
     */
    private function headers(array $headers): array
    {
        $names = [1 => 'English', 2 => 'Deutsch', 3 => 'Polski'];
        $menus = [self::THIS_MENU => 7, 'Summer menu' => 8, 'Winter menu' => 9];
        $all = [];
        foreach ($headers as $id => $header) {
            [$enabled, $menu] = $header;
            $all[$id] = [
                'id' => $id,
                'name' => $names[$id],
                'theme' => null,
                'active' => $header[2] ?? true,
                'enabled' => $enabled,
                'menu' => $menu === null ? null : ['id' => $menus[$menu], 'name' => $menu],
            ];
        }

        return $all;
    }
}
