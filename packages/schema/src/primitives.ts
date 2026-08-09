import { z } from "zod";

export const idSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/);
export const frameSchema = z.number().int().nonnegative();
export const finiteNumberSchema = z.number();
export const positiveDimensionSchema = z.number().int().positive().max(16_384);

export const RgbaHexSchema = z.string().regex(/^#[0-9A-Fa-f]{8}$/);

export const BrandColorTokenSchema = z.enum([
  "brand.colors.background",
  "brand.colors.surface",
  "brand.colors.textPrimary",
  "brand.colors.textSecondary",
  "brand.colors.accent",
  "brand.colors.positive",
  "brand.colors.warning",
]);

export const ColorValueSchema = z.union([RgbaHexSchema, BrandColorTokenSchema]);

export const ScenePurposeSchema = z.enum([
  "Hook",
  "Context",
  "Claim",
  "Evidence",
  "Process",
  "Comparison",
  "Transition",
  "Summary",
  "CTA",
]);

export const BrandTokensSchema = z
  .object({
    colors: z
      .object({
        background: RgbaHexSchema,
        surface: RgbaHexSchema,
        textPrimary: RgbaHexSchema,
        textSecondary: RgbaHexSchema,
        accent: RgbaHexSchema,
        positive: RgbaHexSchema,
        warning: RgbaHexSchema,
      })
      .strict(),
    fonts: z
      .object({
        display: z.string().min(1).max(256),
        body: z.string().min(1).max(256),
        numeric: z.string().min(1).max(256),
      })
      .strict(),
    radius: z.number().nonnegative(),
  })
  .strict();

export type BrandTokens = z.infer<typeof BrandTokensSchema>;
export type BrandColorToken = z.infer<typeof BrandColorTokenSchema>;
export type ColorValue = z.infer<typeof ColorValueSchema>;
