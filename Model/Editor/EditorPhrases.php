<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Magento\Framework\Phrase;

/**
 * The editor island's own wording, translated when read
 *
 * The module's name and the page's name above it come with the module's frame, not from here.
 *
 * - `editor.loading`: the line shown while the menu is read;
 * - `editor.failed.*`: the menu that could not be read, and what that means for visitors;
 * - `editor.readOnly`: what an admin who may see the module but not change menus is told, so a screen that offers
 *   nothing to change says why.
 */
class EditorPhrases implements PagePhrasesInterface
{
    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        return $this->rendered([
            'editor.loading' => __('Loading the menu…'),
            'editor.failed.title' => __('The menu could not be loaded'),
            'editor.failed.text' => __(
                'The storefront is not affected: it keeps showing the menu as it was last published.'
            ),
            'editor.readOnly' => __(
                'You may see this menu but not change it. Nothing on this screen is saved.'
            ),
        ]);
    }

    /**
     * Render phrases, keeping their keys and order
     *
     * @param array<string,Phrase> $phrases
     * @return array<string,string>
     */
    private function rendered(array $phrases): array
    {
        return array_map(static fn (Phrase $phrase): string => $phrase->render(), $phrases);
    }
}
