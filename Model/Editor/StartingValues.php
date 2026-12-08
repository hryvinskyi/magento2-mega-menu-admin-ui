<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

/**
 * The values a new part of a kind starts with, as plain data a page's document carries
 *
 * A kind answers them in the stored form, which holds whatever a field of a part holds. A document carries a text, a
 * whole number, a flag, and an object of those nested twice — the room a page's document has for one value. A value
 * it cannot hold is left out whole, rather than half-copied: a kind whose starting values go deeper than that is
 * still edited, a new part of it simply starts without that field, and the engine refuses the save until the person
 * has filled it in.
 *
 * A value that is nothing at all is left out too: a field with no value is a field the stored form does not carry.
 *
 * @phpstan-type PlainScalar string|int|bool
 * @phpstan-type PlainMember PlainScalar|array<array-key, PlainScalar>
 * @phpstan-type PlainValue PlainScalar|array<array-key, PlainMember>
 */
class StartingValues
{
    /**
     * The starting values a document can hold, in the order the kind answers them
     *
     * @param array<string,mixed> $values The value of each field, in the stored form, by field name
     * @return array<string, PlainValue>
     */
    public function plain(array $values): array
    {
        $plain = [];
        foreach ($values as $name => $value) {
            $kept = $this->value($value);
            if ($kept !== null) {
                $plain[(string)$name] = $kept;
            }
        }

        return $plain;
    }

    /**
     * One starting value: a text, a whole number, a flag, or an object of those nested once more
     *
     * @param mixed $value
     * @return PlainValue|null Null for a value a document cannot hold, and for one that holds nothing
     */
    private function value(mixed $value): string|int|bool|array|null
    {
        if (!is_array($value)) {
            return $this->scalar($value);
        }
        $members = [];
        foreach ($value as $name => $member) {
            $kept = $this->member($member);
            if ($kept === null) {
                return null;
            }
            $members[$name] = $kept;
        }

        return $members;
    }

    /**
     * One member of a starting value: a text, a whole number, a flag, or an object of those
     *
     * @param mixed $member
     * @return PlainMember|null Null for a member a document cannot hold, and for one that holds nothing
     */
    private function member(mixed $member): string|int|bool|array|null
    {
        if (!is_array($member)) {
            return $this->scalar($member);
        }
        $inner = [];
        foreach ($member as $name => $one) {
            $kept = $this->scalar($one);
            if ($kept === null) {
                return null;
            }
            $inner[$name] = $kept;
        }

        return $inner;
    }

    /**
     * A text, a whole number or a flag, as a document holds it
     *
     * @param mixed $value
     * @return PlainScalar|null Null for anything else — an object, or a number with a fraction
     */
    private function scalar(mixed $value): string|int|bool|null
    {
        return is_string($value) || is_int($value) || is_bool($value) ? $value : null;
    }
}
