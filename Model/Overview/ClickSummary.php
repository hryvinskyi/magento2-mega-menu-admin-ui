<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

/**
 * @phpstan-type Totals array{total:int, phones:int, top:?string, hits:int, previous:?int}
 */
class ClickSummary
{
    /**
     * Select two consecutive periods of thirty complete local days.
     *
     * @param \DateTimeImmutable $today
     * @return array{string,string}
     */
    public function range(\DateTimeImmutable $today): array
    {
        return [$this->before($today, 60), $this->before($today, 1)];
    }

    /**
     * Count each navigation once, retaining historical destinations.
     *
     * @param \DateTimeImmutable $today
     * @param ?string $since
     * @param list<array{day:string,storeId:int,top:string,link:string,phone:bool,clicks:int}> $rows
     * @param array<array-key,string> $titles
     * @return Totals
     */
    public function of(\DateTimeImmutable $today, ?string $since, array $rows, array $titles): array
    {
        $start = $this->before($today, 30);
        $previous = $total = $phones = 0;
        $tops = [];
        foreach ($rows as $row) {
            $count = $row['clicks'];
            if ($row['day'] < $start) {
                $previous += $count;
                continue;
            }
            $total += $count;
            $phones += $row['phone'] ? $count : 0;
            $key = $row['top'];
            $tops[$key] = ($tops[$key] ?? 0) + $count;
        }
        arsort($tops);
        $winner = $total > 0 ? array_key_first($tops) : null;

        return [
            'total' => $total,
            'phones' => $phones,
            'top' => $winner === null ? null : ($titles[$winner] ?? (string)$winner),
            'hits' => $winner === null ? 0 : $tops[$winner],
            'previous' => $since !== null && $since <= $this->before($today, 60) ? $previous : null,
        ];
    }

    /**
     * Subtract calendar days in the store view’s time zone.
     *
     * @param \DateTimeImmutable $today
     * @param int $days
     * @return string
     */
    private function before(\DateTimeImmutable $today, int $days): string
    {
        return $today->modify('-' . $days . ' days')->format('Y-m-d');
    }
}
