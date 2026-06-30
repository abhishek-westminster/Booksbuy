import { z } from "zod"

export const bookSchema = z.object({
  title: z.string().min(1, "Title is required"),
  author: z.string().min(1, "Author is required"),
  classGrade: z.enum(["ELEVEN", "TWELVE"]),
  stream: z.enum(["SCIENCE", "MANAGEMENT", "HUMANITIES"]),
  subject: z.string().min(1, "Subject is required"),
  bookType: z.enum([
    "TEXTBOOK",
    "GUIDE",
    "SOLUTION",
    "OLD_IS_GOLD",
    "QUESTION_BANK",
    "PRACTICAL_BOOK",
    "NOTES",
  ]),
  condition: z.enum(["LIKE_NEW", "GOOD", "USED", "HEAVILY_USED"]),
  originalPrice: z.number().int().min(1, "Price must be at least 1"),
  stock: z.number().int().min(0, "Stock cannot be negative"),
  description: z.string().optional(),
  frontCoverImage: z.string().optional(),
  backCoverImage: z.string().optional(),
})

export type BookInput = z.infer<typeof bookSchema>
