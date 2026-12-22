<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Config;

use Magento\Framework\Exception\ValidatorException;

class ChoiceRule
{
    /**
     * Accept exactly a code offered by the select, including numeric codes submitted as strings.
     *
     * @param mixed $value
     * @param array<mixed> $options
     * @return string
     * @throws ValidatorException
     */
    public function parse(mixed $value, array $options): string
    {
        if (is_string($value) || is_int($value)) {
            foreach ($options as $option) {
                $code = is_array($option) ? ($option['value'] ?? null) : null;
                if ((is_string($code) || is_int($code)) && (string)$code === (string)$value) {
                    return (string)$code;
                }
            }
        }

        throw new ValidatorException(__('Choose one of the listed options.'));
    }
}
