import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test.skip(!process.env.SMOKE_BASE_URL, "SMOKE_BASE_URL not set");

// Read-only, so it runs in every environment. A smoke test that creates or changes data also carries
// @writes in its title (or { tag: "@writes" }) and then runs only in dev (#474).

test("the root page loads at the base URL @smoke", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the task list shows tasks or the empty state, not the unavailable message @smoke", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "Your tasks" });
  await expect(section.getByRole("list").or(section.getByText("No tasks yet"))).toBeVisible();
  await expect(page.getByText("Tasks are unavailable right now.")).toHaveCount(0);
});

test("a created task appears at the end of the list and survives a reload @smoke @writes", async ({ page }) => {
  const title = `smoke-${randomUUID()}`;
  await page.goto("/");
  // The form submits through its client-side handler: wait until the page's scripts have loaded and React has
  // hydrated, otherwise a click on a cold instance does a native GET submit and creates nothing.
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Add task" }).click();

  const section = page.getByRole("region", { name: "Your tasks" });
  await expect(section.getByRole("listitem").last()).toContainText(title);

  await page.reload();
  await expect(page.getByRole("region", { name: "Your tasks" }).getByRole("listitem").filter({ hasText: title })).toHaveCount(1);
});
