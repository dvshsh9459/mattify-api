const multer = require("multer");

const storage = multer.memoryStorage(); // store file in RAM as buffer
const upload = multer({ storage });

module.exports = upload;