// 7-loyiha · MulkUlushi (ERC-1155 RWA) va KYCReestr testlari
// Ishga tushirish: npx hardhat test
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { expect } = require("chai");
const { ethers } = require("hardhat");

const SOM = (n) => BigInt(Math.round(n * 100));      // tUZS: 2 xona (tiyin)
const YIL = 365 * 24 * 60 * 60;
const CID = "bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy"; // namuna pasport CID
const ILDIZ = ethers.keccak256(ethers.toUtf8Bytes("hujjatlar-merkle-ildizi"));
const ULUSH = 10_000n;                                 // ob'ekt 10 000 ulushga bo'linadi
const BAHO = SOM(1_200_000_000);                       // 1,2 mlrd so'm
const NARX = SOM(120_000);                             // 1 ulush = 120 000 so'm

describe("7-loyiha · Ko'chmas mulkni ulushli tokenlashtirish", function () {
  async function asos() {
    const [admin, emitent, huquqshunos, regulyator, ali, vali, gani, begona] = await ethers.getSigners();
    const kyc = await ethers.deployContract("KYCReestr", [admin]);
    const som = await ethers.deployContract("TestSom");
    const mulk = await ethers.deployContract("MulkUlushi", [admin, kyc, som]);
    await mulk.grantRole(await mulk.EMITENT(), emitent);
    await mulk.grantRole(await mulk.HUQUQSHUNOS(), huquqshunos);
    await mulk.grantRole(await mulk.REGULATOR(), regulyator);

    const muddat = (await time.latest()) + YIL;
    for (const s of [emitent, ali, vali, gani])
      await kyc.qoshish(s, muddat, 860, ethers.keccak256(ethers.toUtf8Bytes("kyc:" + s.address)));
    for (const s of [emitent, ali, vali, gani, begona]) {
      await som.mint(s, SOM(10_000_000_000)); // 10 mlrd so'm sinov balansi
      await som.connect(s).approve(mulk, ethers.MaxUint256);
    }
    return { admin, emitent, huquqshunos, regulyator, ali, vali, gani, begona, kyc, som, mulk, muddat };
  }

  // Taklif → tekshiruv → tokenlashtirish → sotuvga qo'yish
  async function tokenlashgan() {
    const f = await asos();
    const { mulk, emitent, huquqshunos } = f;
    await mulk.connect(emitent).obyektTaklif("10:05:02:01:0123", CID, ILDIZ, ULUSH, BAHO);
    await mulk.connect(huquqshunos).huquqiyTekshiruv(1, true, "Kadastr ko'chirmasi va taqiq yo'qligi tekshirildi");
    await mulk.connect(emitent).tokenlashtirish(1);
    await mulk.connect(emitent).sotuvgaQoyish(1, NARX, ULUSH);
    return f;
  }

  describe("1. Ob'ekt hayotiy sikli va huquqiy tekshiruv", function () {
    it("taklif hodisa chiqaradi va ma'lumot saqlanadi", async function () {
      const { mulk, emitent } = await loadFixture(asos);
      await expect(mulk.connect(emitent).obyektTaklif("10:05:02:01:0123", CID, ILDIZ, ULUSH, BAHO))
        .to.emit(mulk, "ObyektTaklifEtildi").withArgs(1, "10:05:02:01:0123", CID, ULUSH, BAHO);
      const o = await mulk.obyekt(1);
      expect(o.holat).to.equal(1); // Taklif
      expect(o.emitent).to.equal(emitent.address);
    });

    it("EMITENT rolisiz taklif qilib bo'lmaydi", async function () {
      const { mulk, ali } = await loadFixture(asos);
      await expect(mulk.connect(ali).obyektTaklif("x", CID, ILDIZ, ULUSH, BAHO))
        .to.be.revertedWithCustomError(mulk, "AccessControlUnauthorizedAccount");
    });

    it("emitent o'z ob'ektini o'zi tasdiqlay olmaydi (vakolatlar ajratilgan)", async function () {
      const { mulk, emitent } = await loadFixture(asos);
      await mulk.connect(emitent).obyektTaklif("x", CID, ILDIZ, ULUSH, BAHO);
      await expect(mulk.connect(emitent).huquqiyTekshiruv(1, true, ""))
        .to.be.revertedWithCustomError(mulk, "AccessControlUnauthorizedAccount");
    });

    it("tekshiruvdan o'tmagan ob'ektni tokenlashtirib bo'lmaydi", async function () {
      const { mulk, emitent } = await loadFixture(asos);
      await mulk.connect(emitent).obyektTaklif("x", CID, ILDIZ, ULUSH, BAHO);
      await expect(mulk.connect(emitent).tokenlashtirish(1)).to.be.revertedWithCustomError(mulk, "NotogriHolat");
    });

    it("rad etilgan ob'ektni tokenlashtirib bo'lmaydi", async function () {
      const { mulk, emitent, huquqshunos } = await loadFixture(asos);
      await mulk.connect(emitent).obyektTaklif("x", CID, ILDIZ, ULUSH, BAHO);
      await expect(mulk.connect(huquqshunos).huquqiyTekshiruv(1, false, "Ob'ektga taqiq qo'yilgan"))
        .to.emit(mulk, "HuquqiyTekshiruv").withArgs(1, huquqshunos.address, false, "Ob'ektga taqiq qo'yilgan");
      await expect(mulk.connect(emitent).tokenlashtirish(1)).to.be.revertedWithCustomError(mulk, "NotogriHolat");
    });

    it("tokenlashtirish barcha ulushni emitentga BIR MARTA chiqaradi", async function () {
      const { mulk, emitent } = await loadFixture(tokenlashgan);
      expect(await mulk.balanceOf(emitent, 1)).to.equal(ULUSH);
      expect(await mulk["totalSupply(uint256)"](1)).to.equal(ULUSH);
      await expect(mulk.connect(emitent).tokenlashtirish(1)).to.be.revertedWithCustomError(mulk, "NotogriHolat");
    });

    it("bo'sh CID yoki nol ulush bilan taklif rad etiladi", async function () {
      const { mulk, emitent } = await loadFixture(asos);
      await expect(mulk.connect(emitent).obyektTaklif("x", "", ILDIZ, ULUSH, BAHO)).to.be.revertedWithCustomError(mulk, "NolQiymat");
      await expect(mulk.connect(emitent).obyektTaklif("x", CID, ILDIZ, 0, BAHO)).to.be.revertedWithCustomError(mulk, "NolQiymat");
    });
  });

  describe("2. ERC-1155 va IPFS pasport", function () {
    it("uri(id) = ipfs://<pasport CID>, ERC-1155 interfeysi qo'llanadi", async function () {
      const { mulk } = await loadFixture(tokenlashgan);
      expect(await mulk.uri(1)).to.equal("ipfs://" + CID);
      expect(await mulk.supportsInterface("0xd9b67a26")).to.equal(true); // IERC1155
      expect(await mulk.supportsInterface("0x0e89341c")).to.equal(true); // IERC1155MetadataURI
    });

    it("pasportni faqat huquqshunos yangilaydi, eski CID hodisada qoladi", async function () {
      const { mulk, huquqshunos, emitent } = await loadFixture(tokenlashgan);
      const yangi = "bafkreibm6jg3ux5qumhcn2b3flc3tyu6dmlb4xa7u5bf44yegnrjhc4yeq";
      const ildiz2 = ethers.keccak256(ethers.toUtf8Bytes("ildiz-2"));
      await expect(mulk.connect(emitent).pasportYangilash(1, yangi, ildiz2)).to.be.reverted;
      await expect(mulk.connect(huquqshunos).pasportYangilash(1, yangi, ildiz2))
        .to.emit(mulk, "PasportYangilandi").withArgs(1, CID, yangi, ildiz2);
      expect(await mulk.uri(1)).to.equal("ipfs://" + yangi);
    });

    it("bir nechta ob'ekt — bitta kontraktda turli tokenId", async function () {
      const { mulk, emitent, huquqshunos } = await loadFixture(tokenlashgan);
      await mulk.connect(emitent).obyektTaklif("10:09:01:02:0456", CID, ILDIZ, 500n, SOM(300_000_000));
      await mulk.connect(huquqshunos).huquqiyTekshiruv(2, true, "ok");
      await mulk.connect(emitent).tokenlashtirish(2);
      expect(await mulk.balanceOfBatch([emitent, emitent], [1, 2])).to.deep.equal([ULUSH, 500n]);
    });
  });

  describe("3. KYC / whitelist transfer cheklovi", function () {
    it("KYC dan o'tgan investor ulush sotib oladi, to'lov emitentga o'tadi", async function () {
      const { mulk, som, emitent, ali } = await loadFixture(tokenlashgan);
      const tx = mulk.connect(ali).sotibOlish(1, 10);
      await expect(tx).to.emit(mulk, "UlushSotildi").withArgs(1, ali.address, 10, NARX * 10n);
      await expect(tx).to.changeTokenBalances(som, [ali, emitent], [-NARX * 10n, NARX * 10n]);
      expect(await mulk.balanceOf(ali, 1)).to.equal(10);
      expect((await mulk.sotuv(1)).qoldiq).to.equal(ULUSH - 10n);
    });

    it("KYC dan o'tmagan manzil sotib ola olmaydi", async function () {
      const { mulk, begona } = await loadFixture(tokenlashgan);
      await expect(mulk.connect(begona).sotibOlish(1, 1))
        .to.be.revertedWithCustomError(mulk, "KYCdanOtmagan").withArgs(begona.address);
    });

    it("KYC li investorlar o'rtasida ikkilamchi transfer ishlaydi", async function () {
      const { mulk, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await mulk.connect(ali).safeTransferFrom(ali, vali, 1, 4, "0x");
      expect(await mulk.balanceOf(vali, 1)).to.equal(4);
    });

    it("KYC siz manzilga transfer rad etiladi", async function () {
      const { mulk, ali, begona } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await expect(mulk.connect(ali).safeTransferFrom(ali, begona, 1, 1, "0x"))
        .to.be.revertedWithCustomError(mulk, "KYCdanOtmagan").withArgs(begona.address);
    });

    it("KYC muddati o'tsa — transfer bloklanadi", async function () {
      const { mulk, ali, vali, muddat } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await time.increaseTo(muddat + 1);
      await expect(mulk.connect(ali).safeTransferFrom(ali, vali, 1, 1, "0x"))
        .to.be.revertedWithCustomError(mulk, "KYCdanOtmagan");
    });

    it("ro'yxatdan chiqarilgan investor ulush jo'nata olmaydi", async function () {
      const { mulk, kyc, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await expect(kyc.olibTashlash(ali)).to.emit(kyc, "OlibTashlandi").withArgs(ali.address);
      await expect(mulk.connect(ali).safeTransferFrom(ali, vali, 1, 1, "0x"))
        .to.be.revertedWithCustomError(mulk, "KYCdanOtmagan").withArgs(ali.address);
    });

    it("KYC ro'yxatini faqat KYC_AGENT o'zgartiradi; shaxsiy ma'lumot zanjirda yo'q", async function () {
      const { kyc, ali, begona } = await loadFixture(asos);
      await expect(kyc.connect(ali).qoshish(begona, 2n ** 40n, 860, ethers.ZeroHash))
        .to.be.revertedWithCustomError(kyc, "AccessControlUnauthorizedAccount");
      const m = await kyc.malumot(ali);
      expect(m.davlat).to.equal(860);
      expect(m.kycXesh).to.not.equal(ethers.ZeroHash); // faqat xesh
    });

    it("operator (setApprovalForAll) ham KYC siz manzilga o'tkaza olmaydi", async function () {
      const { mulk, ali, vali, begona } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await mulk.connect(ali).setApprovalForAll(vali, true);
      await expect(mulk.connect(vali).safeTransferFrom(ali, begona, 1, 1, "0x"))
        .to.be.revertedWithCustomError(mulk, "KYCdanOtmagan");
    });
  });

  describe("4. Ijara daromadini taqsimlash", function () {
    it("daromad ulushga mutanosib taqsimlanadi (FK 220-modda)", async function () {
      const { mulk, emitent, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 1000);   // 10%
      await mulk.connect(vali).sotibOlish(1, 2500);  // 25%
      await expect(mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-11"))
        .to.emit(mulk, "IjaraKiritildi").withArgs(1, emitent.address, SOM(10_000_000), "2026-11");
      expect(await mulk.olinishiMumkin(1, ali)).to.equal(SOM(1_000_000));
      expect(await mulk.olinishiMumkin(1, vali)).to.equal(SOM(2_500_000));
      expect(await mulk.olinishiMumkin(1, emitent)).to.equal(SOM(6_500_000)); // sotilmagan 65%
    });

    it("daromadni yechib olish: balans o'zgaradi, ikkinchi marta olib bo'lmaydi", async function () {
      const { mulk, som, emitent, ali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 1000);
      await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-11");
      await expect(mulk.connect(ali).daromadniOlish(1)).to.changeTokenBalances(som, [ali, mulk], [SOM(1_000_000), -SOM(1_000_000)]);
      expect(await mulk.olinishiMumkin(1, ali)).to.equal(0);
      await expect(mulk.connect(ali).daromadniOlish(1)).to.be.revertedWithCustomError(mulk, "DaromadYoq");
    });

    it("ulush sotilganda o'tgan davr daromadi eski egada qoladi, yangisi yangi egaga", async function () {
      const { mulk, emitent, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 1000);
      await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-11"); // ali: 1 000 000
      await mulk.connect(ali).safeTransferFrom(ali, vali, 1, 1000, "0x");      // butun ulush valiga
      await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-12"); // vali: 1 000 000
      expect(await mulk.olinishiMumkin(1, ali)).to.equal(SOM(1_000_000));
      expect(await mulk.olinishiMumkin(1, vali)).to.equal(SOM(1_000_000));
    });

    it("invariant: barcha olinishi mumkin summalar yig'indisi ≤ kontrakt balansi", async function () {
      const { mulk, som, emitent, ali, vali, gani } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 333);
      await mulk.connect(vali).sotibOlish(1, 777);
      await mulk.connect(gani).sotibOlish(1, 1);
      await mulk.connect(emitent).ijaraKiritish(1, SOM(9_999_999.99), "2026-11"); // bo'linmaydigan summa
      await mulk.connect(vali).safeTransferFrom(vali, gani, 1, 100, "0x");
      await mulk.connect(emitent).ijaraKiritish(1, 1n, "yaxlitlash"); // 1 tiyin
      let jami = 0n;
      for (const s of [emitent, ali, vali, gani]) jami += await mulk.olinishiMumkin(1, s);
      const balans = await som.balanceOf(mulk);
      expect(jami).to.be.lte(balans);
      expect(balans - jami).to.be.lt(10n); // yaxlitlash qoldig'i bir necha tiyindan oshmaydi
    });

    it("ijarani faqat EMITENT kiritadi; tokenlashmagan ob'ektga kiritib bo'lmaydi", async function () {
      const { mulk, emitent, ali } = await loadFixture(tokenlashgan);
      await expect(mulk.connect(ali).ijaraKiritish(1, 100, "x")).to.be.revertedWithCustomError(mulk, "AccessControlUnauthorizedAccount");
      await expect(mulk.connect(emitent).ijaraKiritish(99, 100, "x")).to.be.revertedWithCustomError(mulk, "NotogriHolat");
    });

    it("gaz egalar soniga bog'liq emas (sikl yo'q)", async function () {
      const { mulk, emitent, ali, vali, gani } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await mulk.connect(emitent).ijaraKiritish(1, SOM(1000), "0"); // birinchi yozuv (0 → qiymat) qimmatroq, shuning uchun "isitamiz"
      const g1 = (await (await mulk.connect(emitent).ijaraKiritish(1, SOM(1000), "a")).wait()).gasUsed;
      await mulk.connect(vali).sotibOlish(1, 10);
      await mulk.connect(gani).sotibOlish(1, 10);
      const g2 = (await (await mulk.connect(emitent).ijaraKiritish(1, SOM(1000), "b")).wait()).gasUsed;
      expect(g2).to.equal(g1);
    });
  });

  describe("5. Regulyator: muzlatish, majburiy o'tkazma, pauza", function () {
    it("muzlatilgan manzil transfer qila olmaydi va daromad ololmaydi", async function () {
      const { mulk, emitent, regulyator, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 100);
      await mulk.connect(emitent).ijaraKiritish(1, SOM(1_000_000), "2026-11");
      await expect(mulk.connect(regulyator).muzlatish(ali, true, "AML tekshiruvi"))
        .to.emit(mulk, "Muzlatildi").withArgs(ali.address, true, "AML tekshiruvi");
      await expect(mulk.connect(ali).safeTransferFrom(ali, vali, 1, 1, "0x")).to.be.revertedWithCustomError(mulk, "ManzilMuzlatilgan");
      await expect(mulk.connect(ali).daromadniOlish(1)).to.be.revertedWithCustomError(mulk, "ManzilMuzlatilgan");
    });

    it("majburiy o'tkazma (sud qarori): ulush va olinmagan daromad yangi egaga o'tadi", async function () {
      const { mulk, emitent, regulyator, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 1000);
      await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-11"); // ali: 1 000 000 olinmagan
      await mulk.connect(regulyator).muzlatish(ali, true, "kalit yo'qolgan");
      await expect(mulk.connect(regulyator).majburiyOtkazma(ali, vali, 1, 1000, "Sud qarori №123"))
        .to.emit(mulk, "MajburiyOtkazma").withArgs(ali.address, vali.address, 1, 1000, "Sud qarori №123");
      expect(await mulk.balanceOf(vali, 1)).to.equal(1000);
      expect(await mulk.olinishiMumkin(1, ali)).to.equal(0);
      expect(await mulk.olinishiMumkin(1, vali)).to.equal(SOM(1_000_000));
    });

    it("majburiy o'tkazmada ham qabul qiluvchi KYC dan o'tgan bo'lishi shart", async function () {
      const { mulk, regulyator, ali, begona } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await expect(mulk.connect(regulyator).majburiyOtkazma(ali, begona, 1, 10, "x"))
        .to.be.revertedWithCustomError(mulk, "KYCdanOtmagan").withArgs(begona.address);
    });

    it("pauza: barcha transferlar to'xtaydi, davomEttirishdan keyin tiklanadi", async function () {
      const { mulk, admin, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await mulk.connect(admin).toxtatish();
      await expect(mulk.connect(ali).safeTransferFrom(ali, vali, 1, 1, "0x")).to.be.revertedWithCustomError(mulk, "EnforcedPause");
      await expect(mulk.connect(vali).sotibOlish(1, 1)).to.be.revertedWithCustomError(mulk, "EnforcedPause");
      await mulk.connect(admin).davomEttirish();
      await mulk.connect(ali).safeTransferFrom(ali, vali, 1, 1, "0x");
      expect(await mulk.balanceOf(vali, 1)).to.equal(1);
    });
  });

  describe("6. Chegaraviy va xato holatlar", function () {
    it("KYC: nol manzil, o'tgan muddat va uzunlik mos kelmasligi rad etiladi", async function () {
      const { kyc, ali, vali } = await loadFixture(asos);
      const kelajak = (await time.latest()) + 1000;
      await expect(kyc.qoshish(ethers.ZeroAddress, kelajak, 860, ethers.ZeroHash)).to.be.revertedWithCustomError(kyc, "NolManzil");
      await expect(kyc.qoshish(ali, 1, 860, ethers.ZeroHash)).to.be.revertedWithCustomError(kyc, "MuddatOtganVaqt");
      await expect(kyc.qoshishKop([ali, vali], kelajak, 860, [ethers.ZeroHash])).to.be.revertedWith("Uzunliklar teng emas");
    });

    it("sotuv: faqat emitent ochadi; 0 yoki qoldiqdan ko'p miqdor rad etiladi", async function () {
      const { mulk, emitent, ali } = await loadFixture(tokenlashgan);
      await expect(mulk.connect(ali).sotuvgaQoyish(1, NARX, 1)).to.be.revertedWithCustomError(mulk, "EmitentEmas");
      await expect(mulk.connect(emitent).sotuvgaQoyish(1, 0, 1)).to.be.revertedWithCustomError(mulk, "NolQiymat");
      await expect(mulk.connect(emitent).sotuvgaQoyish(1, NARX, ULUSH + 1n)).to.be.revertedWithCustomError(mulk, "NolQiymat");
      await expect(mulk.connect(ali).sotibOlish(1, 0)).to.be.revertedWithCustomError(mulk, "NolQiymat");
      await expect(mulk.connect(ali).sotibOlish(1, ULUSH + 1n))
        .to.be.revertedWithCustomError(mulk, "SotuvdaYetarliEmas").withArgs(ULUSH);
    });

    it("tokenlashmagan ob'ektni sotuvga qo'yib bo'lmaydi; begona tokenlashtira olmaydi", async function () {
      const { mulk, emitent, huquqshunos, ali } = await loadFixture(asos);
      await mulk.connect(emitent).obyektTaklif("x", CID, ILDIZ, ULUSH, BAHO);
      await expect(mulk.connect(emitent).sotuvgaQoyish(1, NARX, 1)).to.be.revertedWithCustomError(mulk, "NotogriHolat");
      await mulk.connect(huquqshunos).huquqiyTekshiruv(1, true, "ok");
      await expect(mulk.connect(ali).tokenlashtirish(1)).to.be.revertedWithCustomError(mulk, "EmitentEmas");
      await expect(mulk.connect(huquqshunos).huquqiyTekshiruv(1, true, "qayta")).to.be.revertedWithCustomError(mulk, "NotogriHolat");
    });

    it("pasport: mavjud bo'lmagan ob'ekt yoki bo'sh CID rad etiladi", async function () {
      const { mulk, huquqshunos } = await loadFixture(tokenlashgan);
      await expect(mulk.connect(huquqshunos).pasportYangilash(99, CID, ILDIZ)).to.be.revertedWithCustomError(mulk, "NotogriHolat");
      await expect(mulk.connect(huquqshunos).pasportYangilash(1, "", ILDIZ)).to.be.revertedWithCustomError(mulk, "NolQiymat");
    });

    it("muzlatilgan manzilga ulush o'tkazib bo'lmaydi; 0 summali ijara rad etiladi", async function () {
      const { mulk, emitent, regulyator, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 10);
      await mulk.connect(regulyator).muzlatish(vali, true, "AML");
      await expect(mulk.connect(ali).safeTransferFrom(ali, vali, 1, 1, "0x"))
        .to.be.revertedWithCustomError(mulk, "ManzilMuzlatilgan").withArgs(vali.address);
      await expect(mulk.connect(emitent).ijaraKiritish(1, 0, "x")).to.be.revertedWithCustomError(mulk, "NolQiymat");
    });

    it("qisman majburiy o'tkazma: olinmagan daromad mutanosib ko'chadi", async function () {
      const { mulk, emitent, regulyator, ali, vali } = await loadFixture(tokenlashgan);
      await mulk.connect(ali).sotibOlish(1, 1000);
      await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), "2026-11"); // ali: 1 000 000
      await mulk.connect(regulyator).majburiyOtkazma(ali, vali, 1, 250, "Meros: 1/4 ulush");
      expect(await mulk.olinishiMumkin(1, ali)).to.equal(SOM(750_000));
      expect(await mulk.olinishiMumkin(1, vali)).to.equal(SOM(250_000));
    });
  });

  describe("7. To'liq ssenariy (demo)", function () {
    it("100 kishi 1 ta ulushdan oladi → 12 oy ijara → har biri teng daromad", async function () {
      const { mulk, kyc, som, emitent, muddat } = await loadFixture(tokenlashgan);
      const investorlar = [];
      for (let i = 0; i < 100; i++) {
        const w = ethers.Wallet.createRandom().connect(ethers.provider);
        investorlar.push(w);
      }
      await kyc.qoshishKop(investorlar.map((w) => w.address), muddat, 860, investorlar.map((w) => ethers.id(w.address)));
      const [moliya] = await ethers.getSigners();
      for (const w of investorlar) {
        await moliya.sendTransaction({ to: w.address, value: ethers.parseEther("1") });
        await som.mint(w.address, NARX);
        await som.connect(w).approve(mulk, NARX);
        await mulk.connect(w).sotibOlish(1, 1);
      }
      for (let oy = 1; oy <= 12; oy++) await mulk.connect(emitent).ijaraKiritish(1, SOM(10_000_000), `2026-${oy}`);
      // 1 ulush = 1/10 000 → yiliga 120 mln / 10 000 = 12 000 so'm (NARX ning 10%)
      for (const w of investorlar.slice(0, 5)) expect(await mulk.olinishiMumkin(1, w.address)).to.equal(SOM(12_000));
    });
  });
});
