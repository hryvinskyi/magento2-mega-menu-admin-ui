<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionsRequest;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Clock\ClockInterface;

/**
 * What a request about a menu's versions says about time: a publish without a time is a publish now; a campaign's
 * dates come both or neither, and it hands back after it takes over; scheduling a campaign takes both
 *
 * Times travel as the shop's own, so they arrive here in Berlin time and leave as instants in UTC. A body that does
 * not hold is refused with the member that is wrong, so the endpoint answers 400 and nothing is guessed.
 */
class VersionsRequestTest extends TestCase
{
    public function testADayRunsFromShopMidnightToTheNextEvenWhereTheClocksChangeInside(): void
    {
        self::assertSame(
            ['day' => '2026-10-25', 'start' => '2026-10-24 22:00:00', 'end' => '2026-10-25 23:00:00'],
            $this->read()->day(['day' => '2026-10-25'])
        );
    }

    public function testAValueThatIsNotAShopDayIsRefusedAsDay(): void
    {
        $read = $this->read();
        foreach (['2026-02-29', '2026-11-18T12:00', null] as $day) {
            self::assertSame('day', $this->refusalOf(static fn () => $read->day(['day' => $day])));
        }
    }

    /**
     * @return array<string, array{array<string, mixed>, string|null}>
     */
    public static function notes(): array
    {
        return [
            'no note, which leaves the one the version has' => [[], null],
            'a note cleared' => [['note' => '  '], ''],
            'a note, without the spaces around it' => [['note' => ' Sale first. '], 'Sale first.'],
            'the longest note, counted in characters' => [
                ['note' => str_repeat('ї', 200)],
                str_repeat('ї', 200),
            ],
        ];
    }

    /**
     * @param array<string, mixed> $body
     */
    #[DataProvider('notes')]
    public function testANoteIsReadAsTypedWithoutTheSpacesAroundIt(array $body, ?string $expected): void
    {
        self::assertSame($expected, $this->read()->note($body));
    }

    public function testANoteOfMoreThan200CharactersOrOfAnotherTypeIsRefusedAsTheNote(): void
    {
        $read = $this->read();
        foreach ([str_repeat('ї', 201), 5] as $note) {
            self::assertSame('note', $this->refusalOf(static fn () => $read->note(['note' => $note])));
        }
    }

    public function testABodyWithoutATimeAsksForAPublishNow(): void
    {
        self::assertNull($this->read()->at([]));
    }

    public function testATimeThatIsNoTimeOfTheShopIsRefusedAsTheTime(): void
    {
        $read = $this->read();

        self::assertSame('at', $this->refusalOf(static fn () => $read->at(['at' => '2026-11-27T09:15'])));
    }

    /**
     * @return array<string, array{array<string, mixed>, array{startsAt: string, endsAt: string}|string|null}>
     */
    public static function dates(): array
    {
        return [
            'both dates, each the instant the shop shows it' => [
                ['startsAt' => '2026-11-27T00:00', 'endsAt' => '2026-12-01T00:00'],
                ['startsAt' => '2026-11-26 23:00:00', 'endsAt' => '2026-11-30 23:00:00'],
            ],
            'neither date, for a campaign without dates' => [['startsAt' => null, 'endsAt' => null], null],
            'a start without an end' => [['startsAt' => '2026-11-27T00:00', 'endsAt' => null], 'endsAt'],
            'an end at the very moment of the start' => [
                ['startsAt' => '2026-11-27T00:00', 'endsAt' => '2026-11-27T00:00'],
                'endsAt',
            ],
            'a start that is no time of the shop' => [
                ['startsAt' => '2026-03-29T02:30', 'endsAt' => '2026-04-01T00:00'],
                'startsAt',
            ],
        ];
    }

    /**
     * @param array<string, mixed> $body
     * @param array{startsAt: string, endsAt: string}|string|null $expected The instants, null for none, or the
     *     member the body is refused with
     */
    #[DataProvider('dates')]
    public function testACampaignsDatesComeBothOrNeitherAndItHandsBackAfterItTakesOver(
        array $body,
        array|string|null $expected
    ): void {
        $read = $this->read();

        $answer = is_string($expected)
            ? $this->refusalOf(static fn () => $read->dates($body))
            : $read->dates($body);

        self::assertSame($expected, $answer);
    }

    /**
     * @return array<string, array{array<string, mixed>, string}>
     */
    public static function invalidTreeSaves(): array
    {
        $existing = ['baseKey' => 'ground', 'version' => 12, 'revision' => 2];
        $keep = ['preserveSchedule' => true];

        return [
            'missing ground' => [[], 'baseKey'],
            'empty ground' => [['baseKey' => ''], 'baseKey'],
            'replacement without revision' => [['baseKey' => 'ground', 'version' => 12], 'revision'],
            'preservation must be boolean' => [$existing + ['preserveSchedule' => 'false'], 'preserveSchedule'],
            'a new campaign has no schedule to keep' => [$keep + ['baseKey' => 'ground'], 'preserveSchedule'],
            'cannot keep and set the start' => [$existing + $keep + ['startsAt' => null], 'preserveSchedule'],
            'cannot keep and set the end' => [$existing + $keep + ['endsAt' => null], 'preserveSchedule'],
        ];
    }

    /**
     * @param array<string, mixed> $body
     */
    #[DataProvider('invalidTreeSaves')]
    public function testAnAmbiguousCampaignTreeSaveIsRefusedAtItsMember(array $body, string $reason): void
    {
        $read = $this->read();
        self::assertSame($reason, $this->refusalOf(static fn () => $read->campaignSave($body + ['name' => 'Sale'])));
    }

    public function testSchedulingACampaignTakesItsDates(): void
    {
        $read = $this->read();

        self::assertSame(
            'startsAt',
            $this->refusalOf(static fn () => $read->scheduledDates(['startsAt' => null, 'endsAt' => null]))
        );
    }

    /**
     * The member a read refuses a request with
     *
     * @param callable $read
     * @return string
     */
    private function refusalOf(callable $read): string
    {
        try {
            $read();
        } catch (InvalidWizardRequestException $refusal) {
            return $refusal->getReason();
        }
        self::fail('The request was not refused.');
    }

    /**
     * The reader over a shop whose default scope keeps Berlin time
     *
     * @return VersionsRequest
     */
    private function read(): VersionsRequest
    {
        $shopClock = $this->createStub(ClockInterface::class);
        $shopClock->method('now')->willReturn(
            new \DateTimeImmutable('2026-11-18 10:42:00', new \DateTimeZone('Europe/Berlin'))
        );
        $clocks = $this->createStub(StoreClocksInterface::class);
        $clocks->method('forStore')->willReturn($shopClock);
        $utc = $this->createStub(UtcClockInterface::class);
        $utc->method('now')->willReturn(new \DateTimeImmutable('2026-11-18 09:42:00', new \DateTimeZone('UTC')));

        return new VersionsRequest(new ShopTime($clocks, $utc));
    }
}
