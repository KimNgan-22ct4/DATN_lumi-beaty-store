const { GoogleGenerativeAI } = require("@google/generative-ai");

require("dotenv").config(); // khóa lấy từ backend/.env, không viết thẳng vào code
const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

async function testModel(modelName, iterations = 3) {
  let successCount = 0;
  let errors = [];
  
  for (let i = 0; i < iterations; i++) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent("Hello");
      result.response.text();
      successCount++;
    } catch (error) {
      errors.push(error.message || error);
    }
  }
  
  console.log(`Model: ${modelName} - Success: ${successCount}/${iterations}`);
  if (errors.length > 0) {
    console.log(`  First Error:`, errors[0]);
  }
}

async function test() {
  await testModel("gemini-2.5-flash");
  await testModel("gemini-3.1-flash-lite");
}

test();
