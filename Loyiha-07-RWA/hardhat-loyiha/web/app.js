// 7-loyiha · RWA veb-interfeysi: Hardhat & Sepolia Testnet + Ko'p ob'ektli tizim
const $ = (id) => document.getElementById(id);
const HOLAT = ["Yoq", "Taklif", "Tasdiqlangan", "Rad", "Tokenlashgan"];
let joriyID = Number(localStorage.getItem("rwa_joriy_id")) || 1;

// Tarmoq va konfiguratsiya
let joriyTarmoq = localStorage.getItem("rwa_tarmoq") || "hardhat";
let C = (joriyTarmoq === "sepolia" && window.SEPOLIA_CONFIG) ? window.SEPOLIA_CONFIG : window.RWA_CONFIG;

// Sepolia uchun o'rnatilgan Private Key
let sepoliaPK = localStorage.getItem("rwa_sepolia_pk");
if (!sepoliaPK) {
  try {
    const w = ethers.Wallet.createRandom();
    sepoliaPK = w.privateKey;
    localStorage.setItem("rwa_sepolia_pk", sepoliaPK);
  } catch (e) {
    console.warn("Hamyon yaratish:", e);
  }
}

let provider, mulk, kyc, som, interfeyslar;
let H = [];
let joriy = "";
let joriyTab = "investor";
let holatKesh = {};

const KOR = [
  { qisqa: "Admin", rol: "Platforma", rang: "#6B7280" },
  { qisqa: "Emitent", rol: "SPV", rang: "#C9A04E" },
  { qisqa: "Huquqshunos", rol: "Notarius", rang: "#0E9384" },
  { qisqa: "Regulyator", rol: "Sud / AML", rang: "#C9372C" },
  { qisqa: "Ali", rol: "Investor", rang: "#4B3FD1" },
  { qisqa: "Vali", rol: "Investor", rang: "#D9468F" },
  { qisqa: "Gani", rol: "Investor", rang: "#148A5B" },
  { qisqa: "Begona", rol: "KYC siz", rang: "#64748B" },
];

function initTarmoq() {
  C = (joriyTarmoq === "sepolia" && window.SEPOLIA_CONFIG) ? window.SEPOLIA_CONFIG : window.RWA_CONFIG;
  const isSepolia = (joriyTarmoq === "sepolia");

  const rpcUrl = isSepolia
    ? ((window.location && window.location.origin) ? (window.location.origin + "/rpc-sepolia") : "https://ethereum-sepolia-rpc.publicnode.com")
    : ((window.location && window.location.origin) ? (window.location.origin + "/rpc") : (C.RPC || "http://127.0.0.1:8545"));

  provider = new ethers.JsonRpcProvider(rpcUrl, undefined, { pollingInterval: isSepolia ? 5000 : 1000 });
  mulk = new ethers.Contract(C.manzillar.mulk, C.abi.mulk, provider);
  kyc = new ethers.Contract(C.manzillar.kyc, C.abi.kyc, provider);
  som = new ethers.Contract(C.manzillar.som, C.abi.som, provider);
  interfeyslar = [mulk.interface, kyc.interface, som.interface];

  if (isSepolia && sepoliaPK) {
    try {
      const w = new ethers.Wallet(sepoliaPK);
      H = [{ nom: "Sepolia Hamyonim", manzil: w.address, qisqa: "Men", rol: "Ega", rang: "#4B3FD1" }];
      joriy = w.address;
    } catch {
      H = C.hisoblar.map((h, i) => ({ ...h, ...(KOR[i] || { qisqa: h.nom, rol: "", rang: "#4B3FD1" }) }));
      joriy = H[0].manzil;
    }
  } else {
    H = C.hisoblar.map((h, i) => ({ ...h, ...(KOR[i] || { qisqa: h.nom, rol: "", rang: "#4B3FD1" }) }));
    joriy = H[4]?.manzil || H[0].manzil;
  }
}

initTarmoq();

const hisobBy = (a) => H.find((h) => h.manzil.toLowerCase() === String(a).toLowerCase());

// ───────── Yordamchilar ─────────
const tiyin = (s) => BigInt(Math.round(Number(s) * 100));
const fmt = (n, x = 0) => Number(n).toLocaleString("ru-RU", { maximumFractionDigits: x }).replace(/,/g, ".");
const somF = (t) => fmt(ethers.formatUnits(t, 2), 2) + " so‘m";
const somQ = (t) => {
  const v = Number(ethers.formatUnits(t, 2));
  if (v >= 1e9) return fmt(v / 1e9, 2) + " mlrd so‘m";
  if (v >= 1e6) return fmt(v / 1e6, 2) + " mln so‘m";
  return fmt(v, 2) + " so‘m";
};
const qisqa = (a) => (a && a.length >= 10 ? a.slice(0, 6) + "…" + a.slice(-4) : String(a || ""));
const kim = (a) => hisobBy(a)?.qisqa || qisqa(String(a));
const avatar = (h, kycOk) => `<span class="avatar" style="background:${h.rang || "#4B3FD1"}">${(h.qisqa || "U")[0]}${kycOk === undefined ? "" :
  `<span class="kyc" style="background:${kycOk ? "var(--ok)" : "var(--xato)"};color:#fff">${kycOk ? "✓" : "✕"}</span>`}</span>`;

