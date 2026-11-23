// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title KYCReestr — tekshiruvdan (KYC/AML) o'tgan manzillar ro'yxati (whitelist)
/// @notice Shaxsga doir ma'lumotlar zanjirga YOZILMAYDI. Zanjirda faqat:
///         amal qilish muddati, yurisdiksiya kodi va off-chain KYC yozuvining xeshi saqlanadi.
///         (Shaxsga doir ma'lumotlar to'g'risidagi qonun va AML talablari: ma'lumot provayder bazasida qoladi.)
contract KYCReestr is AccessControl {
    bytes32 public constant KYC_AGENT = keccak256("KYC_AGENT");

    struct Investor {
        uint64 muddat;     // KYC amal qilish muddati (unix vaqt); 0 — ro'yxatda yo'q
        uint16 davlat;     // ISO 3166-1 raqamli kodi: 860 = O'zbekiston
        bytes32 kycXesh;   // off-chain KYC hujjatlari to'plamining keccak256 xeshi (audit izi)
    }

    mapping(address => Investor) private _r;

    event Qoshildi(address indexed manzil, uint64 muddat, uint16 davlat, bytes32 kycXesh);
    event OlibTashlandi(address indexed manzil);

    error NolManzil();
    error MuddatOtganVaqt();

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(KYC_AGENT, admin);
    }

    /// @notice KYC agenti (litsenziyalangan provayder) investorni ro'yxatga qo'shadi yoki yangilaydi
    function qoshish(address manzil, uint64 muddat, uint16 davlat, bytes32 kycXesh) public onlyRole(KYC_AGENT) {
        if (manzil == address(0)) revert NolManzil();
        if (muddat <= block.timestamp) revert MuddatOtganVaqt();
        _r[manzil] = Investor(muddat, davlat, kycXesh);
        emit Qoshildi(manzil, muddat, davlat, kycXesh);
    }

    /// @notice Bir tranzaksiyada bir nechta investor (gazni tejash uchun)
    function qoshishKop(address[] calldata m, uint64 muddat, uint16 davlat, bytes32[] calldata x) external {
        require(m.length == x.length, "Uzunliklar teng emas");
        for (uint256 i; i < m.length; ++i) qoshish(m[i], muddat, davlat, x[i]);
    }

    /// @notice Investorni ro'yxatdan chiqarish (masalan, AML shubhasi yoki mijoz iltimosi)
    function olibTashlash(address manzil) external onlyRole(KYC_AGENT) {
        delete _r[manzil];
        emit OlibTashlandi(manzil);
    }

    /// @return true — manzil ro'yxatda va KYC muddati o'tmagan
    function tasdiqlangan(address manzil) external view returns (bool) {
        return _r[manzil].muddat > block.timestamp;
    }

    function malumot(address manzil) external view returns (Investor memory) {
        return _r[manzil];
    }
}
