import { PrismaClient } from "../app/generated/prisma/client"
import type { Subject, BookType, BookCondition } from "../app/generated/prisma/client"
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3"
import { writeFileSync, mkdirSync, existsSync } from "fs"
import { join } from "path"

function generateCoverSVG(book: {
  title: string
  subject: string
  classGrade: string
  condition?: string
}, side: "front" | "back"): string {
  const SUBJECT_COLORS: Record<string, string> = {
    PHYSICS: "#2563eb", CHEMISTRY: "#059669", BIOLOGY: "#16a34a", MATHEMATICS: "#4f46e5",
    ENGLISH: "#f43f5e", NEPALI: "#d97706", SOCIAL_STUDIES: "#0d9488", COMPUTER_SCIENCE: "#7c3aed",
    ACCOUNTANCY: "#0e7490", ECONOMICS: "#ea580c", BUSINESS_STUDIES: "#334155", BUSINESS_MATHEMATICS: "#4338ca",
    MARKETING: "#c026d3", HOTEL_MANAGEMENT: "#c2410c", SOCIOLOGY: "#57534e", PSYCHOLOGY: "#9333ea",
    POLITICAL_SCIENCE: "#b91c1c", HISTORY: "#b45309", GEOGRAPHY: "#65a30d", POPULATION_STUDIES: "#57534e",
  }
  const SUBJECT_LABELS: Record<string, string> = {
    ENGLISH: "English", NEPALI: "Nepali", SOCIAL_STUDIES: "Social Studies", PHYSICS: "Physics",
    CHEMISTRY: "Chemistry", MATHEMATICS: "Mathematics", BIOLOGY: "Biology", COMPUTER_SCIENCE: "Computer Science",
    ACCOUNTANCY: "Accountancy", ECONOMICS: "Economics", BUSINESS_STUDIES: "Business Studies",
    BUSINESS_MATHEMATICS: "Business Mathematics", MARKETING: "Marketing", HOTEL_MANAGEMENT: "Hotel Management",
    SOCIOLOGY: "Sociology", PSYCHOLOGY: "Psychology", POLITICAL_SCIENCE: "Political Science",
    HISTORY: "History", GEOGRAPHY: "Geography", POPULATION_STUDIES: "Population Studies",
  }
  const color = SUBJECT_COLORS[book.subject] || "#475569"
  const width = 400
  const height = 600
  const escapeXml = (t: string) => t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
  const wrapText = (text: string, max: number) => {
    const words = text.split(" "); const lines: string[] = []; let cur = ""
    for (const w of words) { if ((cur+" "+w).trim().length>max){if(cur)lines.push(cur.trim());cur=w}else{cur=cur?cur+" "+w:w} }
    if (cur) lines.push(cur.trim()); return lines.slice(0,4)
  }
  if (side === "front") {
    const titleLines = wrapText(book.title, 22)
    const subjectLabel = SUBJECT_LABELS[book.subject] || book.subject
    const classLabel = book.classGrade === "ELEVEN" ? "Class 11" : "Class 12"
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${color}"/><rect x="0" y="0" width="32" height="${height}" fill="${color}" opacity="0.5"/><rect x="20" y="20" width="${width-40}" height="${height-40}" fill="none" stroke="white" stroke-opacity="0.1" stroke-width="1" rx="4"/><text x="50" y="60" font-family="Inter,sans-serif" font-size="14" fill="white" fill-opacity="0.8" font-weight="600" letter-spacing="1.5">${escapeXml(subjectLabel.toUpperCase())}</text>${titleLines.map((line,i)=>`<text x="50" y="${240+i*36}" font-family="Inter,sans-serif" font-size="26" fill="white" font-weight="700">${escapeXml(line)}</text>`).join("")}<text x="50" y="${height-60}" font-family="Inter,sans-serif" font-size="16" fill="white" fill-opacity="0.8" font-weight="500">${escapeXml(classLabel)}</text><text x="${width-20}" y="${height-30}" font-family="Inter,sans-serif" font-size="11" fill="white" fill-opacity="0.4" text-anchor="end">BooksBuy</text></svg>`
  }
  const cond = book.condition ? book.condition.replace(/_/g," ").toLowerCase() : ""
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${color}"/><rect x="${width-32}" y="0" width="32" height="${height}" fill="${color}" opacity="0.5"/><rect x="20" y="20" width="${width-40}" height="${height-40}" fill="none" stroke="white" stroke-opacity="0.1" stroke-width="1" rx="4"/><text x="50" y="80" font-family="Inter,sans-serif" font-size="14" fill="white" fill-opacity="0.8" font-weight="600" letter-spacing="1">ABOUT THIS BOOK</text><text x="50" y="130" font-family="Inter,sans-serif" font-size="16" fill="white" fill-opacity="0.7">${escapeXml(book.title)}</text><text x="50" y="180" font-family="Inter,sans-serif" font-size="14" fill="white" fill-opacity="0.6">A quality second-hand book available for</text><text x="50" y="202" font-family="Inter,sans-serif" font-size="14" fill="white" fill-opacity="0.6">purchase on BooksBuy at 40% off.</text>${cond?`<text x="50" y="${height-120}" font-family="Inter,sans-serif" font-size="14" fill="white" fill-opacity="0.7" font-weight="500">Condition: ${escapeXml(cond)}</text>`:""}<text x="${width-20}" y="${height-30}" font-family="Inter,sans-serif" font-size="11" fill="white" fill-opacity="0.4" text-anchor="end">BooksBuy</text></svg>`
}

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

