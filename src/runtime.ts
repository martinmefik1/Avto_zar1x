export const pagesBuild = import.meta.env?.MODE === 'pages'
export const mediaRoot = pagesBuild ? './public/' : './'
export const cloudUrl = 'https://dprtswpgpiooxwqolqvn.supabase.co'
// Safe for frontend use. All garage reads and writes require a user session and RLS.
export const publishableKey = 'sb_publishable_9vPT6kgdXwmi9nbl1ohY_w_HvFFDSrW'

// Keep in sync with the server beta_settings.closed flag.
export const closedBeta: boolean = false
