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
 * Finds a menu whose highlighted titles cannot be read, and names the least legible of them
 */
class AccentLegibility implements MenuCheckInterface
{
    private const CODE = 'accent';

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
        $ratios = $this->readings->of($subject)['accent'];
        if ($ratios === []) {
            return [$this->findings->create(self::CODE, FindingTone::Ok)];
        }
        $lowest = min($ratios);

        return [$this->findings->create(
            self::CODE,
            $lowest < ContrastInterface::READABLE ? FindingTone::Error : FindingTone::Ok,
            (string)array_search($lowest, $ratios, true)
        )];
    }
}
