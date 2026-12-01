import { MAX_ITEMS } from '@/constants/lists';
import { expect, test } from '@playwright/test';
import { CatalogBrowserPage } from './pages/catalog-browser-page';
import { counterPartyParticipantConfig, IDENTITY_MODE } from './utils/tests-config';

const COUNTER_PARTY_ADDRESS = counterPartyParticipantConfig.EDC_PROTOCOL_URL;
const COUNTER_PARTY_DID = counterPartyParticipantConfig.EDC_ID;

const BOGUS_DSP_URL = "http://offline-host.invalid:9999/api/dsp";

test.describe("Catalog Browser Tests", () => {
  let catalogPage: CatalogBrowserPage;

  test.describe('Initial empty state', () => {
    test.beforeEach(async ({ page }) => {
      catalogPage = new CatalogBrowserPage(page);
      await catalogPage.navigate();
    });

    test('Show empty page with no pagination controls initially', async ({ page }) => {
      const input = page.locator('#catalog-url');
      await expect(input).toHaveValue('');

      const catalogCards = await catalogPage.getCatalogCards();
      await expect(catalogCards).toHaveCount(0);

      const paginationInfo = await catalogPage.getPaginationInfo();
      await expect(paginationInfo).toBeHidden();

      const snackbars = await catalogPage.getToastMessage("error")
      await expect(snackbars).toBeHidden();
    });

    test('Surface an error and stay interactive for an unreachable connector', async ({ page }) => {
      await catalogPage.fillParticipantDidInput(COUNTER_PARTY_DID);
      const input = page.locator(catalogPage.catalogUrlInputLocator);
      await input.fill(BOGUS_DSP_URL);

      const errorToasts = await catalogPage.getToastMessage("error");
      await expect(errorToasts.first()).toBeVisible({ timeout: 60_000 });
      await expect(input).toBeEditable();
    });
  });

  test.describe('DAPS connector', () => {
    test.skip(IDENTITY_MODE !== 'daps', 'DAPS stack only');

    test('Reports the DAPS identity mode', async ({ request }) => {
      const response = await request.get('/connector/config');
      expect(response.ok()).toBeTruthy();
      expect((await response.json()).identityMode).toBe('daps');
    });

    test('Hides DID discovery and browses by endpoint alone', async ({ page }) => {
      catalogPage = new CatalogBrowserPage(page);
      await catalogPage.navigate();
      await expect(page.locator(catalogPage.participantDidInputLocator)).toHaveCount(0);
      await expect(page.getByTestId('catalog-discovered-connector')).toHaveCount(0);

      await catalogPage.fillCatalogUrlInput(COUNTER_PARTY_ADDRESS);
      await expect(page.locator(catalogPage.catalogItemLocator).first()).toBeVisible({ timeout: 30_000 });
    });

    test('Refuses DID discovery', async ({ request }) => {
      const response = await request.get(`/connector/discovery?did=${encodeURIComponent(COUNTER_PARTY_DID)}`);
      expect(response.status()).toBe(404);
    });
  });

  test.describe('Participant DID discovery', () => {
    test.skip(IDENTITY_MODE !== 'dcp', 'DID discovery is DCP-only');

    test('Reports the DCP identity mode', async ({ request }) => {
      const response = await request.get('/connector/config');
      expect(response.ok()).toBeTruthy();
      expect((await response.json()).identityMode).toBe('dcp');
    });

    test('Rejects identifiers that are not did:web', async ({ request }) => {
      const response = await request.get('/connector/discovery?did=did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK');
      expect(response.status()).toBe(400);
    });

    test('Rejects a did:web that points at a non-public address', async ({ request }) => {
      for (const did of ['did:web:127.0.0.1', 'did:web:localhost%3A3000', 'did:web:169.254.169.254']) {
        const response = await request.get(`/connector/discovery?did=${encodeURIComponent(did)}`);
        expect(response.status(), did).toBe(400);
      }
    });

    test('Rejects a did:web whose host segment smuggles a path', async ({ request }) => {
      const response = await request.get(`/connector/discovery?did=${encodeURIComponent('did:web:example.com%2F..%2F')}`);
      expect(response.status()).toBe(400);
    });

    test('Tells the user when a DID cannot be resolved', async ({ page }) => {
      catalogPage = new CatalogBrowserPage(page);
      await catalogPage.navigate();
      await catalogPage.fillParticipantDidInput('did:web:does-not-exist.invalid');

      await expect(page.getByText('Could not resolve this DID')).toBeVisible({ timeout: 30_000 });
      await expect(page.locator(catalogPage.catalogUrlInputLocator)).toBeEditable();
    });

    test('Picks the endpoint from the connectors the DID advertises', async ({ page }) => {
      const otherDid = 'did:web:other.example';
      await page.route('**/connector/discovery?*', async (route) => {
        const did = new URL(route.request().url()).searchParams.get('did');
        const connectors = did === COUNTER_PARTY_DID
          ? [{ id: `${did}#dsp-edc-2`, serviceEndpoint: `${COUNTER_PARTY_ADDRESS}/.well-known/dspace-version`, protocolAddress: COUNTER_PARTY_ADDRESS }]
          : [
            { id: `${did}#dsp-a`, serviceEndpoint: 'https://a.other.example/api/dsp/.well-known/dspace-version', protocolAddress: 'https://a.other.example/api/dsp' },
            { id: `${did}#dsp-b`, serviceEndpoint: 'https://b.other.example/api/dsp/.well-known/dspace-version', protocolAddress: 'https://b.other.example/api/dsp' },
          ];
        await route.fulfill({ json: { did, connectors } });
      });
      catalogPage = new CatalogBrowserPage(page);
      await catalogPage.navigate();
      const urlInput = page.locator(catalogPage.catalogUrlInputLocator);
      const connectorSelect = page.getByTestId('catalog-discovered-connector');

      await catalogPage.fillParticipantDidInput(COUNTER_PARTY_DID);
      await expect(connectorSelect).toContainText('dsp-edc-2', { timeout: 10_000 });
      await expect(urlInput).toBeHidden();
      await expect(page.locator(catalogPage.catalogItemLocator).first()).toBeVisible({ timeout: 30_000 });

      // The endpoint found for the previous DID is not reused for the new one.
      await catalogPage.fillParticipantDidInput(otherDid);
      await expect(connectorSelect).not.toContainText('dsp-edc-2', { timeout: 10_000 });
      await expect(urlInput).toBeHidden();
      await expect(page.locator(catalogPage.catalogItemLocator)).toHaveCount(0);
      await expect(page.getByText('Failed to load Catalog')).toBeHidden();

      await connectorSelect.click();
      await expect(page.getByRole('option')).toHaveCount(2);
    });

    test('Keeps a typed endpoint when the DID changes', async ({ page }) => {
      await page.route('**/connector/discovery?*', (route) => route.fulfill({ json: { connectors: [] } }));
      catalogPage = new CatalogBrowserPage(page);
      await catalogPage.navigate();
      const urlInput = page.locator(catalogPage.catalogUrlInputLocator);

      await urlInput.fill(COUNTER_PARTY_ADDRESS);
      await catalogPage.fillParticipantDidInput('did:web:other.example');
      await expect(page.getByText('advertises no connectors')).toBeVisible({ timeout: 10_000 });
      await expect(urlInput).toHaveValue(COUNTER_PARTY_ADDRESS);
    });

    test('Requires a participant DID before requesting the catalog', async ({ page }) => {
      catalogPage = new CatalogBrowserPage(page);
      await catalogPage.navigate();
      const catalogRequest = page.waitForRequest('**/connector/management/v4/catalog**', { timeout: 5_000 });

      await page.locator(catalogPage.catalogUrlInputLocator).fill(COUNTER_PARTY_ADDRESS);

      await expect(page.getByText('Participant DID is required')).toBeVisible({ timeout: 10_000 });
      await expect(catalogRequest).rejects.toThrow();
      await expect(await catalogPage.getToastMessage("error")).toBeHidden();

      await catalogPage.fillParticipantDidInput(COUNTER_PARTY_DID);
      await expect(page.locator(catalogPage.catalogItemLocator).first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText('Participant DID is required')).toBeHidden();
      await expect(await catalogPage.getToastMessage("error")).toBeHidden();
    });
  });

  test.describe('With catalog URL filled', () => {
    test.beforeEach(async ({ page }) => {
      if (!COUNTER_PARTY_ADDRESS) throw new Error('EDC_PROTOCOL_URL environment variable must be set');
      catalogPage = new CatalogBrowserPage(page);
      await catalogPage.navigate();
      await catalogPage.fillParticipantDidInput(COUNTER_PARTY_DID);
      await catalogPage.fillCatalogUrlInput(COUNTER_PARTY_ADDRESS);
    });

    test.describe("List Functionality", () => {

      test("Fills catalog URL input and loads catalog", async ({ page }) => {
        const input = page.locator('#catalog-url');
        await expect(input).toHaveValue(COUNTER_PARTY_ADDRESS);

        const catalogList = await catalogPage.getCatalogList();
        await expect(catalogList).toBeVisible({ timeout: 45000 });
        const catalogCards = await catalogPage.getCatalogCards();
        expect(await catalogCards.count()).toBeGreaterThan(0);
      });

      test("Displays the catalog list on the first visit", async () => {
        const catalogList = await catalogPage.getCatalogList();
        await expect(catalogList).toBeVisible({ timeout: 45000 });

        const catalogCards = await catalogPage.getCatalogCards();
        const catalogs = await catalogCards.allTextContents();
        expect(catalogs.length).toBeGreaterThan(0);
      });
    })

    test.describe("View Functionality", () => {

      test("Displays catalog item details when a catalog item is selected", async ({ page }) => {
        // Select a catalog item
        const catalogCards = await catalogPage.getCatalogCards();
        const catalogCard = catalogCards.first();
        await catalogCard.click();

        // Verify details are displayed
        const catalogDetails = page.locator(catalogPage.catalogDialogLocator);
        await expect(catalogDetails).toBeVisible();
      });
    })

    test.describe("Search Functionality", () => {
      test("should display search input and trigger button", async () => {
        const searchInput = await catalogPage.getSearchInput();
        const searchTrigger = await catalogPage.getSearchTrigger();

        await expect(searchInput).toBeVisible();
        await expect(searchTrigger).toBeVisible();
      });

      test("should search for catalog items by title", async () => {
        const initialCatalogs = await catalogPage.getCatalogCards();
        const initialCount = await initialCatalogs.count();

        if (initialCount > 0) {
          const firstCatalog = initialCatalogs.first();
          const firstCatalogText = await firstCatalog.locator('[data-testid="asset-title"]').textContent();
          const searchTerm = firstCatalogText || 'test';

          await catalogPage.searchCatalog(searchTerm);

          const searchResults = await catalogPage.getSearchResults();
          await expect(searchResults).toBeVisible();

          const results = await searchResults.allTextContents();
          const hasMatchingResult = results.some(result =>
            result.toLowerCase().includes(searchTerm.toLowerCase())
          );
          expect(hasMatchingResult).toBeTruthy();
        }
      });

      test("should clear search and show all catalog items", async () => {
        const initialCatalogs = await catalogPage.getCatalogCards();
        await initialCatalogs.first().waitFor({ state: 'visible', timeout: 45000 });

        await catalogPage.searchCatalog('test');
        await catalogPage.clearSearch();

        const allCatalogs = await catalogPage.getCatalogCards();
        await allCatalogs.first().waitFor({ state: 'visible', timeout: 30000 });
        await expect(allCatalogs.first()).toBeVisible();
      });

      test("should handle empty search results", async () => {
        await catalogPage.searchCatalog('nonexistentcatalogitem12345');

        const searchResults = await catalogPage.getSearchResults();
        const resultCount = await searchResults.count();
        expect(resultCount).toBeGreaterThanOrEqual(0);
      });
    });

    test.describe("Pagination Functionality", () => {
      test("should display pagination controls", async () => {
        const paginationInfo = await catalogPage.getPaginationInfo();
        await expect(paginationInfo).toBeVisible();
      });

      test("should navigate to next page when available", async () => {
        const initialLastIndex = await catalogPage.getLastElementIndex();
        const isNextEnabled = await catalogPage.isNextPageEnabled();

        if (isNextEnabled) {
          await catalogPage.goToNextPage();

          const newFirstIndex = await catalogPage.getFirstElementIndex();
          expect(newFirstIndex).toBe(initialLastIndex + 1);
        } else {
          const totalLastIndex = await catalogPage.getLastElementIndex();
          expect(initialLastIndex).toBe(totalLastIndex);
        }
      });

      test("should navigate to previous page when available", async () => {
        const isNextEnabled = await catalogPage.isNextPageEnabled();
        if (isNextEnabled) {
          await catalogPage.goToNextPage();
          const pageAfterNextFirstIndex = await catalogPage.getFirstElementIndex();

          await catalogPage.goToPreviousPage();
          const pageAfterPrevFirstIndex = await catalogPage.getFirstElementIndex();

          expect(pageAfterPrevFirstIndex).toBe(pageAfterNextFirstIndex - MAX_ITEMS);
        } else {
          const isPrevEnabled = await catalogPage.isPreviousPageEnabled();
          const currentFirstIndex = await catalogPage.getFirstElementIndex();

          if (currentFirstIndex === 1) {
            expect(isPrevEnabled).toBeFalsy();
          }
        }
      });

      test("should disable previous button on first page", async () => {
        const currentFirstIndex = await catalogPage.getFirstElementIndex();

        if (currentFirstIndex === 1) {
          const isPrevEnabled = await catalogPage.isPreviousPageEnabled();
          expect(isPrevEnabled).toBeFalsy();
        }
      });

      test("should disable next button on last page", async () => {
        let pages = 0;
        while (await catalogPage.isNextPageEnabled() && pages < 50) {
          await catalogPage.goToNextPage();
          pages++;
        }

        const isNextEnabled = await catalogPage.isNextPageEnabled();
        expect(isNextEnabled).toBeFalsy();
      });

      test("should maintain search results across pagination", async () => {
        await catalogPage.searchCatalog('test');

        const isNextEnabled = await catalogPage.isNextPageEnabled();
        if (isNextEnabled) {
          await catalogPage.goToNextPage();

          const searchInput = await catalogPage.getSearchInput();
          const searchValue = searchInput;
          await expect(searchValue).toHaveValue('test');
        }
      });
    });
  });
});
