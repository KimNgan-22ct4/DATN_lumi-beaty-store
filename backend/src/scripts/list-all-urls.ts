import fs from "node:fs";

async function main() {
  const filePath = "C:\\Users\\LAPTOP MSI\\.gemini\\antigravity-ide\\brain\\f970c40b-8136-4090-9fb5-95685f434114\\.system_generated\\steps\\2028\\content.md";
  if (!fs.existsSync(filePath)) {
    console.log("File does not exist!");
    return;
  }
  const content = fs.readFileSync(filePath, "utf8");
  const matches = content.match(/https?:\/\/[^\s"'><]+?\.(?:jpg|jpeg|png|webp)/gi) || [];
  const uniqueUrls = [...new Set(matches)];
  console.log("Unique URLs:");
  uniqueUrls.slice(0, 50).forEach(url => console.log("-", url));
}

main().catch(console.error);
