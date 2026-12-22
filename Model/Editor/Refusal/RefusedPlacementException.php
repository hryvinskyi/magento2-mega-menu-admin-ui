<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Phrase;

/**
 * The placement a save of the editor carried was refused by the engine
 *
 * Carries the path of the refused value, `placement.place` or `placement.stores`. It is the editor's own refusal, told
 * apart from a menu the engine refuses on the menus page, which every endpoint of the module answers with its reason.
 */
class RefusedPlacementException extends LocalizedException
{
    /**
     * @param Phrase $phrase What was refused and why, for a log
     * @param string $path The path of the refused value
     * @param \Exception|null $cause
     */
    public function __construct(Phrase $phrase, private readonly string $path, ?\Exception $cause = null)
    {
        parent::__construct($phrase, $cause);
    }

    /**
     * Get the path of the refused value
     *
     * @return string
     */
    public function getPath(): string
    {
        return $this->path;
    }
}
