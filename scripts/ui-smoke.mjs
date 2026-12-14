import { chromium, expect } from '@playwright/test'

// Each argument names the app's UI, so a starter that stops rendering its form fails the run
// instead of skipping the form checks.
const uis = ['mantine', 'shadcn-tailwind', 'tailwind']
const apps = process.argv.slice(2).map((argument) => {
  const [ui, url] = argument.split(/=(.*)/s)
  if (!uis.includes(ui) || !url) {
    throw new Error(`Expected <ui>=<url> with a UI of ${uis.join(', ')}; got ${argument}`)
  }
  return { ui, url }
})
if (!apps.length) throw new Error('Usage: node scripts/ui-smoke.mjs <ui>=<app-url> [...]')

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
})

try {
  for (const { ui, url } of apps) {
    const context = await browser.newContext({ colorScheme: 'light' })
    const page = await context.newPage()
    const browserErrors = []
    page.on('response', (response) => {
      if (response.status() >= 400) browserErrors.push(`${response.status()} ${response.url()}`)
    })
    page.on('pageerror', (error) => browserErrors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error')
        browserErrors.push(`${message.text()} (${message.location().url})`)
    })

    await page.goto(url)
    await expect(page.getByRole('heading', { name: 'Make something useful.' })).toBeVisible()
    // The local async query resolves after hydration; SSR markup alone is not interactive yet.
    await expect(page.getByRole('table', { name: 'Sample projects' })).toBeVisible()
    await expect(page.locator('button button')).toHaveCount(0)

    const submit = page.getByRole('button', { name: 'Submit example' })
    // Mantine and shadcn ship the example form; the plain Tailwind starter does not.
    await expect(submit).toHaveCount(ui === 'tailwind' ? 0 : 1)
    if (ui !== 'tailwind') {
      const name = page.getByRole('textbox', { name: 'Name', exact: true })
      const email = page.getByRole('textbox', { name: 'Email', exact: true })
      await page.getByRole('button', { name: 'Submit example' }).click()
      await expect(page.getByText('Enter at least two characters')).toBeVisible()
      await expect(page.getByText('Enter a valid email address')).toBeVisible()
      await name.fill('Alex Morgan')
      await email.fill('alex@example.com')
      await page.getByRole('button', { name: 'Submit example' }).click()
      await expect(page.getByText('Example submitted', { exact: true })).toBeVisible()

      const resetTrigger = page.getByRole('button', { name: 'Reset form', exact: true })
      await resetTrigger.click()
      const dialog = page.getByRole('dialog', { name: 'Reset the example?' })
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(resetTrigger).toBeFocused()
      await expect(name).toHaveValue('Alex Morgan')

      await resetTrigger.click()
      await dialog.getByRole('button', { name: 'Keep editing' }).click()
      await expect(dialog).toBeHidden()
      await expect(name).toHaveValue('Alex Morgan')
      await resetTrigger.click()
      await dialog.getByRole('button', { name: 'Reset form', exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(name).toHaveValue('')
      await expect(email).toHaveValue('')
      await expect(page.getByText('Form reset', { exact: true })).toBeVisible()

      await page.getByRole('button', { name: 'Dark', exact: true }).click()
      const root = page.locator('html')
      const mantine = (await root.getAttribute('data-mantine-color-scheme')) !== null
      if (mantine) await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark')
      else await expect(root).toHaveClass(/dark/)
      await page.reload()
      await expect(page.getByRole('heading', { name: 'Make something useful.' })).toBeVisible()
      if (mantine) await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark')
      else await expect(root).toHaveClass(/dark/)
      await page.getByRole('button', { name: 'System', exact: true }).click()
      if (mantine) await expect(root).toHaveAttribute('data-mantine-color-scheme', 'light')
      else await expect(root).toHaveClass(/light/)
    }

    const search = page.getByRole('searchbox', { name: 'Search projects' })
    const table = page.getByRole('table', { name: 'Sample projects' })
    await expect(table.locator('tbody tr')).toHaveCount(3)
    await page.getByRole('button', { name: 'Next page', exact: true }).click()
    await expect(page).toHaveURL(/page=2/)
    await expect(table.getByText('Booking portal')).toBeVisible()
    await page.reload()
    await expect(table.getByText('Booking portal')).toBeVisible()
    await search.fill('website')
    await expect(page).toHaveURL(/q=website/)
    await expect(page).not.toHaveURL(/page=2/)
    await expect(table.locator('tbody tr')).toHaveCount(1)
    await expect(table.getByText('Marketing website')).toBeVisible()
    await page.reload()
    await expect(search).toHaveValue('website')
    await expect(table.locator('tbody tr')).toHaveCount(1)
    await search.fill('no-matching-project')
    await expect(table.getByText('No projects match your search.')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(search).toHaveValue('')
    await expect(table.locator('tbody tr')).toHaveCount(3)
    await expect(page).not.toHaveURL(/[?&]q=/)

    const projectName = page.getByRole('textbox', { name: 'Project name', exact: true })
    await projectName.fill('Team portal')
    await page.getByRole('button', { name: 'Add project', exact: true }).click()
    await expect(page.getByText('Project saved.', { exact: true })).toBeVisible()
    await search.fill('Team portal')
    await expect(table.getByText('Team portal', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Edit Team portal', exact: true }).click()
    await projectName.fill('Team workspace')
    await page.getByRole('combobox', { name: 'Project status' }).selectOption('Complete')
    await page.getByRole('button', { name: 'Save project', exact: true }).click()
    await expect(table.getByText('No projects match your search.')).toBeVisible()
    await search.fill('Team workspace')
    await expect(table.getByText('Complete', { exact: true })).toBeVisible()
    page.once('dialog', (dialog) => dialog.dismiss())
    await page.getByRole('button', { name: 'Delete Team workspace', exact: true }).click()
    await expect(table.getByText('Team workspace', { exact: true })).toBeVisible()
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Delete Team workspace', exact: true }).click()
    await expect(table.getByText('No projects match your search.')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await page.getByRole('button', { name: 'Next page', exact: true }).click()
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Delete Booking portal', exact: true }).click()
    await expect(page).not.toHaveURL(/page=2/)
    await expect(table.locator('tbody tr')).toHaveCount(3)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Next page', exact: true })).toBeEnabled()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByRole('button', { name: 'Add project', exact: true })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true)
    expect(browserErrors, `Browser errors at ${url}`).toEqual([])
    await context.close()
    console.log(`Passed UI smoke: ${url}`)
  }
} finally {
  await browser.close()
}
