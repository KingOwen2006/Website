export const localAdmin = import.meta.env.MODE === 'local-admin'
export const inBetaPortfolio = true
export const portfolioHome = 'https://www.kingowen.fyi'
export const publicSiteHost = 'www.kingowen.fyi'

export function publicPostPath(chapterSlug?: string, postSlug?: string) {
  if (!chapterSlug || !postSlug) return undefined
  const path = [chapterSlug, postSlug].map(encodeURIComponent).join('/')
  return inBetaPortfolio ? `/education/#post/${path}` : `/experience/${path}`
}

export function mainPostUrl(chapterSlug: string, postSlug: string) {
  const path = [chapterSlug, postSlug].map(encodeURIComponent).join('/')
  return `https://www.kingowen.fyi/education/#post/${path}`
}
