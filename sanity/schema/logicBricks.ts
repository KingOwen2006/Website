import {defineField, defineType} from 'sanity'

export const logicBricks = defineType({
  name: 'logicBricks',
  title: 'UPBGE Logic Bricks',
  type: 'object',
  fields: [
    defineField({name: 'title', title: 'Title', type: 'string'}),
    defineField({name: 'objectName', title: 'UPBGE Object Name', type: 'string'}),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
    defineField({
      name: 'data',
      title: 'Logic Bricks JSON',
      type: 'text',
      description: 'Serialized UPBGE sensors, controllers, actuators and wire connections.',
    }),
  ],
  preview: {
    select: {title: 'title', subtitle: 'objectName'},
    prepare({title, subtitle}) {
      return {title: title || 'UPBGE Logic Bricks', subtitle: subtitle ? `Object: ${subtitle}` : 'Logic Bricks'}
    },
  },
})
