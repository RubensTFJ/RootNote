import { expect, test } from '@playwright/test';

test('opens a nested task and preserves browser history', async ({ page }) => {
  await page.goto('/task/root');
  await expect(page.getByText('My Tasks', { exact: true }).first()).toBeVisible();
  await page.getByText('Launch RootNote beta', { exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Launch RootNote beta' })).toBeVisible();
  await page.goBack();
  await expect(page.getByText('My Tasks', { exact: true }).first()).toBeVisible();
});

test('creates a subtask and comment in preview mode', async ({ page }) => {
  await page.goto('/task/launch');
  await page.getByText('Add a subtask', { exact: true }).click();
  await page.getByPlaceholder('What needs doing?').fill('Run final accessibility pass');
  await page.getByPlaceholder('What needs doing?').press('Enter');
  await expect(page.getByText('Run final accessibility pass')).toBeVisible();
  await page.getByLabel('Add a comment').fill('Keyboard flow is ready to verify.');
  await page.getByLabel('Send comment').click();
  await expect(page.getByText('Keyboard flow is ready to verify.')).toBeVisible();
});

test('divider resizes task and comments panes by pointer and keyboard', async ({ page }) => {
  await page.goto('/task/launch');
  const divider = page.getByRole('slider', { name: 'Resize task and comments panes' });
  const firstPane = page.getByTestId('split-pane-first');
  await expect(divider).toBeVisible();
  const box = await divider.boundingBox();
  const paneBefore = await firstPane.boundingBox();
  if (!box) throw new Error('Resize divider has no bounding box');
  if (!paneBefore) throw new Error('Task pane has no bounding box');

  const isHorizontalSplit = box.height > box.width;
  await expect(divider).toHaveCSS('cursor', isHorizontalSplit ? 'col-resize' : 'row-resize');
  const paneSize = (bounds: { width: number; height: number }) => isHorizontalSplit ? bounds.width : bounds.height;
  const before = paneSize(paneBefore);
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + (isHorizontalSplit ? 80 : 0), startY + (isHorizontalSplit ? 0 : 80), { steps: 6 });
  await page.mouse.up();

  await expect.poll(async () => {
    const bounds = await firstPane.boundingBox();
    return bounds ? paneSize(bounds) : 0;
  }).toBeGreaterThan(before + 40);
  const draggedBounds = await firstPane.boundingBox();
  if (!draggedBounds) throw new Error('Task pane disappeared after dragging');
  const dragged = paneSize(draggedBounds);
  await divider.press(isHorizontalSplit ? 'ArrowRight' : 'ArrowDown');
  await expect.poll(async () => {
    const bounds = await firstPane.boundingBox();
    return bounds ? paneSize(bounds) : 0;
  }).toBeGreaterThan(dragged + 10);

  await page.reload();
  await expect.poll(async () => {
    const bounds = await page.getByTestId('split-pane-first').boundingBox();
    return bounds ? paneSize(bounds) : 0;
  }).toBeGreaterThan(before + 40);
});

test('merged task header returns to the parent task', async ({ page }) => {
  await page.goto('/task/launch');
  await expect(page.getByRole('heading', { name: 'Launch RootNote beta' })).toBeVisible();
  await expect(page.getByText('2 of 5 subtasks complete', { exact: true })).toBeVisible();
  await page.getByLabel('Go to parent task').click();
  await expect(page.getByRole('heading', { name: 'My Tasks' })).toBeVisible();
});

test('task overflow controls open and apply task actions', async ({ page }) => {
  await page.goto('/task/launch');

  await page.getByLabel('More task actions').click();
  await expect(page.getByRole('heading', { name: 'Task actions' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rename task' })).toBeVisible();
  await page.getByLabel('Close', { exact: true }).click();

  await page.getByLabel('More actions for Polish onboarding flow').click();
  await page.getByRole('button', { name: 'Rename task' }).click();
  await page.getByLabel('Task title').fill('Polish onboarding experience');
  await page.getByRole('button', { name: 'Save title' }).click();
  await expect(page.getByText('Polish onboarding experience', { exact: true })).toBeVisible();

  await page.getByLabel('More actions for Polish onboarding experience').click();
  await page.getByRole('button', { name: 'Delete task' }).click();
  await expect(page.getByText('This permanently removes 1 task and 0 comments. This can’t be undone.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete task' }).click();
  await expect(page.getByText('Polish onboarding experience', { exact: true })).toHaveCount(0);
});

test('completed tasks use an unlabeled divider and softer titles', async ({ page }) => {
  await page.goto('/task/launch');

  await expect(page.getByText('Completed', { exact: true })).toHaveCount(0);
  await expect(page.getByTestId('completion-divider')).toBeVisible();

  const completedTitle = page.getByText('Finalize product positioning', { exact: true });
  await expect(completedTitle).toHaveCSS('text-decoration-line', 'none');
  await expect(completedTitle).toHaveCSS('opacity', '0.72');
});
