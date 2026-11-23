// 7-loyiha · web/ papkasi uchun oddiy statik server, Hardhat/Sepolia JSON-RPC proksi va Sepolia deploy API
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const PAPKA = path.join(__dirname, "..", "web");
const PORT = Number(process.env.PORT) || 8080;
const TUR = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8"
};

const server = http.createServer((req, res) => {
  // CORS sarlavhalari
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const parsedUrl = new URL(req.url, "http://x");

  // 1. Mahalliy Hardhat RPC proksi
  if (parsedUrl.pathname === "/rpc") {
    const proxyReq = http.request("http://127.0.0.1:8545", {
      method: req.method,
      headers: { ...req.headers, host: "127.0.0.1:8545" }
    }, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    });
    proxyReq.on("error", (err) => {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { message: "Tugunga ulanib bo'lmadi: " + err.message } }));
    });
    req.pipe(proxyReq);
    return;
  }

  // 2. Sepolia ommaviy RPC proksi
  if (parsedUrl.pathname === "/rpc-sepolia") {
    const targetUrl = new URL("https://ethereum-sepolia-rpc.publicnode.com");
    const proxyReq = https.request(targetUrl, {
      method: req.method,
      headers: { ...req.headers, host: targetUrl.host }
    }, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    });
    proxyReq.on("error", (err) => {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { message: "Sepolia RPC ga ulanib bo'lmadi: " + err.message } }));
    });
    req.pipe(proxyReq);
    return;
  }

  // 3. Sepolia ga deploy qilish API
  if (parsedUrl.pathname === "/api/deploy-sepolia" && req.method === "POST") {
    let tana = "";
    req.on("data", (chunk) => (tana += chunk));
    req.on("end", () => {
      try {
        const { privateKey } = JSON.parse(tana || "{}");
        if (!privateKey) {
          res.writeHead(400, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ success: false, error: "Private key kiritilmadi" }));
        }
        console.log("Sepolia ga deploy boshlandi...");
        const env = { ...process.env, OQUV_KALIT: privateKey };
        const cmd = "npx hardhat run scripts/deploy-sepolia.js --network sepolia";
        exec(cmd, { cwd: path.join(__dirname, ".."), env }, (xato, stdout, stderr) => {
          if (xato) {
            console.error("Sepolia deploy xatosi:", stderr || stdout);
            res.writeHead(500, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ success: false, error: stderr || stdout || xato.message }));
          }
          console.log("Sepolia ga muvaffaqiyatli deploy qilindi!");
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true, log: stdout }));
        });
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // 4. Statik fayllar
  const nisbiy = decodeURIComponent(parsedUrl.pathname);
  const fayl = path.normalize(path.join(PAPKA, nisbiy === "/" ? "index.html" : nisbiy));
  if (!fayl.startsWith(PAPKA)) { res.writeHead(403); return res.end("Taqiqlangan"); }
  fs.readFile(fayl, (xato, mazmun) => {
    if (xato) { res.writeHead(404); return res.end("Topilmadi"); }
    res.writeHead(200, { "Content-Type": TUR[path.extname(fayl)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(mazmun);
  });
});

if (require.main === module) {
  server.listen(PORT, "0.0.0.0", () => console.log(`Veb-interfeys: http://localhost:${PORT}`));
}

module.exports = server;
