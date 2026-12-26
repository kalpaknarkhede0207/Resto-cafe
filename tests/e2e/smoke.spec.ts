import { expect, test } from "@playwright/test";

test("health endpoint returns connected diagnostics and security headers", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  const json = await res.json();
  expect(json.ok).toBe(true);
  expect(json.db).toBe("connected");
});

test("login page loads cleanly on mobile viewport", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Sign in to Dashboard")).toBeVisible();
});

test("guest QR menu loads cleanly on mobile viewport", async ({ page }) => {
  await page.goto("/t/T-01");
  await expect(page.locator("body")).toContainText(/Menu|Cart|Table/i);
});
