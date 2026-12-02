import { expect } from '@playwright/test';

const EDC = "https://w3id.org/edc/v0.0.1/ns/";

export const dataplaneAddress = (body: {
  dataplaneMetadata?: { "@type"?: string; properties?: Record<string, unknown> };
}) => {
  expect(body).not.toHaveProperty("dataAddress");
  expect(body.dataplaneMetadata?.["@type"]).toBe("DataplaneMetadata");
  return Object.fromEntries(
    Object.entries(body.dataplaneMetadata?.properties ?? {})
      .map(([key, value]) => [key.startsWith(EDC) ? key.slice(EDC.length) : key, value]),
  );
};
