import {defineField, defineType} from 'sanity'

export const logicNodes = defineType({
  name: 'logicNodes',
  title: 'UPBGE Logic Nodes',
  type: 'object',
  fields: [
    defineField({name: 'title', title: 'Title', type: 'string'}),
    defineField({name: 'treeName', title: 'UPBGE Node Tree Name', type: 'string'}),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
    defineField({
      name: 'data',
      title: 'Logic Nodes JSON',
      type: 'text',
      description: 'Serialized UPBGE BGELogicTree nodes, typed sockets, coordinates, and noodle links.',
    }),
  ],
  preview: {
    select: {title: 'title', subtitle: 'treeName'},
    prepare({title, subtitle}) {
      return {title: title || 'UPBGE Logic Nodes', subtitle: subtitle ? `Tree: ${subtitle}` : 'Logic Nodes'}
    },
  },
})
