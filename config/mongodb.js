const mongoose = require('mongoose')

let connected = false

const connectMongo = async () => {
  if (connected) return mongoose.connection

  const mongoUri = process.env.MONGO_URI
  if (!mongoUri) {
    throw new Error('MONGO_URI is missing in .env')
  }

  await mongoose.connect(mongoUri, {
    dbName: process.env.MONGO_DB_NAME || undefined
  })

  connected = true
  return mongoose.connection
}

module.exports = {
  connectMongo
}
