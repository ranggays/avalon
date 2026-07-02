"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { BadgeDollarSign, ChartNoAxesCombined, Landmark, Network } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import * as THREE from "three";

const cases = [
  {
    image: "/assets/1-fix.webp",
    tags: ["Lending", "Yield", "Collateral"],
    title: "Unified Lending Markets",
    text: "Supply supported assets into Avalon markets and keep capital productive while the protocol tracks rates, utilization, and risk conditions in one place.",
    href: "/app",
  },
  {
    image: "/assets/2.webp",
    tags: ["Borrowing", "Credit", "Liquidity"],
    title: "Portfolio-Backed Borrowing",
    text: "Borrow against a broader DeFi portfolio without reducing every position to a single isolated market or manual collateral workflow.",
    href: "/app",
  },
  {
    image: "/assets/3.webp",
    tags: ["Portfolio", "Positions", "Risk"],
    title: "Unified Account View",
    text: "Monitor deposits, borrows, collateral weight, and liquidation exposure through a single interface designed for active Web3 portfolios.",
    href: "/app",
  },
  {
    image: "/assets/4.webp",
    tags: ["Risk Engine", "Health", "Automation"],
    title: "Risk-Aware Liquidity",
    text: "Avalon surfaces health, collateral efficiency, and market movement so users can act before risk becomes a liquidation event.",
    href: "/app",
  },
  {
    image: "/assets/5.webp",
    tags: ["Markets", "Stablecoins", "Blue Chips"],
    title: "Cross-Asset Markets",
    text: "Access core collateral markets across blue-chip assets, stablecoins, and liquid staking tokens from the same protocol surface.",
    href: "/app",
  },
  {
    image: "/assets/6.webp",
    tags: ["Security", "Self-Custody", "Transparency"],
    title: "Self-Custodial Protocol Layer",
    text: "Avalon is designed around transparent DeFi actions, wallet-controlled access, and clear protocol states for every lending or borrowing decision.",
    href: "/app",
  },
];

const clientLogos = ["SOL", "USDC", "WBTC", "ETH", "JITOSOL"];

const experience = [
  ["2022 - Now · Sber", "Senior designer", "Develop and maintain a design system for retail investment products. Designed key mobile app areas including market view, instrument lists, favorites, and transaction history."],
  ["2018 - 2022", "Self-employed", "Delivered end-to-end fintech projects for clients, from discovery and UX to final UI, systems, and developer handoff."],
  ["2017 - 2019 · Teorema Agency", "Head of design", "Led design work across client projects, managed a small team, and worked closely with developers."],
  ["2015 - 2017 · Matart Group LLC", "Founder & Lead Designer", "Designed complex internal systems, dashboards, industrial interfaces, wallets, trackers, terminals, and copy trading tools."],
  ["2012 - 2015 · Atlas-2", "Middle Product Designer", "Designed interfaces for electronic signature issuance and document workflow systems."],
];

const skills = [
  ["UI & UX", "Modern design with a focus on information clarity, data, and minimalism."],
  ["Design System", "Design system development and maintenance, including documentation."],
  ["AI tools: Codex, ChatGPT, Claude", "Use AI tools to accelerate research, copy iteration, documentation, prototyping, and repetitive production tasks."],
  ["Design management", "Leading a small design team and collaborating closely with developers and product stakeholders."],
  ["Motion & Prototype", "Interface animation and high-fidelity prototyping."],
  ["Presentation", "Whitepapers, financial reports, and investor presentations."],
  ["Icon Design", "UI icon design, motion assets, SVG, and Lottie."],
  ["3D", "3D visuals for interfaces, product storytelling, and WebGL-based interactive presentations."],
];

function CornerSet() {
  return (
    <>
      {["topleft", "topright", "bottomleft", "bottomright"].map((className) => (
        <svg key={className} width="5" height="5" viewBox="0 0 5 5" fill="none" className={className}>
          <path d="M3 2H5V3H3V5H2V3H0V2H2V0H3V2Z" fill="#D9D9D9" />
        </svg>
      ))}
    </>
  );
}

