<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Psr\Clock\ClockInterface;

/**
 * One moment as the clocks of a shop show it, each scope in a time zone of its own
 */
class ZonedClocks implements StoreClocksInterface, UtcClockInterface
{
    /**
     * @param string $now An instant in UTC
     * @param array<int, string> $zones Store view id, 0 for the shop's default scope → its time zone
     */
    public function __construct(private readonly string $now, private readonly array $zones = [])
    {
    }

    /**
     * @inheritDoc
     */
    public function forStore(int $storeId): ClockInterface
    {
        return new class ($this->now()->setTimezone(new \DateTimeZone($this->zones[$storeId] ?? 'UTC'))) implements
            ClockInterface {
            public function __construct(private readonly \DateTimeImmutable $now)
            {
            }

            public function now(): \DateTimeImmutable
            {
                return $this->now;
            }
        };
    }

    /**
     * @inheritDoc
     */
    public function now(): \DateTimeImmutable
    {
        return new \DateTimeImmutable($this->now, new \DateTimeZone('UTC'));
    }
}
