# Bevel Mail 🛡️

**Bevel Mail** is a state-of-the-art, privacy-first desktop email client built on top of the decentralized **Bevel Protocol**. It eliminates central servers, giving you complete ownership of your identity and communications through a secure, peer-to-peer architecture.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Tauri](https://img.shields.io/badge/Tauri-v2-FFC107?logo=tauri)
![Rust](https://img.shields.io/badge/Backend-Rust-000000?logo=rust)
![React](https://img.shields.io/badge/Frontend-React-61DAFB?logo=react)

---

## 🚀 Key Features

### 🔐 Sovereign Identity
- **24-Word Master Mnemonic**: Generate your identity using industry-standard BIP39 mnemonics (256-bit entropy).
- **Social Recovery**: Protect your account using Shamir's Secret Sharing. Split your master key into shards and distribute them to trusted peers.
- **DMP Addresses**: Every user has a unique, immutable Decentralized Message Protocol address.

### 🌐 Decentralized Networking
- **BNS (@bevel.com)**: Claim your human-readable handle on the Bevel Name Service, registered directly on the Kademlia DHT.
- **Onion Routing**: Messages are wrapped in multiple layers of encryption and routed through a decentralized P2P network to ensure metadata privacy.
- **SFP (Store-and-Forward)**: Receive messages even while offline via decentralized DHT storage cells.

### 💻 Premium Experience
- **Hacker-Chic Aesthetic**: A high-performance, glassmorphism-inspired dark mode interface.
- **Privacy Dashboard**: Real-time monitoring of onion circuit health, connected peers, and decentralized spam reputation scores.
- **E2EE Verified**: Visual confirmation for every end-to-end encrypted transmission.

---

## 🛠️ Tech Stack

- **Backend**: [Rust](https://www.rust-lang.org/) (Tauri v2)
- **Frontend**: [React](https://reactjs.org/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vitejs.dev/)
- **Styling**: [TailwindCSS v4](https://tailwindcss.com/), [Framer Motion](https://www.framer.com/motion/)
- **Protocol**: [Libp2p](https://libp2p.io/) (Kademlia, Noise, Yamux), [Sled](https://sled.rs/) (Local DB)

---

## 🏁 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/) (stable)
- [Tauri Dependencies](https://tauri.app/v1/guides/getting-started/prerequisites)

### Installation
1. Clone the repository and navigate to the project directory:
   ```bash
   cd "Bevel Mail"
   ```

2. Install frontend dependencies:
   ```bash
   npm install
   ```

### Development
Launch the application in development mode with hot-reloading:
```bash
npm run tauri dev
```

### Build
Generate a production-ready desktop executable:
```bash
npm run tauri build
```

---

## 🏗️ Architecture

The application is split into two primary layers:

1.  **The Bridge (Rust)**: Located in `src-tauri/`, this layer initializes the **Bevel Protocol Stack**. it manages the Kademlia event loop, cryptographic Keystore, and local Sled database.
2.  **The Interface (React)**: Located in `src/`, this layer communicates with the Rust backend via asynchronous Tauri commands (`invoke`) and listens for real-time network events.

---

## 📜 License

Distributed under the MIT License. See `LICENSE` for more information.

---

<p align="center">
  Built with ❤️ for the Decentralized Web
</p>
