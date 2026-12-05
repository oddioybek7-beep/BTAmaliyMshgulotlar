<p align="center">
  <a href="https://github.com/oddioybek7-beep/BTAmaliyMshgulotlar"><img src=".github/banner.svg" width="100%" alt="Blokcheyn amaliy mashg'ulotlari" /></a>
</p>

<p align="center">
  <a href="https://github.com/oddioybek7-beep/BTAmaliyMshgulotlar"><img src=".github/preview.svg" width="100%" alt="Ko'rinish" /></a>
</p>

# ⛓️ Blokcheyn texnologiyalari: amaliy mashg'ulotlar

Blokcheyn texnologiyalari fani bo'yicha 24 ta amaliy mashg'ulot (A01–A24) va RWA loyihasi. Har bir mashg'ulot papkasida o'qituvchi uchun topshiriq, talaba uchun topshiriq (`.docx`) va ishlaydigan kodlar (`Kodlar/`) bor.

`Python` `Solidity` `JavaScript` `Hardhat`

## 📚 Mashg'ulotlar

| № | Mavzu |
|:--|:--|
| A01–A02 | Blokcheynning ishlash tamoyillarini simulyatsiya qilish va SHA-256 xesh funksiyasini tahlil qilish |
| A03 | Merkle daraxtini qurish va a'zolik isbotini (Merkle proof) tekshirish |
| A04 | Kriptografik kalitlar va blokcheyn manzilini yaratish hamda raqamli imzoni tekshirish |
| A05 | Kriptohamyonni sozlash va blokcheyn sinov tarmoqlariga ulash |
| A06 | Kriptohamyon xavfsizligini tahlil qilish va token ruxsatlarini boshqarish |
| A07 | Blokcheyn sinov tarmoqlarida tranzaksiyalarni bajarish va kuzatish |
| A08 | Blokcheyn eksploreri yordamida bloklar va tranzaksiyalarni tahlil qilish |
| A09 | Proof of Work (PoW) jarayonini modellashtirish va hisoblash murakkabligini baholash |
| A10 | Proof of Stake (PoS) validatorlarining iqtisodiy modelini tuzish va konsensus mexanizmlarini qiyoslash |
| A11 | Solidity tilida smart-kontrakt yaratish va sinov tarmog'iga joylashtirish |
| A12 | Solidity tilining ma'lumot tuzilmalari va smart-kontraktlarni boshqarish mexanizmlari |
| A13 | ERC-20 standartidagi tokenni ishlab chiqish va sinovdan o'tkazish |
| A14 | Smart-kontraktlarni Hardhat yoki Foundry muhitida avtomatlashtirilgan testlash |
| A15 | Ethereum va Layer-2 tarmoqlarida gaz sarfi va tranzaksiya xarajatlarini qiyoslash |
| A16 | ERC-721 standartidagi NFTlarni yaratish va metama'lumotlarni IPFSda saqlash |
| A17 | Orakul (oracle) xizmatlari orqali smart-kontraktlarga tashqi ma'lumotlarni integratsiya qilish |
| A18 | ERC-4337 asosidagi smart-akkaunt tranzaksiyalarini modellashtirish |
| A19 | Blokcheynning zanjir ichidagi (on-chain) ma'lumotlarini SQL yordamida tahlil qilish |
| A20 | Markazlashmagan birjalarda token almashinuvi va likvidlik jarayonlarini modellashtirish |
| A21 | Markazlashmagan avtonom tashkilotlarda (DAO) taklif kiritish va ovoz berishni modellashtirish |
| A22 | Ko'p imzoli hamyonlarda tranzaksiyalarni tasdiqlash va korporativ boshqaruv |
| A23 | Smart-kontraktlarda zaifliklarni aniqlash va xavfsizlik auditini o'tkazish |
| A24 | Blokcheynga asoslangan ilova prototipini taqdim etish va himoya qilish |
| Loyiha-07 | Ko'chmas mulkni ulushli tokenlashtirish (RWA) |

## 🗂️ Tuzilma

```
A01-A02/ … A24/
├── A.. - <mavzu>.docx                 — topshiriq (o'qituvchi uchun)
├── A.. - <mavzu> (talaba uchun).docx  — topshiriq (talaba uchun)
└── Kodlar/                            — Python, Solidity va JavaScript kodlari
Loyiha-07-RWA/                         — RWA loyihasi: hisobot va kodlar
requirements.txt                       — Python kutubxonalari
```

## ▶️ Ishga tushirish

```bash
git clone https://github.com/oddioybek7-beep/BTAmaliyMshgulotlar.git
cd BTAmaliyMshgulotlar
pip install -r requirements.txt
python A01-A02/Kodlar/1_hash.py
```

Hardhat loyihasi (A14): `cd A14/Kodlar/hardhat-loyiha && npm install && npx hardhat test`
