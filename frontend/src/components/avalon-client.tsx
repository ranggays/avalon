"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { ChevronDown, ExternalLink, Info, Menu, WalletCards, X } from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import styles from "@/app/app/avalon.module.css";
import { executeAvalonAction, fetchAvalonPositions, isAvalonSymbol, requestAvalonFaucet } from "@/lib/avalon-client";
import type { AvalonSymbol } from "@/lib/avalon-client";

type Mode = "LEND" | "UNIFIED BORROW";
type QuickFilter = "ALL" | "ACTIVE" | "IN WALLET" | "REWARDS" | "E-MODE";
type GroupName = "Blue Chip" | "Stablecoins" | "SOL / LST" | "Bitcoin" | "Rate Products" | "Ecosystem" | "Governance" | "Memes";
type OpenSelect = "venues" | "groups" | null;
type SupplyVenue = {
  name: string;
  detail: string;
  apy: string;
  weight: string;
  amount: string;
  value: string;
  icon: string;
};
type SupplyModalState = {
  action: "supply" | "withdraw" | "borrow" | "repay";
  market: Market;
  venue: SupplyVenue;
};
type AccountPosition = {
  supplied?: string;
  suppliedValue?: string;
  borrowed?: string;
  borrowedValue?: string;
  wallet?: string;
  walletValue?: string;
  collateralValue?: string;
  collateralContributionValue?: string;
  debtValue?: string;
  availableBorrowValue?: string;
  health?: string;
  netApy?: string;
  venue?: string;
  reserveSupplied?: string;
  reserveSuppliedValue?: string;
  reserveBorrowed?: string;
  reserveBorrowedValue?: string;
  supplyApy?: string;
  borrowApy?: string;
  ltv?: string;
  liquidationThreshold?: string;
  utilization?: string;
  depositCap?: string;
  borrowCap?: string;
  price?: string;
  oracle?: string;
  fundingHint?: string;
  decimals?: number;
  priceUsd?: number;
  ltvBps?: number;
  liquidationThresholdBps?: number;
  suppliedAmount?: number;
  borrowedAmount?: number;
  walletAmount?: number;
  reserveSuppliedAmount?: number;
  reserveBorrowedAmount?: number;
  collateralContributionUsd?: number;
  totalCollateralUsd?: number;
  totalDebtUsd?: number;
  availableBorrowUsd?: number;
};

type Market = {
  symbol: string;
  group: GroupName;
  apyPrefix?: string;
  apy: string;
  weightPrefix?: string;
  weight: string;
  amount: string;
  value: string;
  borrowAmount?: string;
  borrowValue?: string;
  price?: string;
  icon?: string;
  accent: "navy" | "orange" | "blue" | "gold" | "black" | "teal" | "green" | "lime" | "purple";
  reward?: boolean;
  emode?: boolean;
};

const modes: Mode[] = ["LEND", "UNIFIED BORROW"];
const quickFilters: QuickFilter[] = ["ALL", "ACTIVE", "IN WALLET"];
const venueOptions = ["AVALON"];
const groupOptions = ["ALL ASSET GROUPS", "BLUE CHIP", "STABLECOINS", "SOL / LST", "BITCOIN"];
const v1MarketSymbols = new Set(["SOL", "USDC"]);

const initialAccountPositions: Record<string, AccountPosition> = {};

const markets: Market[] = [
  {
    symbol: "SOL",
    group: "Blue Chip",
    apyPrefix: "Up to",
    apy: "5.08%",
    weightPrefix: "Up to",
    weight: "80.00%",
    amount: "96.85k",
    value: "$7.97m",
    borrowAmount: "82.97k",
    borrowValue: "$6.82m",
    price: "$82.25",
    accent: "navy",
    reward: true,
  },
  {
    symbol: "WBTC",
    group: "Blue Chip",
    apy: "0.28%",
    weight: "50.00%",
    amount: "16.6896",
    value: "$1.23m",
    borrowAmount: "2.512",
    borrowValue: "$184.4k",
    price: "$73.41k",
    accent: "orange",
  },
  {
    symbol: "ETH",
    group: "Blue Chip",
    apy: "0.31%",
    weight: "50.00%",
    amount: "428.4739",
    value: "$862.83k",
    borrowAmount: "67.395",
    borrowValue: "$135.57k",
    price: "$2.01k",
    accent: "navy",
  },
  {
    symbol: "ZBTC",
    group: "Blue Chip",
    apy: "0.0041%",
    weight: "75.00%",
    amount: "10.7275",
    value: "$787.91k",
    borrowAmount: "0.4862",
    borrowValue: "$35.69k",
    price: "$73.41k",
    accent: "purple",
    emode: true,
  },
  {
    symbol: "CBBTC",
    group: "Blue Chip",
    apy: "0.0145%",
    weight: "82.00%",
    amount: "9.5751",
    value: "$703.27k",
    borrowAmount: "0.3154",
    borrowValue: "$23.16k",
    price: "$73.41k",
    accent: "blue",
    emode: true,
  },
  {
    symbol: "XBTC",
    group: "Blue Chip",
    apy: "0.0004%",
    weight: "82.00%",
    amount: "0.2234",
    value: "$16.41k",
    borrowAmount: "0.00333",
    borrowValue: "$244.728",
    price: "$73.41k",
    accent: "black",
    emode: true,
  },
  {
    symbol: "USDC",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "8.86%",
    weightPrefix: "Up to",
    weight: "100.00%",
    amount: "9.07m",
    value: "$9.07m",
    borrowAmount: "8.63m",
    borrowValue: "$8.63m",
    price: "$1.00",
    icon: "/app/tokens/usdc.png",
    accent: "blue",
    reward: true,
    emode: true,
  },
  {
    symbol: "USDT",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "17.10%",
    weightPrefix: "Up to",
    weight: "100.00%",
    amount: "3.96m",
    value: "$3.96m",
    borrowAmount: "3.76m",
    borrowValue: "$3.76m",
    price: "$1.00",
    accent: "teal",
    reward: true,
  },
  {
    symbol: "USDS",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "6.72%",
    weightPrefix: "Up to",
    weight: "90.00%",
    amount: "866.97k",
    value: "$866.78k",
    borrowAmount: "708.05k",
    borrowValue: "$707.92k",
    price: "$1.00",
    icon: "/app/tokens/usds.png",
    accent: "orange",
    reward: true,
  },
  {
    symbol: "CASH",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "4.99%",
    weightPrefix: "Up to",
    weight: "85.00%",
    amount: "377.95k",
    value: "$377.95k",
    borrowAmount: "17.28k",
    borrowValue: "$17.28k",
    accent: "gold",
  },
  {
    symbol: "PYUSD",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "5.45%",
    weightPrefix: "Up to",
    weight: "90.00%",
    amount: "208.87k",
    value: "$208.88k",
    borrowAmount: "164.38k",
    borrowValue: "$164.39k",
    price: "$1.00",
    accent: "blue",
  },
  {
    symbol: "HYUSD",
    group: "Stablecoins",
    apy: "2.81%",
    weight: "55.00%",
    amount: "146.65k",
    value: "$146.39k",
    borrowAmount: "71.14k",
    borrowValue: "$71.02k",
    price: "$1.00",
    accent: "green",
  },
  {
    symbol: "USDG",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "7.93%",
    weightPrefix: "Up to",
    weight: "85.00%",
    amount: "92.3k",
    value: "$92.29k",
    borrowAmount: "72.17k",
    borrowValue: "$72.16k",
    accent: "lime",
  },
  {
    symbol: "JUPUSD",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "5.42%",
    weightPrefix: "Up to",
    weight: "90.00%",
    amount: "85.58k",
    value: "$85.52k",
    borrowAmount: "71.31k",
    borrowValue: "$71.26k",
    price: "$1.00",
    icon: "/app/tokens/jupusd.png",
    accent: "navy",
  },
  {
    symbol: "USD*",
    group: "Stablecoins",
    apy: "7.86%",
    weight: "55.00%",
    amount: "47.84k",
    value: "$51.09k",
    borrowAmount: "6.7706k",
    borrowValue: "$7.2302k",
    price: "$1.07",
    accent: "purple",
  },
  {
    symbol: "EURC",
    group: "Stablecoins",
    apyPrefix: "Up to",
    apy: "3.73%",
    weightPrefix: "Up to",
    weight: "55.00%",
    amount: "12.72k",
    value: "$14.83k",
    borrowAmount: "6.9142k",
    borrowValue: "$6.9043k",
    accent: "blue",
  },
  {
    symbol: "JITOSOL",
    group: "SOL / LST",
    apy: "5.76%",
    weight: "75.00%",
    amount: "68.98k",
    value: "$7.27m",
    accent: "green",
    emode: true,
  },
  {
    symbol: "MSOL",
    group: "SOL / LST",
    apyPrefix: "Up to",
    apy: "6.22%",
    weightPrefix: "Up to",
    weight: "65.00%",
    amount: "41.38k",
    value: "$4.7m",
    accent: "teal",
    emode: true,
  },
  {
    symbol: "JUPSOL",
    group: "SOL / LST",
    apy: "5.71%",
    weight: "65.00%",
    amount: "30.63k",
    value: "$3m",
    icon: "/app/tokens/jupusd.png",
    accent: "navy",
    emode: true,
  },
];

