<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

/**
 * How the settings page writes a list inside a sentence: store view names ("English, Deutsch, Polski") and a
 * theme's breakpoints ("xs 480 · s 640"), each joined through a phrase, so a translator decides the separators
 */
class ListWording
{
    /**
     * Join names into one list
     *
     * @param list<string> $names
     * @return string
     */
    public function names(array $names): string
    {
        $list = array_shift($names) ?? '';
        foreach ($names as $name) {
            $list = (string) __('%1, %2', $list, $name);
        }

        return $list;
    }

    /**
     * Write breakpoints as their names with their smallest widths, in the order given
     *
     * @param array<string,int> $breakpoints Name → smallest width in pixels
     * @return string
     */
    public function breakpoints(array $breakpoints): string
    {
        $list = '';
        foreach ($breakpoints as $name => $width) {
            $item = (string) __('%1 %2', $name, $width);
            $list = $list === '' ? $item : (string) __('%1 · %2', $list, $item);
        }

        return $list;
    }
}
