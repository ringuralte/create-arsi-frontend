import { test as base, expect } from '@playwright/test'

import { FakeApi } from './fake-api'

/**
 * `api` is the faked Laravel API. It is installed for every test, used or not, so a test can
 * never reach a real server that happens to be running on the API's port.
 */
export const test = base.extend<{ api: FakeApi }>({
  api: [
    async ({ page }, use) => {
      const api = new FakeApi(page)
      await api.install()
      await use(api)
      // An operation the fake does not know would otherwise pass as a silent error.
      expect(api.unknown, 'operations the fake API does not handle').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
