import { expect, test } from '@playwright/test';
import { ContractAgreementsPage } from './pages/contract-agreements-page';
import { MAX_ITEMS } from '@/constants/lists';
import { dataplaneAddress } from './utils/dataplane-address';

test.describe("Contract Agreements Page Tests", () => {
  let agreementsPage: ContractAgreementsPage;

  test.beforeEach(async ({ page }) => {
    agreementsPage = new ContractAgreementsPage(page);
    await agreementsPage.navigate();
  });

  test.describe("List Functionality", () => {
    test("Displays the list of agreements", async () => {
      // Verify the agreements list is visible
      const agreementsList = await agreementsPage.getAgreementsList();
      await expect(agreementsList).toBeVisible();

      // Verify there is at least one agreement card. The cards render only
      // after the agreement-enrichment response, which resolves each
      // counterparty's catalog. Poll instead of reading the count once.
      const agreementCards = await agreementsPage.getAgreementCards();
      await expect.poll(() => agreementCards.count(), { timeout: 60000 }).toBeGreaterThan(0);
    });
  });

  test.describe("View Functionality and Transfer Process Initiation", () => {
    test("Displays agreement details and initiate HTTP Push transfer processes", async ({ page }) => {
      // Filter to consumer agreements so Transfer button is available
      await agreementsPage.filterByConsumer();

      // Select an agreement
      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      const agreementCard = agreementCards.first();
      await agreementCard.click();

      // Verify the agreement details are visible
      const agreementDialog = await agreementsPage.getAgreementDialog();
      await expect(agreementDialog).toBeVisible();

      // Initiate transfer for HTTP
      await agreementsPage.initiateTransfer();
      // default type is HTTP Push
      await agreementsPage.fillHttpURL();
      await agreementsPage.submitTransfer();
      const successMessage = page.getByText('Transfer Process Initiated Successfully');
      await expect(successMessage).toBeVisible();
    });

    test("Sends only data address fields for an HTTP Push transfer with additional headers", async ({ page }) => {
      await agreementsPage.filterByConsumer();
      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      await agreementCards.first().click();

      await agreementsPage.initiateTransfer();
      await agreementsPage.fillHttpURL();
      await agreementsPage.addAdditionalHeaders();

      const requestBody = agreementsPage.waitForTransferRequestBody();
      await agreementsPage.submitTransfer();

      expect(dataplaneAddress(await requestBody)).toEqual({
        type: "HttpData",
        method: "POST",
        baseUrl: "https://google.com",
        "header:Custom-Header": "HeaderValue",
      });
      await expect(page.getByText('Transfer Process Initiated Successfully')).toBeVisible();
    });

    test("Sends only data address fields for an HTTP Push transfer with auth and additional headers", async ({ page }) => {
      await agreementsPage.filterByConsumer();
      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      await agreementCards.first().click();

      await agreementsPage.initiateTransfer();
      await agreementsPage.fillHttpURL();
      await agreementsPage.addAuthHeaders();
      await agreementsPage.addAdditionalHeaders();

      const requestBody = agreementsPage.waitForTransferRequestBody();
      await agreementsPage.submitTransfer();

      expect(dataplaneAddress(await requestBody)).toEqual({
        type: "HttpData",
        method: "POST",
        baseUrl: "https://google.com",
        authKey: "Authorization",
        authCode: "Bearer token123",
        "header:Custom-Header": "HeaderValue",
      });
      await expect(page.getByText('Transfer Process Initiated Successfully')).toBeVisible();
    });

    test("Displays agreement details and initiate S3 Push transfer processes", async ({ page }) => {
      // Filter to consumer agreements so Transfer button is available
      await agreementsPage.filterByConsumer();

      // Select an agreement
      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      const agreementCard = agreementCards.first();
      await agreementCard.click();

      // Verify the agreement details are visible
      const agreementDialog = await agreementsPage.getAgreementDialog();
      await expect(agreementDialog).toBeVisible();

      // Initiate transfer for S3
      await agreementsPage.initiateTransfer();
      await agreementsPage.selectS3Type();
      await agreementsPage.fillRequiredS3DataDestination("single");
      await agreementsPage.submitTransfer();

      const successMessage = page.getByText('Transfer Process Initiated Successfully');
      await expect(successMessage).toBeVisible();
    });

    test("Displays agreement details and initiate Azure Push transfer processes", async ({ page }) => {
      // Filter to consumer agreements so Transfer button is available
      await agreementsPage.filterByConsumer();

      // Select an agreement
      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      const agreementCard = agreementCards.first();
      await agreementCard.click();

      // Verify the agreement details are visible
      const agreementDialog = await agreementsPage.getAgreementDialog();
      await expect(agreementDialog).toBeVisible();

      // Initiate transfer for Azure
      await agreementsPage.initiateTransfer();
      await agreementsPage.selectAzureType();
      await agreementsPage.fillRequiredAzureDataDestination("single");
      await agreementsPage.submitTransfer();
      const successMessage = page.getByText('Transfer Process Initiated Successfully');
      await expect(successMessage).toBeVisible();
    });

    test("Displays agreement details when an agreement is selected and initiate a custom JSON (HTTP Push) transfer processes", async ({ page }) => {
      // Filter to consumer agreements so Transfer button is available
      await agreementsPage.filterByConsumer();

      // Select an agreement
      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      const agreementCard = agreementCards.first();
      await agreementCard.click();

      // Verify the agreement details are visible
      const agreementDialog = await agreementsPage.getAgreementDialog();
      await expect(agreementDialog).toBeVisible();

      // Initiate transfer with Custom JSON
      await agreementsPage.initiateTransfer();
      await agreementsPage.selectCustomJsonType();
      await agreementsPage.fillCustomJsonDataDestination();
      await agreementsPage.submitTransfer();
      const successMessage = page.getByText('Transfer Process Initiated Successfully');
      await expect(successMessage).toBeVisible();
    });
  });

  test.describe("Search Functionality", () => {
    test("should display search input and trigger button", async () => {
      const searchInput = await agreementsPage.getSearchInput();
      const searchTrigger = await agreementsPage.getSearchTrigger();

      await expect(searchInput).toBeVisible();
      await expect(searchTrigger).toBeVisible();
    });

    test("should search for agreements by asset ID", async () => {
      await agreementsPage.waitForAgreementCardsLoaded();
      const initialAgreements = await agreementsPage.getLoadedAgreementCards();
      const initialCount = await initialAgreements.count();

      if (initialCount > 0) {
        // Search using a term that matches the actual assetId field (e.g. "asset-1-id")
        const searchTerm = "asset";
        await agreementsPage.searchAgreements(searchTerm);

        // Poll: results re-render asynchronously after the search response,
        // so a one-shot count() can run while the list is still updating.
        const agreementCards = await agreementsPage.getAgreementCards();
        await expect.poll(() => agreementCards.count(), { timeout: 15000 }).toBeGreaterThan(0);
      }
    });

    test("should clear search and show all agreements", async () => {
      await agreementsPage.searchAgreements('test');

      await agreementsPage.clearAgreementSearch();

      const allAgreements = await agreementsPage.getAgreementCards();
      await expect(allAgreements.first()).toBeVisible();
    });

    test("should handle empty search results", async () => {
      await agreementsPage.searchAgreements('nonexistentagreement12345');

      const searchResults = await agreementsPage.getAgreementCards();
      const resultCount = await searchResults.count();

      expect(resultCount).toBeGreaterThanOrEqual(0);
    });
  });

  test.describe("Pagination Functionality", () => {
    test("should display pagination controls", async () => {
      const paginationInfo = await agreementsPage.getPaginationInfo();
      await expect(paginationInfo).toBeVisible();
    });

    test("should navigate to next page when available", async () => {
      const initialLastIndex = await agreementsPage.getLastElementIndex();
      const isNextEnabled = await agreementsPage.isNextPageEnabled();

      if (isNextEnabled) {
        await agreementsPage.goToNextPage();

        const newFirstIndex = await agreementsPage.getFirstElementIndex();
        expect(newFirstIndex).toBe(initialLastIndex + 1);
      } else {
        const totalLastIndex = await agreementsPage.getLastElementIndex();
        expect(initialLastIndex).toBe(totalLastIndex);
      }
    });

    test("should navigate to previous page when available", async () => {
      const isNextEnabled = await agreementsPage.isNextPageEnabled();
      if (isNextEnabled) {
        await agreementsPage.goToNextPage();
        const pageAfterNextFirstIndex = await agreementsPage.getFirstElementIndex();

        await agreementsPage.goToPreviousPage();
        const pageAfterPrevFirstIndex = await agreementsPage.getFirstElementIndex();

        expect(pageAfterPrevFirstIndex).toBe(pageAfterNextFirstIndex - MAX_ITEMS);
      } else {
        const isPrevEnabled = await agreementsPage.isPreviousPageEnabled();
        const currentFirstIndex = await agreementsPage.getFirstElementIndex();

        if (currentFirstIndex === 1) {
          expect(isPrevEnabled).toBeFalsy();
        }
      }
    });

    test("should disable previous button on first page", async () => {
      const currentFirstIndex = await agreementsPage.getFirstElementIndex();

      if (currentFirstIndex === 1) {
        const isPrevEnabled = await agreementsPage.isPreviousPageEnabled();
        expect(isPrevEnabled).toBeFalsy();
      }
    });

    test("should disable next button on last page", async () => {
      let pages = 0;
      while (await agreementsPage.isNextPageEnabled() && pages < 50) {
        await agreementsPage.goToNextPage();
        pages++;
      }

      const isNextEnabled = await agreementsPage.isNextPageEnabled();
      expect(isNextEnabled).toBeFalsy();
    });

    test("should maintain search results across pagination", async () => {
      await agreementsPage.searchAgreements('test');

      const isNextEnabled = await agreementsPage.isNextPageEnabled();
      if (isNextEnabled) {
        await agreementsPage.goToNextPage();

        const searchInput = await agreementsPage.getSearchInput();
        const searchValue = searchInput;
        await expect(searchValue).toHaveValue('test');
      }
    });
  });

  test.describe("Status Filter Functionality", () => {
    test("Navigates to active contracts and checks all are active", async ({ page }) => {
      await page.getByRole('button', { name: 'Active Contracts' }).click();
      await agreementsPage.waitForApiResponse('/connector/management/v4/contractagreements');
      await agreementsPage.waitForListRender();
      await agreementsPage.waitForAgreementCardsLoaded();
      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      const count = await agreementCards.count();
      for (let i = 0; i < count; i++) {
        const card = agreementCards.nth(i);
        await expect(card.getByText('Active', { exact: true })).toBeVisible();
      }
    });

    test("Navigates to terminated contracts and checks all are terminated", async ({ page }) => {
      await page.getByRole('button', { name: 'Terminated Contracts' }).click();
      await agreementsPage.waitForApiResponse('/connector/management/v4/contractagreements');
      await agreementsPage.waitForListRender();
      const agreementCards = await agreementsPage.getAgreementCards();
      const count = await agreementCards.count();
      if (count > 0) {
        await agreementsPage.waitForAgreementCardsLoaded();
        const loadedCards = await agreementsPage.getLoadedAgreementCards();
        const loadedCount = await loadedCards.count();
        for (let i = 0; i < loadedCount; i++) {
          const card = loadedCards.nth(i);
          await expect(card.getByText('Terminated', { exact: true })).toBeVisible();
        }
      }
    });
  });

  test.describe("Terminate Contract Functionality", () => {
    test("Terminates a contract, shows success message, and closes modal", async ({ page }) => {
      await page.getByRole('button', { name: /Active Contracts/i }).click();

      // Wait for cards to be fully loaded (not skeletons)
      await agreementsPage.waitForAgreementCardsLoaded();

      const agreementCards = await agreementsPage.getLoadedAgreementCards();
      const firstCard = agreementCards.first();
      await firstCard.click();
      const agreementDialog = await agreementsPage.getAgreementDialog();
      await expect(agreementDialog).toBeVisible();
      const terminateBtn = agreementDialog.getByTestId('transfer-process-terminate');
      await terminateBtn.click();
      const terminateDialog = page.getByRole('dialog', { name: /Terminate Contract Agreement/i });
      await expect(terminateDialog).toBeVisible();
      const detailedReasonInput = terminateDialog.getByPlaceholder('You can enter a detailed explanation here');
      await detailedReasonInput.fill('Test termination reason');
      const confirmCheckbox = terminateDialog.getByRole('checkbox', { name: 'I understand the consequences' });
      await confirmCheckbox.check();
      const confirmTerminateBtn = terminateDialog.getByTestId('contract-agreement-terminate-submit');
      await expect(confirmTerminateBtn).toBeEnabled();
      await confirmTerminateBtn.click();
      await expect(page.getByText('Contract terminated successful')).toBeVisible();
      await expect(agreementDialog).toBeHidden();
    });
  });
});
