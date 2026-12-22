<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;

/**
 * The cases in which a saved draft needs a look, one description for the page's server and for the editor on screen
 *
 * @phpstan-type ColourCase array{
 *     rule: string,
 *     families: list<array{ink: string, bar: string, panel: string, soft: string, accent: string}>,
 *     accent: string,
 *     parts: list<array<string, mixed>>,
 *     findings: list<array{string, string}>
 * }
 * @phpstan-type RuleCase array{rule: string, cond: array<string, mixed>, shown: list<list<bool>>, never: bool}
 */
class DraftCheckCases
{
    private const FILE = __DIR__ . '/../../_contract/admin-pages/draft-checks.json';

    /**
     * @return array<string, array{ColourCase}>
     */
    public static function colours(): array
    {
        return array_map(
            static fn (array $case): array => [$case],
            array_column(self::cases()['colours'], null, 'rule')
        );
    }

    /**
     * @return array<string, array{RuleCase}>
     */
    public static function rules(): array
    {
        return array_map(static fn (array $case): array => [$case], array_column(self::cases()['rules'], null, 'rule'));
    }

    /**
     * Read stored parts, each with the parts inside it
     *
     * @param list<array<string, mixed>> $stored
     * @return list<PartInterface>
     */
    public static function parts(array $stored): array
    {
        $parts = [];
        foreach ($stored as $part) {
            /** @var list<array<string, mixed>> $kids */
            $kids = $part['kids'] ?? [];
            $parts[] = CheckFixture::part(
                is_string($part['id']) ? $part['id'] : '',
                is_string($part['k']) ? $part['k'] : '',
                array_diff_key($part, ['id' => 0, 'k' => 0, 'kids' => 0]),
                self::parts($kids)
            );
        }

        return $parts;
    }

    /**
     * @return array{colours: list<ColourCase>, rules: list<RuleCase>}
     */
    private static function cases(): array
    {
        /** @var array{colours: list<ColourCase>, rules: list<RuleCase>} $cases */
        $cases = json_decode((string)file_get_contents(self::FILE), true, 512, JSON_THROW_ON_ERROR);

        return $cases;
    }
}