function toast(sarlavha, matn = "", tur = "", umr = 8000) {
  const el = document.createElement("div");
  el.className = "toast " + tur;
  el.innerHTML = `<b>${sarlavha}</b>${matn ? `<small>${matn}</small>` : ""}`;
  $("toastlar").prepend(el);
  if (umr) setTimeout(() => el.remove(), umr);
  return el;
}

function xatoMatni(e) {
  const data = e?.data || e?.error?.data || e?.info?.error?.data;
  if (e?.revert) return `${e.revert.name}(${e.revert.args.map(kim).join(", ")})`;
  if (typeof data === "string" && data.length >= 10)
    for (const i of interfeyslar) { try { const d = i.parseError(data); if (d) return `${d.name}(${d.args.map(kim).join(", ")})`; } catch {} }
  return e?.shortMessage || e?.message || String(e);
}

const IZOH = {
  KYCdanOtmagan: "Manzil KYC ro‘yxatida yo‘q yoki muddati o‘tgan.",
  ManzilMuzlatilgan: "Manzil regulyator tomonidan muzlatilgan.",
  AccessControlUnauthorizedAccount: "Bu hisobda kerakli rol yo‘q — yuqoridan boshqa hisobni tanlang.",
  NotogriHolat: "Ob’ekt bu amal uchun noto‘g‘ri holatda.",
  EmitentEmas: "Faqat ob’ekt emitenti bajara oladi.",
  SotuvdaYetarliEmas: "Sotuvda shuncha ulush qolmagan.",
  DaromadYoq: "Yechib olinadigan daromad yo‘q.",
  EnforcedPause: "Platforma pauzada.",
  ERC1155InsufficientBalance: "Ulush yetarli emas.",
  NolQiymat: "Qiymat noto‘g‘ri (0 yoki chegaradan katta).",
};

async function yubor(tugma, nom, fn) {
  document.querySelectorAll(".tugma").forEach((b) => (b.disabled = true));
  tugma?.classList.add("band");
  const isSepolia = (joriyTarmoq === "sepolia");
  const kimNom = isSepolia ? qisqa(joriy) : kim(joriy);
  const kutish = toast(`${nom}…`, `${kimNom} nomidan tranzaksiya yuborilmoqda`, "kut", 0);
  try {
    let signer;
    if (isSepolia) {
      if (!sepoliaPK) throw new Error("Sepolia hamyoni o'rnatilmagan. Yuqoridagi 'Sepolia Hamyoni' tugmasini bosing.");
      const wallet = new ethers.Wallet(sepoliaPK, provider);
      const bal = await provider.getBalance(wallet.address);
      if (bal === 0n) {
        throw new Error(`Hamyonda Sepolia ETH yo'q (0 ETH). Gaz to'lovi uchun bepul ETH oling: 'Sepolia Hamyoni' tugmasini bosing.`);
      }
      signer = wallet;
    } else {
      signer = await provider.getSigner(joriy);
    }
    const r = await (await fn(signer)).wait();
    const scanLink = isSepolia ? `<br><a href="https://sepolia.etherscan.io/tx/${r.hash}" target="_blank" style="color:#F3D894;text-decoration:underline">Sepolia Etherscan da ko‘rish ↗</a>` : "";
    toast(`✓ ${nom}`, `Blok #${r.blockNumber} · tx ${qisqa(r.hash)}${scanLink}`, "ok", 15000);
  } catch (e) {
    const m = xatoMatni(e);
    toast(`✕ ${nom} — rad etildi`, `<span class="mono">${m}</span><br>${IZOH[m.split("(")[0]] || ""}`, "xato", 12000);
  } finally {
    kutish.remove();
    tugma?.classList.remove("band");
    document.querySelectorAll(".tugma").forEach((b) => (b.disabled = false));
    await yangila();
  }
}

