// 7-loyiha · To'liq ssenariy: pasport → deploy → huquqiy tekshiruv → tokenlashtirish → KYC → sotuv → ijara → daromad
// Ishga tushirish: npx hardhat run scripts/demo.js     (mahalliy Hardhat tarmog'ida; natija: demo_natija.json)
const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");
const { yaratish } = require("./pasport");

const SOM = (n) => BigInt(Math.round(n * 100));
const kor = (t) => (Number(t) / 100).toLocaleString("ru-RU").replace(/,/g, " ") + " so'm";
const gaz = {};
async function yoz(nom, txVaada) {
  const r = await (await txVaada).wait();
  gaz[nom] = Number(r.gasUsed);
  return r;
}

async function main() {
  console.log("── 1. IPFS pasport ──");
  const p = yaratish();

  const [admin, emitent, huquqshunos, regulyator, ali, vali, gani, begona] = await ethers.getSigners();
  console.log("\n── 2. Deploy ──");
  const kyc = await ethers.deployContract("KYCReestr", [admin]);
  const som = await ethers.deployContract("TestSom");
  const mulk = await ethers.deployContract("MulkUlushi", [admin, kyc, som]);
  gaz["deploy: KYCReestr"] = Number((await kyc.deploymentTransaction().wait()).gasUsed);
  gaz["deploy: MulkUlushi"] = Number((await mulk.deploymentTransaction().wait()).gasUsed);
  console.log(`KYCReestr: ${await kyc.getAddress()}\nMulkUlushi: ${await mulk.getAddress()}`);
  await mulk.grantRole(await mulk.EMITENT(), emitent);
  await mulk.grantRole(await mulk.HUQUQSHUNOS(), huquqshunos);
  await mulk.grantRole(await mulk.REGULATOR(), regulyator);

  console.log("\n── 3. KYC ro'yxati (emitent ham KYC dan o'tishi shart — aks holda mint rad etiladi) ──");
  const bir_yil = (await ethers.provider.getBlock("latest")).timestamp + 365 * 24 * 3600;
  await yoz("kyc.qoshish", kyc.qoshish(emitent, bir_yil, 860, ethers.id("kyc:emitent")));
  for (const [s, n] of [[ali, "ali"], [vali, "vali"], [gani, "gani"]]) await kyc.qoshish(s, bir_yil, 860, ethers.id("kyc:" + n));
  for (const s of [ali, vali, gani, begona, emitent]) {
    await som.mint(s, SOM(1_000_000_000));
    await som.connect(s).approve(mulk, ethers.MaxUint256);
  }
  console.log("ali, vali, gani — KYC dan o'tdi; begona — o'tmagan");

  console.log("\n── 4. Ob'ekt: taklif → huquqiy tekshiruv → tokenlashtirish ──");
  await yoz("obyektTaklif", mulk.connect(emitent).obyektTaklif(p.kadastrRaqami, p.pasportCID, p.hujjatlarMerkleIldizi, p.jamiUlush, SOM(p.baho_som)));
  await yoz("huquqiyTekshiruv", mulk.connect(huquqshunos).huquqiyTekshiruv(1, true, "Kadastr ko'chirmasi, baholash, ijara shartnomasi tekshirildi; taqiq yo'q"));
  await yoz("tokenlashtirish (mint)", mulk.connect(emitent).tokenlashtirish(1));
  console.log(`uri(1) = ${await mulk.uri(1)}`);
  console.log(`Emitent balansi: ${await mulk.balanceOf(emitent, 1)} ulush`);

  console.log("\n── 5. Birlamchi sotuv (1 ulush = " + kor(SOM(p.ulushNarxi_som)) + ") ──");
  await yoz("sotuvgaQoyish", mulk.connect(emitent).sotuvgaQoyish(1, SOM(p.ulushNarxi_som), p.jamiUlush));
  await yoz("sotibOlish", mulk.connect(ali).sotibOlish(1, 1000));
  await mulk.connect(vali).sotibOlish(1, 2500);
  await mulk.connect(gani).sotibOlish(1, 1);
  try { await mulk.connect(begona).sotibOlish(1, 1); } catch (e) { console.log("begona: rad etildi →", e.shortMessage || e.message.split("\n")[0]); }

  console.log("\n── 6. Ijara daromadi: 3 oy × " + kor(SOM(10_000_000)) + " ──");
  await yoz("ijaraKiritish", mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-11"));
  await yoz("safeTransferFrom (KYC tekshiruv bilan)", mulk.connect(vali).safeTransferFrom(vali, gani, 1, 500, "0x"));
  await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-12");
  await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2027-01");
  await yoz("daromadniOlish", mulk.connect(ali).daromadniOlish(1));

  const jadval = [];
  for (const [s, n] of [[emitent, "emitent (SPV)"], [ali, "ali"], [vali, "vali"], [gani, "gani"]]) {
    jadval.push({ egasi: n, ulush: Number(await mulk.balanceOf(s, 1)),
      olingan: kor(await mulk.olingan(1, s)), olinishiMumkin: kor(await mulk.olinishiMumkin(1, s)) });
  }
  console.table(jadval);
  console.log("vali 1-oydan keyin 500 ulushni ganiga sotdi: 1-oy daromadi valida qoldi, keyingilari ganiga o'tdi.");

  console.log("\n── Gaz sarfi ──");
  console.table(Object.entries(gaz).map(([amal, g]) => ({ amal, gaz: g })));

  const chiqish = { pasport: p, manzillar: { kyc: await kyc.getAddress(), mulk: await mulk.getAddress(), som: await som.getAddress() },
    jadval, gaz, jamiDaromad: kor(await mulk.jamiDaromad(1)) };
  fs.writeFileSync(path.join(__dirname, "..", "demo_natija.json"), JSON.stringify(chiqish, null, 2) + "\n");
  console.log("Yozildi: demo_natija.json");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
