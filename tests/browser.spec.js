import { test, expect } from '@playwright/test';
test('Try the planner on desktop and mobile', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const view = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(name + '.png'), fullPage: true });
  };
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /All your study plans/ })).toBeVisible();
  await view('home');
  await page.getByRole('button', { name: /Explore sample planner/ }).click();
  await expect(page.getByText('Hi, Ayesha!')).toBeVisible();
  await view('dashboard');
  await page.getByRole('button', { name: 'Add task', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Prepare revision cards');
  await dialog.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/#/tasks');
  await page.reload();
  const tick = page.getByRole('checkbox', { name: 'Complete Prepare revision cards' });
  await expect(tick).toBeVisible();
  await view('tasks');
  await tick.click();
  await expect(tick).toHaveCount(0);
  await page.getByRole('button', { name: /Completed/ }).click();
  await expect(page.getByText('Prepare revision cards')).toBeVisible();
  for (const [name, title] of [
    ['planner', 'Timetable'],
    ['notes', 'Notes'],
    ['practice', 'Practice'],
    ['progress', 'My progress'],
    ['settings', 'Settings'],
  ]) {
    await page.goto('/#/' + name);
    await expect(page.getByRole('heading', { name: title, exact: true }).first()).toBeVisible();
    await view(name);
  }
  expect(errors).toEqual([]);
});
