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
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;
use Hryvinskyi\MegaMenuApi\Api\Exception\VersionRefusedException;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionLifecycleInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\InputException;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * What the Versions page of a menu does to one of its versions, as the signed-in admin: schedule a campaign, end it
 * now, take its dates away, run it again as a copy without dates, delete it, or make a published version the draft
 *
 * Each answers the version as it now is and the page's document drawn again, since one action moves others on the
 * timeline: a campaign that ends lets the next one take over, a restore gives the draft new changes. A version of
 * another menu is not found. Holds no rule of versions: the engine decides, and its refusal travels on to be
 * answered as itself.
 *
 * @phpstan-import-type VersionShape from DescribedVersion
 * @phpstan-import-type VersionsDocumentShape from VersionsDocument
 */
class VersionActions
{
    /**
     * @param OwnVersions $own
     * @param CampaignEdits $edits
     * @param VersionLifecycleInterface $lifecycle
     * @param DescribedVersion $described
     * @param VersionsDocument $document
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly OwnVersions $own,
        private readonly CampaignEdits $edits,
        private readonly VersionLifecycleInterface $lifecycle,
        private readonly DescribedVersion $described,
        private readonly VersionsDocument $document,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Give a campaign dates, keeping its name and its changes
     *
     * @param int $menuId
     * @param int $versionId
     * @param int $revision The revision the campaign was read at
     * @param array{startsAt:string,endsAt:string} $dates In UTC
     * @param string|null $note What changed and why, for the list of versions; null keeps the campaign's own
     * @return array{version: VersionShape, document: VersionsDocumentShape}
     * @throws NoSuchEntityException When no campaign of the menu has the id
     * @throws StaleDraftException When the campaign was saved by someone else meanwhile
     * @throws InputException When the dates do not hold
     * @throws AuthenticationException When no admin is signed in
     * @throws LocalizedException When a version holds nothing the page can show
     */
    public function schedule(int $menuId, int $versionId, int $revision, array $dates, ?string $note = null): array
    {
        return $this->answer($menuId, $this->edits->schedule($menuId, $versionId, $revision, $dates, $note));
    }

    /**
     * End a campaign that runs now
     *
     * @param int $menuId
     * @param int $versionId
     * @return array{version: VersionShape, document: VersionsDocumentShape}
     * @throws NoSuchEntityException When no campaign of the menu has the id
     * @throws VersionRefusedException When the campaign does not run now
     * @throws StaleDraftException When the campaign was saved by someone else meanwhile
     * @throws AuthenticationException When no admin is signed in
     * @throws LocalizedException When a version holds nothing the page can show
     */
    public function endNow(int $menuId, int $versionId): array
    {
        $campaign = $this->own->campaignOf($menuId, $versionId);

        return $this->answer($menuId, $this->lifecycle->endNow($campaign->getId(), $this->admin->userName()));
    }

    /**
     * Take a campaign's dates away, keeping its name and its changes
     *
     * @param int $menuId
     * @param int $versionId
     * @return array{version: VersionShape, document: VersionsDocumentShape}
     * @throws NoSuchEntityException When no campaign of the menu has the id
     * @throws StaleDraftException When the campaign was saved by someone else meanwhile
     * @throws AuthenticationException When no admin is signed in
     * @throws LocalizedException When a version holds nothing the page can show
     */
    public function unschedule(int $menuId, int $versionId): array
    {
        $campaign = $this->own->campaignOf($menuId, $versionId);

        return $this->answer($menuId, $this->lifecycle->unschedule($campaign->getId(), $this->admin->userName()));
    }

    /**
     * Copy a campaign without its dates, to run it again
     *
     * @param int $menuId
     * @param int $versionId
     * @return array{version: VersionShape, document: VersionsDocumentShape} The copy
     * @throws NoSuchEntityException When no campaign of the menu has the id
     * @throws AuthenticationException When no admin is signed in
     * @throws LocalizedException When a version holds nothing the page can show
     */
    public function runAgain(int $menuId, int $versionId): array
    {
        $campaign = $this->own->campaignOf($menuId, $versionId);

        return $this->answer($menuId, $this->lifecycle->copyUndated($campaign->getId(), $this->admin->userName()));
    }

    /**
     * Delete a campaign
     *
     * @param int $menuId
     * @param int $versionId
     * @return array{document: VersionsDocumentShape}
     * @throws NoSuchEntityException When no campaign of the menu has the id
     * @throws PublishNotAllowedException When the campaign has dates and the role may not publish
     * @throws LocalizedException When a version holds nothing the page can show
     */
    public function delete(int $menuId, int $versionId): array
    {
        $this->edits->delete($menuId, $versionId);

        return ['document' => $this->document->build($menuId)];
    }

    /**
     * Make a published version the draft, publishing nothing
     *
     * @param int $menuId
     * @param int $versionId
     * @param int $revision The revision the draft was read at
     * @return array{version: VersionShape, document: VersionsDocumentShape} The draft
     * @throws NoSuchEntityException When no version of the menu has the id
     * @throws VersionRefusedException When the version is the draft or a campaign
     * @throws StaleDraftException When the draft was saved by someone else meanwhile
     * @throws AuthenticationException When no admin is signed in
     * @throws LocalizedException When a version holds nothing the page can show
     */
    public function restore(int $menuId, int $versionId, int $revision): array
    {
        $version = $this->own->of($menuId, $versionId);

        return $this->answer(
            $menuId,
            $this->lifecycle->restoreAsDraft($version->getId(), $revision, $this->admin->userName())
        );
    }

    /**
     * The answer of an action: the version as it now is, and the page drawn again
     *
     * @param int $menuId
     * @param VersionInterface $version
     * @return array{version: VersionShape, document: VersionsDocumentShape}
     * @throws NoSuchEntityException When no menu has the id
     * @throws LocalizedException When a version holds nothing the page can show
     */
    private function answer(int $menuId, VersionInterface $version): array
    {
        return ['version' => $this->described->of($version), 'document' => $this->document->build($menuId)];
    }
}