function Mark({ size = "large" }: { size?: "small" | "large" }) {
  const width = size === "small" ? 28 : 49;
  const height = size === "small" ? 20 : 35;
  return (
    <svg width={width} height={height} viewBox="0 0 49 35" fill="none" aria-hidden="true">
      <path
        d="M7.4 19.4C7.4 9.7 15.3 1.8 25 1.8C31.3 1.8 36.9 5.2 40 10.2"
        stroke="#75FBD6"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M41.6 15.8C41.6 25.5 33.7 33.2 24 33.2C17.4 33.2 11.6 29.6 8.6 24.2"
        stroke="#1B3936"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path d="M13.2 29.5L23 5.6H29.4L39.5 29.5H32.5L30.4 24.1H22.1L20.1 29.5H13.2ZM23.8 18.3H28.4L26.1 11.6L23.8 18.3Z" fill="#62F4C9" />
      <path d="M18.2 32H31.5L27.2 24H22.6L18.2 32Z" fill="#DFFF64" />
      <circle cx="40.2" cy="10.3" r="3.6" fill="#DFFF64" />
      <circle cx="8.4" cy="24.1" r="2.2" fill="#43F0CB" />
    </svg>
  );
}

function AudioWave() {
  return (
    <svg id="wave" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 38.05" data-cursor-text="Enable sound">
      {[15, 9, 0, 10, 15, 10, 0, 9, 15].map((y, index) => (
        <path
          key={index}
          id={`Line_${index + 1}`}
          d={`M${index * 6 + 0.91},${y}L${index * 6 + 0.78},${y}A1,1,0,0,0,${index * 6},${y + 1}V${38 - y - 1}a1,1,0,1,0,2,0V${y + 1}A1,1,0,0,0,${index * 6 + 1},${y}Z`}
        />
      ))}
    </svg>
  );
}

function Button({
  children,
  href,
  secondary = false,
  cursorText,
}: {
  children: string;
  href: string;
  secondary?: boolean;
  cursorText?: string;
}) {
  return (
    <a href={href} className={`btn ${secondary ? "secondary" : ""}`} data-cursor-text={cursorText ?? children}>
      <CornerSet />
      <span>{children}</span>
    </a>
  );
}

function GlitchCard({ image }: { image: string }) {
  return (
    <div className="imageMask" data-cursor-text="Open gallery" role="button" tabIndex={0}>
      <div className="c-glitch" style={{ backgroundImage: `url('${image}')` }}>
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="c-glitch__img" style={{ backgroundImage: `url('${image}')` }} />
        ))}
      </div>
      <CornerSet />
    </div>
  );
}

function CaseItem({ item }: { item: (typeof cases)[number] }) {
  return (
    <div className="case">
      <GlitchCard image={item.image} />
      <div className="caseInfo" data-motion-text="">
        <ul className="tags">
          {item.tags.map((tag) => (
            <li className="motion-piece" data-motion-item="" key={tag}>{tag}</li>
          ))}
        </ul>
        <h3 className="motion-piece">{item.title}</h3>
        <p className="motion-piece">{item.text}</p>
        <Button href={item.href}>EXPLORE FEATURE</Button>
      </div>
    </div>
  );
}

