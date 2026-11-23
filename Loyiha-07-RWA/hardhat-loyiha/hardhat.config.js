// 7-loyiha · Hardhat sozlamalari
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  gasReporter: {
    enabled: process.env.REPORT_GAS === "true",
    currency: "USD",
    outputFile: process.env.GAS_FAYL,
    noColors: !!process.env.GAS_FAYL,
  },
  networks: {
    // Sepolia ga joylash uchun (ixtiyoriy): .env o'rniga muhit o'zgaruvchilari, yopiq kalitni kodga yozmang!
    sepolia: {
      url: process.env.SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com",
      accounts: process.env.OQUV_KALIT ? [process.env.OQUV_KALIT] : [],
    },
  },
};
