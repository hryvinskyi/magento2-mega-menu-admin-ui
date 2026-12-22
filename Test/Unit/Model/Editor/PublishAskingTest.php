<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\AskedPublish;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PublishAsking;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\PublishRequestInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\PublishRequestingInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\PublishRequestsInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Asking for a menu to be published, as the signed-in admin: the answer says who asked and when, whether that is
 * the admin who asks, and whether it had been asked already
 */
class PublishAskingTest extends TestCase
{
    private const MENU = 7;
    private const MOMENT = [
        'at' => '2026-11-17 15:30:00',
        'date' => '17 Nov',
        'day' => 'Tue 17 Nov',
        'time' => '16:30',
    ];

    /**
     * @return array<string, array{bool, string, bool, bool}>
     */
    public static function askings(): array
    {
        return [
            'the first to ask' => [true, 'anna', true, false],
            'asked by the same admin before' => [false, 'anna', true, true],
            'asked by someone else before' => [false, 'boris', false, true],
        ];
    }

    #[DataProvider('askings')]
    public function testAskingAnswersWhoAskedAndWhetherItHadBeenAskedAlready(
        bool $left,
        string $askedBy,
        bool $mine,
        bool $already
    ): void {
        $requesting = $this->createMock(PublishRequestingInterface::class);
        $requesting->expects(self::once())->method('ask')->with(self::MENU, 'anna')->willReturn($left);

        $answer = $this->asking($requesting, $askedBy)->ask(self::MENU);

        self::assertSame(
            ['asked' => ['by' => $askedBy, 'on' => self::MOMENT, 'mine' => $mine], 'already' => $already],
            $answer
        );
    }

    public function testARequestIsTakenBackAsTheSignedInAdmin(): void
    {
        $requesting = $this->createMock(PublishRequestingInterface::class);
        $requesting->expects(self::once())->method('takeBack')->with(self::MENU, 'anna')->willReturn(true);

        self::assertSame(['asked' => null], $this->asking($requesting, null)->takeBack(self::MENU));
    }

    /**
     * Asking as the admin "anna", over the request that stands once the work is done
     *
     * @param PublishRequestingInterface $requesting
     * @param string|null $askedBy Null when no request stands
     * @return PublishAsking
     */
    private function asking(PublishRequestingInterface $requesting, ?string $askedBy): PublishAsking
    {
        $admin = $this->createStub(SignedInAdmin::class);
        $admin->method('userName')->willReturn('anna');
        $request = null;
        if ($askedBy !== null) {
            $request = $this->createStub(PublishRequestInterface::class);
            $request->method('getAskedBy')->willReturn($askedBy);
            $request->method('getAskedAt')->willReturn(self::MOMENT['at']);
        }
        $requests = $this->createStub(PublishRequestsInterface::class);
        $requests->method('of')->willReturn($request);
        $moments = $this->createStub(Moments::class);
        $moments->method('of')->willReturnMap([[self::MOMENT['at'], self::MOMENT]]);

        return new PublishAsking($requesting, new AskedPublish($requests, $moments, $admin), $admin);
    }
}