export default function Home() {
  const [loading, setLoading] = useState(true);
  const cursorRef = useRef<HTMLDivElement>(null);
  const webglRef = useRef<HTMLCanvasElement>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);
  const xRef = useRef<HTMLSpanElement>(null);
  const yRef = useRef<HTMLSpanElement>(null);
  const scrollRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    gsap.set([".frameScreen", "#hero-content", "#webgl-root", "#bg-video-stack"], {
      opacity: 0,
      filter: "blur(10px)",
    });
    const loaderTimer = window.setTimeout(() => {
      setLoading(false);
      gsap.to([".frameScreen", "#hero-content", "#webgl-root", "#bg-video-stack"], {
        opacity: 1,
        filter: "blur(0px)",
        duration: 0.9,
        stagger: 0.04,
        ease: "power3.out",
      });
    }, 1500);
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    let lenisFrame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      lenisFrame = requestAnimationFrame(raf);
    };
    lenisFrame = requestAnimationFrame(raf);

    const canvas = webglRef.current;
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let frame = 0;
    let resizeWebgl: (() => void) | null = null;
    const meshes: THREE.Object3D[] = [];
    let pointerClientX = -9999;
    let pointerClientY = -9999;
    let smoothScroll = 0;
    let hoveredCoin: THREE.Object3D | null = null;
    let hoverFrame = 0;
    let styleFrame = 0;
    let isHeroScrolling = false;
    let displayOrbitAngle = 0;
    let lastFrameTime = 0;

    if (canvas) {
      smoothScroll = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 100);
      camera.position.set(0, 0, 8);

      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(window.innerWidth, window.innerHeight);
      lastFrameTime = performance.now() * 0.001;
      const screenPosition = new THREE.Vector3();

      const createCoinTexture = (glyph: string) => {
        const size = 256;
        const textureCanvas = document.createElement("canvas");
        textureCanvas.width = size;
        textureCanvas.height = size;
        const ctx = textureCanvas.getContext("2d");
        if (!ctx) return null;
        const gradient = ctx.createRadialGradient(88, 70, 20, 128, 128, 126);
        gradient.addColorStop(0, "rgba(255,255,255,0.22)");
        gradient.addColorStop(0.24, "rgba(135,135,135,0.22)");
        gradient.addColorStop(0.64, "rgba(34,34,34,0.88)");
        gradient.addColorStop(1, "rgba(8,8,8,0.98)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(128, 128, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,0.72)";
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(128, 128, 108, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.translate(128, 128);
        ctx.strokeStyle = "rgba(255,255,255,0.38)";
        ctx.fillStyle = "rgba(255,255,255,0.32)";
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (glyph === "TON") {
          ctx.beginPath();
          ctx.moveTo(-42, -38);
          ctx.lineTo(42, -38);
          ctx.lineTo(0, 42);
          ctx.closePath();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, 42);
          ctx.lineTo(-16, -38);
          ctx.moveTo(0, 42);
          ctx.lineTo(16, -38);
          ctx.stroke();
        } else if (glyph === "DOGE") {
          ctx.beginPath();
          ctx.moveTo(-44, -8);
          ctx.lineTo(-26, -48);
          ctx.lineTo(0, -28);
          ctx.lineTo(28, -48);
          ctx.lineTo(44, -8);
          ctx.quadraticCurveTo(24, 42, 0, 44);
          ctx.quadraticCurveTo(-24, 42, -44, -8);
          ctx.closePath();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(-15, 2, 5, 0, Math.PI * 2);
          ctx.arc(15, 2, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (glyph === "HEX") {
          ctx.beginPath();
          for (let i = 0; i < 6; i += 1) {
            const angle = Math.PI / 6 + (Math.PI * 2 * i) / 6;
            const x = Math.cos(angle) * 48;
            const y = Math.sin(angle) * 48;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.stroke();
        } else if (glyph === "ADA") {
          for (let i = 0; i < 18; i += 1) {
            const angle = (Math.PI * 2 * i) / 18;
            const radius = i % 3 === 0 ? 44 : i % 3 === 1 ? 28 : 12;
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, i % 3 === 2 ? 5 : 4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (glyph === "S") {
          ctx.beginPath();
          ctx.moveTo(38, -34);
          ctx.bezierCurveTo(-34, -58, -58, -8, 8, 0);
          ctx.bezierCurveTo(58, 8, 32, 58, -42, 34);
          ctx.stroke();
        } else if (glyph === "X") {
          ctx.beginPath();
          ctx.moveTo(-38, -38);
          ctx.lineTo(38, 38);
          ctx.moveTo(38, -38);
          ctx.lineTo(-38, 38);
          ctx.stroke();
        } else if (glyph === "BTC") {
          ctx.font = "700 70px Cartograph Mono CF, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("B", 128 - 128, 4);
          ctx.beginPath();
          ctx.moveTo(-18, -48);
          ctx.lineTo(-18, 48);
          ctx.moveTo(18, -48);
          ctx.lineTo(18, 48);
          ctx.stroke();
        } else if (glyph === "$") {
          ctx.font = "700 78px Cartograph Mono CF, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("$", 0, 4);
        } else {
          ctx.beginPath();
          ctx.moveTo(-42, 0);
          ctx.lineTo(42, 0);
          ctx.moveTo(0, -42);
          ctx.lineTo(0, 42);
          ctx.stroke();
        }
        ctx.restore();
        const texture = new THREE.CanvasTexture(textureCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
      };

      const coinGroup = new THREE.Group();
      const coinGeometry = new THREE.CircleGeometry(0.34, 64);
      const edgeGeometry = new THREE.RingGeometry(0.333, 0.352, 64);
      const coinSpecs = [
        { glyph: "TON", x: -0.74, y: 1.5, z: -0.25, rx: -0.54, ry: 0.3, o: 0.56 },
        { glyph: "DOGE", x: 0.34, y: 1.5, z: -0.18, rx: -0.35, ry: -0.18, o: 0.5 },
        { glyph: "T", x: 1.34, y: 0.86, z: -0.5, rx: -0.32, ry: 0.46, o: 0.27 },
        { glyph: "HEX", x: -1.42, y: 0.62, z: -0.35, rx: -0.58, ry: -0.22, o: 0.55 },
        { glyph: "ADA", x: -1.5, y: -0.34, z: -0.16, rx: -0.48, ry: 0.25, o: 0.58 },
        { glyph: "S", x: 1.46, y: -0.2, z: -0.32, rx: -0.54, ry: -0.36, o: 0.24 },
        { glyph: "X", x: -0.88, y: -1.26, z: -0.2, rx: -0.4, ry: 0.16, o: 0.42 },
        { glyph: "$", x: 0.02, y: -1.5, z: -0.42, rx: -0.46, ry: -0.28, o: 0.24 },
        { glyph: "BTC", x: 0.94, y: -1.14, z: -0.34, rx: -0.48, ry: -0.18, o: 0.24 },
      ];

      coinSpecs.forEach((spec, index) => {
        const texture = createCoinTexture(spec.glyph);
        const material = new THREE.MeshBasicMaterial({
          map: texture ?? undefined,
          color: 0xffffff,
          transparent: true,
          opacity: spec.o,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const coin = new THREE.Mesh(coinGeometry, material);
        coin.position.set(spec.x, spec.y, spec.z);
        coin.rotation.set(spec.rx * 0.42, spec.ry * 0.75, 0.12 * index);
        coin.scale.setScalar(1);
        coin.userData.hitParent = null;

        const redEdge = new THREE.Mesh(
          edgeGeometry,
          new THREE.MeshBasicMaterial({ color: 0xff2b2b, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
        );
        redEdge.position.set(-0.016, 0.008, -0.012);
        redEdge.rotation.copy(coin.rotation);
        redEdge.scale.setScalar(1.01);
        const blueEdge = new THREE.Mesh(
          edgeGeometry,
          new THREE.MeshBasicMaterial({ color: 0x2b7bff, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide }),
        );
        blueEdge.position.set(0.017, -0.007, -0.018);
        blueEdge.rotation.copy(coin.rotation);
        blueEdge.scale.setScalar(1.012);
        const wrapped = new THREE.Group();
        wrapped.add(redEdge, blueEdge, coin);
        wrapped.position.copy(coin.position);
        wrapped.rotation.set(0, 0, 0);
        coin.position.set(0, 0, 0);
        coin.rotation.set(spec.rx * 0.42, spec.ry * 0.75, 0.12 * index);
        coinGroup.add(wrapped);
        wrapped.userData = {
          baseX: spec.x,
          baseY: spec.y,
          baseZ: spec.z,
          baseScale: 1,
          baseRotation: 0.12 * index,
          baseTiltX: spec.rx * 0.42,
          baseTiltY: spec.ry * 0.75,
          phase: index * 0.78,
        };
        coin.userData.hitParent = wrapped;
        redEdge.userData.hitParent = wrapped;
        blueEdge.userData.hitParent = wrapped;
        meshes.push(wrapped);
      });

      const starGeometry = new THREE.BufferGeometry();
      const positions = new Float32Array(360 * 3);
      for (let i = 0; i < positions.length; i += 3) {
        positions[i] = (Math.random() - 0.5) * 7;
        positions[i + 1] = (Math.random() - 0.5) * 4.4;
        positions[i + 2] = -0.8 - Math.random() * 2.5;
      }
      starGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const points = new THREE.Points(
        starGeometry,
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.008, transparent: true, opacity: 0.18 }),
      );

      scene.add(points, coinGroup);
      meshes.push(points, coinGroup);

      resizeWebgl = () => {
        if (!renderer || !camera) return;
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };

      const animate = () => {
        frame = requestAnimationFrame(animate);
        if (!renderer || !scene || !camera) return;
        const activeCamera = camera;
        const targetScroll = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        smoothScroll += (targetScroll - smoothScroll) * 0.16;
        const heroProgress = Math.min(1, Math.max(0, smoothScroll / 0.18));
        const easedScroll = 1 - Math.pow(1 - heroProgress, 3);
        const now = performance.now() * 0.001;
        const deltaTime = Math.min(0.05, Math.max(0, now - lastFrameTime));
        lastFrameTime = now;
        if (heroProgress > 0.01 && !isHeroScrolling) {
          isHeroScrolling = true;
        } else if (heroProgress <= 0.01) {
          isHeroScrolling = false;
        }
        if (!isHeroScrolling) {
          displayOrbitAngle += deltaTime * 0.038;
        }
        const scrollOrbitAngle = displayOrbitAngle;
        let nextHoveredCoin: THREE.Object3D | null = null;
        let nextHoveredDistance = 72;
        const shouldCheckHover = pointerClientX > -100 && easedScroll < 0.2 && hoverFrame % 3 === 0;
        hoverFrame += 1;
        coinGroup.rotation.y += (0 - coinGroup.rotation.y) * 0.032;
        coinGroup.rotation.x += (0 - coinGroup.rotation.x) * 0.032;
        coinGroup.scale.setScalar(1);
        coinGroup.position.y = -easedScroll * 0.08;
        coinGroup.position.x = 0;
        coinGroup.children.forEach((coin, index) => {
          const baseX = Number(coin.userData.baseX ?? coin.position.x);
          const baseY = Number(coin.userData.baseY ?? coin.position.y);
          const baseZ = Number(coin.userData.baseZ ?? coin.position.z);
          const baseScale = Number(coin.userData.baseScale ?? 1);
          const baseRotation = Number(coin.userData.baseRotation ?? 0);
          const phase = Number(coin.userData.phase ?? index);
          const activeOrbitAngle = scrollOrbitAngle;
          const rotatedX = baseX * Math.cos(activeOrbitAngle) - baseY * Math.sin(activeOrbitAngle);
          const rotatedY = baseX * Math.sin(activeOrbitAngle) + baseY * Math.cos(activeOrbitAngle);
          const rotatedRadius = Math.hypot(rotatedX, rotatedY) || 1;
          const directionX = rotatedX / rotatedRadius;
          const directionY = rotatedY / rotatedRadius;
          const floatY = Math.sin(now * 0.55 + phase) * 0.018;
          const disperse = easedScroll * 3.35;
          coin.position.x = rotatedX + directionX * disperse;
          coin.position.y = rotatedY + floatY + directionY * disperse;
          coin.position.z = baseZ + easedScroll * 0.32;
          coin.scale.setScalar(baseScale * (1 + easedScroll * 1.1));
          if (shouldCheckHover) {
            screenPosition.set(
              coin.position.x + coinGroup.position.x,
              coin.position.y + coinGroup.position.y,
              coin.position.z,
            ).project(activeCamera);
            const screenX = (screenPosition.x * 0.5 + 0.5) * window.innerWidth;
            const screenY = (-screenPosition.y * 0.5 + 0.5) * window.innerHeight;
            const distance = Math.hypot(pointerClientX - screenX, pointerClientY - screenY);
            if (distance < nextHoveredDistance) {
              nextHoveredDistance = distance;
              nextHoveredCoin = coin;
            }
          }
        });
        if (easedScroll >= 0.2) hoveredCoin = null;
        else if (shouldCheckHover) hoveredCoin = nextHoveredCoin;
        coinGroup.children.forEach((coin, index) => {
          const baseRotation = Number(coin.userData.baseRotation ?? 0);
          const phase = Number(coin.userData.phase ?? index);
          coin.rotation.y += ((hoveredCoin === coin ? Math.PI : 0) - coin.rotation.y) * 0.14;
          coin.rotation.z = baseRotation + Math.sin(now * 0.34 + phase) * 0.025;
        });
        points.rotation.y += 0.0006;
        points.position.x = 0;
        renderer.render(scene, camera);
      };
      animate();
      window.addEventListener("resize", resizeWebgl);
    }

    const cursor = cursorRef.current;
    const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
    const easeOutCubic = (value: number) => 1 - Math.pow(1 - clamp01(value), 3);
    const setVars = () => {
      if (styleFrame) return;
      styleFrame = requestAnimationFrame(() => {
        styleFrame = 0;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const progress = max > 0 ? window.scrollY / max : 0;
        const heroProgress = easeOutCubic(progress / 0.22);
        const footerProgress = easeOutCubic(progress / 0.05);
        document.documentElement.style.setProperty("--hero-scale", String(1 - heroProgress * 0.12));
        document.documentElement.style.setProperty("--hero-opacity", String(1 - heroProgress));
        document.documentElement.style.setProperty("--hero-blur", `${(heroProgress * 10).toFixed(2)}px`);
        document.documentElement.style.setProperty("--footer-opacity", String(1 - footerProgress));
        const videoStack = document.getElementById("bg-video-stack");
        if (videoStack) videoStack.style.transform = `scale(${1 + progress * 0.7})`;
        if (activeLineRef.current) activeLineRef.current.style.transform = `scaleY(${progress})`;
        if (scrollRef.current) scrollRef.current.textContent = progress.toFixed(3);
      });
    };
    const setVarsNow = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? window.scrollY / max : 0;
      const heroProgress = easeOutCubic(progress / 0.22);
      const footerProgress = easeOutCubic(progress / 0.05);
      document.documentElement.style.setProperty("--hero-scale", String(1 - heroProgress * 0.12));
      document.documentElement.style.setProperty("--hero-opacity", String(1 - heroProgress));
      document.documentElement.style.setProperty("--hero-blur", `${(heroProgress * 10).toFixed(2)}px`);
      document.documentElement.style.setProperty("--footer-opacity", String(1 - footerProgress));
      const videoStack = document.getElementById("bg-video-stack");
      if (videoStack) videoStack.style.transform = `scale(${1 + progress * 0.7})`;
      if (activeLineRef.current) activeLineRef.current.style.transform = `scaleY(${progress})`;
      if (scrollRef.current) scrollRef.current.textContent = progress.toFixed(3);
    };

    const moveCursor = (event: MouseEvent) => {
      if (!cursor) return;
      cursor.classList.add("is-visible");
      cursor.style.transform = `translate3d(${event.clientX + 18}px, ${event.clientY + 18}px, 0)`;
      pointerClientX = event.clientX;
      pointerClientY = event.clientY;
      const cursorTarget = (event.target as Element | null)?.closest<HTMLElement>("[data-cursor-text]");
      cursor.textContent = cursorTarget?.dataset.cursorText ?? "";
      if (xRef.current) xRef.current.textContent = String(event.clientX);
      if (yRef.current) yRef.current.textContent = String(event.clientY);
    };

    const menu = document.querySelector<HTMLElement>(".mainMenu");
    const menuHover = document.querySelector<HTMLElement>(".mainMenuHover");
    const moveMenuHover = (event: Event) => {
      const item = (event.target as Element | null)?.closest<HTMLElement>(".mainMenu li");
      if (!menu || !menuHover || !item) return;
      const menuRect = menu.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      menuHover.classList.add("is-visible");
      menuHover.style.width = `${itemRect.width}px`;
      menuHover.style.height = `${itemRect.height}px`;
      menuHover.style.transform = `translate3d(${itemRect.left - menuRect.left}px, ${itemRect.top - menuRect.top}px, 0)`;
    };
    const hideMenuHover = () => {
      menuHover?.classList.remove("is-visible");
    };

    const updateTime = () => {
      if (timeRef.current) timeRef.current.textContent = `${(performance.now() / 1000).toFixed(1)}s`;
    };
    gsap.ticker.add(updateTime);

    const splitMotionText = (root: HTMLElement) => {
      if (root.dataset.motionPrepared === "true") return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.textContent?.trim()) return NodeFilter.FILTER_REJECT;
          const parent = node.parentElement;
          if (!parent || parent.closest(".motion-token, [data-motion-item]")) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      const textNodes: Text[] = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
      textNodes.forEach((node) => {
        const fragment = document.createDocumentFragment();
        node.textContent?.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            fragment.append(part);
            return;
          }
          const span = document.createElement("span");
          span.className = "motion-token";
          span.textContent = part;
          fragment.append(span);
        });
        node.replaceWith(fragment);
      });
    };

    gsap.utils.toArray<HTMLElement>("[data-motion-text]").forEach((container) => {
      splitMotionText(container);
      const tokens = gsap.utils.toArray<HTMLElement>(".motion-token, .motion-inline-piece, [data-motion-item]", container);
      if (!tokens.length) return;
      const isLastMotionBlock = Boolean(container.closest(".lalalast"));
      const trigger = isLastMotionBlock ? container.closest<HTMLElement>(".lalalast") ?? container : container;
      gsap.set(tokens, { opacity: 0.12, y: 22, filter: "blur(12px)" });
      container.dataset.motionPrepared = "true";
      gsap.to(tokens, {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        ease: "none",
        stagger: 0.045,
        scrollTrigger: {
          trigger,
          start: isLastMotionBlock ? "top 96%" : "top 88%",
          end: isLastMotionBlock ? "top 70%" : "center 56%",
          scrub: 0.45,
          onUpdate: () => {
            if (!isLastMotionBlock) return;
            const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            if (window.scrollY >= maxScroll - 4) {
              gsap.set(tokens, { opacity: 1, y: 0, filter: "blur(0px)" });
            }
          },
        },
      });
    });

    gsap.utils
      .toArray<HTMLElement>(".motion-piece")
      .filter((el) => !el.closest("[data-motion-text]"))
      .forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0.16, y: 28, filter: "blur(10px)" },
          {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          },
        );
      });

    gsap.utils.toArray<HTMLElement>(".case .imageMask").forEach((el) => {
      gsap.fromTo(
        el,
        { y: 70, opacity: 0.4 },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 82%", once: true },
        },
      );
    });

    setVarsNow();
    window.addEventListener("scroll", setVars, { passive: true });
    window.addEventListener("mousemove", moveCursor);
    menu?.addEventListener("pointermove", moveMenuHover);
    menu?.addEventListener("pointerleave", hideMenuHover);

    return () => {
      window.clearTimeout(loaderTimer);
      cancelAnimationFrame(lenisFrame);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(styleFrame);
      if (resizeWebgl) window.removeEventListener("resize", resizeWebgl);
      lenis.destroy();
      meshes.forEach((mesh) => {
        mesh.traverse((item) => {
          const candidate = item as THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
          candidate.geometry?.dispose();
          const material = candidate.material;
          if (Array.isArray(material)) {
            material.forEach((entry) => {
              const textured = entry as THREE.MeshBasicMaterial;
              textured.map?.dispose();
              entry.dispose();
            });
          } else if (material) {
            const textured = material as THREE.MeshBasicMaterial;
            textured.map?.dispose();
            material.dispose();
          }
        });
      });
      renderer?.dispose();
      gsap.ticker.remove(updateTime);
      window.removeEventListener("scroll", setVars);
      window.removeEventListener("mousemove", moveCursor);
      menu?.removeEventListener("pointermove", moveMenuHover);
      menu?.removeEventListener("pointerleave", hideMenuHover);
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    };
  }, []);

  return (
    <main>
      <div className={`loader boot-loader ${loading ? "" : "is-hidden"}`} aria-hidden="true">
        <div className="loaderTransition">
          {Array.from({ length: 324 }).map((_, index) => <div className="loaderBlock" key={index} />)}
        </div>
        <div className={`loaderContent boot-loader-content ${loading ? "" : "hide"}`}>
          <Mark />
          <div className="loadline"><div className="loading-bar" style={{ width: loading ? "74%" : "100%" }} /></div>
          <span className="loadpercent">{loading ? "74%" : "100%"}</span>
        </div>
      </div>
      <div className="coursor" ref={cursorRef} />
      <div id="bg-video-stack" aria-hidden="true">
        <video id="bg-video" autoPlay muted loop playsInline preload="auto">
          <source src="/mbg.mp4" type="video/mp4" />
        </video>
      </div>
      <div id="webgl-root" aria-hidden="true">
        <canvas ref={webglRef} data-engine="three.js clone" />
      </div>
      <div className="edge-blur" aria-hidden="true">
        <div className="edge-blur__top" />
        <div className="edge-blur__bottom" />
      </div>

      <div className="frameScreen">
        <div className="progress">
          <div className="line"><div className="activeLine" ref={activeLineRef} /></div>
          <div className="sections">
            {Array.from({ length: 8 }).map((_, index) => <div key={index} className={index > 2 && index < 7 ? "subsec" : "sec"} />)}
          </div>
        </div>
        <CornerSet />
        <div className="header">
          <div className="logoBlock">
            <Mark size="small" />
            <span className="wordLogo" aria-label="Avalon">AVALON</span>
            {/* <AudioWave /> */}
          </div>
          <ul className="mainMenu">
            {[
              ["protocol", "#protocol"],
              ["markets", "#markets"],
              ["security", "#security"],
              ["launch app", "/app"],
            ].map(([label, href]) => (
              <li key={label}>
                <a className="link" href={href}>
                  <span className="link__label">{label}</span>
                  <svg width="4" height="4" viewBox="0 0 4 4" fill="none" aria-hidden="true">
                    <path d="M4 0H0L4 4V0Z" fill="white" />
                  </svg>
                </a>
              </li>
            ))}
            <div className="mainMenuHover" aria-hidden="true">
              <span className="mainMenuHover__corner mainMenuHover__corner--tl" />
              <span className="mainMenuHover__corner mainMenuHover__corner--tr" />
              <span className="mainMenuHover__corner mainMenuHover__corner--br" />
              <span className="mainMenuHover__corner mainMenuHover__corner--bl" />
            </div>
          </ul>
          <CornerSet />
        </div>
        <div className="footer">
          <div className="footerLeft">
            {/* <div className="quote">
              <Image src="/assets/avatar-BLowVkpa.png" alt="Portrait of Matvey Ananev" width={40} height={40} />
              <p className="small">I make complex financial systems simple for users</p>
            </div> */}
            <div className="fin">
              {[
                ["TVL", "$83.14M", "LIVE", "up"],
                ["BORROW APY", "5.05%", "SOL", "neutral"],
                ["MARKETS", "18", "ACTIVE", "up"],
              ].map(([name, price, change, dir]) => (
                <div className="finCard" key={name}>
                  <span className="coinIcon">{name.slice(0, 1)}</span>
                  <div className="finText">
                    <span className="finTitle">{name}</span>
                    <span className="changePrice"><span className="finPrice">{price}</span><span className={`finChange ${dir}`}>{change}</span></span>
                  </div>
                </div>
              ))}
              <CornerSet />
            </div>
          </div>
          <div className="scrollDown"><span>Scroll down</span></div>
          <div className="footNumbers">
            <CornerSet />
            <div className="footNumbersColumn"><div>Cursor X: <span ref={xRef}>0</span></div><div>Cursor Y: <span ref={yRef}>0</span></div></div>
            <span className="divider" />
            <div className="footNumbersColumn"><div>Scroll: <span ref={scrollRef}>0.000</span></div><div>Time: <span ref={timeRef}>0.0s</span></div></div>
          </div>
        </div>
      </div>

      <div id="hero-content">
        <div className="hero-inner">
          <div className="logoTitle">
            <Mark size="small" />
            <h1><b>DeFi</b> protocol for liquidity and control</h1>
          </div>
          <p>Borrow, lend and manage portfolio-backed liquidity across Web3 markets from one unified protocol.</p>
          <Button href="/app" cursorText="Open Avalon app">LAUNCH APP</Button>
        </div>
      </div>

      <div className="scroll-stage" aria-hidden="true" />

      <section className="section" id="protocol">
        <div className="container">
          <ul className="tags" data-motion-text="">
            {["LENDING", "BORROWING", "PORTFOLIO CREDIT", "RISK ENGINE", "WEB3 MARKETS"].map((tag) => <li className="motion-piece" data-motion-item="" key={tag}>{tag}</li>)}
          </ul>
          <h2 data-motion-text="">
            <b className="motion-word">Avalon unifies</b>{" "}
            <span className="protocolIcon motion-inline-piece"><ChartNoAxesCombined size={19} strokeWidth={1.6} /></span> lending,{" "}
            <span className="protocolIcon protocolIcon--accent motion-inline-piece"><BadgeDollarSign size={19} strokeWidth={1.6} /></span> borrowing, and{" "}
            <span className="protocolIcon motion-inline-piece"><Landmark size={19} strokeWidth={1.6} /></span> portfolio-backed liquidity across{" "}
            <span className="protocolIcon protocolIcon--accent motion-inline-piece"><Network size={19} strokeWidth={1.6} /></span> decentralized markets
          </h2>
          <p className="bio" data-motion-text="">Avalon is built for users who want to keep assets productive while accessing liquidity through a cleaner, risk-aware DeFi experience.</p>
          <ul className="btnGroup" data-motion-text="">
            <li data-motion-item=""><Button href="/app" cursorText="Open Avalon app">LAUNCH APP</Button></li>
            <li data-motion-item=""><Button href="#markets" secondary cursorText="Explore Avalon markets">EXPLORE MARKETS</Button></li>
          </ul>
        </div>
      </section>

      <section className="section" id="markets">
        <div className="container">
          <div className="titleGroup">
            <h2 data-motion-text="">
              <b className="motion-word">Unified DeFi markets</b>
              <br />Built for <b>portfolio-backed borrowing</b> and productive collateral
            </h2>
          </div>
          <ul className="tags" data-motion-text=""><li className="motion-piece" data-motion-item="">Collateral markets, lending pools, risk-aware liquidity, and cross-asset credit</li></ul>
          <ul className="logoGroup" data-motion-text="">
            {clientLogos.map((logo, index) => (
              <li className="motion-piece" key={logo}>
                <span className={`clientLogo ${index > 2 ? "clientLogo--small" : ""}`}>{logo}</span>
              </li>
            ))}
          </ul>
          <div className="caseList">
            {cases.map((item) => <CaseItem item={item} key={item.title} />)}
          </div>
        </div>
      </section>

      <section className="section lalalast" id="security">
        <div className="container vse" data-motion-text="">
          <span data-motion-item=""><Mark /></span>
          <span className="finalWord">AVALON</span>
        </div>
      </section>
    </main>
  );
}
