<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuStarter;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\NewMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuManagementInterface;
use Hryvinskyi\MegaMenuApi\Api\NewMenuFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\AuthorizationInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class MenuStarterTest extends TestCase
{
    private const AI = ['name' => 'Summer', 'seed' => 'ai', 'place' => 'header', 'stores' => [3]];

    public function testRetryAfterQueueFailureOnlyRequestsTheSavedDraftAgain(): void
    {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn(42);
        $request = $this->createStub(NewMenuInterface::class);
        $factory = $this->createMock(NewMenuFactoryInterface::class);
        $factory->expects(self::once())->method('create')
            ->with('Summer', 'header', [3], 'catalogue', null)->willReturn($request);
        $management = $this->createMock(MenuManagementInterface::class);
        $management->expects(self::once())->method('create')->with($request, 'admin')->willReturn($menu);
        $starter = new MenuStarter(
            new MenuRequest($factory),
            $management,
            $suggestions = $this->createMock(SuggestionsInterface::class),
            $this->rights(true),
            $this->createStub(LoggerInterface::class)
        );
        $suggestions->method('modelAvailable')->willReturn(true);
        $attempts = 0;
        $suggestions->expects(self::exactly(2))->method('request')->with(42, true)
            ->willReturnCallback(static function () use (&$attempts): void {
                if (++$attempts === 1) {
                    throw new \RuntimeException('Queue unavailable');
                }
            });

        self::assertSame(['id' => 42, 'queued' => false], $starter->start(self::AI, 'admin'));
        self::assertSame(['id' => 42, 'queued' => true], $starter->start(['retryId' => 42], 'admin'));
    }

    /** @return array<string, array{bool, bool, array<string, mixed>}> */
    public static function refusals(): array
    {
        return [
            'no permission' => [false, true, self::AI],
            'no configured model' => [true, false, self::AI],
            'permission lost before retry' => [false, true, ['retryId' => 42]],
            'malformed retry cannot fall through to creation' => [true, true, ['retryId' => '42'] + self::AI],
        ];
    }

    /** @param array<string, mixed> $body */
    #[DataProvider('refusals')]
    public function testRefusalNeitherCreatesNorQueues(bool $allowed, bool $configured, array $body): void
    {
        $starter = new MenuStarter(
            new MenuRequest($this->createStub(NewMenuFactoryInterface::class)),
            $management = $this->createMock(MenuManagementInterface::class),
            $suggestions = $this->createMock(SuggestionsInterface::class),
            $this->rights($allowed),
            $this->createStub(LoggerInterface::class)
        );
        $management->expects(self::never())->method('create');
        $suggestions->method('modelAvailable')->willReturn($configured);
        $suggestions->expects(self::never())->method('request');

        $this->expectException(InvalidWizardRequestException::class);
        $starter->start($body, 'admin');
    }

    private function rights(bool $allowed): AuthorizationInterface
    {
        $rights = $this->createStub(AuthorizationInterface::class);
        $rights->method('isAllowed')->willReturnCallback(
            static fn (string $resource): bool => $resource === AdminResources::SUGGESTIONS && $allowed
        );
        return $rights;
    }
}
