<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Check;

use Hryvinskyi\MegaMenuApi\Api\Check\FindingFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuCheckInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ContrastInterface;

/**
 * Finds each part whose own colours cannot be read
 */
class OwnColourLegibility implements MenuCheckInterface
{
    private const CODE = 'own';

    /**
     * @param ColourReadings $readings
     * @param FindingFactoryInterface $findings
     */
    public function __construct(
        private readonly ColourReadings $readings,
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
        $findings = [];
        foreach ($this->readings->of($subject)['own'] as $partId => $ratio) {
            if ($ratio < ContrastInterface::READABLE) {
                $findings[] = $this->findings->create(self::CODE, FindingTone::Error, (string)$partId);
            }
        }

        return $findings === [] ? [$this->findings->create(self::CODE, FindingTone::Ok)] : $findings;
    }
}
