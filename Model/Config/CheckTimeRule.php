<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Config;

use Magento\Framework\Exception\ValidatorException;
use Magento\Framework\Phrase;

class CheckTimeRule
{
    /**
     * Read a local time with exactly two digits each for the hour and minute.
     *
     * @param mixed $value
     * @return string
     * @throws ValidatorException
     */
    public function parse(mixed $value): string
    {
        if (!is_string($value) || preg_match('/\A(?:[01][0-9]|2[0-3]):[0-5][0-9]\z/', $value) !== 1) {
            throw new ValidatorException($this->refusal());
        }

        return $value;
    }

    /**
     * What is said of a time that is not one, on the page and by the server
     *
     * @return Phrase
     */
    public function refusal(): Phrase
    {
        return __('Enter a time such as 03:10 or 23:30.');
    }
}
