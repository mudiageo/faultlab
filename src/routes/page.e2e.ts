import { expect, test } from "@playwright/test";

test("2D lab smoke: toggle, probe, log, and submit diagnosis", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "FaultLab", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "2D schematic", exact: true })).toBeVisible();

  // Start/apply defaults (preset + mode) explicitly to exercise the control.
  await page.getByRole("button", { name: "Start / Apply" }).click();

  // Toggle an input so the attempt reflects user interaction.
  const inputA = page.getByRole("button", { name: /Toggle input A/i });
  await expect(inputA).toContainText("Value: 0");
  await inputA.click();
  await expect(inputA).toContainText("Value: 1");

  // Select a node and probe it.
  await page.getByRole("button", { name: /Select node g1\.out/i }).click();
  const probeButton = page.getByRole("button", { name: "Probe selected node" });
  await expect(probeButton).toBeEnabled();
  await probeButton.click();

  // Probe log shows the reading.
  const log = page.getByRole("list").filter({ hasText: "node g1.out read" }).first();
  await expect(log).toBeVisible();
  await expect(log).toContainText(/read [01X]/);

  // Submit a diagnosis (may be wrong; the flow must still work).
  await page.getByLabel("Fault location").selectOption("g1.out");
  await page.getByLabel("Fault type").selectOption("sa0");
  await page.getByRole("button", { name: "Submit diagnosis" }).click();

  await expect(page.getByText(/Correct diagnosis\. Attempt complete\.|Not quite\./)).toBeVisible();
});
