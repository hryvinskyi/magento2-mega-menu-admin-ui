<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Magento\Framework\Stdlib\DateTime\TimezoneInterface;

/**
 * Writes an instant of the engine the way the Menus page shows it: in the admin's locale and the shop's time zone,
 * as a date ("18 Nov"), a date with its year ("16 Nov 2026"), a day ("Fri 27 Nov") or a time of day ("00:00")
 *
 * The island prints these as given; it formats no date of its own.
 */
class AdminDates
{
    private const DATE = 'd MMM';
    private const DATE_WITH_YEAR = 'd MMM y';
    private const DAY = 'EEE d MMM';
    private const TIME = 'HH:mm';

    /**
     * @param TimezoneInterface $timezone
     */
    public function __construct(private readonly TimezoneInterface $timezone)
    {
    }

    /**
     * Get the date of an instant, such as "18 Nov"
     *
     * @param string $instant In UTC, `Y-m-d H:i:s`
     * @return string
     */
    public function date(string $instant): string
    {
        return $this->format($instant, self::DATE);
    }

    /**
     * Get the date of an instant with its year, such as "16 Nov 2026"
     *
     * @param string $instant In UTC, `Y-m-d H:i:s`
     * @return string
     */
    public function dateWithYear(string $instant): string
    {
        return $this->format($instant, self::DATE_WITH_YEAR);
    }

    /**
     * Get the day of an instant, with its weekday, such as "Fri 27 Nov"
     *
     * @param string $instant In UTC, `Y-m-d H:i:s`
     * @return string
     */
    public function day(string $instant): string
    {
        return $this->format($instant, self::DAY);
    }

    /**
     * Get the time of day of an instant, such as "00:00"
     *
     * @param string $instant In UTC, `Y-m-d H:i:s`
     * @return string
     */
    public function time(string $instant): string
    {
        return $this->format($instant, self::TIME);
    }

    /**
     * Format an instant with an ICU pattern, in the admin's locale and the shop's time zone
     *
     * @param string $instant
     * @param string $pattern
     * @return string
     */
    private function format(string $instant, string $pattern): string
    {
        return (string) $this->timezone->formatDateTime(
            $instant,
            \IntlDateFormatter::NONE,
            \IntlDateFormatter::NONE,
            null,
            null,
            $pattern
        );
    }
}
