import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { visionTool } from '@sanity/vision'
import { schemaTypes } from './sanity/schemas'
import { duplicateTourAsTemplate } from './sanity/actions/duplicateTourAsTemplate'

// `sanity build/deploy` only inlines SANITY_STUDIO_* variables into the Studio bundle,
// so NEXT_PUBLIC_* is not available there. The project id and dataset are public
// identifiers (not secrets), hence the safe literal defaults.
const projectId =
  process.env.SANITY_STUDIO_PROJECT_ID || process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 's8a5mtx0'
const dataset =
  process.env.SANITY_STUDIO_DATASET || process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'

export default defineConfig({
  name: 'default',
  title: 'Marefat Pilgrimage CMS',

  projectId,
  dataset,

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
