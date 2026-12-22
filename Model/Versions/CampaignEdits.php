<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedVersion;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal\PublishNotAllowedException;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\InputException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Saving, scheduling and deleting a campaign of a menu, as the signed-in admin
 *
 * A campaign is saved from the tree the person left in the editor: what it keeps is the changes that tree makes to
 * the menu the campaign lies over, the same ground the editor shows it on. A campaign that has dates before or
 * after the change reaches visitors, so the change takes the right to publish as well as the right to change menus.
 *
 * Holds no rule of campaigns: the engine decides whether a name, a pair of dates and a revision hold, and its
 * refusal travels on to be answered as itself.
 *
 * @phpstan-import-type VersionShape from DescribedVersion
 * @phpstan-import-type CampaignSave from VersionsRequest
 */
class CampaignEdits
{
    /**
     * @param OwnVersions $own
     * @param DatedCampaignAccess $access
     * @param TreeParserInterface $parser
     * @param VersionEditingInterface $editing
     * @param DescribedVersion $described
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly OwnVersions $own,
        private readonly DatedCampaignAccess $access,
        private readonly TreeParserInterface $parser,
        private readonly VersionEditingInterface $editing,
        private readonly DescribedVersion $described,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Save a campaign of a menu from the tree the editor shows it as, new or in place of one of the menu's own
     *
     * @param int $menuId
     * @param string $tree The tree as the person left it, in the stored form the engine prints
     * @param CampaignSave $save
     * @return array{version: VersionShape} The campaign as saved
     * @throws NoSuchEntityException When no menu has the id, or the campaign is not one of its own
     * @throws PublishNotAllowedException When the campaign has dates before or after and the role may not publish
     * @throws InvalidTreeException When the tree does not read, or no list of changes gives it back
     * @throws InputException When the name is not one a menu may have
     * @throws StaleDraftException When the campaign was saved by someone else meanwhile
     * @throws AuthenticationException When no admin is signed in
     */
    public function save(int $menuId, string $tree, array $save): array
    {
        $versionId = $save['version'];
        $before = $versionId === null ? null : $this->own->campaignOf($menuId, $versionId);
        $this->access->check($before, $save['dates'] !== null);
        if ($before !== null && $before->getRevision() !== $save['revision']) {
            throw new StaleDraftException(__('Someone else saved this version. Reload the page before trying again.'));
        }
        $campaign = $this->editing->saveCampaignTree(
            $menuId,
            $save['name'],
            $this->parser->parse($tree),
            $save['baseKey'],
            $save['preserveSchedule'] ? $before?->getStartsAt() : ($save['dates']['startsAt'] ?? null),
            $save['preserveSchedule'] ? $before?->getEndsAt() : ($save['dates']['endsAt'] ?? null),
            $this->admin->userName(),
            $versionId,
            $save['revision'],
            $save['note']
        );

        return ['version' => $this->described->of($campaign)];
    }

    /**
     * Give a campaign of a menu dates, keeping its name and its changes
     *
     * @param int $menuId
     * @param int $versionId
     * @param int $revision The revision the campaign was read at
     * @param array{startsAt:string,endsAt:string} $dates In UTC
     * @param string|null $note What changed and why, for the list of versions; null keeps the campaign's own
     * @return VersionInterface The campaign as scheduled
     * @throws NoSuchEntityException When no campaign of the menu has the id
     * @throws StaleDraftException When the campaign was saved by someone else meanwhile
     * @throws InputException When the dates do not hold
     * @throws AuthenticationException When no admin is signed in
     */
    public function schedule(
        int $menuId,
        int $versionId,
        int $revision,
        array $dates,
        ?string $note = null
    ): VersionInterface {
        $campaign = $this->own->campaignOf($menuId, $versionId);

        return $this->editing->saveCampaign(
            $menuId,
            $campaign->getName(),
            $campaign->getChanges(),
            $dates['startsAt'],
            $dates['endsAt'],
            $this->admin->userName(),
            $versionId,
            $revision,
            $note
        );
    }

    /**
     * Delete a campaign of a menu
     *
     * @param int $menuId
     * @param int $versionId
     * @return void
     * @throws NoSuchEntityException When no campaign of the menu has the id
     * @throws PublishNotAllowedException When the campaign has dates and the role may not publish
     */
    public function delete(int $menuId, int $versionId): void
    {
        $this->access->check($this->own->campaignOf($menuId, $versionId), false);
        $this->editing->deleteCampaign($versionId);
    }
}