type SeedBook = {
  title: string
  author: string
  classGrade: "ELEVEN" | "TWELVE"
  stream: "SCIENCE" | "MANAGEMENT" | "HUMANITIES"
  subject: Subject
  bookType: BookType
  condition: BookCondition
  originalPrice: number
  stock: number
  description?: string
}

const PUBLISHERS = [
  "Asia Publication",
  "Ekta Books",
  "Vidyarthi Pustak Bhandar",
  "Surya Book Depot",
  "Buddha Academic Publishers",
]

const CONDITIONS: BookCondition[] = ["LIKE_NEW", "GOOD", "USED", "HEAVILY_USED"]

const BOOK_TYPE_LABELS: Record<BookType, string> = {
  TEXTBOOK: "Textbook",
  GUIDE: "Guide",
  SOLUTION: "Solution",
  OLD_IS_GOLD: "Old Is Gold",
  QUESTION_BANK: "Question Bank",
  PRACTICAL_BOOK: "Practical Book",
  NOTES: "Notes",
}

const SUBJECT_LABELS: Record<Subject, string> = {
  ENGLISH: "English", NEPALI: "Nepali", SOCIAL_STUDIES: "Social Studies", PHYSICS: "Physics",
  CHEMISTRY: "Chemistry", MATHEMATICS: "Mathematics", BIOLOGY: "Biology", COMPUTER_SCIENCE: "Computer Science",
  ACCOUNTANCY: "Accountancy", ECONOMICS: "Economics", BUSINESS_STUDIES: "Business Studies",
  BUSINESS_MATHEMATICS: "Business Mathematics", MARKETING: "Marketing", HOTEL_MANAGEMENT: "Hotel Management",
  SOCIOLOGY: "Sociology", PSYCHOLOGY: "Psychology", POLITICAL_SCIENCE: "Political Science",
  HISTORY: "History", GEOGRAPHY: "Geography", POPULATION_STUDIES: "Population Studies",
}

const STREAM_SUBJECTS: Record<string, Subject[]> = {
  SCIENCE: ["ENGLISH", "NEPALI", "SOCIAL_STUDIES", "PHYSICS", "CHEMISTRY", "MATHEMATICS", "BIOLOGY", "COMPUTER_SCIENCE"],
  MANAGEMENT: ["ENGLISH", "NEPALI", "SOCIAL_STUDIES", "ACCOUNTANCY", "ECONOMICS", "BUSINESS_STUDIES", "BUSINESS_MATHEMATICS", "MARKETING", "COMPUTER_SCIENCE", "HOTEL_MANAGEMENT"],
  HUMANITIES: ["ENGLISH", "NEPALI", "SOCIAL_STUDIES", "ECONOMICS", "SOCIOLOGY", "PSYCHOLOGY", "POLITICAL_SCIENCE", "HISTORY", "GEOGRAPHY", "POPULATION_STUDIES", "COMPUTER_SCIENCE"],
}

