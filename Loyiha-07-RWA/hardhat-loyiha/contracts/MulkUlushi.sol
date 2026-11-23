// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {ERC1155Supply} from "@openzeppelin/contracts/token/ERC1155/extensions/ERC1155Supply.sol";
import {ERC1155Pausable} from "@openzeppelin/contracts/token/ERC1155/extensions/ERC1155Pausable.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";

interface IKYCReestr {
    function tasdiqlangan(address manzil) external view returns (bool);
}

/// @title MulkUlushi — ko'chmas mulkni ulushli tokenlashtirish (RWA, ERC-1155)
/// @notice Har bir tokenId = bitta ko'chmas mulk ob'ekti; 1 token = ob'ektning 1/jamiUlush qismi.
///   Hayotiy sikl: taklif (emitent) → huquqiy tekshiruv (huquqshunos) → tokenlashtirish (bir martalik emissiya).
///   Transfer faqat KYC ro'yxatidagi manzillar orasida. Ijara daromadi to'lov tokenida (so'm-stablecoin)
///   kiritiladi va ulushlarga mutanosib "pull" usulida taqsimlanadi (FK 220-modda: daromad ulushga mutanosib).
contract MulkUlushi is ERC1155Supply, ERC1155Pausable, AccessControl, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using SafeCast for uint256;
    using SafeCast for int256;

    // ───────── Rollar (vakolatlar ajratilgan: emitent o'z ob'ektini o'zi tasdiqlay olmaydi) ─────────
    bytes32 public constant EMITENT = keccak256("EMITENT");       // ob'ekt egasi / boshqaruvchi kompaniya (SPV)
    bytes32 public constant HUQUQSHUNOS = keccak256("HUQUQSHUNOS"); // hujjatlarni tekshiruvchi (notarius, yurist)
    bytes32 public constant REGULATOR = keccak256("REGULATOR");   // sud qarori / AML bo'yicha muzlatish, majburiy o'tkazma

    enum Holat { Yoq, Taklif, Tasdiqlangan, Rad, Tokenlashgan }

    struct Obyekt {
        string kadastrRaqami;   // davlat reyestridagi kadastr raqami
        string pasportCID;      // IPFS dagi ob'ekt pasporti (ERC-1155 metadata JSON) CID'i
        bytes32 hujjatlarIldizi; // huquqiy hujjatlar xeshlarining Merkle ildizi (hujjat almashtirilsa — aniqlanadi)
        uint256 jamiUlush;      // nechta ulushga bo'linadi
        uint256 baho;           // mustaqil baholovchi bahosi (to'lov tokeni birligida)
        address emitent;        // ulushlar chiqariladigan manzil (SPV)
        Holat holat;
    }

    struct Sotuv { uint256 narx; uint256 qoldiq; } // birlamchi sotuv: 1 ulush narxi va sotuvdagi miqdor

    IKYCReestr public immutable kyc;
    IERC20 public immutable tolovTokeni;

    uint256 public obyektlarSoni;
    mapping(uint256 => Obyekt) private _obyekt;
    mapping(uint256 => Sotuv) public sotuv;
    mapping(address => bool) public muzlatilgan;

    // ───────── Dividend hisobi ("magnified dividend per share", ERC-2222 g'oyasi) ─────────
    // olinishiMumkin = (mps * balans + tuzatish) / MAG − olingan
    uint256 private constant MAG = 2 ** 128;
    mapping(uint256 => uint256) private _mps;                          // id → ulushga to'g'ri keladigan daromad × MAG
    mapping(uint256 => mapping(address => int256)) private _tuzatish;  // transferlarda tarixiy daromadni saqlash
    mapping(uint256 => mapping(address => uint256)) public olingan;    // id → manzil → yechib olingan summa
    mapping(uint256 => uint256) public jamiDaromad;                    // id → jami kiritilgan ijara daromadi

    bool private _majburiy; // regulyator o'tkazmasi paytida jo'natuvchi uchun KYC/muzlatish tekshiruvi o'tkazib yuboriladi

    // ───────── Hodisalar ─────────
    event ObyektTaklifEtildi(uint256 indexed id, string kadastrRaqami, string pasportCID, uint256 jamiUlush, uint256 baho);
    event HuquqiyTekshiruv(uint256 indexed id, address indexed huquqshunos, bool tasdiq, string izoh);
    event Tokenlashtirildi(uint256 indexed id, address indexed emitent, uint256 jamiUlush);
    event PasportYangilandi(uint256 indexed id, string eskiCID, string yangiCID, bytes32 hujjatlarIldizi);
    event SotuvOchildi(uint256 indexed id, uint256 narx, uint256 miqdor);
    event UlushSotildi(uint256 indexed id, address indexed xaridor, uint256 miqdor, uint256 summa);
    event IjaraKiritildi(uint256 indexed id, address indexed kirituvchi, uint256 summa, string davr);
    event DaromadOlindi(uint256 indexed id, address indexed egasi, uint256 summa);
    event Muzlatildi(address indexed manzil, bool holat, string asos);
    event MajburiyOtkazma(address indexed kimdan, address indexed kimga, uint256 indexed id, uint256 miqdor, string asos);

    // ───────── Xatolar ─────────
    error KYCdanOtmagan(address manzil);
    error ManzilMuzlatilgan(address manzil);
    error NotogriHolat(uint256 id, Holat joriy);
    error EmitentEmas(uint256 id);
    error NolQiymat();
    error SotuvdaYetarliEmas(uint256 qoldiq);
    error DaromadYoq();

    constructor(address admin, IKYCReestr kyc_, IERC20 tolovTokeni_) ERC1155("") {
        kyc = kyc_;
        tolovTokeni = tolovTokeni_;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ═════════════════ 1. Ob'ekt hayotiy sikli ═════════════════

    /// @notice Emitent ob'ektni taklif qiladi: kadastr raqami, IPFS pasporti, hujjatlar Merkle ildizi
    function obyektTaklif(
        string calldata kadastrRaqami,
        string calldata pasportCID,
        bytes32 hujjatlarIldizi,
        uint256 jamiUlush,
        uint256 baho
    ) external onlyRole(EMITENT) returns (uint256 id) {
        if (jamiUlush == 0 || baho == 0 || hujjatlarIldizi == bytes32(0) || bytes(pasportCID).length == 0) revert NolQiymat();
        id = ++obyektlarSoni;
        _obyekt[id] = Obyekt(kadastrRaqami, pasportCID, hujjatlarIldizi, jamiUlush, baho, msg.sender, Holat.Taklif);
        emit ObyektTaklifEtildi(id, kadastrRaqami, pasportCID, jamiUlush, baho);
    }

    /// @notice Huquqshunos hujjatlarni (kadastr ko'chirmasi, mulk huquqi guvohnomasi, taqiq yo'qligi) tekshiradi
    function huquqiyTekshiruv(uint256 id, bool tasdiq, string calldata izoh) external onlyRole(HUQUQSHUNOS) {
        Obyekt storage o = _obyekt[id];
        if (o.holat != Holat.Taklif) revert NotogriHolat(id, o.holat);
        o.holat = tasdiq ? Holat.Tasdiqlangan : Holat.Rad;
        emit HuquqiyTekshiruv(id, msg.sender, tasdiq, izoh);
    }

    /// @notice Tasdiqlangan ob'ekt uchun barcha ulushlar BIR MARTA emitentga chiqariladi (keyin qo'shimcha emissiya yo'q)
    function tokenlashtirish(uint256 id) external {
        Obyekt storage o = _obyekt[id];
        if (msg.sender != o.emitent || !hasRole(EMITENT, msg.sender)) revert EmitentEmas(id);
        if (o.holat != Holat.Tasdiqlangan) revert NotogriHolat(id, o.holat);
        o.holat = Holat.Tokenlashgan;
        _mint(o.emitent, id, o.jamiUlush, "");
        emit Tokenlashtirildi(id, o.emitent, o.jamiUlush);
    }

    /// @notice Pasport yangilanadi (masalan, yangi baholash yoki ijara shartnomasi). Tarix hodisalarda saqlanadi.
    function pasportYangilash(uint256 id, string calldata yangiCID, bytes32 yangiIldiz) external onlyRole(HUQUQSHUNOS) {
        Obyekt storage o = _obyekt[id];
        if (o.holat == Holat.Yoq) revert NotogriHolat(id, o.holat);
        if (bytes(yangiCID).length == 0 || yangiIldiz == bytes32(0)) revert NolQiymat();
        emit PasportYangilandi(id, o.pasportCID, yangiCID, yangiIldiz);
        o.pasportCID = yangiCID;
        o.hujjatlarIldizi = yangiIldiz;
    }

    function obyekt(uint256 id) external view returns (Obyekt memory) { return _obyekt[id]; }

    /// @notice ERC-1155 metadata: har bir ob'ekt uchun o'z IPFS pasporti
    function uri(uint256 id) public view override returns (string memory) {
        return string.concat("ipfs://", _obyekt[id].pasportCID);
    }

    // ═════════════════ 2. Birlamchi sotuv (kichik investor uchun past kirish chegarasi) ═════════════════

    function sotuvgaQoyish(uint256 id, uint256 narx, uint256 miqdor) external {
        Obyekt storage o = _obyekt[id];
        if (msg.sender != o.emitent) revert EmitentEmas(id);
        if (o.holat != Holat.Tokenlashgan) revert NotogriHolat(id, o.holat);
        if (narx == 0 || miqdor > balanceOf(o.emitent, id)) revert NolQiymat();
        sotuv[id] = Sotuv(narx, miqdor);
        emit SotuvOchildi(id, narx, miqdor);
    }

    /// @notice Investor ulush sotib oladi: to'lov emitentga, ulush investorga. KYC tekshiruvi _update ichida.
    function sotibOlish(uint256 id, uint256 miqdor) external nonReentrant whenNotPaused {
        Sotuv storage s = sotuv[id];
        if (miqdor == 0) revert NolQiymat();
        if (miqdor > s.qoldiq) revert SotuvdaYetarliEmas(s.qoldiq);
        s.qoldiq -= miqdor;
        uint256 summa = miqdor * s.narx;
        address emitent = _obyekt[id].emitent;
        tolovTokeni.safeTransferFrom(msg.sender, emitent, summa);
        _safeTransferFrom(emitent, msg.sender, id, miqdor, "");
        emit UlushSotildi(id, msg.sender, miqdor, summa);
    }

    // ═════════════════ 3. Ijara daromadini taqsimlash (dividend) ═════════════════

    /// @notice Boshqaruvchi ijara daromadini kiritadi; summa barcha ulush egalariga mutanosib taqsimlanadi.
    ///         Hisob O(1): egalar soni qancha bo'lishidan qat'i nazar gaz bir xil (sikl yo'q).
    function ijaraKiritish(uint256 id, uint256 summa, string calldata davr) external onlyRole(EMITENT) nonReentrant {
        if (summa == 0) revert NolQiymat();
        uint256 jami = totalSupply(id);
        if (jami == 0) revert NotogriHolat(id, _obyekt[id].holat);
        tolovTokeni.safeTransferFrom(msg.sender, address(this), summa);
        _mps[id] += (summa * MAG) / jami;
        jamiDaromad[id] += summa;
        emit IjaraKiritildi(id, msg.sender, summa, davr);
    }

    /// @notice Manzil hali yechib olmagan daromad
    function olinishiMumkin(uint256 id, address egasi) public view returns (uint256) {
        int256 jamlangan = (_mps[id] * balanceOf(egasi, id)).toInt256() + _tuzatish[id][egasi];
        return jamlangan.toUint256() / MAG - olingan[id][egasi];
    }

    /// @notice Ulush egasi o'z daromadini yechib oladi ("pull" — reentrancy va gaz DoS xavfidan himoya)
    function daromadniOlish(uint256 id) external nonReentrant {
        if (muzlatilgan[msg.sender]) revert ManzilMuzlatilgan(msg.sender);
        uint256 summa = olinishiMumkin(id, msg.sender);
        if (summa == 0) revert DaromadYoq();
        olingan[id][msg.sender] += summa;          // avval holat (checks-effects-interactions)
        tolovTokeni.safeTransfer(msg.sender, summa); // keyin tashqi chaqiruv
        emit DaromadOlindi(id, msg.sender, summa);
    }

    // ═════════════════ 4. Regulyator vakolatlari ═════════════════

    function muzlatish(address manzil, bool holat, string calldata asos) external onlyRole(REGULATOR) {
        muzlatilgan[manzil] = holat;
        emit Muzlatildi(manzil, holat, asos);
    }

    /// @notice Sud qarori / meros / yo'qolgan kalit holatida ulushni majburan o'tkazish. Qabul qiluvchi KYC dan o'tgan bo'lishi shart.
    ///         Yig'ilgan, lekin olinmagan daromad ulush bilan birga yangi egaga o'tadi.
    function majburiyOtkazma(address kimdan, address kimga, uint256 id, uint256 miqdor, string calldata asos)
        external onlyRole(REGULATOR) nonReentrant
    {
        uint256 olinmagan = olinishiMumkin(id, kimdan);
        _majburiy = true;
        _safeTransferFrom(kimdan, kimga, id, miqdor, "");
        _majburiy = false;
        // Olinmagan daromadning o'tkazilgan ulushga to'g'ri keladigan qismini yangi egaga ko'chirish
        uint256 balansOldin = balanceOf(kimdan, id) + miqdor;
        uint256 kochadi = (olinmagan * miqdor) / balansOldin;
        if (kochadi > 0) {
            int256 k = (kochadi * MAG).toInt256();
            _tuzatish[id][kimdan] -= k;
            _tuzatish[id][kimga] += k;
        }
        emit MajburiyOtkazma(kimdan, kimga, id, miqdor, asos);
    }

    function toxtatish() external onlyRole(DEFAULT_ADMIN_ROLE) { _pause(); }
    function davomEttirish() external onlyRole(DEFAULT_ADMIN_ROLE) { _unpause(); }

    // ═════════════════ 5. Transfer cheklovi va dividend tuzatishlari ═════════════════

    function _update(address from, address to, uint256[] memory ids, uint256[] memory values)
        internal override(ERC1155Supply, ERC1155Pausable)
    {
        if (from != address(0) && !_majburiy) {
            if (!kyc.tasdiqlangan(from)) revert KYCdanOtmagan(from);
            if (muzlatilgan[from]) revert ManzilMuzlatilgan(from);
        }
        if (to != address(0)) {
            if (!kyc.tasdiqlangan(to)) revert KYCdanOtmagan(to);
            if (muzlatilgan[to]) revert ManzilMuzlatilgan(to);
        }
        super._update(from, to, ids, values);
        // Ulush ko'chganda o'tmishdagi daromad eski egada qoladi, kelajakdagisi yangi egaga o'tadi
        for (uint256 i; i < ids.length; ++i) {
            int256 t = (_mps[ids[i]] * values[i]).toInt256();
            if (from != address(0)) _tuzatish[ids[i]][from] += t;
            if (to != address(0)) _tuzatish[ids[i]][to] -= t;
        }
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC1155, AccessControl) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
