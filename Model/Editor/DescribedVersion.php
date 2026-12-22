<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;

/**
 * A version of a menu as the editor names it: its id, its kind, its name, when a campaign starts and ends, the
 * revision a save of it must name, and the note kept with it for the list of versions
 *
 * The draft and the regular versions have no dates; a campaign has none until someone gives them. The end of a
 * campaign is the first instant no longer part of it.
 *
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type VersionShape array{
 *     id: int,
 *     kind: string,
 *     name: string,
 *     startsAt: MomentShape|null,
 *     endsAt: MomentShape|null,
 *     revision: int,
 *     note: string
 * }
 */
class DescribedVersion
{
    /**
     * @param Moments $moments
     */
    public function __construct(private readonly Moments $moments)
    {
    }

    /**
     * Describe a version
     *
     * @param VersionInterface $version
     * @return VersionShape
     */
    public function of(VersionInterface $version): array
    {
        return [
            'id' => $version->getId(),
            'kind' => $version->getKind(),
            'name' => $version->getName(),
            'startsAt' => $this->moments->ofMaybe($version->getStartsAt()),
            'endsAt' => $this->moments->ofMaybe($version->getEndsAt()),
            'revision' => $version->getRevision(),
            'note' => $version->getNote(),
        ];
    }
}
