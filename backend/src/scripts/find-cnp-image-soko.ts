import fs from "node:fs";

async function main() {
  const filePath = "C:\\Users\\LAPTOP MSI\\.gemini\\antigravity-ide\\brain\\f970c40b-8136-4090-9fb5-95685f434114\\.system_generated\\steps\\2050\\content.md";
  if (!fs.existsSync(filePath)) {
    console.log("File does not exist!");
    return;
  }
  const content = fs.readFileSync(filePath, "utf8");
  
  // Find all image tags and source links
  const matches = content.match(/https?:\/\/[^\s"'><]+?\.(?:jpg|jpeg|png|webp)/gi) || [];
  const uniqueUrls = [...new Set(matches)];
  
  console.log("Found matches:");
  uniqueUrls.forEach(url => {
    if (url.includes("cdn.shopify.com") && (url.includes("cnp") || url.includes("propolis") || url.includes("essence") || url.includes("treatment"))) {
      console.log("-", url);
    }
  });
}

main().catch(console.error);
