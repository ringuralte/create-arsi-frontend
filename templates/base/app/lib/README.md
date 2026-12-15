# `app/lib`

Helpers shared by more than one feature. Each has a test next to it; read the test for the
behavior it guarantees.

## Talking to the backend

| File                      | What it gives you                                                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `graphql-client.ts`       | `graphqlRequest({ document, variables, signal })` for typed operations, and `createGraphqlClient` for a client with its own token or headers (SSR). Handles file uploads and one CSRF retry. |
| `upload-with-progress.ts` | Loaded by `graphqlRequest` when you pass `onUploadProgress`. You don't import it yourself.                                                                                                   |
| `client-error.ts`         | `ClientError` (the server answered with an error) and `NetworkError` (the request never got an answer).                                                                                      |
| `parse-graphql-errors.ts` | `parseGraphqlErrors(error)`: messages that are safe to show a user, validation messages included.                                                                                            |
| `backend/laravel.ts`      | Everything Laravel-specific: Sanctum's CSRF cookie and header, Lighthouse's validation and authentication errors.                                                                            |
| `auth-error.ts`           | `isAuthenticationError(error)`, for deciding when to send the user to sign in.                                                                                                               |
| `base-url.ts`             | `baseUrl` and `graphqlUrl` from `VITE_BASE_URL`. A production build fails without it.                                                                                                        |

## TanStack Query

| File                  | What it gives you                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `query-client.ts`     | `getQueryClient()` for the browser, `createQueryClient()` for each server request or test, and the retry rules.   |
| `clear-identity.ts`   | `clearIdentity(queryClient)`: call it on sign-in, sign-out and user switch so no cached data leaks between users. |
| `viewer-queries.ts`   | `viewerKeys` and `viewerQueryOptions()`: the signed-in user, as an example of a query-key factory.                |
| `profile-mutation.ts` | `updateProfile(variables)`: an example `mutationFn`.                                                              |

## Formatting

| File                         | What it gives you                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `parse-currency.ts`          | `parseCurrency(value, digits?)` (₹1,234.56) and `formatIndianNumber(value)` (1,23,456). |
| `capitalize-first-letter.ts` | `capitalizeFirstLetter(text)`.                                                          |

## From your UI choice

- Tailwind and shadcn: `utils.ts` with `cn(...)` for class names. shadcn adds `chunk(items, size)`.
- shadcn: `parse-date-for-graphql.ts`, which formats dates as Lighthouse `Date` and `DateTime`
  values in the user's own day.
- Mantine: `theme.ts`.

Put a helper here only when two features use it; otherwise keep it in its feature folder.
