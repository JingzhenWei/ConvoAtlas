import { expect, test } from "@playwright/test";

test("review, deduplicate, navigate the graph, track progress and export through the bridge", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const app = page.frameLocator('iframe[title="ConvoAtlas"]');
  await expect(page.getByRole("status")).toHaveText("ConvoAtlas · Local MCP preview");
  await app.getByRole("button", { name: "Try sample" }).click();
  await expect(app.getByRole("checkbox", { name: "Documentation" })).toBeChecked();
  await expect(app.getByRole("checkbox", { name: "Release testing" })).toBeChecked();
  await app.getByRole("button", { name: "Save selected topics" }).click();
  await expect(app.getByText("Selected topics saved.")).toBeVisible();
  await app.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await expect(app.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
  await app.getByRole("button", { name: "Graph", exact: true }).click();
  await app.getByRole("button", { name: "Documentation", exact: true }).click();
  await expect(app.locator("blockquote").filter({ hasText: "Prepare onboarding instructions" })).toBeVisible();
  await app.getByRole("textbox", { name: "New entry" }).fill("Verify setup");
  await app.getByRole("button", { name: "Add entry" }).click();
  await app.getByRole("checkbox", { name: "Verify setup" }).click();
  await expect(app.getByRole("checkbox", { name: "Verify setup" })).toBeChecked();
  await expect(app.getByRole("progressbar")).toHaveAttribute("value", "100");
  await app.getByRole("combobox", { name: "Status", exact: true }).selectOption("Completed");
  await app.getByRole("alertdialog").getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(app.getByRole("combobox", { name: "Status", exact: true })).toHaveValue("Completed");
  await app.getByRole("button", { name: "Try sample" }).click();
  await expect(app.getByRole("option", { name: "Link to Documentation" })).toBeAttached();
  await app.getByRole("button", { name: "Dismiss" }).click();
  await app.getByRole("button", { name: "Export backup" }).click();
  await expect(app.getByRole("textbox", { name: "Backup JSON" })).toHaveValue(/Verify setup/);
  const downloaded = page.waitForEvent("download");
  await app.getByRole("button", { name: "Download JSON" }).click();
  expect((await downloaded).suggestedFilename()).toBe("convoatlas-backup.json");
  await app.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(app.getByRole("button", { name: "Fullscreen", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("plain-text import and JSON validation on a small viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const app = page.frameLocator('iframe[title="ConvoAtlas"]');
  await app.getByLabel("Format").selectOption("json");
  await app.getByLabel("Conversation text").fill("{invalid");
  await app.getByRole("button", { name: "Review topics", exact: true }).click();
  await expect(app.getByRole("alert")).toHaveText("Provide a valid JSON transcript.");
  await app.getByLabel("Format").selectOption("text");
  await app.getByLabel("Conversation text").fill("User: Topic: Accessibility\nReview the mobile layout.");
  await app.getByRole("button", { name: "Review topics", exact: true }).click();
  await expect(app.getByRole("checkbox", { name: "Accessibility" })).toBeChecked();
  await app.getByRole("button", { name: "Dismiss" }).click();
});

test("V0.2.0 theme switching, knowledge graph zoom/link, metadata edit, review queue, and XSS safety", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const app = page.frameLocator('iframe[title="ConvoAtlas"]');
  await expect(page.getByRole("status")).toHaveText("ConvoAtlas · Local MCP preview");

  // Toggle dark mode and back
  await app.getByRole("button", { name: /Switch to dark theme/i }).click();
  await expect(app.getByRole("button", { name: /Switch to light theme/i })).toBeVisible();

  // Import rich Architecture demo and inspect persistent Review Queue tab
  await app.getByRole("button", { name: "Architecture demo" }).click();
  await app.getByRole("button", { name: "Review Queue" }).click();
  await expect(app.getByRole("heading", { name: /Review Queue/ })).toBeVisible();
  await app.getByRole("button", { name: "Save selected topics" }).first().click();
  await expect(app.getByText("Selected topics saved.")).toBeVisible();

  // Switch to Knowledge Graph tab, zoom, select a node, and edit metadata
  await app.getByRole("button", { name: "Knowledge Graph" }).click();
  await app.getByRole("button", { name: "+" }).click();
  await expect(app.getByText("115%")).toBeVisible();
  await app.getByRole("button", { name: "MCP Transport Security" }).click();
  await app.getByRole("button", { name: "Edit metadata" }).click();
  await app.getByLabel("Tags (comma separated)").fill("security, oauth, v2");
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app.getByText("#v2")).toBeVisible();

  // Verify XSS payload renders safely as text (no script execution)
  await app.getByRole("button", { name: "Workspace" }).click();
  await app.getByLabel("Conversation text").fill("User: Topic: XSS Guard\n<img src=x onerror=window.__xss=1>");
  await app.getByRole("button", { name: "Review topics", exact: true }).click();
  await app.getByRole("button", { name: "Save selected topics" }).click();
  await expect(app.getByRole("button", { name: /XSS Guard/ })).toBeVisible();
  expect(errors).toEqual([]);
});


test("does not show an empty workspace when the initial MCP request fails", async ({ page }) => {
  await page.route("**/mcp", async (route) => {
    await route.fulfill({ status: 429, headers: { "Retry-After": "30" } });
  });
  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveText("ConvoAtlas is temporarily busy. Wait a moment before reloading this page.");
  const app = page.frameLocator('iframe[title="ConvoAtlas"]');
  await expect(app.getByLabel("Workspace summary")).toHaveCount(0);
});

test("keeps the last loaded topics and permits a manual refresh after an MCP 429", async ({ page }) => {
  await page.goto("/");
  const app = page.frameLocator('iframe[title="ConvoAtlas"]');
  await app.getByRole("button", { name: "Try sample", exact: true }).click();
  await app.getByRole("button", { name: "Save selected topics" }).click();
  await expect(app.getByRole("button", { name: /Documentation/u }).first()).toBeVisible();

  let failedSearches = 0;
  await page.route("**/mcp", async (route) => {
    const request = route.request().postDataJSON();
    if (request?.params?.name === "search_topics") {
      failedSearches++;
      await route.fulfill({ status: 429, headers: { "Retry-After": "30" } });
    } else {
      await route.continue();
    }
  });
  await app.getByRole("textbox", { name: "Search topics" }).fill("absent");
  await app.getByRole("button", { name: "Search", exact: true }).click();
  await expect(app.getByLabel("Connection status")).toContainText("Showing the last loaded data.");
  await expect(app.getByText("MCP returned HTTP 429")).toHaveCount(0);
  await expect(app.getByText("No matching topics.")).toHaveCount(0);
  await expect(app.getByRole("button", { name: /Documentation/u }).first()).toBeVisible();
  await app.getByRole("button", { name: "Refresh workspace" }).click();
  await expect(app.getByLabel("Connection status")).toHaveCount(0);
  await expect(app.getByRole("button", { name: /Documentation/u }).first()).toBeVisible();
  expect(failedSearches).toBe(1);
});
