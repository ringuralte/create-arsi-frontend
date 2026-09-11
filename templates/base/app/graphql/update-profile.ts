import { graphql } from '../gql'

// Operations may live beside their feature's schema, form, and mutation hook.
export const UPDATE_PROFILE = graphql(`
  mutation UpdateProfile($name: String!, $avatar: Upload) {
    updateProfile(name: $name, avatar: $avatar) {
      id
      name
      email
    }
  }
`)
