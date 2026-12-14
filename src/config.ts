declare const __SITE_URL__: string | undefined
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
// Bundles get the address at build time. Build scripts read it from the environment.
export const SITE_URL: string =
  typeof __SITE_URL__ === 'string' ? __SITE_URL__ : env?.SITE_URL || 'http://127.0.0.1:4871'
export const SITE_NAME = 'Daub 2027'
export const url = (path: string) => new URL(path, SITE_URL).href
