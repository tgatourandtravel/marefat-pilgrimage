import { createClient } from 'next-sanity'

// Check if Sanity is configured
const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
const apiVersion = '2024-01-01'

// Only create client if Sanity is configured
export const client = projectId ? createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: true,
  perspective: 'published',
}) : null

// Uncached reads (booking APIs). Bypasses the API CDN so a rescheduled or archived
// tour is seen immediately. Carries no token (least privilege): published content
// is public. If the dataset is ever made private, add a read-only token here.
export const freshClient = projectId ? createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  perspective: 'published',
}) : null

// Client for server-side operations with token
export const writeClient = (projectId && process.env.SANITY_API_TOKEN) ? createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  perspective: 'published',
  token: process.env.SANITY_API_TOKEN,
}) : null

// Helper to check if Sanity is configured
export const isSanityConfigured = () => !!projectId
