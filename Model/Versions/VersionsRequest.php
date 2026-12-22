<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Magento\Framework\App\RequestInterface;

/**
 * Reads what a request about a menu's versions names: the menu the Versions page is opened for, in its address; and
 * in the body the version a change is about, the revision it was read at, a campaign's name, when a publish goes
 * live, when a campaign takes over and hands back, and the note kept with a version
 *
 * Times arrive as the shop's own, on a half hour (`2026-11-27T09:30`), and leave as instants in UTC. A publish
 * without a time is a publish now. A campaign's dates come both or neither, and it hands back after it takes over;
 * scheduling a campaign takes both.
 *
 * A member that is missing, of another type or no time of the shop refuses the request with the member's name as
 * its reason, so the endpoint answers 400 and nothing is guessed. Whether the version exists, belongs to the menu
 * and is still at the revision named is the engine's to say.
 *
 * @phpstan-import-type DayShape from DaySpans
 * @phpstan-type CampaignSave array{
 *     version: int|null, revision: int|null, name: string, baseKey: string, preserveSchedule: bool,
 *     dates: array{startsAt: string, endsAt: string}|null, note: string|null
 * }
 */
class VersionsRequest
{
    private const PAGE_MENU = 'menu';
    private const DAY = 'day';
    private const VERSION = 'version';
    private const REVISION = 'revision';
    private const BASE_KEY = 'baseKey';
    private const PRESERVE_SCHEDULE = 'preserveSchedule';
    private const NAME = 'name';
    private const AT = 'at';
    private const STARTS_AT = 'startsAt';
    private const ENDS_AT = 'endsAt';
    private const NOTE = 'note';
    private const LONGEST_NOTE = 200;
    private const WHOLE_NUMBER = '/^[0-9]+$/D';
    private const INSTANT = 'Y-m-d H:i:s';

    /**
     * @param ShopTime $times
     */
    public function __construct(private readonly ShopTime $times)
    {
    }

    /**
     * Read the menu the Versions page is opened for, from its address
     *
     * @param RequestInterface $request
     * @return int|null Null when the address names none, as the module's tab opens the page
     * @throws InvalidWizardRequestException When the address names a menu that is no whole number
     */
    public function pageMenu(RequestInterface $request): ?int
    {
        $menuId = $request->getParam(self::PAGE_MENU);
        if ($menuId === null) {
            return null;
        }
        if ((is_int($menuId) || is_string($menuId)) && preg_match(self::WHOLE_NUMBER, (string)$menuId) === 1) {
            return (int)$menuId;
        }

        $this->refuse(self::PAGE_MENU);
    }

    /**
     * Read the version a change is about
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the body names no version as a whole number
     */
    public function version(array $body): int
    {
        $versionId = $body[self::VERSION] ?? null;
        if (!is_int($versionId) || $versionId < 1) {
            $this->refuse(self::VERSION);
        }

        return $versionId;
    }

    /**
     * Read the campaign a save replaces
     *
     * @param array<mixed> $body
     * @return int|null Null for a new campaign
     * @throws InvalidWizardRequestException When the body names a version that is no whole number
     */
    public function versionOrNew(array $body): ?int
    {
        return ($body[self::VERSION] ?? null) === null ? null : $this->version($body);
    }

    /**
     * Read the revision a version was read at
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the body carries no revision as a whole number
     */
    public function revision(array $body): int
    {
        $revision = $body[self::REVISION] ?? null;
        if (!is_int($revision)) {
            $this->refuse(self::REVISION);
        }

        return $revision;
    }

    /**
     * Read the identity and schedule accompanying a campaign tree.
     *
     * Keeping the stored instants and supplying replacement dates are mutually exclusive.
     *
     * @param array<mixed> $body
     * @return CampaignSave
     * @throws InvalidWizardRequestException
     */
    public function campaignSave(array $body): array
    {
        $key = $body[self::BASE_KEY] ?? null;
        if (!is_string($key) || trim($key) === '') {
            $this->refuse(self::BASE_KEY);
        }
        $version = $this->versionOrNew($body);
        $keep = array_key_exists(self::PRESERVE_SCHEDULE, $body) ? $body[self::PRESERVE_SCHEDULE] : false;
        $datesSent = array_key_exists(self::STARTS_AT, $body) || array_key_exists(self::ENDS_AT, $body);
        if (!is_bool($keep) || ($keep && ($version === null || $datesSent))) {
            $this->refuse(self::PRESERVE_SCHEDULE);
        }

        return [
            'version' => $version,
            'revision' => $version === null ? null : $this->revision($body),
            'name' => $this->name($body),
            'baseKey' => $key,
            'preserveSchedule' => $keep,
            'dates' => $this->dates($body),
            'note' => $this->note($body),
        ];
    }

