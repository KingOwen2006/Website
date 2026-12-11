import {defineArrayMember, defineField, defineType} from 'sanity';

export const portfolioProject = defineType({
  name: 'portfolioProject', title: 'Portfolio project', type: 'document',
  orderings: [{title: 'Newest first', name: 'newest', by: [{field: 'publishedAt', direction: 'desc'}]}],
  fields: [
    defineField({name: 'title', type: 'string', validation: r => r.required().max(100)}),
    defineField({name: 'slug', type: 'slug', options: {source: 'title'}, validation: r => r.required()}),
    defineField({name: 'status', type: 'string', initialValue: 'draft', options: {list: ['draft', 'published']}, validation: r => r.required()}),
    defineField({name: 'publishedAt', title: 'Publication date', type: 'datetime', initialValue: () => new Date().toISOString(), description: 'Newer projects appear first. The homepage shows the newest eight.', validation: r => r.required()}),
    defineField({name: 'category', type: 'string', options: {list: ['Cars', 'Characters', '3D prints', 'Website', 'Contributed', 'Games']}}),
    defineField({name: 'summary', type: 'text', rows: 2, validation: r => r.required().max(220)}),
    defineField({name: 'description', type: 'text', rows: 6}),
    defineField({name: 'image', title: 'Cover image', type: 'image', options: {hotspot: true}}),
    defineField({name: 'model', title: 'Interactive 3D model', type: 'file', options: {accept: '.glb'}, description: 'Optional GLB model. Visitors can orbit and zoom without leaving the site.'}),
    defineField({name: 'actions', title: 'Project links', type: 'array', validation: r => r.max(2), of: [defineArrayMember({
      type: 'object', fields: [
        defineField({name: 'label', type: 'string', validation: r => r.required()}),
        defineField({name: 'href', type: 'url', validation: r => r.required().uri({scheme: ['https'], allowRelative: true})}),
      ],
    })]}),
  ],
  preview: {select: {title: 'title', subtitle: 'category', media: 'image'}},
});
