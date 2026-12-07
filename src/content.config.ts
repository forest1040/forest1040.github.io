import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const TYPES = ['book', 'lab', 'note', 'guide', 'slides', 'essay', 'toy'] as const;
export const STATUSES = ['idea', 'experimental', 'beta', 'stable', 'archived'] as const;

const typeEnum = z.enum(TYPES);

const workSchema = z.object({
  title: z.string().trim(),
  description: z.string().trim(),
  /** 単一 or 複数（例: ["lab", "book"]）。常に配列へ正規化する。 */
  type: z.union([typeEnum, z.array(typeEnum).min(1)]).transform((t) => (Array.isArray(t) ? t : [t])),
  published: z.coerce.date(),
  updated: z.coerce.date().optional(),
  status: z.enum(STATUSES).default('experimental'),
  /** true or a rank (1, 2, 3, ...) to show on the top page in that order */
  featured: z.union([z.boolean(), z.number().int().positive()]).default(false),
  draft: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  language: z.enum(['ja', 'en']).default('ja'),
  author: z.string().default('Toshio Mori / forest1040'),
  github: z.url().optional(),
  pdf: z.string().optional(),
  url: z.url().optional(),
  /** Series key (see SERIES in src/lib/content.ts). A series gets its own tab in the section index. */
  series: z.string().optional(),
  /** X に投稿した原文がある場合のリンク（QNOTQ Lab = 原本 / X = 配信経路） */
  x: z.url().optional(),
});

export type WorkData = z.infer<typeof workSchema>;

const collection = (dir: string) =>
  defineCollection({
    loader: glob({ pattern: '**/*.{md,mdx}', base: `./src/content/${dir}` }),
    schema: workSchema,
  });

export const collections = {
  books: collection('books'),
  labs: collection('labs'),
  works: collection('works'),
  essays: collection('essays'),
  toys: collection('toys'),
};
