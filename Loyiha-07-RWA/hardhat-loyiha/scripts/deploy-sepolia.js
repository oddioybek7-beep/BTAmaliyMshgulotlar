// 7-loyiha · Sepolia testnetiga kontraktlarni deploy qilish va sozlash
const fs = require("fs");
const path = require("path");
const { ethers, artifacts, network } = require("hardhat");
const { yaratish } = require("./pasport");

const SOM = (n) => BigInt(Math.round(n * 100));

async function main() {
  const privateKey = process.env.OQUV_KALIT || process.argv[2];
  let deployer;
  if (privateKey) {
    deployer = new ethers.Wallet(privateKey, ethers.provider);
  } else {
    const signers = await ethers.getSigners();
    deployer = signers[0];
  }

  if (!deployer) {
    console.error("Xatolik: Private key topilmadi.");
    console.error("Ishga tushirish uchun:");
    console.error("  $env:OQUV_KALIT=\"0x...sizning_private_keyingiz\"");
    console.error("  npx hardhat run scripts/deploy-sepolia.js --network sepolia");
    process.exit(1);
  }

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer hamyoni: ${deployer.address}`);
  console.log(`Sepolia ETH balansi: ${ethers.formatEther(balance)} ETH`);

  if (balance === 0n) {
    console.error("\nXatolik: Ushbu hamyonda Sepolia ETH balansi 0!");
    console.error("Smart kontraktlarni joylash uchun bepul Sepolia ETH oling:");
    console.error("  1. https://cloud.google.com/application/web3/faucet/ethereum/sepolia");
    console.error("  2. https://sepolia-faucet.pk910.de");
    console.error("  3. https://faucets.chain.link/sepolia");
    process.exit(1);
  }

  console.log("\n1. Kontraktlar Sepolia tarmog'iga deploy qilinmoqda...");
  const p = yaratish();

  const kycFactory = await ethers.getContractFactory("KYCReestr", deployer);
  const kyc = await kycFactory.deploy(deployer.address);
  await kyc.waitForDeployment();
  const kycAddr = await kyc.getAddress();
  console.log(`KYCReestr: ${kycAddr}`);
  console.log(`  Etherscan: https://sepolia.etherscan.io/address/${kycAddr}`);

  const somFactory = await ethers.getContractFactory("TestSom", deployer);
  const som = await somFactory.deploy();
  await som.waitForDeployment();
  const somAddr = await som.getAddress();
  console.log(`TestSom: ${somAddr}`);
  console.log(`  Etherscan: https://sepolia.etherscan.io/address/${somAddr}`);

  const mulkFactory = await ethers.getContractFactory("MulkUlushi", deployer);
  const mulk = await mulkFactory.deploy(deployer.address, kycAddr, somAddr);
  await mulk.waitForDeployment();
  const mulkAddr = await mulk.getAddress();
  console.log(`MulkUlushi: ${mulkAddr}`);
  console.log(`  Etherscan: https://sepolia.etherscan.io/address/${mulkAddr}`);

  console.log("\n2. Rollar va dastlabki huquqlar berilmoqda...");
  await (await mulk.grantRole(await mulk.EMITENT(), deployer.address)).wait();
  await (await mulk.grantRole(await mulk.HUQUQSHUNOS(), deployer.address)).wait();
  await (await mulk.grantRole(await mulk.REGULATOR(), deployer.address)).wait();

  const muddat = (await ethers.provider.getBlock("latest")).timestamp + 365 * 24 * 3600;
  await (await kyc.qoshish(deployer.address, muddat, 860, ethers.id("kyc:deployer"))).wait();
  console.log("✓ Deployer KYC ro'yxatiga qo'shildi");

  await (await som.mint(deployer.address, SOM(10_000_000_000))).wait();
  await (await som.approve(mulkAddr, ethers.MaxUint256)).wait();
  console.log("✓ TestSom (tUZS) to'ldirildi va approve berildi");

  console.log("\n3. Ob'ekt tokenlashtirilmoqda va sotuvga qo'yilmoqda...");
  const tx1 = await mulk.obyektTaklif(p.kadastrRaqami, p.pasportCID, p.hujjatlarMerkleIldizi, p.jamiUlush, SOM(p.baho_som));
  await tx1.wait();
  console.log(`✓ Ob'ekt taklif etildi: https://sepolia.etherscan.io/tx/${tx1.hash}`);

  const tx2 = await mulk.huquqiyTekshiruv(1, true, "Hujjatlar Sepolia testnetida huquqshunos tomonidan tasdiqlandi");
  await tx2.wait();
  console.log(`✓ Huquqiy tekshiruv tasdiqlandi: https://sepolia.etherscan.io/tx/${tx2.hash}`);

  const tx3 = await mulk.tokenlashtirish(1);
  await tx3.wait();
  console.log(`✓ 10 000 ta ulush tokenlashtirildi (ERC-1155 mint): https://sepolia.etherscan.io/tx/${tx3.hash}`);

  const tx4 = await mulk.sotuvgaQoyish(1, SOM(p.ulushNarxi_som), p.jamiUlush);
  await tx4.wait();
  console.log(`✓ Sotuv ochildi: https://sepolia.etherscan.io/tx/${tx4.hash}`);

  const abi = async (n) => (await artifacts.readArtifact(n)).abi;
  const config = {
    tarmoq: "sepolia",
    RPC: "/rpc-sepolia",
    chainId: 11155111,
    isSepolia: true,
    etherscanBase: "https://sepolia.etherscan.io",
    manzillar: { kyc: kycAddr, som: somAddr, mulk: mulkAddr },
    deployer: deployer.address,
    hisoblar: [
      { nom: "Sepolia Hamyon (Barcha rollar)", manzil: deployer.address }
    ],
    obyekt: p,
    abi: { kyc: await abi("KYCReestr"), som: await abi("TestSom"), mulk: await abi("MulkUlushi") },
  };

  const webPapka = path.join(__dirname, "..", "web");
  fs.writeFileSync(path.join(webPapka, "config.sepolia.js"),
    "// Sepolia testnet konfiguratsiyasi\nwindow.SEPOLIA_CONFIG = " + JSON.stringify(config, null, 1) + ";\n");
  fs.copyFileSync(path.join(__dirname, "..", "pasport", "chiqish", "pasport.json"), path.join(webPapka, "pasport.json"));

  console.log("\n=======================================================");
  console.log("SEPOLIA TESTNETIGA MUVAFFAQIYATLI JOYLANDI!");
  console.log(`MulkUlushi (ERC-1155): https://sepolia.etherscan.io/address/${mulkAddr}`);
  console.log(`KYCReestr:             https://sepolia.etherscan.io/address/${kycAddr}`);
  console.log(`TestSom:               https://sepolia.etherscan.io/address/${somAddr}`);
  console.log("=======================================================");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