const tutorial = [
  {
    count: "001/005",
    title: "Welcome to Avalon",
    body: "Avalon v1 is a localnet lending market where you can supply SOL or USDC, then borrow against your supplied collateral.",
    action: "LEARN THE FLOW",
  },
  {
    count: "002/005",
    title: "Connect your wallet",
    body: "Use a localnet wallet funded by the bootstrap script. Avalon reads your token balances, obligation, reserve state, and risk data from localnet.",
    action: "CONTINUE",
  },
  {
    count: "003/005",
    title: "Supply collateral",
    body: "Open a supported market and supply test SOL or USDC. Your supplied balance becomes collateral and updates the market totals after confirmation.",
    action: "CONTINUE",
  },
  {
    count: "004/005",
    title: "Borrow safely",
    body: "Borrow within the available limit shown by Avalon. The app tracks debt, collateral value, health, utilization, caps, and token balances.",
    action: "CONTINUE",
  },
  {
    count: "005/005",
    title: "Repay or withdraw",
    body: "Repay debt when you are done, or withdraw supplied assets while your position stays healthy. V1 stays focused on Avalon-only localnet lending.",
    action: "START USING AVALON",
  },
];

function cx(...classes: Array<string | false | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function ProjectZeroApp() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [activeMode, setActiveMode] = useState<Mode>("LEND");
  const [activeQuickFilter, setActiveQuickFilter] = useState<QuickFilter>("ALL");
  const [tutorialIndex, setTutorialIndex] = useState(0);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [openSelect, setOpenSelect] = useState<OpenSelect>(null);
  const [selectedVenue, setSelectedVenue] = useState(venueOptions[0]);
  const [selectedGroup, setSelectedGroup] = useState(groupOptions[0]);
  const [supplyModal, setSupplyModal] = useState<SupplyModalState | null>(null);
  const [accountPositions, setAccountPositions] = useState<Record<string, AccountPosition>>(initialAccountPositions);
  const [transactionStatus, setTransactionStatus] = useState("");
  const [transactionError, setTransactionError] = useState("");
  const [isFaucetLoading, setIsFaucetLoading] = useState(false);

  const filteredMarkets = useMemo(() => {
    return markets.filter((market) => {
      if (!v1MarketSymbols.has(market.symbol)) return false;
      const position = accountPositions[market.symbol];
      if (activeQuickFilter === "ACTIVE") {
        if (activeMode === "LEND") return Boolean(position?.supplied || position?.borrowed);
        return Boolean(position?.borrowed || position?.supplied);
      }
      if (activeQuickFilter === "IN WALLET") return Boolean(position?.wallet);
      if (activeQuickFilter === "REWARDS") return market.reward;
      if (activeQuickFilter === "E-MODE") return market.emode;
      return true;
    });
  }, [accountPositions, activeMode, activeQuickFilter]);

  const groupedMarkets = useMemo(() => {
    return (activeMode === "LEND"
      ? (["Blue Chip", "Stablecoins", "SOL / LST", "Bitcoin", "Rate Products", "Ecosystem", "Governance", "Memes"] as GroupName[])
      : (["Blue Chip", "Stablecoins"] as GroupName[]))
      .map((group) => ({
        group,
        rows: filteredMarkets.filter((market) => market.group === group),
      }))
      .filter(({ rows }) => rows.length > 0);
  }, [activeMode, filteredMarkets]);

  const totalValueSecured = useMemo(() => {
    const total = Array.from(v1MarketSymbols).reduce((sum, symbol) => {
      const position = accountPositions[symbol];
      const reserveSuppliedAmount = position?.reserveSuppliedAmount ?? 0;
      const priceUsd = position?.priceUsd ?? 0;
      return sum + reserveSuppliedAmount * priceUsd;
    }, 0);

    return total > 0 ? formatUsd(total) : "LOCALNET";
  }, [accountPositions]);

  const currentTutorial = tutorial[tutorialIndex];

  useEffect(() => {
    const previousBackground = document.body.style.background;
    const previousColor = document.body.style.color;

    document.documentElement.classList.add("avalon-app-page");
    document.body.classList.add("avalon-app-page");
    document.body.style.background = "#08090f";
    document.body.style.color = "#f6f7ff";

    return () => {
      document.documentElement.classList.remove("avalon-app-page");
      document.body.classList.remove("avalon-app-page");
      document.body.style.background = previousBackground;
      document.body.style.color = previousColor;
    };
  }, []);

  const refreshPositions = useCallback(async () => {
    if (!wallet.publicKey) {
      setAccountPositions({});
      return;
    }

    try {
      const positions = await fetchAvalonPositions(connection, wallet);
      setAccountPositions(positions);
    } catch (error) {
      setTransactionError(error instanceof Error ? error.message : "Could not load Avalon position.");
    }
  }, [connection, wallet]);

  useEffect(() => {
    let isActive = true;

    if (!wallet.publicKey) {
      const timeout = window.setTimeout(() => {
        if (isActive) setAccountPositions({});
      }, 0);
      return () => {
        isActive = false;
        window.clearTimeout(timeout);
      };
    }

    void fetchAvalonPositions(connection, wallet)
      .then((positions) => {
        if (isActive) setAccountPositions(positions);
      })
      .catch((error) => {
        if (isActive) setTransactionError(error instanceof Error ? error.message : "Could not load Avalon position.");
      });

    return () => {
      isActive = false;
    };
  }, [connection, wallet]);

  async function handleAvalonAction(modal: SupplyModalState, amount: string) {
    if (!isAvalonSymbol(modal.market.symbol)) return;

    try {
      setTransactionError("");
      setTransactionStatus(`Sending ${modal.action} transaction...`);
      await executeAvalonAction(connection, wallet, modal.action, modal.market.symbol, amount, setTransactionStatus);
      setTransactionStatus("Refreshing Avalon account...");
      await refreshPositions();
      setActiveQuickFilter("ACTIVE");
      setSupplyModal(null);
      setTransactionStatus("");
    } catch (error) {
      setTransactionStatus("");
      setTransactionError(error instanceof Error ? error.message : "Avalon transaction failed.");
    }
  }

  async function handleAvalonFaucet(symbol: AvalonSymbol) {
    if (!wallet.publicKey) {
      setTransactionError("Connect a wallet first.");
      return;
    }

    try {
      setIsFaucetLoading(true);
      setTransactionError("");
      setTransactionStatus(`Minting local ${symbol} test tokens...`);
      await requestAvalonFaucet(wallet.publicKey, symbol);
      setTransactionStatus("Refreshing Avalon balances...");
      await refreshPositions();
      setTransactionStatus("");
    } catch (error) {
      setTransactionStatus("");
      setTransactionError(error instanceof Error ? error.message : "Could not mint local test tokens.");
    } finally {
      setIsFaucetLoading(false);
    }
  }

  function advanceTutorial() {
    if (tutorialIndex >= tutorial.length - 1) {
      setIsTutorialOpen(false);
      return;
    }
    setTutorialIndex((value) => value + 1);
  }

  return (
    <main className={styles.shell}>
      <Header />

      <section className={styles.hero}>
        <div className={styles.tvs}>⌂ TOTAL VALUE SECURED: {totalValueSecured} ⌂</div>
        <h1>
          Avalon DeFi&#8209;Native
          <br />
          Lending Market
        </h1>
        <p>
          <span>Supply and borrow through Avalon localnet,</span>
          <br />
          <em>with live reserves, balances, and risk data</em>
        </p>
        <button className={styles.howButton} type="button" onClick={() => setIsTutorialOpen(true)}>
          HOW TO USE <ExternalLink size={13} />
        </button>
      </section>

      <section className={styles.controls} aria-label="Market controls">
        <div className={styles.modeGrid}>
          {modes.map((mode) => (
            <button
              className={cx(styles.modeButton, activeMode === mode && styles.modeButtonActive)}
              key={mode}
              type="button"
              onClick={() => setActiveMode(mode)}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className={styles.filterRow}>
          {activeMode === "LEND" ? (
            <div className={styles.selectWrap}>
              <button
                className={styles.selectButton}
                type="button"
                aria-expanded={openSelect === "venues"}
                onClick={() => setOpenSelect((value) => (value === "venues" ? null : "venues"))}
              >
                {selectedVenue} <ChevronDown size={13} />
              </button>
              {openSelect === "venues" ? (
                <div className={styles.selectMenu}>
                  {venueOptions.map((option) => (
                    <button
                      className={selectedVenue === option ? styles.selectOptionActive : undefined}
                      key={option}
                      type="button"
                      onClick={() => {
                        setSelectedVenue(option);
                        setOpenSelect(null);
                      }}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          <div className={styles.selectWrap}>
            <button
              className={styles.selectButton}
              type="button"
              aria-expanded={openSelect === "groups"}
              onClick={() => setOpenSelect((value) => (value === "groups" ? null : "groups"))}
            >
              {selectedGroup} <ChevronDown size={13} />
            </button>
            {openSelect === "groups" ? (
              <div className={styles.selectMenu}>
                {groupOptions.map((option) => (
                  <button
                    className={selectedGroup === option ? styles.selectOptionActive : undefined}
                    key={option}
                    type="button"
                    onClick={() => {
                      setSelectedGroup(option);
                      setOpenSelect(null);
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className={styles.quickRow}>
            {quickFilters.map((filter) => (
              <button
                className={cx(styles.quickButton, activeQuickFilter === filter && styles.quickButtonActive)}
                key={filter}
                type="button"
                onClick={() => setActiveQuickFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
          <div className={styles.searchTools}>
            <label>
              <span>⌕</span>
              <input placeholder="SEARCH ASSETS" />
            </label>
            {/* <button type="button">ϟ EXPLORE E-MODE PAIRS</button> */}
          </div>
        </div>
      </section>

      <section className={styles.v1Notice} aria-label="Avalon v1 status">
        <strong>AVALON V1 LOCALNET</strong>
        <span>Live protocol scope is SOL and USDC supply, withdraw, borrow, and repay. Cross-venue collateral stays disabled until v2.</span>
      </section>

      <section className={styles.marketStack} aria-label={`${activeMode} markets`}>
        {groupedMarkets.map(({ group, rows }) => (
          <MarketCard activeMode={activeMode} key={group} group={group} rows={rows} positions={accountPositions} onAction={setSupplyModal} />
        ))}
      </section>

      <Footer />

      {supplyModal ? (
        <SupplyModal
          modal={supplyModal}
          onClose={() => setSupplyModal(null)}
          position={accountPositions[supplyModal.market.symbol]}
          positions={accountPositions}
          status={transactionStatus}
          error={transactionError}
          isWalletConnected={Boolean(wallet.publicKey)}
          isFaucetLoading={isFaucetLoading}
          onComplete={(amount) => handleAvalonAction(supplyModal, amount)}
          onRequestFaucet={(symbol) => handleAvalonFaucet(symbol)}
        />
      ) : null}

      {isTutorialOpen ? (
        <div className={styles.modalLayer} role="presentation">
          <div className={styles.modalBackdrop} />
          <section className={styles.tutorialDialog} role="dialog" aria-modal="true" aria-labelledby="project-zero-tutorial-title">
            <span className={styles.tutorialCount}>{currentTutorial.count}</span>
            <div className={styles.tutorialLogo} aria-hidden="true">
              <Image src="/seo/favicon.ico" alt="" width={52} height={52} priority />
            </div>
            <h2 id="project-zero-tutorial-title">{currentTutorial.title}</h2>
            <p>{currentTutorial.body}</p>
            <button className={styles.tutorialAction} type="button" onClick={advanceTutorial}>
              {currentTutorial.action}
            </button>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function Header() {
  const [isMounted, setIsMounted] = useState(false);
  const [isWalletMenuOpen, setIsWalletMenuOpen] = useState(false);
  const [didCopyAddress, setDidCopyAddress] = useState(false);
  const wallet = useWallet();
  const { setVisible } = useWalletModal();
  const navItems = ["MARKETS", "STAKE", "PORTFOLIO"];
  const walletAddress = wallet.publicKey?.toBase58();
  const shortWalletAddress = walletAddress ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}` : "";

  useEffect(() => {
    const timeout = window.setTimeout(() => setIsMounted(true), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!isWalletMenuOpen) return;
    const closeMenu = () => setIsWalletMenuOpen(false);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, [isWalletMenuOpen]);

  async function copyWalletAddress() {
    if (!walletAddress) return;
    await navigator.clipboard.writeText(walletAddress);
    setDidCopyAddress(true);
    window.setTimeout(() => setDidCopyAddress(false), 1200);
  }

  return (
    <header className={styles.header}>
      <div className={styles.navShell}>
        <a className={styles.logo} href="/app" aria-label="Avalon">
          <span>Avalon</span>
          {/* <span className={styles.logoMark}>φ</span> */}
        </a>
        <nav className={styles.nav} aria-label="Primary navigation">
          {navItems.map((item) => (
            <a href="#markets" key={item}>
              {item}
            </a>
          ))}
        </nav>
        {isMounted ? (
          <div className={styles.walletMenu} onClick={(event) => event.stopPropagation()}>
            <button
              className={styles.signIn}
              type="button"
              aria-haspopup="menu"
              aria-expanded={isWalletMenuOpen}
              onClick={() => setIsWalletMenuOpen((value) => !value)}
            >
              {wallet.connected ? shortWalletAddress : "CONNECT WALLET"} <ChevronDown size={13} />
            </button>
            {isWalletMenuOpen ? (
              <div className={styles.walletDropdown} role="menu">
                <div className={styles.walletStatus}>
                  <span className={wallet.connected ? styles.walletConnected : styles.walletDisconnected}>
                    {wallet.connected ? "CONNECTED" : "DISCONNECTED"}
                  </span>
                  <strong>{wallet.connected ? wallet.wallet?.adapter.name ?? "LOCAL WALLET" : "NO WALLET"}</strong>
                  {walletAddress ? <small>{shortWalletAddress}</small> : <small>Connect a localnet wallet to transact.</small>}
                </div>
                {wallet.connected ? (
                  <>
                    <button type="button" role="menuitem" onClick={copyWalletAddress}>
                      {didCopyAddress ? "COPIED ADDRESS" : "COPY ADDRESS"}
                    </button>
                    <button type="button" role="menuitem" onClick={() => setVisible(true)}>
                      CHANGE WALLET
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        void wallet.disconnect();
                        setIsWalletMenuOpen(false);
                      }}
                    >
                      DISCONNECT
                    </button>
                  </>
                ) : (
                  <button type="button" role="menuitem" onClick={() => setVisible(true)}>
                    CONNECT WALLET
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <button className={styles.signIn} type="button" disabled>
            CONNECT WALLET
          </button>
        )}
        <button className={styles.menuButton} type="button" aria-label="Open menu">
          <Menu size={18} />
        </button>
      </div>
    </header>
  );
}

function MarketCard({
  activeMode,
  group,
  rows,
  positions,
  onAction,
}: {
  activeMode: Mode;
  group: GroupName;
  rows: Market[];
  positions: Record<string, AccountPosition>;
  onAction: (modal: SupplyModalState) => void;
}) {
  const desktopRows = rows;
  const mobileRows = group === "Blue Chip" ? rows.slice(0, 5) : rows.slice(0, 5);
  const [expandedSymbol, setExpandedSymbol] = useState<string | null>(group === "Blue Chip" && activeMode === "LEND" ? "SOL" : null);
  const maxMarketValueUsd = Math.max(...rows.map((row) => parseCurrency(activeMode === "UNIFIED BORROW" ? row.borrowValue ?? row.value : row.value)), 0);

  return (
    <article className={styles.marketCard} id="markets">
      <div className={styles.groupHeader}>
        <h2>{group}</h2>
        <span>+{rows.length}</span>
        <div className={styles.iconCluster} aria-hidden="true">
          {rows.slice(0, 4).map((row) => (
            <TokenIcon key={row.symbol} market={row} small />
          ))}
          {group === "Stablecoins" ? <b>+8</b> : null}
        </div>
      </div>

      <table className={styles.marketTable}>
        <thead>
          <tr>
            <th>{activeMode === "LEND" ? "ASSET / MARKET" : "ASSET"}</th>
            <th>APY</th>
            <th>{activeMode === "LEND" ? "WEIGHT" : "LTV"}</th>
            <th>{activeMode === "LEND" ? "TOTAL DEPOSITS" : "TOTAL BORROWS"}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {desktopRows.map((market) => {
            const isExpanded = activeMode === "LEND" && expandedSymbol === market.symbol;
            const position = positions[market.symbol];
            const activePositionValue = activeMode === "UNIFIED BORROW" ? position?.borrowedValue : position?.suppliedValue;
            const activePositionAmount = activeMode === "UNIFIED BORROW" ? position?.borrowed : position?.supplied;
            const displayApy = activeMode === "UNIFIED BORROW" ? position?.borrowApy ?? borrowApy(market) : position?.supplyApy ?? market.apy;
            const displayWeight = position?.ltv ?? (activeMode === "UNIFIED BORROW" ? borrowLtv(market) : market.weight);
            const marketAmount = activeMode === "UNIFIED BORROW" ? position?.reserveBorrowed ?? market.borrowAmount ?? market.amount : position?.reserveSupplied ?? market.amount;
            const marketValue = activeMode === "UNIFIED BORROW" ? position?.reserveBorrowedValue ?? market.borrowValue ?? market.value : position?.reserveSuppliedValue ?? market.value;
            const depositFill = getDepositFill({
              activeMode,
              market,
              position,
              activePositionAmount,
              activePositionValue,
              marketAmount,
              marketValue,
              maxMarketValueUsd,
            });

            return (
              <Fragment key={market.symbol}>
                <tr
                  className={cx(styles.desktopRow, activeMode === "LEND" && styles.clickableRow, isExpanded && styles.expandedAssetRow)}
                  onClick={() => {
                    if (activeMode === "LEND") {
                      setExpandedSymbol((value) => (value === market.symbol ? null : market.symbol));
                    }
                  }}
                >
                  <td>
                    <span className={styles.assetCell}>
                      <TokenIcon market={market} />
                      <span>
                        <a href="#markets">{market.symbol}</a>
                        <small>{activeMode === "LEND" ? "(VIEW MARKET)" : market.price}</small>
                        {position ? (
                          <span className={styles.positionTags}>
                            {position.supplied ? <b>SUPPLIED</b> : null}
                            {position.borrowed ? <b>BORROWED</b> : null}
                            {position.wallet ? <b>IN WALLET</b> : null}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </td>
                  <td>
                    {market.apyPrefix && !position?.supplyApy ? <small>{market.apyPrefix}</small> : null}
                    <strong className={activeMode === "UNIFIED BORROW" ? styles.borrowApy : undefined}>
                      {displayApy}
                    </strong>
                  </td>
                  <td>
                    {activeMode === "LEND" && market.weightPrefix && !position?.ltv ? <small>{market.weightPrefix}</small> : null}
                    <strong className={market.emode ? styles.emode : undefined}>
                      {displayWeight}
                    </strong>
                  </td>
                  <td>
                    <span className={styles.deposit}>
                      <i style={depositRingStyle(depositFill)} />
                      <span>
                        <strong>{activePositionAmount ?? marketAmount}</strong>
                        <small>
                          {activePositionValue
                            ? `${activeMode === "UNIFIED BORROW" ? "Your borrow" : "Your supply"} ${activePositionValue}`
                            : marketValue}
                        </small>
                        {position?.health ? <small className={styles.healthLine}>Health {position.health}</small> : null}
                      </span>
                    </span>
                  </td>
                  <td>
                    {activeMode === "UNIFIED BORROW" ? (
                      <span className={styles.rowAction}>
                        {position?.borrowed ? (
                          <button className={styles.secondaryActionButton} type="button" onClick={() => onAction({ action: "repay", market, venue: borrowVenueForMarket(market) })}>
                            REPAY
                          </button>
                        ) : null}
                        <button className={styles.borrowButton} type="button" onClick={() => onAction({ action: "borrow", market, venue: borrowVenueForMarket(market) })}>
                          BORROW
                        </button>
                      </span>
                    ) : (
                      <span className={styles.rowAction}>
                        {isExpanded ? (
                          <button className={styles.borrowAtButton} type="button" onClick={(event) => event.stopPropagation()}>
                            BORROW AT <span>{market.apy}</span>
                          </button>
                        ) : null}
                        <button
                          className={cx(styles.rowToggle, isExpanded && styles.rowToggleOpen)}
                          type="button"
                          aria-label={`${isExpanded ? "Collapse" : "Expand"} ${market.symbol}`}
                          aria-expanded={isExpanded}
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpandedSymbol((value) => (value === market.symbol ? null : market.symbol));
                          }}
                        >
                          <ChevronDown size={15} />
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
                {isExpanded ? <ExpandedMarketRows market={market} position={position} onAction={onAction} /> : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>

      <div className={styles.mobileRows}>
        {mobileRows.map((market) => (
          <button className={styles.mobileMarket} key={market.symbol} type="button">
            <TokenIcon market={market} />
            <strong>{market.symbol}</strong>
            <span>
              {market.apyPrefix ? "UP TO " : ""}
              {market.apy}
            </span>
          </button>
        ))}
      </div>

      <button className={styles.viewAll} type="button">
        VIEW ALL ASSETS <ChevronDown size={13} />
      </button>
    </article>
  );
}

function ExpandedMarketRows({ market, position, onAction }: { market: Market; position?: AccountPosition; onAction: (modal: SupplyModalState) => void }) {
  const venues: SupplyVenue[] = [
    {
      name: "AVALON",
      detail: "LOCAL V1",
      apy: position?.supplyApy ?? "0.00%",
      weight: position?.ltv ?? market.weight,
      amount: position?.reserveSupplied ?? "0",
      value: position?.reserveSuppliedValue ?? "$0.00",
      icon: "φ",
    },
  ];

  return venues.map((venue, index) => {
    const depositFill = getDepositFill({
      activeMode: "LEND",
      market,
      position,
      marketAmount: venue.amount,
      marketValue: venue.value,
      maxMarketValueUsd: parseCurrency(market.value),
    });

    return (
    <tr className={cx(styles.venueRow, index === venues.length - 1 && styles.venueRowLast)} key={`${market.symbol}-${venue.name}-${venue.detail || venue.apy}`}>
      <td>
        <span className={styles.assetCell}>
          <span className={cx(styles.tokenIcon, styles.venueIcon)}>{venue.icon}</span>
          <span>
            <a href="#markets">{venue.name}</a>
            {venue.detail ? <small>{venue.detail}</small> : null}
          </span>
        </span>
      </td>
      <td>
        <strong>{venue.apy}</strong>
      </td>
      <td>
        <strong className={styles.emode}>{venue.weight}</strong>
      </td>
      <td>
        <span className={styles.deposit}>
          <i style={depositRingStyle(depositFill)} />
          <span>
            <strong>{venue.amount}</strong>
            <small>{venue.value}</small>
          </span>
        </span>
      </td>
      <td>
        <span className={styles.rowAction}>
          {position?.supplied ? (
            <button className={styles.secondaryActionButton} type="button" onClick={() => onAction({ action: "withdraw", market, venue })}>
              WITHDRAW
            </button>
          ) : null}
          <button className={styles.supplyButton} type="button" onClick={() => onAction({ action: "supply", market, venue })}>
            SUPPLY
          </button>
        </span>
      </td>
    </tr>
    );
  });
}

function borrowVenueForMarket(market: Market): SupplyVenue {
  return {
    name: "AVALON",
    detail: "LOCAL V1",
    apy: "0.00%",
    weight: market.weight,
    amount: market.borrowAmount ?? "0",
    value: market.borrowValue ?? "$0.00",
    icon: "φ",
  };
}

function SupplyModal({
  modal,
  onClose,
  onComplete,
  position,
  positions,
  status,
  error,
  isWalletConnected,
  isFaucetLoading,
  onRequestFaucet,
}: {
  modal: SupplyModalState;
  onClose: () => void;
  onComplete: (amount: string) => Promise<void>;
  position?: AccountPosition;
  positions: Record<string, AccountPosition>;
  status: string;
  error: string;
  isWalletConnected: boolean;
  isFaucetLoading: boolean;
  onRequestFaucet: (symbol: AvalonSymbol) => Promise<void>;
}) {
  const [isLoopOpen, setIsLoopOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isCollateralSelectOpen, setIsCollateralSelectOpen] = useState(false);
  const [selectedCollateralSymbol, setSelectedCollateralSymbol] = useState<AvalonSymbol | null>(null);
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { market, venue } = modal;
  const isBorrowSide = modal.action === "borrow" || modal.action === "repay";
  const modalSymbol = isAvalonSymbol(market.symbol) ? market.symbol : null;
  const actionLabel = modal.action.toUpperCase();
  const price = position?.price ?? market.price ?? "$1.00";
  const priceUsd = position?.priceUsd ?? parseCurrency(price);
  const ltvBps = position?.ltvBps ?? parsePercentToBps(venue.weight);
  const actionApy = isBorrowSide ? position?.borrowApy ?? venue.apy : position?.supplyApy ?? venue.apy;
  const yieldValue = isBorrowSide ? `- ${actionApy}` : actionApy;
  const utilization = position?.utilization ?? "0.00%";
  const actionCap = isBorrowSide ? position?.borrowCap ?? "0" : position?.depositCap ?? "0";
  const actionAmount = amount.trim() || (isBorrowSide ? "0.50" : "10.00");
  const enteredAmount = parseTokenAmount(amount);
  const actionValue = formatUsd(enteredAmount * priceUsd);
  const balanceLabel = isBorrowSide && modal.action === "repay" ? position?.borrowed ?? "0.00" : position?.wallet ?? "0.00";
  const totalCollateralUsd = position?.totalCollateralUsd ?? 0;
  const totalDebtUsd = position?.totalDebtUsd ?? 0;
  const availableBorrowUsd = position?.availableBorrowUsd ?? Math.max(totalCollateralUsd - totalDebtUsd, 0);
  const totalSupplied = position?.supplied ?? "0";
  const totalBorrowed = position?.borrowed ?? "0";
  const availableBorrow = formatUsd(availableBorrowUsd);
  const totalCollateral = formatUsd(totalCollateralUsd);
  const totalDebt = formatUsd(totalDebtUsd);
  const collateralImpactUsd = enteredAmount * priceUsd * ltvBps / 10_000;
  const debtImpactUsd = enteredAmount * priceUsd;
  const afterCollateralUsd =
    modal.action === "supply"
      ? totalCollateralUsd + collateralImpactUsd
      : modal.action === "withdraw"
        ? Math.max(totalCollateralUsd - collateralImpactUsd, 0)
        : totalCollateralUsd;
  const afterDebtUsd =
    modal.action === "borrow"
      ? totalDebtUsd + debtImpactUsd
      : modal.action === "repay"
        ? Math.max(totalDebtUsd - debtImpactUsd, 0)
        : totalDebtUsd;
  const modalHealth = position?.health ?? "100.00%";
  const previewHealth = formatHealthFromUsd(afterCollateralUsd, afterDebtUsd);
  const shouldPreviewHealth = modal.action === "borrow" || modal.action === "withdraw";
  const primaryHealthLabel = shouldPreviewHealth ? "AFTER HEALTH" : "HEALTH";
  const primaryHealth = shouldPreviewHealth ? previewHealth : modalHealth;
  const maxBorrowAmount = priceUsd > 0 ? availableBorrowUsd / priceUsd : 0;
  const maxBorrowLabel = `${formatTokenAmount(maxBorrowAmount)} ${market.symbol}`;
  const collateralOptions = useMemo(
    () =>
      (Object.entries(positions) as Array<[AvalonSymbol, AccountPosition]>)
        .filter(([, item]) => (item.suppliedAmount ?? 0) > 0)
        .map(([symbol, item]) => ({ symbol, position: item })),
    [positions],
  );
  const selectedCollateral =
    collateralOptions.find((option) => option.symbol === selectedCollateralSymbol) ?? collateralOptions[0];
  const shouldShowFaucet = isWalletConnected && (position?.fundingHint || balanceLabel === "0.00" || balanceLabel === "0");

  return (
    <div className={styles.supplyModalLayer} role="presentation">
      <button className={styles.supplyModalBackdrop} type="button" aria-label="Close supply modal" onClick={onClose} />
      <div className={styles.supplyModalGrid}>
        <div className={styles.supplyModalSpacer} />
        <section className={styles.supplyDialog} role="dialog" aria-modal="true" aria-labelledby="supply-modal-title">
          <div className={styles.supplyInputCard}>
            <div className={styles.supplyTopbar}>
              <button className={styles.supplyVenueButton} type="button">
                <span className={cx(styles.tokenIcon, styles.venueIcon)}>{venue.icon}</span>
                <strong>{venue.name}</strong>
                <span>{actionApy}</span>
                <ChevronDown size={14} />
              </button>
              <div className={styles.walletBalance}>
                <WalletCards size={16} />
                <span>{balanceLabel}</span>
              </div>
              <button className={styles.amountPreset} type="button" disabled>
                HALF
              </button>
              <button className={styles.amountPreset} type="button" disabled>
                MAX
              </button>
            </div>

            <div className={styles.supplyAssetRow}>
              <span className={styles.supplyAsset}>
                <TokenIcon market={market} />
                <strong id="supply-modal-title">{market.symbol}</strong>
              </span>
              <label className={styles.supplyAmount}>
                <span className={styles.srOnly}>{actionLabel.toLowerCase()} amount</span>
                <input inputMode="decimal" placeholder="0" value={amount} onChange={(event) => setAmount(event.target.value)} />
                <small>{amount.trim() ? actionValue : "$0.00"}</small>
              </label>
            </div>

            <button className={cx(styles.loopButton, isLoopOpen && styles.loopButtonOpen)} type="button" onClick={() => setIsLoopOpen((value) => !value)}>
              <Info size={14} />
              LOOP
              <ChevronDown size={15} />
            </button>
          </div>

          {isLoopOpen ? (
            <div className={styles.borrowingCard}>
              <h3>
                <i />
                {isBorrowSide ? "AVAILABLE COLLATERAL" : "BORROWING"}
              </h3>
              <div className={styles.borrowingRow}>
                {isBorrowSide ? (
                  <div className={styles.loopSelectWrap}>
                    <button type="button" aria-expanded={isCollateralSelectOpen} onClick={() => setIsCollateralSelectOpen((value) => !value)}>
                      {selectedCollateral?.symbol ?? "SELECT TOKEN"} <ChevronDown size={14} />
                    </button>
                    {isCollateralSelectOpen ? (
                      <div className={styles.loopSelectMenu}>
                        {collateralOptions.length > 0 ? (
                          collateralOptions.map((option) => (
                            <button
                              key={option.symbol}
                              type="button"
                              onClick={() => {
                                setSelectedCollateralSymbol(option.symbol);
                                setIsCollateralSelectOpen(false);
                              }}
                            >
                              {option.symbol}
                            </button>
                          ))
                        ) : (
                          <span>NO SUPPLIED COLLATERAL</span>
                        )}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <button type="button" disabled>
                    V1 BORROW AFTER SUPPLY <ChevronDown size={14} />
                  </button>
                )}
                <span>
                  <strong>{selectedCollateral ? formatTokenAmount(selectedCollateral.position.suppliedAmount ?? 0) : "0"}</strong>
                  <small>{selectedCollateral?.position.collateralContributionValue ?? "$0.00"} borrow power</small>
                </span>
              </div>
            </div>
          ) : null}

          <MetricCard label={primaryHealthLabel} value={primaryHealth} dotted />
          <MetricCard label="YIELD" value={yieldValue} tone={isBorrowSide ? "yellow" : "green"} />
          {position?.fundingHint && (modal.action === "supply" || modal.action === "repay") ? <p className={styles.transactionStatus}>{position.fundingHint}</p> : null}
          {shouldShowFaucet ? (
            <button className={styles.faucetButton} type="button" disabled={isFaucetLoading || isSubmitting || !modalSymbol} onClick={() => modalSymbol && onRequestFaucet(modalSymbol)}>
              {isFaucetLoading ? `MINTING LOCAL ${market.symbol}...` : `GET LOCAL ${market.symbol} TEST TOKENS`}
            </button>
          ) : null}

          <button
            className={styles.modalSupplyButton}
            disabled={!isWalletConnected || isSubmitting}
            type="button"
            onClick={async () => {
              try {
                setIsSubmitting(true);
                await onComplete(actionAmount);
              } finally {
                setIsSubmitting(false);
              }
            }}
          >
            {isWalletConnected ? (isSubmitting ? "CONFIRMING..." : actionLabel) : "CONNECT WALLET"}
          </button>
          {status ? <p className={styles.transactionStatus}>{status}</p> : null}
          {error ? <p className={styles.transactionError}>{error}</p> : null}

          <dl className={styles.supplySummary}>
            <div>
              <dt>{isBorrowSide ? "TOTAL BORROWED" : "TOTAL SUPPLIED"}</dt>
              <dd>{isBorrowSide ? totalBorrowed : totalSupplied}</dd>
            </div>
            <div>
              <dt>{primaryHealthLabel}</dt>
              <dd>{primaryHealth}</dd>
            </div>
            <div>
              <dt>{isBorrowSide ? "AVAILABLE BORROW" : "COLLATERAL VALUE"}</dt>
              <dd>{isBorrowSide ? availableBorrow : totalCollateral}</dd>
            </div>
          </dl>

          <button className={styles.detailsToggle} type="button" onClick={() => setIsDetailsOpen((value) => !value)}>
            {isDetailsOpen ? "HIDE DETAILS" : "SHOW DETAILS"} <ChevronDown size={14} />
          </button>
        </section>

        {isDetailsOpen ? (
          <aside className={styles.transactionDetails} aria-label="Transaction details">
            <div className={styles.detailsHeader}>
              <h3>Transaction Details</h3>
              <button type="button" aria-label="Close details panel" onClick={() => setIsDetailsOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <DetailsGroup
              title="ACCOUNT"
              rows={[
                [isBorrowSide ? "TOTAL BORROWED" : "TOTAL SUPPLIED", isBorrowSide ? totalBorrowed : totalSupplied],
                ["TOTAL COLLATERAL VALUE", totalCollateral],
                ["TOTAL DEBT VALUE", totalDebt],
                ["HEALTH", modalHealth],
                ["AFTER HEALTH", previewHealth],
                ["AVAILABLE BORROW", availableBorrow],
                ...(isBorrowSide ? ([["MAX BORROW", maxBorrowLabel]] as Array<[string, string]>) : []),
              ]}
            />
            <DetailsGroup
              title={isBorrowSide ? "BORROW BANK" : "DEPOSIT BANK"}
              rows={
                isBorrowSide
                  ? [
                      [`${market.symbol} PRICE`, price],
                      [`${market.symbol} BORROW APY`, actionApy, "yellow"],
                      [`${market.symbol} UTILIZATION`, utilization, "yellow"],
                      ["BORROW CAP", actionCap],
                      ["LTV", position?.ltv ?? venue.weight],
                      ["LIQUIDATION", position?.liquidationThreshold ?? "0.00%"],
                      ["ORACLE", position?.oracle ?? "LOCAL ADMIN PRICE"],
                    ]
                  : [
                      [`${market.symbol} PRICE`, price],
                      [`${market.symbol} SUPPLY APY`, actionApy, "green"],
                      [`${market.symbol} UTILIZATION`, utilization, "yellow"],
                      ["DEPOSIT CAP", actionCap],
                      ["LTV", position?.ltv ?? venue.weight],
                      ["LIQUIDATION", position?.liquidationThreshold ?? "0.00%"],
                      ["VENUE", venue.name],
                      ["ORACLE", position?.oracle ?? "LOCAL ADMIN PRICE"],
                    ]
              }
            />
          </aside>
        ) : (
          <div className={styles.supplyModalSpacer} />
        )}
      </div>
    </div>
  );
}

function MetricCard({ label, value, dotted = false, tone = "green" }: { label: string; value: string; dotted?: boolean; tone?: "green" | "yellow" }) {
  return (
    <div className={styles.metricCard}>
      <span>
        <i />
        {label}
      </span>
      <strong className={tone === "yellow" ? styles.metricYellow : undefined}>{value}</strong>
      {dotted ? <b aria-hidden="true">{Array.from({ length: 24 }).map((_, index) => <i key={index} />)}</b> : null}
    </div>
  );
}

function DetailsGroup({ title, rows }: { title: string; rows: Array<[string, string, ("green" | "yellow")?]> }) {
  return (
    <div className={styles.detailsGroup}>
      <p>{title}</p>
      <dl>
        {rows.map(([label, value, tone]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={tone === "green" ? styles.detailGreen : tone === "yellow" ? styles.detailYellow : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function borrowApy(market: Market) {
  const map: Partial<Record<string, string>> = {
    SOL: "5.05%",
    WBTC: "3.02%",
    ETH: "3.11%",
    ZBTC: "0.09%",
    CBBTC: "0.08%",
    XBTC: "0.04%",
    USDC: "9.74%",
    USDT: "8.18%",
    USDS: "16.39%",
    CASH: "8.36%",
    PYUSD: "7.95%",
    HYUSD: "6.24%",
    USDG: "11.04%",
    JUPUSD: "6.41%",
    "USD*": "0.91%",
  };

  return map[market.symbol] ?? market.apy;
}

function parseTokenAmount(amount: string) {
  const parsed = Number(amount.replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseCurrency(value: string) {
  const priceText = value.replace(/[$,]/g, "").toLowerCase();
  const parsed = parseCompactNumber(priceText);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseCompactNumber(value: string) {
  const normalized = value.replace(/,/g, "").trim().toLowerCase();
  const multiplier = normalized.endsWith("m") ? 1_000_000 : normalized.endsWith("k") ? 1_000 : 1;
  const numericText = multiplier === 1 ? normalized : normalized.slice(0, -1);
  return Number(numericText) * multiplier;
}

function parsePercentToBps(value: string) {
  const parsed = Number(value.replace("%", ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed * 100 : 0;
}

function formatUsd(value: number) {
  if (!Number.isFinite(value)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatTokenAmount(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: value >= 1 ? 4 : 6,
  }).format(value);
}

function formatHealthFromUsd(collateralUsd: number, debtUsd: number) {
  if (!Number.isFinite(collateralUsd) || !Number.isFinite(debtUsd) || debtUsd <= 0) return "100.00%";
  return `${((collateralUsd / debtUsd) * 100).toFixed(2)}%`;
}

function getDepositFill({
  activeMode,
  market,
  position,
  activePositionAmount,
  activePositionValue,
  marketAmount,
  marketValue,
  maxMarketValueUsd,
}: {
  activeMode: Mode;
  market: Market;
  position?: AccountPosition;
  activePositionAmount?: string;
  activePositionValue?: string;
  marketAmount: string;
  marketValue: string;
  maxMarketValueUsd: number;
}) {
  const priceUsd = (position?.priceUsd ?? parseCurrency(market.price ?? "$1.00")) || 1;
  const capAmount = parseTokenAmount(activeMode === "UNIFIED BORROW" ? position?.borrowCap ?? "" : position?.depositCap ?? "");
  const userAmount = parseTokenAmount(activePositionAmount ?? "");

  if (userAmount > 0 && capAmount > 0) {
    return toRingPercent(userAmount / capAmount);
  }

  const userValueUsd = parseCurrency(activePositionValue ?? "");
  if (userValueUsd > 0 && capAmount > 0) {
    return toRingPercent(userValueUsd / (capAmount * priceUsd));
  }

  const reserveAmount = activeMode === "UNIFIED BORROW" ? position?.reserveBorrowedAmount : position?.reserveSuppliedAmount;
  if (reserveAmount && reserveAmount > 0 && capAmount > 0) {
    return toRingPercent(reserveAmount / capAmount);
  }

  const marketAmountNumber = parseTokenAmount(marketAmount);
  if (marketAmountNumber > 0 && capAmount > 0) {
    return toRingPercent(marketAmountNumber / capAmount);
  }

  const marketValueUsd = parseCurrency(marketValue);
  if (marketValueUsd > 0 && maxMarketValueUsd > 0) {
    return toRingPercent(marketValueUsd / maxMarketValueUsd);
  }

  return 0;
}

function toRingPercent(ratio: number) {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0;
  return Math.min(Math.max(ratio * 100, 2), 100);
}

function depositRingStyle(fill: number): CSSProperties {
  return { "--deposit-fill": `${fill}%` } as CSSProperties;
}

function borrowLtv(market: Market) {
  if (market.group === "Blue Chip" && market.symbol === "SOL") return "87.72%";
  if (market.group === "Blue Chip" && ["ZBTC", "CBBTC", "XBTC"].includes(market.symbol)) return "86.96%";
  if (market.group === "Stablecoins" && ["HYUSD", "CASH", "USD*"].includes(market.symbol)) return "86.96%";
  if (market.group === "Stablecoins") return "90.91%";
  return market.weight;
}

function TokenIcon({ market, small = false }: { market: Market; small?: boolean }) {
  return (
    <span className={cx(styles.tokenIcon, styles[market.accent], small && styles.tokenIconSmall)} aria-hidden="true">
      {market.icon ? <Image className={styles.tokenImage} src={market.icon} alt="" width={32} height={32} /> : market.symbol.slice(0, 1)}
    </span>
  );
}

function Footer() {
  return (
    <footer className={styles.footer}>
      <div>© 2026 AVALON</div>
      <nav aria-label="Footer navigation">
        {["X", "SUPPORT", "BLOG", "GITHUB", "PRIVACY", "TERMS"].map((item) => (
          <a href="#markets" key={item}>
            {item}
          </a>
        ))}
      </nav>
    </footer>
  );
}
