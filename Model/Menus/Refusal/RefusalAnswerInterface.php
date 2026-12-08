<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal;

/**
 * How the module's endpoints answer one kind of refusal of the engine: its status and what a page may be shown of
 * it
 *
 * The body carries a code the island words, and only what the engine's exception says is safe to show; never the
 * exception's message.
 */
interface RefusalAnswerInterface
{
    /**
     * The answer to a failure, when it is this refusal
     *
     * @param \Throwable $failure
     * @return array{status: int, body: array<string, string>}|null Null when the failure is another one
     */
    public function answer(\Throwable $failure): ?array;
}