// ───────── Amallar ─────────
const AMAL = {
  yangiObyekt: async (b) => {
    const nom = $("yangi-nom").value.trim() || "Ko‘chmas mulk ob’ekti";
    const kadastr = $("yangi-kadastr").value.trim();
    if (!kadastr) {
      alert("Kadastr raqamini kiriting!");
      return;
    }
    const bahoSom = Number($("yangi-baho").value) || 2500000000;
    const jamiUlush = BigInt($("yangi-ulush").value || 10000);
    const oylikIjara = Number($("yangi-ijara").value || 20000000);

    const pasportCID = "bafkrei" + ethers.id(kadastr + Date.now()).slice(2, 54);
    const hujjatlarIldizi = ethers.id("merkle:" + kadastr + ":" + Date.now());

    return yubor(b, "Yangi ob’ekt yaratish", async (s) => {
      const tx = await mulk.connect(s).obyektTaklif(kadastr, pasportCID, hujjatlarIldizi, jamiUlush, tiyin(bahoSom));
      const receipt = await tx.wait();

      const yangiSoni = Number(await mulk.obyektlarSoni());
      joriyID = yangiSoni;
      localStorage.setItem("rwa_joriy_id", joriyID);

      const meta = {
        name: nom,
        properties: {
          kadastrRaqami: kadastr,
          manzil: nom,
          turi: "Tijorat ko‘chmas mulki",
          maydon_m2: 450,
          tokenlashtirish: {
            oylikIjara_som: oylikIjara,
            jamiUlush: Number(jamiUlush),
            ulushNarxi_som: Math.round(bahoSom / Number(jamiUlush))
          }
        }
      };
      localStorage.setItem("rwa_obj_" + joriyID, JSON.stringify(meta));
      toast("✓ Ob’ekt taklif etildi", `${nom} (#${joriyID}) muvaffaqiyatli yaratildi`, "ok");
      return { wait: async () => receipt };
    });
  },
  tasdiqlash: (b) => yubor(b, `Huquqiy tekshiruv (#${joriyID}): tasdiq`, (s) => mulk.connect(s).huquqiyTekshiruv(joriyID, true, $("izoh").value)),
  radEtish: (b) => yubor(b, `Huquqiy tekshiruv (#${joriyID}): rad`, (s) => mulk.connect(s).huquqiyTekshiruv(joriyID, false, $("izoh").value)),
  tokenlashtirish: (b) => yubor(b, `Tokenlashtirish (#${joriyID})`, (s) => mulk.connect(s).tokenlashtirish(joriyID)),
  sotuvgaQoyish: (b) => yubor(b, `Sotuvga qo‘yish (#${joriyID})`, (s) => mulk.connect(s).sotuvgaQoyish(joriyID, tiyin($("sotuv-narx").value), BigInt($("sotuv-miqdor").value))),
  sotibOlish: (b) => yubor(b, `${fmt($("olish-miqdor").value)} ulush sotib olish (#${joriyID})`, (s) => mulk.connect(s).sotibOlish(joriyID, BigInt($("olish-miqdor").value))),
  otkazish: (b) => yubor(b, `Ulush o‘tkazish → ${kim($("otkaz-kimga").value)}`, (s) => mulk.connect(s).safeTransferFrom(joriy, $("otkaz-kimga").value, joriyID, BigInt($("otkaz-miqdor").value), "0x")),
  daromadniOlish: (b) => yubor(b, `Daromadni yechib olish (#${joriyID})`, (s) => mulk.connect(s).daromadniOlish(joriyID)),
  ijaraKiritish: (b) => yubor(b, `Ijara kiritish (#${joriyID})`, (s) => mulk.connect(s).ijaraKiritish(joriyID, tiyin($("ijara-summa").value), $("ijara-davr").value)),
  muzlatish: (b) => yubor(b, `Muzlatish: ${kim($("reg-manzil").value)}`, (s) => mulk.connect(s).muzlatish($("reg-manzil").value, true, "Interfeysdan: AML tekshiruvi")),
  ochish: (b) => yubor(b, `Muzlatishni bekor qilish: ${kim($("reg-manzil").value)}`, (s) => mulk.connect(s).muzlatish($("reg-manzil").value, false, "Interfeysdan: tekshiruv yakunlandi")),
  majburiy: (b) => yubor(b, "Majburiy o‘tkazma", (s) => mulk.connect(s).majburiyOtkazma($("reg-manzil").value, $("majb-kimga").value, joriyID, BigInt($("majb-miqdor").value), "Sud qarori (namuna)")),
  kycQoshish: async (b) => {
    const vaqt = (await provider.getBlock("latest")).timestamp + 365 * 24 * 3600;
    const m = $("kyc-manzil").value;
    return yubor(b, `KYC ga qo‘shish: ${kim(m)}`, (s) => kyc.connect(s).qoshish(m, vaqt, 860, ethers.id("kyc:" + m)));
  },
  kycOlish: (b) => yubor(b, `KYC dan chiqarish: ${kim($("kyc-manzil").value)}`, (s) => kyc.connect(s).olibTashlash($("kyc-manzil").value)),
  pauza: (b) => yubor(b, "Pauza", (s) => mulk.connect(s).toxtatish()),
  davom: (b) => yubor(b, "Davom ettirish", (s) => mulk.connect(s).davomEttirish()),
  vaqt: async () => {
    if (joriyTarmoq === "sepolia") {
      alert("Sepolia ommaviy testnetida vaqtni sun'iy o'zgartirib bo'lmaydi.");
      return;
    }
    await provider.send("evm_increaseTime", [365 * 24 * 3600 + 60]);
    await provider.send("evm_mine", []);
    toast("⏩ Vaqt 1 yilga surildi", "Barcha KYC muddatlari o‘tdi — endi transferni sinab ko‘ring.", "ok");
    await yangila();
  },
};

