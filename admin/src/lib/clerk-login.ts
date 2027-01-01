import type {Clerk} from '@clerk/clerk-js'

type ClerkUIConstructor = NonNullable<NonNullable<Parameters<Clerk['load']>[0]>['ui']>['ClerkUI']

declare global {
  interface Window {
    __internal_ClerkUICtor?: ClerkUIConstructor
  }
}

async function loadClerkUI(publishableKey: string): Promise<ClerkUIConstructor> {
  if (window.__internal_ClerkUICtor) return window.__internal_ClerkUICtor
  const encoded = publishableKey.split('_')[2]
  if (!encoded) throw new Error('Invalid Clerk publishable key.')
  const domain = atob(encoded).replace(/\$$/, '')
  if (!/^[a-z0-9.-]+$/i.test(domain)) throw new Error('Invalid Clerk sign-in configuration.')
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://${domain}/npm/@clerk/ui@1/dist/ui.browser.js`
    script.async = true
    script.crossOrigin = 'anonymous'
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove()
      reject(new Error('Clerk sign-in UI could not load. Please try again.'))
    }
    document.head.appendChild(script)
  })
  if (!window.__internal_ClerkUICtor) throw new Error('Clerk sign-in UI could not load. Please try again.')
  return window.__internal_ClerkUICtor
}

const hiddenSocialButton = {display: 'none'} as const

export const adminClerkAppearance = {
  options: {
    socialButtonsVariant: 'blockButton' as const,
  },
  variables: {
    colorPrimary: '#9dceff',
    colorBackground: '#171c24',
    colorText: '#eef2f7',
    colorTextSecondary: '#b4bfd0',
    colorInputBackground: '#0e1117',
    colorInputText: '#eef2f7',
    borderRadius: '14px',
  },
  elements: {
    socialButtons: {
      display: 'grid',
      gridTemplateColumns: '1fr',
      width: '100%',
    },
    socialButtonsIconButton__apple: hiddenSocialButton,
    socialButtonsIconButton__facebook: hiddenSocialButton,
    socialButtonsBlockButton__apple: hiddenSocialButton,
    socialButtonsBlockButton__facebook: hiddenSocialButton,
    socialButtonsProviderIcon__apple: hiddenSocialButton,
    socialButtonsProviderIcon__facebook: hiddenSocialButton,
    socialButtonsIconButton__google: {
      width: '100%',
      maxWidth: '100%',
      flex: '1 1 100%',
    },
    socialButtonsBlockButton__google: {
      width: '100%',
      maxWidth: '100%',
    },
  },
}

let pending: Promise<Clerk> | undefined
let activeKey: string | undefined

export function loadClerk(publishableKey: string): Promise<Clerk> {
  if (pending && activeKey === publishableKey) return pending
  activeKey = publishableKey
  pending = (async () => {
    const [{Clerk}, ClerkUI] = await Promise.all([
      import('@clerk/clerk-js'),
      loadClerkUI(publishableKey),
    ])
    const clerk = new Clerk(publishableKey)
    await clerk.load({
      ui: {ClerkUI},
      appearance: adminClerkAppearance,
    })
    return clerk
  })().catch((error: unknown) => {
    pending = undefined
    activeKey = undefined
    throw error
  })
  return pending
}

export async function signOutClerk() {
  if (!pending) return
  const clerk = await pending.catch(() => undefined)
  if (clerk?.session) {
    await clerk.signOut()
  }
}
