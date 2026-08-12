import {
  chromium,
  type Browser,
  type BrowserContext,
  type Page,
} from "playwright";

import {
  isRenderRequestAllowed,
  type RenderNetworkPolicy,
} from "./network-policy.js";

export interface RenderBrowser {
  readonly browser: Browser;
  readonly context: BrowserContext;
  readonly page: Page;
  close(): Promise<void>;
}

export const launchRenderBrowser = async (
  policy: RenderNetworkPolicy,
): Promise<RenderBrowser> => {
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-background-networking",
      "--disable-component-update",
      "--no-first-run",
    ],
  });
  const context = await browser.newContext({
    serviceWorkers: "block",
    javaScriptEnabled: true,
    bypassCSP: false,
  });
  const page = await context.newPage();
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (
      isRenderRequestAllowed({
        ...policy,
        url: request.url(),
        resourceType: request.resourceType(),
      })
    )
      await route.continue();
    else await route.abort("blockedbyclient");
  });
  return {
    browser,
    context,
    page,
    close: async () => {
      await context.close();
      await browser.close();
    },
  };
};
