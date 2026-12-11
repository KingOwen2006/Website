import { defineQuery } from 'groq';

export const projectQuery = defineQuery(`{
  "projects": *[_type == "portfolioProject" && status == "published" && defined(slug.current) && !defined(trashedAt)]
    | order(coalesce(publishedAt, _createdAt) desc, _id asc) {
      "id": _id, "slug": slug.current, title, summary, description, category,
      "publishedAt": coalesce(publishedAt, _createdAt),
      "poster": image.asset->url, "model": model.asset->url,
      actions[]{label, href}
    },
  "education": *[_type == "unit" && defined(slug.current) && defined(chapter->slug.current) &&
    coalesce(status, "published") == "published" && coalesce(visibility, "public") == "public" && !defined(trashedAt)]
    | order(_createdAt desc, _id asc) {
      "id": _id, "slug": slug.current, title, summary, "category": "Education", "publishedAt": _createdAt,
      "poster": coalesce(thumbnail.asset->url, body[_type == "image" && defined(asset)][0].asset->url),
      "educationHref": "/education/#post/" + chapter->slug.current + "/" + slug.current
    }
}`);
