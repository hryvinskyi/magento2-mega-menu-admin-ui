<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuRequest;
use Hryvinskyi\MegaMenuApi\Api\Data\NewMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\NewMenuFactoryInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The bodies the menus endpoints take are read strictly: a member that is missing or of another type refuses the
 * request with the member's name, so nothing is guessed from what the browser sent
 */
class MenuRequestTest extends TestCase
{
    private const NEW_MENU = [
        'name' => 'Main menu',
        'place' => 'header',
        'stores' => [1, 2],
        'seed' => 'catalogue',
        'copyOf' => null,
    ];

    public function testANewMenuIsAskedForWithWhatTheBodyHolds(): void
    {
        $newMenu = $this->request()->newMenu(['copyOf' => 7] + self::NEW_MENU);

        self::assertSame(
            ['Main menu', 'header', [1, 2], 'catalogue', 7],
            [
                $newMenu->getName(),
                $newMenu->getPlace(),
                $newMenu->getStoreIds(),
                $newMenu->getSeed(),
                $newMenu->getCopyOf(),
            ]
        );
    }

    public function testANewMenuWithoutAMenuToCopyCopiesNone(): void
    {
        $body = self::NEW_MENU;
        unset($body['copyOf']);

        self::assertNull($this->request()->newMenu($body)->getCopyOf());
    }

    /**
     * @return array<string, array{0: array<string, mixed>, 1: string}>
     */
    public static function badNewMenus(): array
    {
        return [
            'no name' => [['name' => null] + self::NEW_MENU, 'name'],
            'a name that is a number' => [['name' => 12] + self::NEW_MENU, 'name'],
            'no place' => [['place' => null] + self::NEW_MENU, 'place'],
            'store views that are not a list' => [['stores' => ['en' => 1]] + self::NEW_MENU, 'stores'],
            'a store view given as text' => [['stores' => [1, '2']] + self::NEW_MENU, 'stores'],
            'no seed' => [['seed' => null] + self::NEW_MENU, 'seed'],
            'a menu to copy given as text' => [['copyOf' => '7'] + self::NEW_MENU, 'copyOf'],
        ];
    }

    /**
     * @param array<string, mixed> $body
     * @param string $member
     * @return void
     */
    #[DataProvider('badNewMenus')]
    public function testANewMenuWithAMissingOrMistypedMemberIsRefusedWithThatMember(array $body, string $member): void
    {
        $this->assertRefusedFor($member, fn () => $this->request()->newMenu(array_filter(
            $body,
            static fn (mixed $value, string $key): bool => $value !== null || $key === 'copyOf',
            ARRAY_FILTER_USE_BOTH
        )));
    }

    public function testAMenuIsNamedByAnId(): void
    {
        self::assertSame(7, $this->request()->menuId(['id' => 7]));
    }

    /**
     * @return array<string, array{0: array<string, mixed>}>
     */
    public static function badIds(): array
    {
        return [
            'no id' => [[]],
            'an id given as text' => [['id' => '7']],
            'an id that is not whole' => [['id' => 7.5]],
        ];
    }

    /**
     * @param array<string, mixed> $body
     * @return void
     */
    #[DataProvider('badIds')]
    public function testAMenuNamedOtherwiseThanByAWholeNumberIsRefused(array $body): void
    {
        $this->assertRefusedFor('id', fn () => $this->request()->menuId($body));
    }

    public function testANewNameIsTakenAsTyped(): void
    {
        self::assertSame(' Summer menu ', $this->request()->name(['name' => ' Summer menu ']));
    }

    public function testANewNameThatIsNotTextIsRefused(): void
    {
        $this->assertRefusedFor('name', fn () => $this->request()->name(['name' => ['Summer']]));
    }

    /**
     * @param string $member
     * @param \Closure(): mixed $read
     * @return void
     */
    private function assertRefusedFor(string $member, \Closure $read): void
    {
        try {
            $read();
        } catch (InvalidWizardRequestException $refusal) {
            self::assertSame($member, $refusal->getReason());

            return;
        }
        self::fail('The body was read although "' . $member . '" is missing or mistyped.');
    }

    /**
     * @return MenuRequest
     */
    private function request(): MenuRequest
    {
        $factory = $this->createStub(NewMenuFactoryInterface::class);
        $factory->method('create')->willReturnCallback(
            function (string $name, string $place, array $storeIds, string $seed, ?int $copyOf): NewMenuInterface {
                $newMenu = $this->createStub(NewMenuInterface::class);
                $newMenu->method('getName')->willReturn($name);
                $newMenu->method('getPlace')->willReturn($place);
                $newMenu->method('getStoreIds')->willReturn($storeIds);
                $newMenu->method('getSeed')->willReturn($seed);
                $newMenu->method('getCopyOf')->willReturn($copyOf);

                return $newMenu;
            }
        );

        return new MenuRequest($factory);
    }
}
