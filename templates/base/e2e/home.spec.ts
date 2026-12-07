import { expect, test } from './fixtures'

// The production build with the real router and nuqs adapter, which component tests replace.
test('the project search lives in the URL and survives a reload', async ({ page }) => {
  await page.goto('/')
  const table = page.getByRole('table', { name: 'Sample projects' })
  await expect(table.getByRole('cell', { name: 'Customer dashboard', exact: true })).toBeVisible()

  await page.getByLabel('Search projects').fill('website')
  await expect(page).toHaveURL(/[?&]q=website/)
  await expect(table.getByRole('cell', { name: 'Customer dashboard', exact: true })).toBeHidden()

  await page.reload()
  await expect(page.getByLabel('Search projects')).toHaveValue('website')
  await expect(table.getByRole('cell', { name: 'Marketing website', exact: true })).toBeVisible()
  await expect(table.getByRole('cell', { name: 'Customer dashboard', exact: true })).toBeHidden()
})

test('paging pushes history, so Back returns to the previous page', async ({ page }) => {
  await page.goto('/')
  const status = page.getByText(/projects · Page \d of \d/)
  await expect(status).toContainText('Page 1 of 2')

  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(status).toContainText('Page 2 of 2')
  await expect(page).toHaveURL(/[?&]page=2/)

  await page.goBack()
  await expect(status).toContainText('Page 1 of 2')
  // Default values stay out of the URL.
  await expect(page).toHaveURL(/\/$/)
})
