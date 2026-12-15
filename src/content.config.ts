import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    pubDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    titleEn: z.string().optional(),
    descriptionEn: z.string().optional(),
    year: z.number(),
    url: z.union([z.string().url(), z.string().regex(/^\/(?![\\/])/)]).optional(),
    repo: z.string().url().optional(),
    status: z.enum(['đang làm', 'đã xong', 'tạm dừng']).default('đang làm'),
    order: z.number().default(0),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog, notes, projects };
