import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { visionTool } from '@sanity/vision'
import { schemaTypes } from './sanity/schemas'
import { duplicateTourAsTemplate } from './sanity/actions/duplicateTourAsTemplate'

export default defineConfig({
  name: 'default',
  title: 'Marefat Pilgrimage CMS',

  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || '',
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || 'production',

  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title('Content')
          .items([
            S.listItem()
              .title('Tours')
              .child(
                S.list()
                  .title('Tours')
                  .items([
                    S.listItem()
                      .title('Active tours')
                      .child(
                        S.documentList()
                          .title('Active tours')
                          .filter('_type == "tour" && coalesce(isArchived, false) == false')
                          .defaultOrdering([{ field: 'startDate', direction: 'asc' }])
                      ),
                    S.listItem()
                      .title('Archived tours')
                      .child(
                        S.documentList()
                          .title('Archived tours')
                          .filter('_type == "tour" && isArchived == true')
                          .defaultOrdering([{ field: 'startDate', direction: 'desc' }])
                      ),
                    S.listItem().title('All tours').child(S.documentTypeList('tour').title('All tours')),
                  ])
              ),
            S.listItem()
              .title('Blog')
              .child(
                S.list()
                  .title('Blog Management')
                  .items([
                    S.listItem()
                      .title('Blog Posts')
                      .child(S.documentTypeList('blogPost').title('Blog Posts')),
                    S.listItem()
                      .title('Blog Categories')
                      .child(S.documentTypeList('blogCategory').title('Categories')),
                  ])
              ),
            S.listItem()
              .title('FAQ')
              .child(S.documentTypeList('faq').title('FAQs')),
          ]),
    }),
    visionTool(),
  ],

  schema: {
    types: schemaTypes,
  },

  document: {
    actions: (prev, context) =>
      context.schemaType === 'tour' ? [...prev, duplicateTourAsTemplate] : prev,
  },
})
