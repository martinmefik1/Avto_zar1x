// Pages has no application server. Never send account data to a static host.
export const localOnly = import.meta.env.MODE === 'pages'
export const mediaRoot = localOnly ? './public/' : './'
