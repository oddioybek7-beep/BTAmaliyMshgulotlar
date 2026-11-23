// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title TestSom — FAQAT sinov uchun so'mga bog'langan stablecoin modeli (tUZS, 2 xona = tiyin)
/// @dev Haqiqiy loyihada bu o'rinda PQ-359 bo'yicha "regulyator qumdoni"da chiqarilgan so'm-stablecoin bo'ladi.
contract TestSom is ERC20 {
    constructor() ERC20("Test So'm", "tUZS") {}
    function decimals() public pure override returns (uint8) { return 2; }
    function mint(address to, uint256 summa) external { _mint(to, summa); } // sinov tarmog'ida hamma chiqara oladi
}
