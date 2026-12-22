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

/**
 * The wait before a hovered menu item opens: a whole number of milliseconds from 0 to 1000
 *
 * Surrounding whitespace is dropped. Anything else, a sign, a unit, a fraction or nothing at all, is refused.
 */
class HoverDelayRule
{
    private const HIGHEST = 1000;

    /**
     * Read a submitted delay
     *
     * @param string $submitted
     * @return int Milliseconds
     * @throws ValidatorException When the text is not a whole number from 0 to 1000
     */
    public function parse(string $submitted): int
    {
        $digits = trim($submitted);
        if (!ctype_digit($digits) || (int) $digits > self::HIGHEST) {
            throw new ValidatorException($this->refusal());
        }

        return (int) $digits;
    }

    /**
     * What is said of a delay that is not one, on the page and by the server
     *
     * @return Phrase
     */
    public function refusal(): Phrase
    {
        return __('Enter a whole number of milliseconds from 0 to 1000.');
    }
}
