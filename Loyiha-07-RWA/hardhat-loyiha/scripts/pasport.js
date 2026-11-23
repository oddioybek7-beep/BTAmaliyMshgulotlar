// 7-loyiha · IPFS ob'ekt pasportini yaratish va hujjatlarni tekshirish
//   node scripts/pasport.js                 → pasport/chiqish/ : hujjat CID lari, Merkle ildizi, pasport.json va uning CID'i
//   node scripts/pasport.js tekshir <fayl>  → fayl pasportdagi hujjatlardan biri ekanini (o'zgartirilmaganini) tekshiradi
//
// CID: v1, raw kodek, sha2-256 — bitta blokka sig'adigan (≤ 256 KiB) fayl uchun
//   `ipfs add --cid-version=1 --raw-leaves <fayl>` aynan shu CID ni beradi (A16 dagi cid.py bilan bir xil algoritm).
// Merkle ildizi: barglar = hujjatlarning sha256 xeshi; juftlar saralanib keccak256 (OpenZeppelin MerkleProof uslubi).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { keccak256, concat } = require("ethers");

const ILDIZ = path.join(__dirname, "..", "pasport");
const CHIQISH = path.join(ILDIZ, "chiqish");

function base32(bayt) { // RFC 4648, kichik harf, "=" siz
  const A = "abcdefghijklmnopqrstuvwxyz234567";
  let bit = 0, qiymat = 0, s = "";
  for (const b of bayt) {
    qiymat = (qiymat << 8) | b; bit += 8;
    while (bit >= 5) { s += A[(qiymat >>> (bit - 5)) & 31]; bit -= 5; }
  }
  if (bit > 0) s += A[(qiymat << (5 - bit)) & 31];
  return s;
}

const sha256 = (b) => crypto.createHash("sha256").update(b).digest();
function cidV1(mazmun) {
  if (mazmun.length > 256 * 1024) throw new Error("Fayl 256 KiB dan katta: raw CID boshqacha bo'ladi (chunking)");
  const cid = Buffer.concat([Buffer.from([0x01, 0x55, 0x12, 0x20]), sha256(mazmun)]); // CIDv1 · raw · sha2-256 · 32 bayt
  return "b" + base32(cid);
}

function merkleIldiz(barglar) {
  let qatlam = barglar.map((b) => "0x" + b.toString("hex"));
  while (qatlam.length > 1) {
    const keyingi = [];
    for (let i = 0; i < qatlam.length; i += 2) {
      if (i + 1 === qatlam.length) { keyingi.push(qatlam[i]); continue; } // toq barg yuqoriga ko'tariladi
      const [a, b] = [qatlam[i], qatlam[i + 1]].sort();
      keyingi.push(keccak256(concat([a, b])));
    }
    qatlam = keyingi;
  }
  return qatlam[0];
}

function yaratish() {
  const obyekt = JSON.parse(fs.readFileSync(path.join(ILDIZ, "obyekt.json"), "utf8"));
  const papka = path.join(ILDIZ, "hujjatlar");
  const fayllar = fs.readdirSync(papka).filter((f) => !f.startsWith(".")).sort();
  const hujjatlar = fayllar.map((f) => {
    const m = fs.readFileSync(path.join(papka, f));
    return { nom: f, cid: cidV1(m), sha256: "0x" + sha256(m).toString("hex"), hajm: m.length };
  });
  const ildiz = merkleIldiz(hujjatlar.map((h) => Buffer.from(h.sha256.slice(2), "hex")));

  // ERC-1155 metadata JSON sxemasi (name, description, image, properties) + ob'ekt pasporti
  const pasport = {
    name: obyekt.nom,
    description: `Ko'chmas mulk ob'ektining ulushli tokeni. 1 token = ob'ektning 1/${obyekt.jamiUlush} ulushi. ` +
      "Faqat KYC ro'yxatidagi manzillar egalik qila oladi. Ijara daromadi ulushga mutanosib taqsimlanadi.",
    decimals: 0,
    properties: {
      kadastrRaqami: obyekt.kadastrRaqami,
      manzil: obyekt.manzil,
      turi: obyekt.turi,
      maydon_m2: obyekt.maydon_m2,
      qurilganYil: obyekt.qurilganYil,
      baho: { summa_som: obyekt.baho_som, baholovchi: obyekt.baholovchi, sana: obyekt.bahoSanasi },
      tokenlashtirish: {
        standart: "ERC-1155", jamiUlush: obyekt.jamiUlush, ulushNarxi_som: obyekt.ulushNarxi_som,
        oylikIjara_som: obyekt.oylikIjara_som, emitent: obyekt.emitent, huquqiyShakl: obyekt.huquqiyShakl,
      },
      hujjatlar: hujjatlar.map((h) => ({ nom: h.nom, uri: `ipfs://${h.cid}`, sha256: h.sha256 })),
      hujjatlarMerkleIldizi: ildiz,
      ogohlantirish: "O'quv prototipi. Hujjatlar NAMUNA, haqiqiy ob'ektga tegishli emas.",
    },
  };
  const pasportBayt = Buffer.from(JSON.stringify(pasport, null, 2) + "\n", "utf8");
  const pasportCID = cidV1(pasportBayt);

  fs.mkdirSync(CHIQISH, { recursive: true });
  fs.writeFileSync(path.join(CHIQISH, "pasport.json"), pasportBayt);
  const natija = { pasportCID, hujjatlarMerkleIldizi: ildiz, kadastrRaqami: obyekt.kadastrRaqami,
    jamiUlush: obyekt.jamiUlush, baho_som: obyekt.baho_som, ulushNarxi_som: obyekt.ulushNarxi_som, hujjatlar };
  fs.writeFileSync(path.join(CHIQISH, "natija.json"), JSON.stringify(natija, null, 2) + "\n");

  console.log("Hujjatlar:");
  for (const h of hujjatlar) console.log(`  ${h.nom.padEnd(26)} ${h.cid}`);
  console.log(`Merkle ildizi:  ${ildiz}`);
  console.log(`Pasport CID:    ${pasportCID}   → uri(id) = ipfs://${pasportCID}`);
  console.log(`Yozildi: pasport/chiqish/pasport.json, pasport/chiqish/natija.json`);
  console.log("IPFS ga yuklash: ipfs add --cid-version=1 --raw-leaves pasport/chiqish/pasport.json (yoki Pinata/web3.storage)");
  return natija;
}

function tekshir(fayl) {
  const natija = JSON.parse(fs.readFileSync(path.join(CHIQISH, "natija.json"), "utf8"));
  const cid = cidV1(fs.readFileSync(fayl));
  const topildi = natija.hujjatlar.find((h) => h.cid === cid);
  if (topildi) console.log(`✓ ${path.basename(fayl)} — pasportdagi "${topildi.nom}" bilan bir xil (CID ${cid})`);
  else console.log(`✗ ${path.basename(fayl)} — pasportda yo'q yoki o'zgartirilgan (CID ${cid})`);
  return !!topildi;
}

if (require.main === module) {
  if (process.argv[2] === "tekshir") process.exitCode = tekshir(process.argv[3]) ? 0 : 1;
  else yaratish();
}
module.exports = { cidV1, merkleIldiz, yaratish };
