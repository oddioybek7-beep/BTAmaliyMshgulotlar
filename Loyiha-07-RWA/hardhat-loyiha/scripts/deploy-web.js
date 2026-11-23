// 7-loyiha · Veb-interfeys uchun mahalliy tugunga joylash va boshlang'ich holatni tayyorlash
// Ishga tushirish (alohida terminalda `npm run tugun` ishlab turgan bo'lsin):
//   npx hardhat run scripts/deploy-web.js --network localhost    → web/config.js
const fs = require("fs");
const path = require("path");
const { ethers, artifacts, network } = require("hardhat");
const { yaratish } = require("./pasport");

const SOM = (n) => BigInt(Math.round(n * 100));

async function main() {
  const p = yaratish();
  const imzolar = await ethers.getSigners();
  const [admin, emitent, huquqshunos, regulyator, ali, vali, gani, begona] = imzolar;

  const kyc = await ethers.deployContract("KYCReestr", [admin]);
  const som = await ethers.deployContract("TestSom");
  const mulk = await ethers.deployContract("MulkUlushi", [admin, kyc, som]);
  await Promise.all([kyc.waitForDeployment(), som.waitForDeployment(), mulk.waitForDeployment()]);

  await (await mulk.grantRole(await mulk.EMITENT(), emitent)).wait();
  await (await mulk.grantRole(await mulk.HUQUQSHUNOS(), huquqshunos)).wait();
  await (await mulk.grantRole(await mulk.REGULATOR(), regulyator)).wait();

  // KYC: emitent, ali, vali, gani — o'tgan; begona — o'tmagan (interfeysda sinash uchun)
  const muddat = (await ethers.provider.getBlock("latest")).timestamp + 365 * 24 * 3600;
  for (const [s, n] of [[emitent, "emitent"], [ali, "ali"], [vali, "vali"], [gani, "gani"]])
    await (await kyc.qoshish(s, muddat, 860, ethers.id("kyc:" + n))).wait();

  // Har bir hisobga sinov so'mi (tUZS) va kontraktga ruxsat (approve)
  for (const s of [emitent, ali, vali, gani, begona]) {
    await (await som.mint(s, SOM(1_000_000_000))).wait();
    await (await som.connect(s).approve(mulk, ethers.MaxUint256)).wait();
  }

  // Ob'ekt taklif qilinadi, huquqiy tekshiriladi, tokenlashtiriladi va sotuvga qo'yiladi
  await (await mulk.connect(emitent).obyektTaklif(p.kadastrRaqami, p.pasportCID, p.hujjatlarMerkleIldizi, p.jamiUlush, SOM(p.baho_som))).wait();
  await (await mulk.connect(huquqshunos).huquqiyTekshiruv(1, true, "Barcha hujjatlar (kadastr, baholash, ijara) tekshirildi va tasdiqlandi")).wait();
  await (await mulk.connect(emitent).tokenlashtirish(1)).wait();
  await (await mulk.connect(emitent).sotuvgaQoyish(1, SOM(p.ulushNarxi_som), p.jamiUlush)).wait();

  const abi = async (n) => (await artifacts.readArtifact(n)).abi;
  const config = {
    RPC: network.config.url || "http://127.0.0.1:8545",
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    manzillar: { kyc: await kyc.getAddress(), som: await som.getAddress(), mulk: await mulk.getAddress() },
    hisoblar: [
      ["Admin (platforma)", admin], ["Emitent (SPV)", emitent], ["Huquqshunos", huquqshunos], ["Regulyator", regulyator],
      ["Ali (investor)", ali], ["Vali (investor)", vali], ["Gani (investor)", gani], ["Begona (KYC siz)", begona],
    ].map(([nom, s]) => ({ nom, manzil: s.address })),
    obyekt: p,
    abi: { kyc: await abi("KYCReestr"), som: await abi("TestSom"), mulk: await abi("MulkUlushi") },
  };
  const webPapka = path.join(__dirname, "..", "web");
  fs.writeFileSync(path.join(webPapka, "config.js"),
    "// Avtomatik yaratilgan: scripts/deploy-web.js — qo'lda o'zgartirmang\nwindow.RWA_CONFIG = " + JSON.stringify(config, null, 1) + ";\n");
  fs.copyFileSync(path.join(__dirname, "..", "pasport", "chiqish", "pasport.json"), path.join(webPapka, "pasport.json"));
  console.log(`\nMulkUlushi: ${config.manzillar.mulk}\nKYCReestr:  ${config.manzillar.kyc}\nTestSom:    ${config.manzillar.som}`);
  console.log("Yozildi: web/config.js, web/pasport.json → endi `npm run web` va http://localhost:8080");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
