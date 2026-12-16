/** Sign up, sign in and sign out with Amazon Cognito. Passwords go to Cognito, never to the Wave backend. */
import { Amplify } from 'aws-amplify'
import { fetchAuthSession, getCurrentUser, signIn, signOut, signUp } from 'aws-amplify/auth'

const userPoolId = import.meta.env.VITE_COGNITO_USER_POOL_ID ?? ''
const userPoolClientId = import.meta.env.VITE_COGNITO_APP_CLIENT_ID ?? ''

Amplify.configure({ Auth: { Cognito: { userPoolId, userPoolClientId } } })

export class AuthError extends Error {}

function friendlyMessage(err: unknown): string {
  const name = (err as { name?: string })?.name
  switch (name) {
    case 'UsernameExistsException':
      return 'Username already taken.'
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      return 'Invalid username or password.'
    case 'InvalidPasswordException':
      return (err as Error).message.replace(/^Password did not conform with policy: /, '')
    case 'UserNotConfirmedException':
      return 'This account is not confirmed yet. Ask the Wave team to confirm it.'
    case 'NetworkError':
      return 'Could not reach the server. Please try again.'
    default:
      return (err as Error)?.message || 'Something went wrong. Please try again.'
  }
}

async function run<T>(action: () => Promise<T>): Promise<T> {
  if (!userPoolId || !userPoolClientId) {
    throw new AuthError('Login is not set up yet (VITE_COGNITO_USER_POOL_ID / VITE_COGNITO_APP_CLIENT_ID).')
  }
  try {
    return await action()
  } catch (err) {
    throw new AuthError(friendlyMessage(err))
  }
}

export async function logIn(username: string, password: string): Promise<{ username: string }> {
  return run(async () => {
    // Clear any half-finished session, otherwise Cognito refuses a second sign-in.
    await signOut().catch(() => undefined)
    const result = await signIn({ username, password })
    if (!result.isSignedIn) {
      throw new Error('This account needs an extra step that Wave does not support yet.')
    }
    return { username }
  })
}

export async function register(username: string, password: string): Promise<{ username: string }> {
  return run(async () => {
    const result = await signUp({ username, password })
    if (!result.isSignUpComplete) {
      throw new Error('Your account was created but needs to be confirmed before you can log in.')
    }
    return logIn(username, password)
  })
}

export async function logOut(): Promise<void> {
  await signOut().catch(() => undefined)
}

/** The signed-in username from a previous visit, or null. */
export async function currentUsername(): Promise<string | null> {
  if (!userPoolId || !userPoolClientId) return null
  try {
    return (await getCurrentUser()).username
  } catch {
    return null
  }
}

/** A fresh access token for the Wave backend. Amplify refreshes it when it expires. */
export async function accessToken(): Promise<string | null> {
  try {
    const session = await fetchAuthSession()
    return session.tokens?.accessToken?.toString() ?? null
  } catch {
    return null
  }
}