const PRACTICAL_SUBJECTS: Subject[] = ["PHYSICS", "CHEMISTRY", "BIOLOGY", "COMPUTER_SCIENCE"]

const BASE_PRICES: Record<string, number> = {
  TEXTBOOK: 900,
  GUIDE: 600,
  SOLUTION: 500,
  OLD_IS_GOLD: 700,
  QUESTION_BANK: 550,
  PRACTICAL_BOOK: 400,
  NOTES: 300,
}

const SUBJECT_PRICE_MODIFIER: Record<string, number> = {
  PHYSICS: 1.1, CHEMISTRY: 1.1, BIOLOGY: 1.05, MATHEMATICS: 1.1,
  ENGLISH: 0.6, NEPALI: 0.55, SOCIAL_STUDIES: 0.6,
  COMPUTER_SCIENCE: 0.8, ACCOUNTANCY: 0.9, ECONOMICS: 0.85,
  BUSINESS_STUDIES: 0.8, BUSINESS_MATHEMATICS: 0.75, MARKETING: 0.7,
  HOTEL_MANAGEMENT: 0.75, SOCIOLOGY: 0.7, PSYCHOLOGY: 0.75,
  POLITICAL_SCIENCE: 0.7, HISTORY: 0.65, GEOGRAPHY: 0.7,
  POPULATION_STUDIES: 0.6,
}

const CLASS_PRICE_MODIFIER: Record<string, number> = {
  ELEVEN: 0.95,
  TWELVE: 1.05,
}

function getBookTypesForSubject(subject: Subject): BookType[] {
  const types: BookType[] = ["TEXTBOOK", "GUIDE", "SOLUTION", "OLD_IS_GOLD", "QUESTION_BANK", "NOTES"]
  if (PRACTICAL_SUBJECTS.includes(subject)) {
    types.push("PRACTICAL_BOOK")
  }
  return types
}

function generateSeedBooks(): SeedBook[] {
  const books: SeedBook[] = []
  const classes: ("ELEVEN" | "TWELVE")[] = ["ELEVEN", "TWELVE"]
  const streams: ("SCIENCE" | "MANAGEMENT" | "HUMANITIES")[] = ["SCIENCE", "MANAGEMENT", "HUMANITIES"]

  for (const classGrade of classes) {
    for (const stream of streams) {
      const subjects = STREAM_SUBJECTS[stream]
      for (const subject of subjects) {
        const bookTypes = getBookTypesForSubject(subject)
        for (const bookType of bookTypes) {
          const classLabel = classGrade === "ELEVEN" ? "Class 11" : "Class 12"
          const subjectLabel = SUBJECT_LABELS[subject]
          const typeLabel = BOOK_TYPE_LABELS[bookType]
          const publisher = PUBLISHERS[(subject.charCodeAt(0) + bookType.charCodeAt(0)) % PUBLISHERS.length]
          const condition = CONDITIONS[(bookType.length + subject.length + (classGrade === "ELEVEN" ? 0 : 1)) % CONDITIONS.length]
          const basePrice = BASE_PRICES[bookType]
          const subjectMod = SUBJECT_PRICE_MODIFIER[subject] ?? 1
          const classMod = CLASS_PRICE_MODIFIER[classGrade]
          const originalPrice = Math.round(basePrice * subjectMod * classMod / 10) * 10
          const stock = (bookType.length + subject.length + classGrade.length) % 7
          const title = `${subjectLabel} ${typeLabel} ${classLabel}`
          const desc = `${typeLabel} for ${subjectLabel} ${classLabel} ${stream === "SCIENCE" ? "Science" : stream === "MANAGEMENT" ? "Management" : "Humanities"} stream.`

          books.push({
            title,
            author: publisher,
            classGrade,
            stream,
            subject,
            bookType,
            condition,
            originalPrice,
            stock: stock === 0 ? 2 : stock,
            description: desc,
          })
        }
      }
    }
  }

  return books
}