// ───────── Hisob va tablar ─────────
async function rollarniOl(m) {
  try {
    const [e, h, r, a, k, ky] = await Promise.all([
      mulk.hasRole(await mulk.EMITENT(), m), mulk.hasRole(await mulk.HUQUQSHUNOS(), m), mulk.hasRole(await mulk.REGULATOR(), m),
      mulk.hasRole(ethers.ZeroHash, m), kyc.hasRole(await kyc.KYC_AGENT(), m), kyc.tasdiqlangan(m),
    ]);
    return { emitent: e, huquq: h, regulyator: r, admin: a || k, investor: ky };
  } catch {
    return { emitent: true, huquq: true, regulyator: true, admin: true, investor: true };
  }
}

function tabTanla(t) {
  joriyTab = t;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("faol", b.dataset.tab === t));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("faol", p.dataset.panel === t));
}

function hisobTanla(m) {
  joriy = m;
  const r = holatKesh.rollar?.[m];
  if (r) tabTanla(r.huquq ? "huquq" : r.emitent ? "emitent" : r.regulyator ? "regulyator" : r.admin ? "admin" : "investor");
  yangila();
}

// ───────── Ko'rsatish ─────────
const BOSQICH = [
  ["Taklif", "Emitent kiritdi"], ["Huquqiy tekshiruv", "Huquqshunos"], ["Tokenlashtirildi", "ERC-1155 mint"], ["Sotuvda", "Investorlar uchun"],
];

function bosqichlar(holat, sotuvOchiq) {
  const joriyIndeks = holat === "Taklif" ? 1 : holat === "Tasdiqlangan" || holat === "Rad" ? 2 : holat === "Tokenlashgan" ? (sotuvOchiq ? 4 : 3) : 0;
  $("bosqichlar").innerHTML = BOSQICH.map(([n, k], i) => {
    let cls = i < joriyIndeks ? "otdi" : i === joriyIndeks ? "joriy" : "";
    if (holat === "Rad" && i === 1) cls = "rad";
    const belgi = cls === "otdi" ? "✓" : cls === "rad" ? "✕" : i + 1;
    return `<div class="bosqich ${cls}"><div class="doira">${belgi}</div><b>${n}</b><small>${k}</small></div>`;
  }).join("");
}

function maslahat(holat, sotuvOchiq, sotilgan, jamiDaromad, jamiU) {
  let matn, kimga;
  if (holat === "Taklif") [matn, kimga] = [`#${joriyID} ob’ekt taklif qilingan. <b>Huquqshunos</b> hujjatlarni tekshirib, tasdiqlashi kerak.`, 2];
  else if (holat === "Rad") [matn, kimga] = [`#${joriyID} ob’ekt huquqiy tekshiruvdan o‘tmadi — uni tokenlashtirib bo‘lmaydi.`, null];
  else if (holat === "Tasdiqlangan") [matn, kimga] = [`Hujjatlar tasdiqlandi. Endi <b>Emitent</b> ${fmt(jamiU)} ulushni chiqaradi (tokenlashtirish).`, 1];
  else if (!sotuvOchiq) [matn, kimga] = [`Ulushlar chiqarildi. <b>Emitent</b> birlamchi sotuvni ochishi kerak.`, 1];
  else if (sotilgan === 0) [matn, kimga] = [`Sotuv ochiq! Investor sifatida ulush sotib oling.`, 0];
  else if (jamiDaromad === 0n) [matn, kimga] = [`Investorlar bor. Endi <b>Emitent</b> oylik ijara daromadini kiritadi.`, 1];
  else [matn, kimga] = [`Daromad taqsimlandi. Investor sifatida <b>yechib oling</b> yoki transfer qiling.`, 0];
  $("maslahat-matn").innerHTML = matn;
  const t = $("maslahat-tugma");
  if (!H[kimga] || kimga === null || H[kimga].manzil === joriy) { t.hidden = true; return; }
  t.hidden = false; t.textContent = `${H[kimga].qisqa} sifatida →`;
  t.onclick = () => hisobTanla(H[kimga].manzil);
}

