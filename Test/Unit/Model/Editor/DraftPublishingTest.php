<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPublishing;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PendingPublish;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ReviewedPublishingInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ReviewedPublishingScheduleInterface;
use PHPUnit\Framework\TestCase;

/**
 * Publishing from the editor asks the engine once, for the menu the address names, recorded against the admin
 * signed in, and answers the number the new version got and the moment it is live from, in the words of the shop,
 * with the publish that waits for its time: none after a publish now, the new one after a publish at a set time. The note typed for the list of versions goes with it
 *
 * Who published it is read from the session and never from anything the browser sent, as every change of a menu is.
 */
class DraftPublishingTest extends TestCase
{
    private const MENU = 7;

    /** The moment of the published version, as the editor's document words it */
    private const LIVE_FROM = [
        'at' => '2026-11-27 08:30:00',
        'date' => '27 Nov',
        'day' => 'Fri 27 Nov',
        'time' => '09:30',
    ];

    /** A publish waiting for its time, as the editor tells of it */
    private const PENDING = [
        'version' => 52,
        'number' => 5,
        'liveFrom' => self::LIVE_FROM,
        'savedBy' => 'anna',
        'note' => '',
    ];

    public function testTheMenuIsPublishedOnceAsTheSignedInAdminAndTheNewVersionsNumberIsAnswered(): void
    {
        $publishing = $this->createMock(ReviewedPublishingInterface::class);
        $publishing->expects(self::once())->method('publish')
            ->with(self::MENU, 'anna', 'Bags panel rebuilt', 9)
            ->willReturn($this->version(4));
        $schedule = $this->createMock(ReviewedPublishingScheduleInterface::class);
        $schedule->expects(self::never())->method('publishAt');

        $answer = $this->publishing($publishing, $schedule, null)->publish(self::MENU, 9, 'Bags panel rebuilt');

        self::assertSame(['version' => 4, 'liveFrom' => self::LIVE_FROM, 'pending' => null], $answer);
    }

    public function testAPublishAtASetTimeWaitsForItAndIsAnsweredAsThePublishThatWaits(): void
    {
        $at = new \DateTimeImmutable('2026-11-27 08:30:00', new \DateTimeZone('UTC'));
        $publishing = $this->createMock(ReviewedPublishingInterface::class);
        $publishing->expects(self::never())->method('publish');
        $schedule = $this->createMock(ReviewedPublishingScheduleInterface::class);
        $schedule->expects(self::once())->method('publishAt')
            ->with(self::MENU, $at, 'anna', 'Sale first', 10)
            ->willReturn($this->version(5));

        $answer = $this->publishing($publishing, $schedule, self::PENDING)->publish(self::MENU, 10, 'Sale first', $at);

        self::assertSame(['version' => 5, 'liveFrom' => self::LIVE_FROM, 'pending' => self::PENDING], $answer);
    }

    public function testTheWaitingPublishIsTakenAwayAsTheSignedInAdmin(): void
    {
        $schedule = $this->createMock(ReviewedPublishingScheduleInterface::class);
        $schedule->expects(self::once())->method('cancel')->with(self::MENU, 'anna');

        $answer = $this->publishing($this->createStub(ReviewedPublishingInterface::class), $schedule, null)
            ->cancel(self::MENU);

        self::assertSame(['pending' => null], $answer);
    }

    /**
     * Publishing from the editor over the engine a test gives it, as the admin "anna"
     *
     * @param ReviewedPublishingInterface $publishing
     * @param ReviewedPublishingScheduleInterface $schedule
     * @param array<string, mixed>|null $pending The publish that waits for its time once the work is done
     * @return DraftPublishing
     */
    private function publishing(
        ReviewedPublishingInterface $publishing,
        ReviewedPublishingScheduleInterface $schedule,
        ?array $pending
    ): DraftPublishing {
        $admin = $this->createStub(SignedInAdmin::class);
        $admin->method('userName')->willReturn('anna');
        $pendingPublish = $this->createStub(PendingPublish::class);
        $pendingPublish->method('of')->willReturn($pending);

        $moments = $this->createMock(Moments::class);
        $moments->method('of')->with(self::LIVE_FROM['at'])->willReturn(self::LIVE_FROM);

        return new DraftPublishing($publishing, $schedule, $pendingPublish, $moments, $admin);
    }

    /**
     * The version the engine answers a publish with
     *
     * @param int $number
     * @return VersionInterface
     */
    private function version(int $number): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getNumber')->willReturn($number);
        $version->method('getLiveFrom')->willReturn(self::LIVE_FROM['at']);

        return $version;
    }
}