const seedBooks = generateSeedBooks()

function generateAndSaveCovers(book: SeedBook, index: number): { front: string; back: string } {
  const uploadsDir = join(process.cwd(), "public", "uploads", "generated")
  if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true })

  const filename = `book-${index + 1}`
  const frontSvg = generateCoverSVG(book, "front")
  const backSvg = generateCoverSVG(book, "back")

  writeFileSync(join(uploadsDir, `${filename}-front.svg`), frontSvg)
  writeFileSync(join(uploadsDir, `${filename}-back.svg`), backSvg)

  return {
    front: `/uploads/generated/${filename}-front.svg`,
    back: `/uploads/generated/${filename}-back.svg`,
  }
}

async function main() {
  console.log("Seeding database...")
  console.log(`Generated ${seedBooks.length} book entries`)

  await prisma.review.deleteMany()
  await prisma.orderItem.deleteMany()
  await prisma.order.deleteMany()
  await prisma.cartItem.deleteMany()
  await prisma.cart.deleteMany()
  await prisma.book.deleteMany()

  const createdBooks = []
  for (let i = 0; i < seedBooks.length; i++) {
    const book = seedBooks[i]
    const covers = generateAndSaveCovers(book, i)
    const price = Math.round(book.originalPrice * 0.6)

    const created = await prisma.book.create({
      data: {
        title: book.title,
        author: book.author,
        classGrade: book.classGrade,
        stream: book.stream,
        subject: book.subject,
        bookType: book.bookType,
        condition: book.condition,
        price,
        originalPrice: book.originalPrice,
        stock: book.stock,
        frontCoverImage: covers.front,
        backCoverImage: covers.back,
        description: book.description,
      },
    })
    createdBooks.push(created)
  }
  console.log(`Created ${createdBooks.length} books with generated covers`)

  const physicsText11 = createdBooks.find(
    (b) => b.title === "Physics Textbook Class 11" && b.stream === "SCIENCE"
  )!
  const chemistryText11 = createdBooks.find(
    (b) => b.title === "Chemistry Textbook Class 11" && b.stream === "SCIENCE"
  )!
  const mathText11 = createdBooks.find(
    (b) => b.title === "Mathematics Textbook Class 11" && b.stream === "SCIENCE"
  )!

  const order = await prisma.order.create({
    data: {
      customerName: "Aarav Sharma",
      phone: "9801234567",
      address: "Baneshwor, Kathmandu",
      cityArea: "Kathmandu",
      deliveryOption: "KATHMANDU_VALLEY",
      paymentOption: "COD",
      paymentStatus: "PAID",
      status: "DELIVERED",
      subtotal: physicsText11.price + chemistryText11.price + mathText11.price,
      deliveryFee: 0,
      total: physicsText11.price + chemistryText11.price + mathText11.price,
      estimatedDelivery: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      items: {
        create: [
          { bookId: physicsText11.id, title: physicsText11.title, price: physicsText11.price, quantity: 1 },
          { bookId: chemistryText11.id, title: chemistryText11.title, price: chemistryText11.price, quantity: 1 },
          { bookId: mathText11.id, title: mathText11.title, price: mathText11.price, quantity: 1 },
        ],
      },
    },
  })

  const reviews = [
    { book: physicsText11, rating: 4.5, text: "Great condition for a used book. Covers all the topics well." },
    { book: chemistryText11, rating: 5.0, text: "Like new! Very happy with the purchase." },
    { book: mathText11, rating: 4.0, text: "Good book, some pages have highlights but otherwise fine." },
  ]

  for (const review of reviews) {
    await prisma.review.create({
      data: {
        bookId: review.book.id,
        orderId: order.id,
        customerName: "Aarav Sharma",
        rating: review.rating,
        text: review.text,
      },
    })
    await prisma.book.update({
      where: { id: review.book.id },
      data: {
        ratingSum: { increment: review.rating },
        ratingCount: { increment: 1 },
      },
    })
  }
  console.log(`Created 1 delivered order with 3 reviews`)

  console.log("Seed complete!")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
