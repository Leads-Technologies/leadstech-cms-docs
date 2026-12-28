import {z} from 'zod';

export const Page = z.strictObject({
  title: z.string().trim().min(1).max(100),
  language: z.enum(['zh-HK', 'en']),
  content: z.string().trim().min(1).max(5000),
});
export type Page = z.infer<typeof Page>;

export const Receipt = z.strictObject({
  pageId: z.string().trim().min(1),
  status: z.literal('draft'),
  title: z.string(),
  language: Page.shape.language,
});

export const demoPage: Page = {
  title: 'About Us', language: 'en', content: 'Meet our team.',
};

// The same canonical order is used after Page.parse on both sides.
export function samePage(left: Page, right: Page) {
  return left.title === right.title && left.language === right.language &&
    left.content === right.content;
}