let band = false, yana = false;
async function yangila() {
  if (band) { yana = true; return; }
  band = true;
  try {
    const isSepolia = (joriyTarmoq === "sepolia");
    
    // Ob'ektlar sonini aniqlash va tanlovni to'ldirish
    let obyektlarSoni = 1;
    try {
      obyektlarSoni = Number(await mulk.obyektlarSoni());
    } catch {}
    if (joriyID > obyektlarSoni) joriyID = obyektlarSoni || 1;

    const selObyekt = $("sel-obyekt");
    if (selObyekt) {
      let optHtml = "";
      for (let i = 1; i <= obyektlarSoni; i++) {
        let nom = "";
        const saqlangan = localStorage.getItem("rwa_obj_" + i);
        if (saqlangan) {
          try { nom = JSON.parse(saqlangan).name; } catch {}
        }
        if (!nom) nom = (i === 1 && window.PASPORT?.name) ? window.PASPORT.name : `Ob’ekt #${i}`;
        optHtml += `<option value="${i}" ${i === joriyID ? "selected" : ""}>#${i}: ${nom}</option>`;
      }
      selObyekt.innerHTML = optHtml;
    }

    const [o, jami, sotuv, jamiDaromad, uri, pauza, blok] = await Promise.all([
      mulk.obyekt(joriyID), mulk["totalSupply(uint256)"](joriyID), mulk.sotuv(joriyID), mulk.jamiDaromad(joriyID), mulk.uri(joriyID), mulk.paused(), provider.getBlockNumber(),
    ]);
    const holat = HOLAT[Number(o.holat)];
    const sotuvOchiq = sotuv.narx > 0n;
    
    $("tarmoq-nuqta").className = "nuqta";
    $("blok-raqam").textContent = `${isSepolia ? "Sepolia" : "Hardhat"} blok #${blok}`;

    // Barcha hisoblar holati
    const egalar = await Promise.all(H.map(async (h) => {
      const [k, mz, b, s, ol, om, r] = await Promise.all([
        kyc.tasdiqlangan(h.manzil), mulk.muzlatilgan(h.manzil), mulk.balanceOf(h.manzil, joriyID), som.balanceOf(h.manzil),
        mulk.olingan(joriyID, h.manzil), mulk.olinishiMumkin(joriyID, h.manzil), rollarniOl(h.manzil),
      ]);
      return { ...h, k, mz, b, s, ol, om, r };
    }));
    holatKesh.rollar = Object.fromEntries(egalar.map((e) => [e.manzil, e.r]));
    const emitentBalans = egalar.find((e) => e.manzil.toLowerCase() === o.emitent.toLowerCase())?.b ?? 0n;
    const sotilgan = jami > 0n ? Number(jami - emitentBalans) : 0;
    const jamiU = Number(o.jamiUlush) || 1;

    // Hero ma'lumotlari
    let objMeta = null;
    const saqlanganMeta = localStorage.getItem("rwa_obj_" + joriyID);
    if (saqlanganMeta) {
      try { objMeta = JSON.parse(saqlanganMeta); } catch {}
    }
    if (!objMeta && joriyID === 1) objMeta = window.PASPORT;
    const P = objMeta?.properties || {};

    $("h-nom").textContent = objMeta?.name || `Ko‘chmas mulk ob’ekti #${joriyID}`;
    $("h-manzil").textContent = `${P.manzil || o.kadastrRaqami} · ${P.turi || "Tijorat ko'chmas mulki"} · ${P.maydon_m2 || "—"} m²`;
    $("h-baho").textContent = somQ(o.baho);
    const narx = sotuvOchiq ? sotuv.narx : (o.jamiUlush > 0n ? o.baho / o.jamiUlush : 0n);
    $("h-narx").textContent = somQ(narx);
    const oylik = P.tokenlashtirish?.oylikIjara_som;
    $("h-foiz").textContent = (oylik && Number(o.baho) > 0) ? fmt((oylik * 12 * 100) / Number(ethers.formatUnits(o.baho, 2)), 1) + "%" : "—";
    $("h-sotilgan").textContent = `${fmt((sotilgan / jamiU) * 100, 1)}%`;

    bosqichlar(holat, sotuvOchiq);
    maslahat(holat, sotuvOchiq, sotilgan, jamiDaromad, jamiU);
    $("pauza-holat").innerHTML = pauza ? `<span class="teg xato">⏸ PAUZA</span>` : `<span class="teg ok">● faol</span>`;

    // Hisob tanlash chiplari
    $("hisoblar").innerHTML = egalar.map((e) => `<button class="chip ${e.manzil === joriy ? "faol" : ""}" data-manzil="${e.manzil}" title="${e.manzil}">
      ${avatar(e, e.k)}<span class="chip-nom">${e.qisqa}</span><span class="chip-rol">${e.rol}</span></button>`).join("");
    document.querySelectorAll(".chip").forEach((c) => (c.onclick = () => hisobTanla(c.dataset.manzil)));

    // Mening hisobim
    const men = egalar.find((e) => e.manzil.toLowerCase() === joriy.toLowerCase()) || egalar[0];
    $("men-manzil").textContent = qisqa(men.manzil);
    $("men-teglar").innerHTML = `<span class="teg asosiy">${men.qisqa} · ${men.rol}</span>` +
      (men.k ? `<span class="teg ok">✓ KYC tasdiqlangan</span>` : `<span class="teg xato">✕ KYC yo‘q</span>`) +
      (men.mz ? `<span class="teg xato">❄ muzlatilgan</span>` : "");
    $("men-daromad").textContent = somF(men.om);
    $("men-ulush").textContent = fmt(men.b) + " ta";
    $("men-foiz").textContent = jami > 0n ? fmt((Number(men.b) / Number(jami)) * 100, 2) + "%" : "0%";
    $("men-som").textContent = somQ(men.s);
    $("men-olingan").textContent = somQ(men.ol);
    const miqdor = BigInt($("olish-miqdor").value || 0);
    $("olish-narx").innerHTML = sotuvOchiq ? `Narxi: <b>${somF(sotuv.narx * miqdor)}</b> · sotuvda qoldi: <b>${fmt(sotuv.qoldiq)}</b> ulush` : "Sotuv hali ochilmagan";

    // Egalik taqsimoti
    const bor = egalar.filter((e) => e.b > 0n);
    $("taqsimot").innerHTML = bor.map((e) => `<div style="width:${(Number(e.b) / jamiU) * 100}%;background:${e.rang}" title="${e.qisqa}: ${fmt(e.b)}"></div>`).join("");
    $("legend").innerHTML = bor.length ? bor.map((e) => `<span><i style="background:${e.rang}"></i>${e.qisqa} — ${fmt((Number(e.b) / jamiU) * 100, 2)}%</span>`).join("")
      : `<span>Ulushlar hali chiqarilmagan</span>`;
    $("jami-ijara").textContent = `Jami kiritilgan ijara: ${somF(jamiDaromad)}`;
    $("egalar").innerHTML = egalar.map((e) => {
      const f = jami > 0n ? (Number(e.b) / Number(jami)) * 100 : 0;
      const scanLink = isSepolia ? ` <a href="https://sepolia.etherscan.io/address/${e.manzil}" target="_blank" style="color:var(--asosiy);text-decoration:underline;font-size:11px">Etherscan ↗</a>` : "";
      return `<tr class="${e.manzil === joriy ? "tanlangan" : ""}">
        <td><div class="ega">${avatar(e)}<div><b>${e.qisqa}</b>${e.mz ? ` <span class="teg xato">❄</span>` : ""}<br><span class="mono" style="color:var(--matn-3)">${qisqa(e.manzil)}</span>${scanLink}</div></div></td>
        <td>${e.k ? `<span class="teg ok">✓</span>` : `<span class="teg xato">✕</span>`}</td>
        <td class="son">${fmt(e.b)}</td>
        <td class="son">${fmt(f, 2)}% <span class="mini-bar"><i style="width:${f}%;background:${e.rang}"></i></span></td>
        <td class="son">${somF(e.s)}</td><td class="son">${somF(e.ol)}</td><td class="son"><b>${somF(e.om)}</b></td></tr>`;
    }).join("");

    // Pasport
    $("p-kadastr").textContent = o.kadastrRaqami;
    $("p-ulush").textContent = `${fmt(o.jamiUlush)} ta · chiqarilgan ${fmt(jami)} · holat: ${holat}`;
    $("p-sotuv").textContent = sotuvOchiq ? `1 ulush = ${somF(sotuv.narx)}, qoldi ${fmt(sotuv.qoldiq)}` : "ochilmagan";
    $("p-uri").textContent = uri;
    $("p-ildiz").textContent = o.hujjatlarIldizi;

    await jurnal();
  } catch (e) {
    console.error("[RWA] yangila xatosi:", e);
    $("tarmoq-nuqta").className = "nuqta yoq";
    toast("Tarmoq xatosi", xatoMatni(e), "xato");
  } finally {
    band = false;
    if (yana) { yana = false; yangila(); }
  }
}

