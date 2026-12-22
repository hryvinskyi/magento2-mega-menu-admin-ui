<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPreviews;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorPageContent;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorPhrases;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidDesignException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\View\Asset\Repository;

/**
 * What the Versions page checks a menu's stored draft with before it is published: the browser module that holds the
 * editor's checks, what the editor's page would hand it for this menu, the draft as the editor loads it, and the
 * token the draft is kept under for the checks
 *
 * The checks are the editor's own, run over the same facts and worded in the same words, so what fails there fails
 * here, and neither page counts for itself.
 *
 * @phpstan-import-type DocumentShape from EditorDocument
 * @phpstan-import-type LoadedShape from EditedVersions
 */
class DraftReview
{
    /**
     * @param EditorPageContent $page
     * @param EditorPhrases $phrases
     * @param EditedVersions $versions
     * @param DraftPreviews $previews
     * @param Repository $assets
     * @param string $module The file id of the browser module that holds the checks
     */
    public function __construct(
        private readonly EditorPageContent $page,
        private readonly EditorPhrases $phrases,
        private readonly EditedVersions $versions,
        private readonly DraftPreviews $previews,
        private readonly Repository $assets,
        private readonly string $module
    ) {
    }

    /**
     * Get what the stored draft of a menu is checked with
     *
     * @param int $menuId The menu the request names, which is the one the editor's page content reads
     * @return array{
     *     module: string,
     *     page: array{urls: array<string, string>, phrases: array<string, string>, data: DocumentShape},
     *     draft: LoadedShape,
     *     token: string
     * }
     * @throws InvalidWizardRequestException When the request names no menu
     * @throws NoSuchEntityException When no menu has the id
     * @throws LocalizedException When the draft or the shop's catalogue cannot be read
     * @throws InvalidTreeException When the engine no longer reads the stored tree
     * @throws InvalidDesignException When the engine no longer reads the stored Design
     */
    public function of(int $menuId): array
    {
        $this->page->prepare();
        $draft = $this->versions->loaded($menuId, null);
        $kept = $this->previews->keep($menuId, $draft['tree'], $draft['design'], $draft['placement'], null);

        return [
            'module' => $this->assets->getUrl($this->module),
            'page' => [
                'urls' => $this->page->getUrls(),
                'phrases' => $this->phrases->getPhrases(),
                'data' => $this->page->getData(),
            ],
            'draft' => $draft,
            'token' => $kept['token'],
        ];
    }
}
