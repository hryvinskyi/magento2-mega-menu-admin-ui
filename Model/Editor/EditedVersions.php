<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Version\VersionContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The version of a menu the editor opens: the draft when the address names none, otherwise the version it names, as
 * long as it belongs to the menu and is of a kind the editor opens
 *
 * What the editor shows for a version comes from the content its kind is given, so a kind with none — a published
 * version — is not found, as is a version of another menu. The version, its content, the revision a save of it must
 * name and what it changes are read in one go, so the revision always belongs to the content that came with it:
 * read apart, a save could carry a revision newer than what the person is editing and overwrite the change that
 * advanced it. A save sends the tree, the Design and the placement back, so a version read again — after someone
 * else saved it — puts on the screen what that version holds, not what the page opened with. The tree travels in the
 * engine's own printed form and the Design in its stored form, so whatever the editor does not edit travels back
 * unchanged.
 *
 * @phpstan-import-type VersionShape from DescribedVersion
 * @phpstan-import-type ChangesShape from DescribedChanges
 * @phpstan-import-type DesignShape from DesignAndPlacement
 * @phpstan-import-type PlacementShape from DesignAndPlacement
 * @phpstan-import-type LinkedShape from LinkedNames
 * @phpstan-type ComparisonBaseShape array{tree: string, linked: list<LinkedShape>}
 * @phpstan-type OpenedShape array{
 *     version: VersionShape,
 *     campaignBase: VersionInterface,
 *     tree: TreeInterface,
 *     fromTree: TreeInterface|null,
 *     design: DesignShape,
 *     placement: PlacementShape,
 *     revision: int,
 *     changes: ChangesShape
 * }
 * @phpstan-type LoadedShape array{
 *     version: VersionShape,
 *     baseKey: string,
 *     previewToken: string|null,
 *     tree: string,
 *     linked: list<LinkedShape>,
 *     comparisonBase: ComparisonBaseShape|null,
 *     design: DesignShape,
 *     placement: PlacementShape,
 *     revision: int,
 *     changes: ChangesShape
 * }
 */
class EditedVersions
{
    /**
     * @param MenuRepositoryInterface $menus
     * @param MenuVersionsInterface $versions
     * @param DescribedVersion $described
     * @param DescribedChanges $changes
     * @param TreeParserInterface $parser
     * @param array<string,VersionContentInterface> $contents Content providers keyed by version kind
     * @param EditorStores $stores
     * @param LinkedNames $linkedNames
     * @param AuthorizationInterface $authorization
     * @param DraftPreviews $previews
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly MenuVersionsInterface $versions,
        private readonly DescribedVersion $described,
        private readonly DescribedChanges $changes,
        private readonly TreeParserInterface $parser,
        private readonly array $contents,
        private readonly EditorStores $stores,
        private readonly LinkedNames $linkedNames,
        private readonly AuthorizationInterface $authorization,
        private readonly DraftPreviews $previews
    ) {
    }

    /**
     * Open a version of a menu
     *
     * @param MenuInterface $menu
     * @param int|null $versionId Null for the draft
     * @return OpenedShape
     * @throws NoSuchEntityException When no version has the id, or it is of another menu or of a kind not opened
     * @throws LocalizedException When the version holds nothing the editor can show, which nothing of the module
     *     writes
     */
    public function open(MenuInterface $menu, ?int $versionId): array
    {
        $version = $versionId === null
            ? $this->versions->draftOf($menu->getId())
            : $this->versions->get($versionId);
        $content = $version->getMenuId() === $menu->getId() ? $this->contents[$version->getKind()] ?? null : null;
        if ($content === null) {
            throw new NoSuchEntityException(
                __('Menu %1 has no version %2 the editor opens.', $menu->getId(), $version->getId())
            );
        }
        $shown = $content->of($version, $menu);

        return [
            'version' => $this->described->of($version),
            'campaignBase' => $shown['campaignBase'],
            'tree' => $shown['tree'],
            'fromTree' => $shown['fromTree'],
            'design' => $shown['design'],
            'placement' => $shown['placement'],
            'revision' => $version->getRevision(),
            'changes' => $this->changes->of($shown['fromTree'], $shown['tree'], $shown['fromDesign'], $shown['design']),
        ];
    }

    /**
     * Get what a version of a menu changes, measured as the editor measures it when it opens the version
     *
     * @param MenuInterface $menu
     * @param VersionInterface $version A version of that menu
     * @return ChangesShape|null Null for a kind of version the editor does not open, which it compares with nothing
     * @throws LocalizedException When the version holds nothing the editor can show
     */
    public function changesOf(MenuInterface $menu, VersionInterface $version): ?array
    {
        $content = $this->contents[$version->getKind()] ?? null;
        if ($content === null) {
            return null;
        }
        $shown = $content->of($version, $menu);

        return $this->changes->of($shown['fromTree'], $shown['tree'], $shown['fromDesign'], $shown['design']);
    }

    /**
     * Load both sides of the comparison so a removed part keeps its original place and store view names.
     *
     * Only the load response carries the printed trees.
     *
     * @param int $menuId
     * @param int|null $versionId Null for the draft
     * @return LoadedShape
     * @throws NoSuchEntityException When no menu has the id, or no version of it is one the editor opens
     * @throws LocalizedException When the version holds nothing the editor can show
     */
    public function loaded(int $menuId, ?int $versionId): array
    {
        $menu = $this->menus->get($menuId);
        $opened = $this->open($menu, $versionId);
        $storeIds = $this->stores->idsFor($menu);
        $tree = $this->parser->print($opened['tree']);
        $linked = $this->linkedNames->of($opened['tree'], $storeIds);
        $from = $opened['fromTree'];
        $base = null;
        if ($from !== null) {
            $before = $from === $opened['tree'] ? $tree : $this->parser->print($from);
            $base = [
                'tree' => $before,
                'linked' => $before === $tree ? $linked : $this->linkedNames->of($from, $storeIds),
            ];
        }

        $previewToken = null;
        if ($opened['version']['kind'] === VersionInterface::KIND_CAMPAIGN
            && !$this->authorization->isAllowed(AdminResources::MENUS)
        ) {
            $previewToken = $this->previews->keep(
                $menuId,
                $tree,
                $opened['design'],
                $opened['placement'],
                null
            )['token'];
        }

        return [
            'version' => $opened['version'],
            'baseKey' => $this->versions->campaignBaseKey($opened['campaignBase']),
            'previewToken' => $previewToken,
            'tree' => $tree,
            'linked' => $linked,
            'comparisonBase' => $base,
            'design' => $opened['design'],
            'placement' => $opened['placement'],
            'revision' => $opened['revision'],
            'changes' => $opened['changes'],
        ];
    }
}