// ───────── Hodisalar timeline ─────────
const HODISA = {
  ObyektTaklifEtildi: ["＋", "var(--asosiy)", "Ob’ekt taklif etildi", (a) => `Kadastr ${a.kadastrRaqami} · ${fmt(a.jamiUlush)} ulush · baho ${somQ(a.baho)}`],
  HuquqiyTekshiruv: ["§", "#0E9384", "Huquqiy tekshiruv", (a) => `${a.tasdiq ? "TASDIQLANDI" : "RAD ETILDI"} (${kim(a.huquqshunos)}) — ${a.izoh}`],
  Tokenlashtirildi: ["◆", "var(--oltin)", "Tokenlashtirildi", (a) => `${fmt(a.jamiUlush)} ulush → ${kim(a.emitent)}`],
  SotuvOchildi: ["₮", "var(--oltin)", "Sotuv ochildi", (a) => `1 ulush = ${somF(a.narx)} · ${fmt(a.miqdor)} ulush`],
  UlushSotildi: ["↓", "var(--ok)", "Ulush sotildi", (a) => `${kim(a.xaridor)}: ${fmt(a.miqdor)} ulush · ${somF(a.summa)}`],
  IjaraKiritildi: ["₸", "var(--ok)", "Ijara kiritildi", (a) => `${a.davr}: ${somF(a.summa)} — ulushlarga mutanosib taqsimlandi`],
  DaromadOlindi: ["↑", "var(--asosiy)", "Daromad yechib olindi", (a) => `${kim(a.egasi)}: ${somF(a.summa)}`],
  Muzlatildi: ["❄", "var(--xato)", "Muzlatish", (a) => `${kim(a.manzil)} ${a.holat ? "muzlatildi" : "ochildi"} — ${a.asos}`],
  MajburiyOtkazma: ["⚖", "var(--xato)", "Majburiy o‘tkazma", (a) => `${kim(a.kimdan)} → ${kim(a.kimga)}: ${fmt(a.miqdor)} ulush — ${a.asos}`],
  TransferSingle: ["⇄", "var(--matn-3)", "ERC-1155 transfer", (a) => `${kim(a.from)} → ${kim(a.to)}: ${fmt(a.value)} ulush`],
  Qoshildi: ["ID", "#0E9384", "KYC qo‘shildi", (a) => `${kim(a.manzil)} · davlat ${a.davlat}`],
  OlibTashlandi: ["ID", "var(--xato)", "KYC dan chiqarildi", (a) => kim(a.manzil)],
  Paused: ["⏸", "var(--xato)", "Platforma pauzada", () => "Barcha transferlar to‘xtatildi"],
  Unpaused: ["▶", "var(--ok)", "Platforma qayta ishga tushdi", () => ""],
  RoleGranted: ["★", "var(--matn-3)", "Rol berildi", (a) => kim(a.account)],
};

