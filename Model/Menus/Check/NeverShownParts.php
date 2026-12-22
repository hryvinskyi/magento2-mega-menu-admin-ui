<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Check;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\WhoSees;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\RuledParts;
use Hryvinskyi\MegaMenuApi\Api\Check\FindingFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuCheckInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidRuleException;
use Hryvinskyi\MegaMenuApi\Api\Rule\VisitFactsInterface;

/**
 * Finds the parts whose display rule holds for no customer group on any day to come
 *
 * A rule that asks about the page is passed over, one still being filled in included: it can hold on a page nobody
 * asked about. A rule that does not read says nothing about who sees the part, and a shop with no customer group to
 * ask for tells nothing either.
 */
class NeverShownParts implements MenuCheckInterface
{
    private const CODE = 'never';

    /**
     * @param RuledParts $ruledParts
     * @param WhoSees $whoSees
     * @param VisitFactsInterface $facts
     * @param FindingFactoryInterface $findings
     */
    public function __construct(
        private readonly RuledParts $ruledParts,
        private readonly WhoSees $whoSees,
        private readonly VisitFactsInterface $facts,
        private readonly FindingFactoryInterface $findings
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getCode(): string
    {
        return self::CODE;
    }

    /**
     * @inheritDoc
     */
    public function findings(CheckSubjectInterface $subject): array
    {
        $storeId = $subject->getStoreIds()[0] ?? null;
        $aboutPage = $this->factsAboutPage();
        $findings = [];
        foreach ($this->ruledParts->of($subject->getContent()->getTree()->getParts()) as $ruled) {
            if ($storeId !== null
                && !$this->asksAbout($ruled['rule'], $aboutPage)
                && $this->isShownToNobody($ruled['rule'], $storeId)
            ) {
                $findings[] = $this->findings->create(self::CODE, FindingTone::Error, $ruled['partId']);
            }
        }

        return $findings === [] ? [$this->findings->create(self::CODE, FindingTone::Ok)] : $findings;
    }

    /**
     * Whether no customer group is shown the part in any stretch of days
     *
     * @param array<array-key,mixed> $rule
     * @param int $storeId
     * @return bool
     */
    private function isShownToNobody(array $rule, int $storeId): bool
    {
        try {
            $groups = $this->whoSees->onHomePage($rule, $storeId)['rows'];
        } catch (InvalidRuleException) {
            return false;
        }
        foreach ($groups as $group) {
            if (in_array(true, $group['shown'], true)) {
                return false;
            }
        }

        return $groups !== [];
    }

    /**
     * Whether a condition at any depth of the rule names one of the facts
     *
     * @param array<array-key,mixed> $rule
     * @param list<string> $facts
     * @return bool
     */
    private function asksAbout(array $rule, array $facts): bool
    {
        $conditions = is_array($rule['conditions'] ?? null) ? $rule['conditions'] : [];
        foreach ($conditions as $node) {
            if (is_array($node)
                && (in_array($node['type'] ?? null, $facts, true) || $this->asksAbout($node, $facts))
            ) {
                return true;
            }
        }

        return false;
    }

    /**
     * The codes of the facts that tell one page from another
     *
     * @return list<string>
     */
    private function factsAboutPage(): array
    {
        $codes = [];
        foreach ($this->facts->all() as $fact) {
            if ($fact->isAboutPage()) {
                $codes[] = $fact->getCode();
            }
        }

        return $codes;
    }
}