    /**
     * Read a campaign's name, as the admin typed it; whether it is a name a menu may have is the engine's to say
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no name, or one of spaces only
     */
    public function name(array $body): string
    {
        $name = $body[self::NAME] ?? null;
        if (!is_string($name) || trim($name) === '') {
            $this->refuse(self::NAME);
        }

        return $name;
    }

    /**
     * Read when a publish goes live
     *
     * @param array<mixed> $body
     * @return \DateTimeImmutable|null The instant, in UTC; null for a publish now
     * @throws InvalidWizardRequestException When the body carries a time that is no time of the shop
     */
    public function at(array $body): ?\DateTimeImmutable
    {
        $at = $body[self::AT] ?? null;

        return $at === null ? null : $this->instantIn($at, self::AT);
    }

    /**
     * Read the note a person left on a version, for the list of versions
     *
     * @param array<mixed> $body
     * @return string|null Without the spaces around it; '' for a note cleared, null when the body carries none
     * @throws InvalidWizardRequestException When it is no text, or longer than a note may be
     */
    public function note(array $body): ?string
    {
        $note = $body[self::NOTE] ?? null;
        if ($note === null) {
            return null;
        }
        if (!is_string($note) || mb_strlen(trim($note)) > self::LONGEST_NOTE) {
            $this->refuse(self::NOTE);
        }

        return trim($note);
    }

    /**
     * Read a calendar day in the shop's time zone.
     *
     * @param array<mixed> $body
     * @return DayShape The shop day, its first instant and the first instant of the next, in UTC
     * @throws InvalidWizardRequestException When the calendar has no such day
     */
    public function day(array $body): array
    {
        $day = $body[self::DAY] ?? null;
        if (!is_string($day)) {
            $this->refuse(self::DAY);
        }
        $start = $this->times->startOf($day) ?? $this->refuse(self::DAY);
        $end = $this->times->startOf($this->times->dayAfter($day)) ?? $this->refuse(self::DAY);

        return [
            'day' => $day,
            'start' => $start->format(self::INSTANT),
            'end' => $end->format(self::INSTANT),
        ];
    }

    /**
     * Read when a campaign takes over and hands back
     *
     * @param array<mixed> $body
     * @return array{startsAt: string, endsAt: string}|null The instants in UTC, `Y-m-d H:i:s`; null for a campaign
     *     without dates
     * @throws InvalidWizardRequestException When only one date is given, a date is no time of the shop, or the
     *     campaign hands back no later than it takes over
     */
    public function dates(array $body): ?array
    {
        $startsAt = $body[self::STARTS_AT] ?? null;
        $endsAt = $body[self::ENDS_AT] ?? null;
        if ($startsAt === null && $endsAt === null) {
            return null;
        }
        $start = $startsAt === null ? $this->refuse(self::STARTS_AT) : $this->instantIn($startsAt, self::STARTS_AT);
        $end = $endsAt === null ? $this->refuse(self::ENDS_AT) : $this->instantIn($endsAt, self::ENDS_AT);
        if ($end <= $start) {
            $this->refuse(self::ENDS_AT);
        }

        return ['startsAt' => $start->format(self::INSTANT), 'endsAt' => $end->format(self::INSTANT)];
    }

    /**
     * Read the dates a campaign is scheduled for
     *
     * @param array<mixed> $body
     * @return array{startsAt: string, endsAt: string} The instants in UTC, `Y-m-d H:i:s`
     * @throws InvalidWizardRequestException When the body carries no dates, or dates that do not hold
     */
    public function scheduledDates(array $body): array
    {
        return $this->dates($body) ?? $this->refuse(self::STARTS_AT);
    }

    /**
     * The instant a member names as a time of the shop
     *
     * @param mixed $time
     * @param string $member
     * @return \DateTimeImmutable
     * @throws InvalidWizardRequestException When it is no time of the shop
     */
    private function instantIn(mixed $time, string $member): \DateTimeImmutable
    {
        $instant = is_string($time) ? $this->times->instantOf($time) : null;

        return $instant ?? $this->refuse($member);
    }

    /**
     * Refuse the request, naming the member that is wrong
     *
     * @param string $member
     * @return never
     * @throws InvalidWizardRequestException
     */
    private function refuse(string $member): never
    {
        throw new InvalidWizardRequestException(
            $member,
            sprintf('The request about a menu\'s versions names no "%s", or not as its type.', $member)
        );
    }
}
