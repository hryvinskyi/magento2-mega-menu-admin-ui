<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture;

use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdapterInterface;

/**
 * The script that opens the menu on the themes of the test's own family (see SampleThemeFamily)
 */
class SampleScriptAdapter implements ScriptAdapterInterface
{
    public const CODE = 'sample_script';
    public const LABEL = 'Sample script';
    public const NAME_IN_SENTENCE = 'a sample script';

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
    public function getLabel(): string
    {
        return self::LABEL;
    }

    /**
     * @inheritDoc
     */
    public function getNameInSentence(): string
    {
        return self::NAME_IN_SENTENCE;
    }
}
