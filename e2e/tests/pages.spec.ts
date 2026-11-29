import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

// Every public page opens, has its own title and heading, and draws without JavaScript errors.
const pages: [path: string, title: RegExp, heading: RegExp][] = [
  ['/', /English-Bridgeway/, /Improve Your English/i],
  ['/courses', /Courses/, /Courses/],
  ['/grammar', /Grammar/, /Grammar/],
  ['/vocabulary', /Vocabulary/, /Vocabulary/],
  ['/spoken-english', /Spoken English/, /Spoken English/],
  ['/quiz', /Quiz/, /Quizzes/],
  ['/blog', /Blog/, /Blog/],
  ['/ebooks', /E-books/i, /e-books/i],
  ['/pricing', /Pricing/, /pricing/i],
  ['/contact', /Contact/, /Contact/],
  ['/terms', /Terms/, /Terms/],
  ['/privacy', /Privacy/, /Privacy/],
  ['/refunds', /Refunds/, /Refunds/],
  ['/login', /Log in/, /Welcome back/],
  ['/register', /Create your account/, /Create your free account/],
];

for (const [path, title, heading] of pages) {
  test(`page ${path} opens`, async ({ page }) => {
    const noErrors = watchErrors(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1').first()).toHaveText(heading);
    noErrors();
  });
}

test('unknown pages show the not-found page with status 404', async ({ page }) => {
  const res = await page.goto('/this-page-does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.locator('h1').first()).toContainText("couldn't find");
});

test('pages are rendered on the server for search engines', async ({ request }) => {
  const html = await (await request.get('/grammar')).text();
  expect(html).toMatch(/<title>[^<]*Grammar[^<]*<\/title>/);
  expect(html).toContain('name="description"');
  expect(html).toContain('rel="canonical"');
  expect(html).toContain('application/ld+json');
});

test('sitemap and robots.txt are served', async ({ request }) => {
  expect(await (await request.get('/sitemap.xml')).text()).toContain('<urlset');
  expect(await (await request.get('/robots.txt')).text()).toMatch(/Sitemap:/i);
});

test('a grammar lesson opens from the grammar page', async ({ page }) => {
  await page.goto('/grammar');
  await page.locator('main a[href^="/grammar/"]').first().click();
  await expect(page).toHaveURL(/\/grammar\/[^/]+/);
  await expect(page.locator('h1').first()).not.toBeEmpty();
});

test('a course page opens from the courses list', async ({ page }) => {
  await page.goto('/courses');
  await page.locator('main a[href^="/courses/"]').first().click();
  await expect(page).toHaveURL(/\/courses\/[^/]+/);
  await expect(page.locator('h1').first()).not.toBeEmpty();
});
