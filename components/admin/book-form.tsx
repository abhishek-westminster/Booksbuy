"use client"

import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ImageUpload } from "@/components/admin/image-upload"
import { bookSchema, type BookInput } from "@/lib/validations/book"
import {
  STREAM_SUBJECTS,
  ALL_STREAMS,
  ALL_BOOK_TYPES,
  ALL_CONDITIONS,
  CLASS_LABELS,
  STREAM_LABELS,
  SUBJECT_LABELS,
  BOOK_TYPE_LABELS,
  CONDITION_LABELS,
} from "@/lib/constants/taxonomy"
import { cn } from "@/lib/utils"

const CLASS_GRADES = ["ELEVEN", "TWELVE"] as const

function labelItems(
  keys: readonly string[],
  labels: Record<string, string>
): Record<string, React.ReactNode> {
  return Object.fromEntries(keys.map((k) => [k, labels[k] ?? k]))
}

const classItems = labelItems(CLASS_GRADES, CLASS_LABELS)
const streamItems = labelItems(ALL_STREAMS, STREAM_LABELS)
const bookTypeItems = labelItems(ALL_BOOK_TYPES, BOOK_TYPE_LABELS)
const conditionItems = labelItems(ALL_CONDITIONS, CONDITION_LABELS)

const textareaClass =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30"

export function BookForm({
  defaultValues,
  onSubmit,
  submitLabel,
  isSubmitting,
}: {
  defaultValues?: Partial<BookInput>
  onSubmit: (values: BookInput) => void
  submitLabel: string
  isSubmitting?: boolean
}) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    resetField,
    formState: { errors },
  } = useForm<BookInput>({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      title: "",
      author: "",
      classGrade: undefined,
      stream: undefined,
      subject: undefined,
      bookType: undefined,
      condition: undefined,
      originalPrice: undefined,
      stock: undefined,
      description: "",
      frontCoverImage: undefined,
      backCoverImage: undefined,
      ...defaultValues,
    },
  })

  const stream = watch("stream")
  const subjectKeys = stream ? STREAM_SUBJECTS[stream] ?? [] : []
  const subjectItems = labelItems(subjectKeys, SUBJECT_LABELS)

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" error={errors.title?.message}>
          <Input {...register("title")} />
        </Field>
        <Field label="Author" error={errors.author?.message}>
          <Input {...register("author")} />
        </Field>

        <Controller
          control={control}
          name="classGrade"
          render={({ field }) => (
            <Field label="Class" error={errors.classGrade?.message}>
              <Select
                items={classItems}
                value={field.value ?? null}
                onValueChange={(v) => field.onChange(v ?? undefined)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {CLASS_GRADES.map((g) => (
                    <SelectItem key={g} value={g}>
                      {CLASS_LABELS[g]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="stream"
          render={({ field }) => (
            <Field label="Stream" error={errors.stream?.message}>
              <Select
                items={streamItems}
                value={field.value ?? null}
                onValueChange={(v) => {
                  field.onChange(v ?? undefined)
                  resetField("subject")
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select stream" />
                </SelectTrigger>
                <SelectContent>
                  {ALL_STREAMS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STREAM_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="subject"
          render={({ field }) => (
            <Field label="Subject" error={errors.subject?.message}>
              <Select
                items={subjectItems}
                value={field.value ?? null}
                onValueChange={(v) => field.onChange(v ?? undefined)}
                disabled={!stream}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={stream ? "Select subject" : "Pick a stream first"} />
                </SelectTrigger>
                <SelectContent>
                  {subjectKeys.map((s) => (
                    <SelectItem key={s} value={s}>
                      {SUBJECT_LABELS[s] ?? s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="bookType"
          render={({ field }) => (
            <Field label="Book type" error={errors.bookType?.message}>
              <Select
                items={bookTypeItems}
                value={field.value ?? null}
                onValueChange={(v) => field.onChange(v ?? undefined)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {ALL_BOOK_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {BOOK_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="condition"
          render={({ field }) => (
            <Field label="Condition" error={errors.condition?.message}>
              <Select
                items={conditionItems}
                value={field.value ?? null}
                onValueChange={(v) => field.onChange(v ?? undefined)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select condition" />
                </SelectTrigger>
                <SelectContent>
                  {ALL_CONDITIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CONDITION_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="originalPrice"
          render={({ field }) => (
            <Field label="Original price (Rs.)" error={errors.originalPrice?.message}>
              <Input
                type="number"
                min={1}
                inputMode="numeric"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(e.target.value === "" ? undefined : Number(e.target.value))
                }
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="stock"
          render={({ field }) => (
            <Field label="Stock" error={errors.stock?.message}>
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(e.target.value === "" ? undefined : Number(e.target.value))
                }
              />
            </Field>
          )}
        />
      </div>

      <Field label="Description" error={errors.description?.message}>
        <textarea rows={4} className={cn(textareaClass)} {...register("description")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={control}
          name="frontCoverImage"
          render={({ field }) => (
            <ImageUpload
              label="Front cover"
              value={field.value ?? ""}
              onChange={field.onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="backCoverImage"
          render={({ field }) => (
            <ImageUpload
              label="Back cover"
              value={field.value ?? ""}
              onChange={field.onChange}
            />
          )}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
