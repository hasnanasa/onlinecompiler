const mongoose = require('mongoose');

// Define schema and model inline
const lessonSchema = new mongoose.Schema({
  title: String,
  description: String,
  example: String,
  exercise: String,
  starterCode: String,
  expectedOutputPattern: String,
  successMessage: String
});

const Lesson = mongoose.model('Lesson', lessonSchema);

mongoose.connect('mongodb://localhost:27017/online-compiler')
  .then(async () => {
    console.log('✅ Connected to MongoDB');
    await Lesson.deleteMany(); // clear old lessons
    const lesson = new Lesson({
      title: "Variables & Strings",
      description: "Learn to store text",
      example: "name = 'Alex'",
      exercise: "Create variable greeting = 'Hi' and print it",
      starterCode: "greeting = 'Hi'\nprint(greeting)",
      expectedOutputPattern: "Hi",
      successMessage: "Well done!"
    });
    await lesson.save();
    console.log("✅ Lesson saved with ID:", lesson._id);
    mongoose.disconnect();
  })
  .catch(err => console.error("❌ Error:", err));