async function jurnal() {
  try {
    const [m, k] = await Promise.all([mulk.queryFilter("*", 0), kyc.queryFilter("*", 0)]);
    const hammasi = [...m, ...k].filter((e) => HODISA[e.eventName] && !(e.eventName === "TransferSingle" && (e.args.from === ethers.ZeroAddress)))
      .sort((x, y) => y.blockNumber - x.blockNumber || y.index - x.index);
    const isSepolia = (joriyTarmoq === "sepolia");
    $("jurnal").innerHTML = hammasi.length ? hammasi.map((e) => {
      const [b, rang, sarlavha, f] = HODISA[e.eventName];
      const scanLink = isSepolia && e.transactionHash ? ` <a href="https://sepolia.etherscan.io/tx/${e.transactionHash}" target="_blank" style="color:var(--asosiy);text-decoration:underline;font-size:11.5px;margin-left:6px">Etherscan ↗</a>` : "";
      return `<li><span class="t-belgi" style="background:color-mix(in srgb, ${rang} 15%, transparent);color:${rang}">${b}</span>
        <div><b>${sarlavha}</b>${scanLink}<p>${f(e.args)}</p></div><span class="blok">#${e.blockNumber}</span></li>`;
    }).join("") : `<li class="bosh">Hodisalar yo‘q</li>`;
  } catch (err) {
    console.warn("Jurnal xatosi:", err);
  }
}

// ───────── Modal va Sepolia hamyoni ─────────
async function modalniYangila() {
  if (!sepoliaPK) return;
  try {
    const w = new ethers.Wallet(sepoliaPK);
    $("sepolia-manzil").textContent = w.address;
    $("sepolia-scan-link").href = "https://sepolia.etherscan.io/address/" + w.address;
    $("sepolia-pk-input").value = sepoliaPK;

    const sepProvider = new ethers.JsonRpcProvider((window.location && window.location.origin) ? (window.location.origin + "/rpc-sepolia") : "https://ethereum-sepolia-rpc.publicnode.com");
    const bal = await sepProvider.getBalance(w.address);
    $("sepolia-eth-balans").textContent = ethers.formatEther(bal) + " ETH";
  } catch (e) {
    console.error("Modal xatosi:", e);
  }
}

function variantlar(el, i) {
  if (!H || !H.length) return;
  el.innerHTML = H.map((h) => `<option value="${h.manzil}">${h.qisqa} · ${qisqa(h.manzil)}</option>`).join("");
  el.value = H[Math.min(i, H.length - 1)].manzil;
}

function derazalar() {
  const g = document.getElementById("derazalar"); let s = "";
  const blok = (x0, y0, ust, qat, w = 14, h = 12, dx = 22, dy = 22) => {
    for (let r = 0; r < qat; r++) for (let c = 0; c < ust; c++) {
      const yon = (r * 7 + c * 3) % 5 !== 0;
      s += `<rect x="${x0 + c * dx}" y="${y0 + r * dy}" width="${w}" height="${h}" rx="2" opacity="${yon ? 0.85 : 0.25}"/>`;
    }
  };
  blok(54, 138, 3, 6); blok(146, 60, 4, 8, 16, 14, 24, 22); blok(264, 112, 3, 7);
  g.innerHTML = s;
}

