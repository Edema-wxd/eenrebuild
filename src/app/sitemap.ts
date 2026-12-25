import { MetadataRoute } from 'next'
import { getAllCategories, getBlogPostSitemapEntries } from '@/lib/contentful/queries'
import { BLOG_PAGE_SIZE } from '@/components/blog/BlogListing'
import { SITE_URL } from '@/lib/site'

export const dynamic = 'force-static'
// Regenerate at most hourly on Vercel (ISR); Contentful publishes also
// trigger /api/revalidate. Ignored by the static export.
export const revalidate = 3600

// Most recent date in a list, or undefined when the list is empty
function latest(dates: Date[]): Date | undefined {
  if (dates.length === 0) return undefined
  return new Date(Math.max(...dates.map((d) => d.getTime())))
}

// Paginated listing page numbers (page 1 redirects to the base listing, so start at 2)
function extraPageNumbers(postCount: number): number[] {
  const totalPages = Math.ceil(postCount / BLOG_PAGE_SIZE)
  return Array.from({ length: Math.max(totalPages - 1, 0) }, (_, i) => i + 2)
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = SITE_URL

  const [posts, categories] = await Promise.all([
    getBlogPostSitemapEntries(),
    getAllCategories(),
  ])

  // Blog listings change whenever any post changes
  const blogLastModified = latest(posts.map((post) => post.lastModified))

  // Static pages have no content source to date them, so lastModified is
  // left out rather than claiming they changed on every build
  const staticPages: MetadataRoute.Sitemap = [
    '',
    '/about',
    '/services',
    '/services/solar',
    '/services/water-solutions',
    '/services/smart-metering',
    '/edge-building',
    '/partners',
    '/contact-us',
    '/wihcn',
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1.0 : 0.8,
  }))

  const blogIndex: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/blog`,
      lastModified: blogLastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    },
  ]

  const blogPages = posts.map((post) => ({
    url: `${siteUrl}/blog/${post.slug}`,
    lastModified: post.lastModified,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const blogListingPages = extraPageNumbers(posts.length).map((page) => ({
    url: `${siteUrl}/blog/page/${page}`,
    lastModified: blogLastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }))

  const categoryPages: MetadataRoute.Sitemap = []
  const categoryListingPages: MetadataRoute.Sitemap = []

  for (const category of categories) {
    const categoryPosts = posts.filter((post) => post.categoryIds.includes(category.id))
    const lastModified = latest(categoryPosts.map((post) => post.lastModified))

    categoryPages.push({
      url: `${siteUrl}/blog/category/${category.slug}`,
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })

    for (const page of extraPageNumbers(categoryPosts.length)) {
      categoryListingPages.push({
        url: `${siteUrl}/blog/category/${category.slug}/page/${page}`,
        lastModified,
        changeFrequency: 'weekly' as const,
        priority: 0.4,
      })
    }
  }

  return [
    ...staticPages,
    ...blogIndex,
    ...blogPages,
    ...categoryPages,
    ...blogListingPages,
    ...categoryListingPages,
  ]
}
