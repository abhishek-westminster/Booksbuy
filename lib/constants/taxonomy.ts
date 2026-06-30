export const SUBJECT_LABELS: Record<string, string> = {
  ENGLISH: "English",
  NEPALI: "Nepali",
  SOCIAL_STUDIES: "Social Studies / Life Skill",
  PHYSICS: "Physics",
  CHEMISTRY: "Chemistry",
  MATHEMATICS: "Mathematics",
  BIOLOGY: "Biology",
  COMPUTER_SCIENCE: "Computer Science",
  ACCOUNTANCY: "Accountancy",
  ECONOMICS: "Economics",
  BUSINESS_STUDIES: "Business Studies",
  BUSINESS_MATHEMATICS: "Business Mathematics",
  MARKETING: "Marketing",
  HOTEL_MANAGEMENT: "Hotel Management",
  SOCIOLOGY: "Sociology",
  PSYCHOLOGY: "Psychology",
  POLITICAL_SCIENCE: "Political Science",
  HISTORY: "History",
  GEOGRAPHY: "Geography",
  POPULATION_STUDIES: "Population Studies",
}

export const STREAM_LABELS: Record<string, string> = {
  SCIENCE: "Science",
  MANAGEMENT: "Management",
  HUMANITIES: "Humanities",
}

export const CLASS_LABELS: Record<string, string> = {
  ELEVEN: "Class 11",
  TWELVE: "Class 12",
}

export const BOOK_TYPE_LABELS: Record<string, string> = {
  TEXTBOOK: "Textbook",
  GUIDE: "Guide",
  SOLUTION: "Solution",
  OLD_IS_GOLD: "Old Is Gold",
  QUESTION_BANK: "Question Bank",
  PRACTICAL_BOOK: "Practical Book",
  NOTES: "Notes",
}

export const CONDITION_LABELS: Record<string, string> = {
  LIKE_NEW: "Like New",
  GOOD: "Good",
  USED: "Used",
  HEAVILY_USED: "Heavily Used",
}

export const STREAM_SUBJECTS: Record<string, string[]> = {
  SCIENCE: [
    "ENGLISH",
    "NEPALI",
    "SOCIAL_STUDIES",
    "PHYSICS",
    "CHEMISTRY",
    "MATHEMATICS",
    "BIOLOGY",
    "COMPUTER_SCIENCE",
  ],
  MANAGEMENT: [
    "ENGLISH",
    "NEPALI",
    "SOCIAL_STUDIES",
    "ACCOUNTANCY",
    "ECONOMICS",
    "BUSINESS_STUDIES",
    "BUSINESS_MATHEMATICS",
    "MARKETING",
    "COMPUTER_SCIENCE",
    "HOTEL_MANAGEMENT",
  ],
  HUMANITIES: [
    "ENGLISH",
    "NEPALI",
    "SOCIAL_STUDIES",
    "ECONOMICS",
    "SOCIOLOGY",
    "PSYCHOLOGY",
    "POLITICAL_SCIENCE",
    "HISTORY",
    "GEOGRAPHY",
    "POPULATION_STUDIES",
    "COMPUTER_SCIENCE",
  ],
}

export const SUBJECT_COLORS: Record<string, string> = {
  PHYSICS: "#2563eb",
  CHEMISTRY: "#059669",
  BIOLOGY: "#16a34a",
  MATHEMATICS: "#4f46e5",
  ENGLISH: "#f43f5e",
  NEPALI: "#d97706",
  SOCIAL_STUDIES: "#0d9488",
  COMPUTER_SCIENCE: "#7c3aed",
  ACCOUNTANCY: "#0e7490",
  ECONOMICS: "#ea580c",
  BUSINESS_STUDIES: "#334155",
  BUSINESS_MATHEMATICS: "#4338ca",
  MARKETING: "#c026d3",
  HOTEL_MANAGEMENT: "#c2410c",
  SOCIOLOGY: "#57534e",
  PSYCHOLOGY: "#9333ea",
  POLITICAL_SCIENCE: "#b91c1c",
  HISTORY: "#b45309",
  GEOGRAPHY: "#65a30d",
  POPULATION_STUDIES: "#57534e",
}

export const CONDITION_COLORS: Record<string, string> = {
  LIKE_NEW: "bg-emerald-50 text-emerald-700 border-emerald-200",
  GOOD: "bg-sky-50 text-sky-700 border-sky-200",
  USED: "bg-amber-50 text-amber-700 border-amber-200",
  HEAVILY_USED: "bg-rose-50 text-rose-700 border-rose-200",
}

export const STREAM_COLORS: Record<string, string> = {
  SCIENCE: "bg-sky-50 text-sky-700 border-sky-200",
  MANAGEMENT: "bg-violet-50 text-violet-700 border-violet-200",
  HUMANITIES: "bg-amber-50 text-amber-700 border-amber-200",
}

export const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  CONFIRMED: "bg-blue-50 text-blue-700 border-blue-200",
  OUT_FOR_DELIVERY: "bg-indigo-50 text-indigo-700 border-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
}

export const PAYMENT_STATUS_COLORS: Record<string, string> = {
  UNPAID: "bg-amber-50 text-amber-700 border-amber-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
}

export const ALL_STREAMS = ["SCIENCE", "MANAGEMENT", "HUMANITIES"] as const
export const ALL_BOOK_TYPES = [
  "TEXTBOOK",
  "GUIDE",
  "SOLUTION",
  "OLD_IS_GOLD",
  "QUESTION_BANK",
  "PRACTICAL_BOOK",
  "NOTES",
] as const
export const ALL_CONDITIONS = ["LIKE_NEW", "GOOD", "USED", "HEAVILY_USED"] as const
