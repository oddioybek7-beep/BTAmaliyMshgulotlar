# 7-loyiha · Ko‘chmas mulkni ulushli tokenlashtirish (RWA)

**Fan:** Blokcheyn texnologiyalari (BLOTEC6) · **Murakkablik:** Yuqori · **Bog‘liq:** A12, A15, A18 · TN3, TN5

Ob’ektning huquqiy hujjatlari tekshirilgandan keyin u ERC-1155 tokenlariga bo‘linadi: har bir token mulkning
1/N ulushini bildiradi. Faqat KYC ro‘yxatidagi manzillar token ola oladi. Ijara daromadi ulush egalari
o‘rtasida avtomatik (ulushga mutanosib) taqsimlanadi. Hujjatlar IPFS ga bog‘lanib, ob’ekt pasporti yaratiladi.

| Fayl | Vazifa |
|---|---|
| `Loyiha-07 - …(hisobot).docx` | To‘liq hisobot: ulush modeli, arxitektura, testlar, **huquqiy tahlil** (lex.uz, NAPP) |
| `hardhat-loyiha/contracts/MulkUlushi.sol` | ERC-1155 ulush tokeni: hayotiy sikl, KYC cheklovi, birlamchi sotuv, dividend, regulyator |
| `hardhat-loyiha/contracts/KYCReestr.sol` | Whitelist: muddat, yurisdiksiya, KYC yozuvi xeshi (shaxsiy ma’lumot zanjirda yo‘q) |
| `hardhat-loyiha/contracts/test/TestSom.sol` | Faqat sinov uchun so‘m-stablecoin modeli (tUZS) |
| `hardhat-loyiha/test/MulkUlushi.test.js` | 35 ta avtomatik test |
| `hardhat-loyiha/scripts/pasport.js` | Hujjat CID lari, Merkle ildizi, IPFS pasport (ERC-1155 metadata) |
| `hardhat-loyiha/web/` + `scripts/deploy-web.js` | Brauzer interfeysi (ethers.js): rollar bo‘yicha barcha amallar, egalar jadvali, hodisalar jurnali |
| `hardhat-loyiha/scripts/demo.js` | To‘liq ssenariy: pasport → deploy → KYC → tokenlashtirish → sotuv → ijara → daromad |

## Ishga tushirish

Talab: Node.js 18+.

```bash
cd hardhat-loyiha
npm install                 # bir marta (internet kerak)
npx hardhat test            # 35 ta test
npm run pasport             # IPFS pasport → pasport/chiqish/
node scripts/pasport.js tekshir pasport/hujjatlar/1_kadastr_kochirma.txt   # hujjat o‘zgarmaganini tekshirish
npm run demo                # to‘liq ssenariy, natija: demo_natija.json
npm run gaz                 # testlar + gaz hisoboti
npx hardhat coverage        # qamrov: 100% qator, ~82% tarmoq
```

## Veb-interfeys (brauzerda)

Uchta terminal kerak (hammasi `hardhat-loyiha` papkasida):

```bash
npm run tugun        # 1-terminal: mahalliy blokcheyn (http://127.0.0.1:8545) — yopmang
npm run web:deploy   # 2-terminal: kontraktlarni joylash → web/config.js
npm run web          # 3-terminal: http://localhost:8080 ni brauzerda oching
```

MetaMask shart emas: yuqoridagi “Kim sifatida” ro‘yxatidan hisobni tanlaysiz (Admin, Emitent, Huquqshunos,
Regulyator, Ali, Vali, Gani, Begona) va tranzaksiyani shu hisob nomidan Hardhat tuguni imzolaydi.
Tugun qayta ishga tushirilsa, `npm run web:deploy` ni yana bajaring.

`node_modules`, `artifacts`, `cache`, `coverage` papkalarini topshiriqqa qo‘shmang.

> Hujjatlar va ob’ekt ma’lumotlari **NAMUNA** — haqiqiy mulkka tegishli emas. Prototip o‘quv maqsadida;
> real loyiha uchun NAPP tartiblari, litsenziya va yuridik maslahat zarur (hisobotning 8-bo‘limi).
