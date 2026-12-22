<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Check\CheckSubjectFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;

/**
 * The checks of a draft a screen kept for the preview, answered as the screen reads them
 *
 * The kept draft is read once and every check runs over it, for the store views it is read for and with the token
 * it is kept under. Each finding is answered with its code, its tone, the part and the store view it is about and
 * its facts, in the order the checks found them; the screen words a finding from those, so no sentence travels.
 * The facts are an object even when there are none. The instant an address was last asked at travels with its words,
 * like every instant the screen shows.
 *
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type FindingFacts array<string, string|int|bool|null>
 * @phpstan-type WordedFacts array<string, string|int|bool|null|MomentShape>
 * @phpstan-type FindingShape array{
 *     code: string,
 *     tone: string,
 *     partId: string|null,
 *     storeId: int|null,
 *     facts: WordedFacts|object
 * }
 */
class DraftChecks
{
    /** The fact that says when an address was last asked */
    private const CHECKED_AT = 'checkedAt';

    /**
     * @param KeptDraft $keptDraft
     * @param CheckSubjectFactoryInterface $subjects
     * @param MenuChecksInterface $checks
     * @param Moments $moments
     */
    public function __construct(
        private readonly KeptDraft $keptDraft,
        private readonly CheckSubjectFactoryInterface $subjects,
        private readonly MenuChecksInterface $checks,
        private readonly Moments $moments
    ) {
    }

    /**
     * Run the checks over the draft kept under a token and answer their findings
     *
     * @param int $menuId
     * @param string $token
     * @return array{findings: list<FindingShape>}
     * @throws \Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\ExpiredDraftException When no draft of the menu is
     *         kept under the token
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the menu no longer exists
     */
    public function of(int $menuId, string $token): array
    {
        $draft = $this->keptDraft->contentOf($menuId, $token);
        $subject = $this->subjects->create($menuId, $draft, $this->keptDraft->storeIdsOf($menuId, $draft), $token);

        return ['findings' => array_map($this->shapeOf(...), $this->checks->run($subject))];
    }

    /**
     * A finding as the screen reads it
     *
     * @param FindingInterface $finding
     * @return FindingShape
     */
    private function shapeOf(FindingInterface $finding): array
    {
        $facts = $finding->getFacts();

        return [
            'code' => $finding->getCode(),
            'tone' => $finding->getTone()->value,
            'partId' => $finding->getPartId(),
            'storeId' => $finding->getStoreId(),
            'facts' => $facts === [] ? (object) [] : $this->worded($facts),
        ];
    }

    /**
     * Facts with the instant an address was asked at in the words the admin reads it in
     *
     * @param FindingFacts $facts
     * @return WordedFacts
     */
    private function worded(array $facts): array
    {
        $checkedAt = $facts[self::CHECKED_AT] ?? null;

        return is_string($checkedAt)
            ? array_replace($facts, [self::CHECKED_AT => $this->moments->of($checkedAt)])
            : $facts;
    }
}
