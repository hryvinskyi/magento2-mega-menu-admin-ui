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
 *   nothing to change says why;
 * - `editor.tree.*`, `editor.form.*`, `editor.preview.*`: the three regions of the screen — the menu's tree, the
 *   selected part, and the storefront drawing the saved draft — and what each says while it holds nothing;
 * - `editor.save.*`: where the saving of the draft stands. The draft saves itself as a person works, so each of the
 *   three answers a save can give has its own line: it saved, the engine will not read the tree and names the place
 *   of the fault, or someone else has saved the menu — the one line that offers a way on, since reading the menu
 *   again is then the only one and loses what is on the screen;
 * - `editor.refused.*`: why the kinds refused a change, one line per reason they give;
 * - `editor.place.*`: what each place a part can stand in is called, which the refusals above name.
 */
class EditorPhrases implements PagePhrasesInterface
{
    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        return $this->rendered(array_merge($this->page(), $this->saving(), $this->refusals()));
    }

    /**
     * The page itself and its three regions
     *
     * @return array<string,Phrase>
     */
    private function page(): array
    {
        return [
            'editor.loading' => __('Loading the menu…'),
            'editor.failed.title' => __('The menu could not be loaded'),
            'editor.failed.text' => __(
                'The storefront is not affected: it keeps showing the menu as it was last published.'
            ),
            'editor.readOnly' => __(
                'You may see this menu but not change it. Nothing on this screen is saved.'
            ),
            'editor.tree.title' => __('The menu'),
            'editor.tree.count.one' => __('%1 item in the bar'),
            'editor.tree.count.other' => __('%1 items in the bar'),
            'editor.form.title' => __('The selected part'),
            'editor.form.none' => __('Choose a part of the menu to edit it.'),
            'editor.preview.title' => __('Preview'),
            'editor.preview.unavailable' => __('The preview is not available in this shop.'),
        ];
    }

    /**
     * Where the saving of the draft stands
     *
     * @return array<string,Phrase>
     */
    private function saving(): array
    {
        return [
            'editor.save.sending' => __('Saving…'),
            'editor.save.saved' => __('Saved at %1.'),
            'editor.save.refusedTree' => __(
                'Not saved: the menu is not complete at %1. It saves again as soon as you mend that part.'
            ),
            'editor.save.stale' => __(
                'Someone else has saved this menu, so nothing you change here is saved any more. Read the menu '
                . 'again to see their version; everything you changed on this screen is lost.'
            ),
            'editor.save.reload' => __('Read the menu again'),
            'editor.save.failed' => __('The menu could not be saved.'),
        ];
    }

    /**
     * Why the kinds refused a change, and what each place a part stands in is called
     *
     * @return array<string,Phrase>
     */
    private function refusals(): array
    {
        return [
            'editor.refused.noSuchPart' => __('That part is no longer in the menu.'),
            'editor.refused.kindNotDescribed' => __(
                'This shop says nothing about %1, so the editor leaves such a part as it is.'
            ),
            'editor.refused.partInsideItself' => __('A part cannot be put inside itself.'),
            'editor.refused.placeHoldsNoParts' => __('Nothing stands inside %1.'),
            'editor.refused.kindMayNotStandHere' => __('%1 does not stand in %2.'),
            'editor.refused.submenuMayNotOpenHere' => __('%1 does not open in %2.'),
            'editor.refused.insideHasNowhereToStand' => __('What %1 holds would have nowhere to stand.'),
            'editor.refused.fieldNotDescribed' => __('%1 is no field of %2.'),
            'editor.place.top' => __('the bar'),
            'editor.place.dropdown' => __('a dropdown'),
            'editor.place.panel' => __('a panel'),
            'editor.place.column' => __('a column'),
            'editor.place.block' => __('a block'),
        ];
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