async function boshlash() {
  derazalar();
  variantlar($("otkaz-kimga"), 5); variantlar($("reg-manzil"), 4); variantlar($("majb-kimga"), 6); variantlar($("kyc-manzil"), 7);
  document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => tabTanla(t.dataset.tab)));
  document.querySelectorAll("[data-amal]").forEach((b) => (b.onclick = () => AMAL[b.dataset.amal](b)));
  $("olish-miqdor").oninput = () => yangila();

  // Ob'ekt tanlash dropdown
  const selObyekt = $("sel-obyekt");
  if (selObyekt) {
    selObyekt.onchange = (e) => {
      joriyID = Number(e.target.value);
      localStorage.setItem("rwa_joriy_id", joriyID);
      yangila();
    };
  }

  // Tarmoq tanlash
  const selTarmoq = $("sel-tarmoq");
  if (selTarmoq) {
    selTarmoq.value = joriyTarmoq;
    selTarmoq.onchange = (e) => {
      joriyTarmoq = e.target.value;
      localStorage.setItem("rwa_tarmoq", joriyTarmoq);
      location.reload();
    };
  }

  // Modal tugmalari
  const btnHamyon = $("btn-hamyon");
  const modal = $("modal-hamyon");
  if (btnHamyon && modal) {
    btnHamyon.onclick = () => {
      modal.style.display = "flex";
      modalniYangila();
    };
    $("modal-yopish").onclick = () => (modal.style.display = "none");
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = "none"; };
  }

  // Saqlash
  $("btn-pk-saqlash").onclick = () => {
    const pk = $("sepolia-pk-input").value.trim();
    if (!pk.startsWith("0x") || pk.length !== 66) {
      alert("Noto'g'ri Private Key formati! (0x bilan boshlanadigan 66 ta belgi bo'lishi kerak)");
      return;
    }
    sepoliaPK = pk;
    localStorage.setItem("rwa_sepolia_pk", pk);
    toast("✓ Saqlandi", "Sepolia hamyoningiz saqlandi", "ok");
    modalniYangila();
    if (joriyTarmoq === "sepolia") location.reload();
  };

  // Yangi hamyon yaratish
  $("btn-pk-yangi").onclick = () => {
    if (confirm("Yangi tasodifiy Sepolia hamyoni yaratilsinmi?")) {
      const w = ethers.Wallet.createRandom();
      sepoliaPK = w.privateKey;
      localStorage.setItem("rwa_sepolia_pk", sepoliaPK);
      toast("✓ Yangi hamyon yaratildi", `${w.address}`, "ok");
      modalniYangila();
      if (joriyTarmoq === "sepolia") location.reload();
    }
  };

  // Sepolia ga deploy qilish
  $("btn-deploy-sepolia").onclick = async () => {
    const holatEl = $("deploy-holat");
    holatEl.style.display = "block";
    holatEl.textContent = "🚀 Sepolia tarmog'iga deploy jarayoni boshlandi...\n(Taxminan 30-60 soniya vaqt oladi, iltimos kuting...)";
    $("btn-deploy-sepolia").disabled = true;
    try {
      const res = await fetch("/api/deploy-sepolia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ privateKey: sepoliaPK })
      });
      const data = await res.json();
      if (data.success) {
        holatEl.textContent = "✓ Muvaffaqiyatli yakunlandi!\n\n" + data.log;
        toast("✓ Deploy muvaffaqiyatli!", "Sepolia tarmog'iga o'tilmoqda...", "ok");
        localStorage.setItem("rwa_tarmoq", "sepolia");
        setTimeout(() => location.reload(), 3000);
      } else {
        holatEl.textContent = "✕ Xatolik yuz berdi:\n\n" + data.error;
        toast("Deploy xatosi", data.error, "xato", 15000);
      }
    } catch (err) {
      holatEl.textContent = "✕ Xatolik: " + err.message;
      toast("Xatolik", err.message, "xato");
    } finally {
      $("btn-deploy-sepolia").disabled = false;
    }
  };

  try { window.PASPORT = await (await fetch("pasport.json")).json(); } catch {}
  $("p-hujjatlar").innerHTML = (C.obyekt.hujjatlar || []).map((h) =>
    `<div class="hujjat"><span class="f">${h.nom.split(".").pop().toUpperCase()}</span><div><b>${h.nom.replace(/^\d_/, "").replace(/_/g, " ").replace(/\.\w+$/, "")}</b><code>ipfs://${h.cid}</code></div></div>`).join("");

  tabTanla("investor");
  await yangila();
  provider.on("block", () => yangila());
}

boshlash();
