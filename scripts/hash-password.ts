import bcrypt from "bcryptjs"

const password = process.argv[2] || "admin123"
const hash = bcrypt.hashSync(password, 10)
console.log(`Password: ${password}`)
console.log(`Hash: ${hash}`)
console.log("Add this to your .env as ADMIN_PASSWORD_HASH")
