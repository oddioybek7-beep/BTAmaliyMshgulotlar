// 7-loyiha · Barcha tizimni (Hardhat tugun + deploy + veb-server + brauzer) bir martada ishga tushirish
const { spawn, execSync } = require("child_process");
const http = require("http");
const path = require("path");

const root = path.join(__dirname, "..");

console.log("1. Hardhat mahalliy blokcheyn tuguni ishga tushirilmoqda...");
const node = spawn("npx.cmd", ["hardhat", "node"], {
  cwd: root,
  stdio: ["ignore", "pipe", "pipe"],
  shell: true
});

node.stdout.on("data", (d) => {
  // Faqat muhim xabarlarni ko'rsatamiz
  const matn = d.toString();
  if (matn.includes("Started HTTP and WebSocket JSON-RPC server")) {
    console.log(matn.trim());
  }
});
node.stderr.on("data", (d) => process.stderr.write(d.toString()));

function waitForNode(retries = 40) {
  if (retries <= 0) {
    console.error("Xatolik: Hardhat tuguniga ulanib bo'lmadi.");
    process.exit(1);
  }
  const req = http.request("http://127.0.0.1:8545", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    timeout: 1000
  }, (res) => {
    console.log("Hardhat tuguni tayyor (http://127.0.0.1:8545)!");
    deployAndStart();
  });
  req.on("error", () => {
    setTimeout(() => waitForNode(retries - 1), 500);
  });
  req.write(JSON.stringify({ jsonrpc: "2.0", method: "net_version", params: [], id: 1 }));
  req.end();
}

function deployAndStart() {
  console.log("2. Kontraktlar joylanmoqda va web/config.js tayyorlanmoqda...");
  try {
    execSync("npx hardhat run scripts/deploy-web.js --network localhost", { cwd: root, stdio: "inherit" });
  } catch (e) {
    console.error("Deploy xatosi:", e);
  }

  console.log("3. Veb-server ishga tushirilmoqda...");
  const server = require("./server.js");
  const PORT = Number(process.env.PORT) || 8080;
  server.listen(PORT, "0.0.0.0", () => console.log(`Veb-interfeys: http://localhost:${PORT}`));

  console.log("4. Brauzer ochilmoqda: http://localhost:8080");
  try {
    const openCmd = process.platform === "win32" ? "start http://localhost:8080" : "xdg-open http://localhost:8080";
    spawn(openCmd, { shell: true, detached: true });
  } catch (e) {
    console.log("Brauzerni ochishda ogohlantirish: ", e.message);
  }
}

waitForNode();
