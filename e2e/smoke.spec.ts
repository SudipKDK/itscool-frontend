import { test, expect, type Page } from "@playwright/test";
import { NAV } from "../components/layout/nav";

// Read-only on purpose: nothing here submits a register or records a payment, so it can run against shared demo data.
const PASSWORD = process.env.E2E_PASSWORD ?? "DemoPass2026!";
const email = (role: string) => `demo.${role}@school.test`;

/** Every school page in the nav; pages a role can't use still have to render (as a permission message), never crash. */
const SCHOOL_PAGES = NAV.flatMap((g) => g.items.map((i) => i.href)).filter((h) => !h.startsWith("/platform"));

async function signIn(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email(role));
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  // A refused sign-in (e.g. "Too many requests" from the login rate limit) shows here instead of a 2-minute wait.
  await expect(page, `sign in as ${role}`).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

/** Collects uncaught exceptions; the page must end with a heading and without the error or not-found screen. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  // The backend allows 300 API requests a minute per IP outside NODE_ENV=test; a throttled token refresh signs you out.
  page.on("response", (r) => r.status() === 429 && errors.push(`429 rate limited: ${r.url()}`));
  return errors;
}

async function expectRenders(page: Page, path: string) {
  if (path !== new URL(page.url()).pathname) await page.goto(path);
  await page.waitForLoadState("networkidle");
  await expect(page, `${path}: still signed in (a 429 on token refresh signs out; see the response log)`).not.toHaveURL(/\/login/);
  await expect(page.locator("main h1").first(), `${path} has a heading`).toBeVisible();
  await expect(page.getByText("This page hit an error"), `${path} error boundary`).toHaveCount(0);
  await expect(page.getByText("We couldn't find that page"), `${path} not found`).toHaveCount(0);
}

test("school admin: every page renders, including section and student detail", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page, "admin");
  await expect(page.getByText("Registers today")).toBeVisible();
  for (const path of SCHOOL_PAGES) await expectRenders(page, path);

  await page.goto("/sections");
  await page.locator('main a[href^="/sections/"]').first().click();
  await expectRenders(page, new URL(page.url()).pathname);

  await page.goto("/students");
  await page.locator('main a[href^="/students/"]').first().click();
  await expectRenders(page, new URL(page.url()).pathname);

  expect(errors).toEqual([]);
});

test("teacher: dashboard to-do list and own classes", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page, "teacher");
  await expect(page.getByText("To do")).toBeVisible();
  for (const path of ["/my-classes", "/attendance", "/exams", "/assignments", "/timetable"]) await expectRenders(page, path);
  expect(errors).toEqual([]);
});

for (const role of ["parent", "student"]) {
  test(`${role}: portal fits a phone and each section is its own page`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await signIn(page, role);
    await expectRenders(page, "/dashboard");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "no sideways scrolling at 375px").toBeLessThanOrEqual(0);

    // The dashboard links to each section's page (students can't read fees).
    await page.getByRole("link", { name: "See all: Homework" }).click();
    await expect(page).toHaveURL(/\/my\/homework/);
    await expect(page.getByRole("heading", { name: "Homework", level: 1 })).toBeVisible();
    for (const path of ["/my/results", "/my/attendance", "/my/timetable", "/my/documents"]) await expectRenders(page, path);
    expect(errors).toEqual([]);
  });
}
