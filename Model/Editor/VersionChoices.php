<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The versions of a menu the editor offers to open: the draft first, then each campaign that is not over yet, by when
 * it starts, then the campaigns that have no dates yet, newest first
 *
 * A campaign is over once its end has come, as the end is the first instant no longer part of it. Published
 * versions are not offered: the editor edits the draft and the campaigns.
 *
 * @phpstan-import-type VersionShape from DescribedVersion
 */
class VersionChoices
{
    /**
     * @param MenuVersionsInterface $versions
     * @param DescribedVersion $described
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly DescribedVersion $described
    ) {
    }

    /**
     * Keep the selected choice at the revision read with its content, even if a save intervened.
     *
     * @param int $menuId
     * @param VersionShape $opened
     * @param string $now The document's instant in UTC
     * @return non-empty-list<VersionShape> The draft first
     * @throws NoSuchEntityException When the menu or the selected choice is unavailable
     */
    public function of(int $menuId, array $opened, string $now): array
    {
        $draft = $opened['kind'] === VersionInterface::KIND_DRAFT
            ? $opened
            : $this->described->of($this->versions->draftOf($menuId));
        $campaigns = [];
        foreach ($this->versions->listOf($menuId) as $version) {
            if ($version->getKind() !== VersionInterface::KIND_CAMPAIGN) {
                continue;
            }
            $selected = $version->getId() === $opened['id'];
            $end = $selected ? $opened['endsAt']['at'] ?? null : $version->getEndsAt();
            if ($end === null || $end > $now) {
                $campaigns[$version->getId()] = $selected ? $opened : $this->described->of($version);
            }
        }
        if ($draft['id'] !== $opened['id'] && !isset($campaigns[$opened['id']])) {
            throw new NoSuchEntityException(
                __('Menu %1 has no version %2 the editor opens.', $menuId, $opened['id'])
            );
        }
        usort(
            $campaigns,
            static fn (array $one, array $other): int =>
                [$one['startsAt'] === null, $one['startsAt']['at'] ?? '']
                <=> [$other['startsAt'] === null, $other['startsAt']['at'] ?? '']
        );

        return [$draft, ...$campaigns];
    }
}
