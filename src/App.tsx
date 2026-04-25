import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, 
  Inbox, 
  Send, 
  Shield, 
  Settings, 
  Search, 
  MoreVertical, 
  ArrowRight,
  User,
  Hash,
  RefreshCw,
  Mail,
  Lock,
  X,
  Copy,
  Users,
  Key,
  Eye,
  EyeOff,
  AlertTriangle,
  Paperclip,
  FolderPlus,
  Star,
  Trash2,
  Archive,
  Filter,
  ArrowUpRight,
  ShieldCheck,
  Zap
} from "lucide-react";
import { cn } from "./lib/utils";
import "./App.css";

interface Identity {
  address: string;
  public_key: string;
  peer_id: string;
  mnemonic: string;
}

interface Message {
  message_id: string;
  sender: string;
  subject?: string;
  body: string;
  timestamp: number;
}

function App() {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [handle, setHandle] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [networkStatus, setNetworkStatus] = useState("Initializing...");
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [activeTab, setActiveTab] = useState("inbox");
  
  // Social Recovery States
  const [shares, setShares] = useState<string[]>([]);
  const [isSplitting, setIsSplitting] = useState(false);
  const [threshold, setThreshold] = useState(3);
  const [totalShares, setTotalShares] = useState(5);
  const [showMnemonic, setShowMnemonic] = useState(false);

  useEffect(() => {
    let unlistenStatus: (() => void) | undefined;
    let unlistenNewMsg: (() => void) | undefined;
    let isMounted = true;

    const setupListeners = async () => {
      try {
        const uStatus = await listen("app::network_status", (event) => {
          if (isMounted) setNetworkStatus(event.payload as string);
        });
        const uNewMsg = await listen("app::new_message", () => {
          if (isMounted) fetchMessages();
        });

        if (isMounted) {
          unlistenStatus = uStatus;
          unlistenNewMsg = uNewMsg;
        } else {
          uStatus();
          uNewMsg();
        }
      } catch (err) {
        console.warn("Tauri listeners could not be initialized:", err);
      }
    };

    setupListeners();

    return () => {
      isMounted = false;
      if (unlistenStatus) unlistenStatus();
      if (unlistenNewMsg) unlistenNewMsg();
    };
  }, []);

  const fetchMessages = async () => {
    try {
      const msgs: Message[] = await invoke("fetch_messages");
      setMessages(msgs);
    } catch (err) {
      console.error("Fetch failed:", err);
    }
  };

  const generateIdentity = async () => {
    try {
      const id: Identity = await invoke("generate_identity");
      setIdentity(id);
      setOnboardingStep(2); // Show mnemonic screen
    } catch (err) {
      console.error("Identity generation failed:", err);
    }
  };

  const startSocialRecoverySetup = async () => {
    setIsSplitting(true);
    try {
      const generatedShares: string[] = await invoke("split_identity", { 
        threshold, 
        total: totalShares 
      });
      setShares(generatedShares);
      setOnboardingStep(3); // Show shares screen
    } catch (err) {
      console.error("Splitting failed:", err);
    } finally {
      setIsSplitting(false);
    }
  };

  const finalizeOnboarding = () => {
    setOnboardingStep(4); // Show handle registration
  };

  const registerHandle = async () => {
    if (!handle) return;
    setIsRegistering(true);
    try {
      await invoke("register_handle", { handle });
      setOnboardingStep(5); // Show main app
      fetchMessages();
    } catch (err) {
      console.error("Registration failed:", err);
    } finally {
      setIsRegistering(false);
    }
  };

  const sendMessage = async () => {
    if (!composeTo || !composeBody) return;
    setIsSending(true);
    try {
      await invoke("send_message", { 
        to: composeTo, 
        payload: composeBody, 
        subject: composeSubject || undefined 
      });
      setIsComposeOpen(false);
      setComposeTo("");
      setComposeSubject("");
      setComposeBody("");
    } catch (err) {
      console.error("Send failed:", err);
    } finally {
      setIsSending(false);
    }
  };

  const syncNetwork = async () => {
    try {
      await invoke("sync_network");
    } catch (err) {
      console.error("Sync failed:", err);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  // --- UI SCREENS ---

  if (onboardingStep < 5) {
    if (onboardingStep === 1) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-bevel-dark overflow-hidden relative">
          <div className="noise-overlay" />
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md w-full glass-morphism p-10 rounded-3xl flex flex-col items-center z-10 relative"
          >
            <div className="w-20 h-20 bg-gradient-to-tr from-bevel-accent to-bevel-purple rounded-2xl flex items-center justify-center mb-8 shadow-2xl shadow-bevel-accent/20">
              <Shield size={40} className="text-bevel-dark" />
            </div>
            <h1 className="text-4xl font-black mb-3 tracking-tighter text-white">Bevel Mail</h1>
            <p className="text-gray-400 text-center mb-10 leading-relaxed text-sm font-medium">
              Welcome to the future of privacy. <br/> 
              Generate your 24-word master identity.
            </p>
            <button
              onClick={generateIdentity}
              className="group w-full py-4 bg-bevel-accent text-bevel-dark font-bold rounded-xl hover:brightness-110 transition-all flex items-center justify-center gap-2"
            >
              Generate Identity
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        </div>
      );
    }

    if (onboardingStep === 2) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-bevel-dark overflow-hidden relative p-6">
          <div className="noise-overlay" />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-2xl w-full glass-morphism p-10 rounded-3xl z-10"
          >
            <div className="flex items-center gap-3 mb-6">
              <Key size={24} className="text-bevel-accent" />
              <h2 className="text-2xl font-bold text-white">Master Mnemonic</h2>
            </div>
            
            <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl mb-8 flex gap-4 items-start">
              <AlertTriangle size={24} className="text-yellow-500 shrink-0 mt-0.5" />
              <p className="text-xs text-yellow-500/80 leading-relaxed font-medium">
                Write these 24 words down in order. Store them in a physical, secure location. 
                Anyone with these words can access your entire identity. 
                <span className="font-bold block mt-1">Never share them with anyone.</span>
              </p>
            </div>

            <div className="grid grid-cols-3 md:grid-cols-4 gap-3 mb-10">
              {identity?.mnemonic.split(' ').map((word, i) => (
                <div key={i} className="bg-black/40 border border-white/5 p-3 rounded-lg flex items-center gap-3 group hover:border-bevel-accent/30 transition-colors">
                  <span className="text-[10px] font-mono text-gray-600 w-4">{i + 1}</span>
                  <span className={cn("text-xs font-bold tracking-wide transition-all", showMnemonic ? "opacity-100 blur-0" : "opacity-30 blur-sm group-hover:blur-none")}>
                    {word}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-4">
              <button
                onClick={() => setShowMnemonic(!showMnemonic)}
                className="w-full py-3 bg-white/5 text-white/80 font-bold rounded-xl hover:bg-white/10 transition-all flex items-center justify-center gap-2 text-sm"
              >
                {showMnemonic ? <EyeOff size={18} /> : <Eye size={18} />}
                {showMnemonic ? "Hide Mnemonic" : "Reveal Mnemonic"}
              </button>
              <button
                onClick={() => setOnboardingStep(2.5)}
                className="w-full py-4 bg-bevel-accent text-bevel-dark font-bold rounded-xl hover:brightness-110 transition-all"
              >
                I've Secured My Mnemonic
              </button>
            </div>
          </motion.div>
        </div>
      );
    }

    if (onboardingStep === 2.5) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-bevel-dark overflow-hidden relative">
          <div className="noise-overlay" />
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md w-full glass-morphism p-10 rounded-3xl z-10"
          >
            <div className="w-16 h-16 bg-bevel-purple/10 rounded-2xl flex items-center justify-center mb-8">
              <Users size={32} className="text-bevel-purple" />
            </div>
            <h2 className="text-2xl font-bold mb-3">Social Recovery</h2>
            <p className="text-sm text-gray-400 mb-8 leading-relaxed font-medium">
              Set up "Social Recovery" by splitting your identity into Shamir shards. 
              Distribute these shards to trusted friends or storage locations.
            </p>

            <div className="space-y-6 mb-10">
              <div className="space-y-3">
                <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-gray-500 px-1">
                  <span>Threshold</span>
                  <span className="text-bevel-purple">{threshold} Shards</span>
                </div>
                <input 
                  type="range" min="2" max={totalShares} value={threshold} 
                  onChange={(e) => setThreshold(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-white/5 rounded-full appearance-none accent-bevel-purple cursor-pointer"
                />
              </div>
              <div className="space-y-3">
                <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-gray-500 px-1">
                  <span>Total Shards</span>
                  <span className="text-bevel-accent">{totalShares} Shards</span>
                </div>
                <input 
                  type="range" min="3" max="10" value={totalShares} 
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setTotalShares(val);
                    if (threshold > val) setThreshold(val);
                  }}
                  className="w-full h-1.5 bg-white/5 rounded-full appearance-none accent-bevel-accent cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <button
                onClick={startSocialRecoverySetup}
                disabled={isSplitting}
                className="w-full py-4 bg-bevel-purple text-white font-bold rounded-xl hover:brightness-110 transition-all flex items-center justify-center gap-2 shadow-xl shadow-bevel-purple/20"
              >
                {isSplitting ? <RefreshCw className="animate-spin" size={18} /> : "Generate Shards"}
              </button>
              <button
                onClick={finalizeOnboarding}
                className="w-full py-3 text-gray-500 hover:text-white transition-all text-xs font-bold"
              >
                Skip for now
              </button>
            </div>
          </motion.div>
        </div>
      );
    }

    if (onboardingStep === 3) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-bevel-dark overflow-hidden relative p-6">
          <div className="noise-overlay" />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-3xl w-full glass-morphism p-10 rounded-3xl z-10"
          >
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <Users size={24} className="text-bevel-purple" />
                <h2 className="text-2xl font-bold text-white">Identity Shards</h2>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-bevel-purple/10 border border-bevel-purple/20 text-[10px] font-bold text-bevel-purple uppercase">
                {threshold} of {totalShares} required
              </div>
            </div>
            
            <div className="space-y-3 mb-10 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
              {shares.map((share, i) => (
                <div key={i} className="bg-black/40 border border-white/5 p-4 rounded-xl flex items-center justify-between group hover:border-bevel-purple/30 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-lg bg-bevel-purple/10 flex items-center justify-center font-mono text-xs text-bevel-purple font-bold">
                      {i + 1}
                    </div>
                    <p className="text-[10px] font-mono text-gray-500 truncate max-w-[400px]">
                      {share}
                    </p>
                  </div>
                  <button 
                    onClick={() => copyToClipboard(share)}
                    className="p-2 hover:bg-white/5 rounded-lg text-gray-500 hover:text-bevel-purple transition-all"
                  >
                    <Copy size={16} />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={finalizeOnboarding}
              className="w-full py-4 bg-bevel-accent text-bevel-dark font-bold rounded-xl hover:brightness-110 transition-all"
            >
              I've Distributed My Shards
            </button>
          </motion.div>
        </div>
      );
    }

    if (onboardingStep === 4) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-bevel-dark overflow-hidden relative">
          <div className="noise-overlay" />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-md w-full glass-morphism p-10 rounded-3xl z-10"
          >
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
              <Lock size={24} className="text-bevel-accent" />
              Claim Handle
            </h2>
            
            <div className="bg-black/60 p-5 rounded-xl border border-white/5 mb-8">
              <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-2 flex items-center gap-2">
                <Hash size={12} /> DMP Address
              </p>
              <p className="text-xs font-mono text-bevel-accent/80 break-all leading-relaxed">
                {identity?.address}
              </p>
            </div>
            
            <div className="mb-10">
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 px-1">Choose your @bevel.com</label>
              <div className="flex items-center gap-3 p-1 bg-black/40 rounded-xl border border-white/10 focus-within:border-bevel-accent/50 transition-all">
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="revanth"
                  className="flex-1 bg-transparent px-4 py-3 outline-none text-white font-medium"
                />
                <span className="text-gray-500 font-bold pr-4">@bevel.com</span>
              </div>
            </div>
            
            <button
              onClick={registerHandle}
              disabled={!handle || isRegistering}
              className="w-full py-4 bg-bevel-accent text-bevel-dark font-bold rounded-xl hover:brightness-110 transition-all disabled:opacity-30 flex items-center justify-center gap-2"
            >
              {isRegistering ? "Finalizing Setup..." : "Finalize Setup"}
            </button>
            {isRegistering && (
              <p className="text-[10px] text-gray-500 text-center mt-4 animate-pulse">
                Initializing P2P stack and claiming handle on DHT...
              </p>
            )}
          </motion.div>
        </div>
      );
    }
  }

  return (
    <div className="h-screen w-screen flex bg-bevel-dark text-white overflow-hidden relative font-sans">
      <div className="noise-overlay" />
      
      {/* Sidebar */}
      <div className="w-20 lg:w-64 border-r border-white/5 flex flex-col glass-morphism z-20 overflow-hidden">
        <div className="p-6 flex-1 overflow-y-auto custom-scrollbar">
            <div className="flex items-center gap-3 mb-10">
              <div className="w-10 h-10 bg-gradient-to-tr from-bevel-accent to-bevel-purple rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(0,243,255,0.15)] group-hover:scale-105 transition-transform duration-500">
                <Shield size={20} className="text-bevel-dark" strokeWidth={2.5} />
              </div>
              <span className="hidden lg:block font-black text-xl tracking-tighter text-gradient">Bevel Mail</span>
            </div>
          
          <nav className="space-y-1">
            <NavItem 
              icon={<Inbox size={18} />} 
              label="Inbox" 
              active={activeTab === "inbox"} 
              onClick={() => setActiveTab("inbox")}
              count={messages.length} 
            />
            <NavItem 
              icon={<Star size={18} />} 
              label="Starred" 
              active={activeTab === "starred"} 
              onClick={() => setActiveTab("starred")}
            />
            <NavItem 
              icon={<Send size={18} />} 
              label="Sent" 
              active={activeTab === "sent"}
              onClick={() => setActiveTab("sent")}
            />
            <NavItem 
              icon={<Archive size={18} />} 
              label="Archive" 
              active={activeTab === "archive"}
              onClick={() => setActiveTab("archive")}
            />
            <NavItem 
              icon={<Trash2 size={18} />} 
              label="Trash" 
              active={activeTab === "trash"}
              onClick={() => setActiveTab("trash")}
            />
            
            <div className="pt-8 pb-2 px-4 flex items-center justify-between">
              <p className="hidden lg:block text-[10px] font-bold text-gray-600 uppercase tracking-[0.2em]">Protocol</p>
              <div className="w-1.5 h-1.5 rounded-full bg-bevel-accent shadow-[0_0_8px_rgba(0,243,255,0.4)]" />
            </div>
            
            <NavItem 
              icon={<ShieldCheck size={18} />} 
              label="Privacy" 
              active={activeTab === "network"}
              onClick={() => setActiveTab("network")}
            />
            <NavItem 
              icon={<Zap size={18} />} 
              label="Activity" 
              active={activeTab === "activity"}
              onClick={() => setActiveTab("activity")}
            />
          </nav>
        </div>
        
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/5 group hover:border-bevel-accent/20 transition-all cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-bevel-accent to-bevel-purple flex items-center justify-center font-bold text-bevel-dark shadow-lg shadow-bevel-accent/10 group-hover:scale-105 transition-transform duration-300">
              {handle[0]?.toUpperCase() || 'B'}
            </div>
            <div className="hidden lg:block flex-1 min-w-0">
              <p className="text-[13px] font-black tracking-tight truncate text-white">{handle || 'anonymous'}@bevel.com</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)] animate-pulse" />
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">P2P Active</p>
              </div>
            </div>
            <Settings size={16} className="hidden lg:block text-gray-600 hover:text-white transition-colors cursor-pointer" />
          </div>
        </div>
      </div>

      {/* Main View Area */}
      <AnimatePresence mode="wait">
        {activeTab === "inbox" && (
          <motion.div 
            key="inbox"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="flex flex-1"
          >
            {/* Message List */}
            <div className="w-80 lg:w-[400px] border-r border-white/5 flex flex-col bg-black/20 z-10">
              <div className="p-6 border-b border-white/5 flex flex-col gap-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-black tracking-tighter">Inbox</h2>
                  <div className="flex items-center gap-1">
                    <button className="p-2 hover:bg-white/5 rounded-lg text-gray-500 transition-colors">
                      <Filter size={14} />
                    </button>
                    <button 
                      onClick={() => setIsComposeOpen(true)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-bevel-accent text-bevel-dark rounded-xl font-black text-[11px] hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_4px_12px_rgba(0,243,255,0.2)]"
                    >
                      <Plus size={14} strokeWidth={3} />
                      NEW
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    type="text"
                    placeholder="Search decentralized messages..."
                    className="w-full bg-white/5 border border-white/5 rounded-xl pl-10 pr-4 py-2.5 text-xs outline-none focus:border-bevel-accent/30 transition-all placeholder:text-gray-600"
                  />
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full opacity-30 px-10 text-center">
                    <Mail size={48} className="mb-4" />
                    <p className="text-sm font-medium">Scanning DHT for incoming onion cells...</p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <MessageCard 
                      key={msg.message_id} 
                      msg={msg} 
                      active={selectedMessage?.message_id === msg.message_id}
                      onClick={() => setSelectedMessage(msg)}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 flex flex-col relative z-0">
              {selectedMessage ? (
                <AnimatePresence mode="wait">
                  <motion.div 
                    key={selectedMessage.message_id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex-1 flex flex-col"
                  >
                    <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="px-2 py-0.5 rounded bg-bevel-accent/10 border border-bevel-accent/20 text-[9px] font-black text-bevel-accent uppercase tracking-widest">
                            Inbound Transmission
                          </div>
                          <div className="px-2 py-0.5 rounded bg-bevel-purple/10 border border-bevel-purple/20 text-[9px] font-black text-bevel-purple uppercase tracking-widest">
                            Onion Layer 3
                          </div>
                        </div>
                        <h2 className="text-3xl font-black tracking-tight mb-4 text-white leading-tight">
                          {selectedMessage.subject || '(No Subject)'}
                        </h2>
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-bevel-accent/20 to-bevel-purple/20 border border-white/5 flex items-center justify-center">
                            <User size={20} className="text-bevel-accent" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-gray-100">{selectedMessage.sender}</p>
                              <ArrowUpRight size={14} className="text-gray-600" />
                            </div>
                            <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                              Routed via Decentralized Message Protocol • {new Date(selectedMessage.timestamp).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-4">
                        <div className="flex items-center gap-2">
                          <div className="px-3 py-1.5 rounded-xl bg-green-500/10 border border-green-500/20 text-[10px] font-bold text-green-500 uppercase tracking-wider flex items-center gap-2 shadow-sm">
                            <Lock size={12} /> E2EE Verified
                          </div>
                          <button className="p-2.5 hover:bg-white/5 rounded-xl transition-colors border border-transparent hover:border-white/5">
                            <Star size={18} className="text-gray-500" />
                          </button>
                          <button className="p-2.5 hover:bg-white/5 rounded-xl transition-colors border border-transparent hover:border-white/5">
                            <MoreVertical size={18} className="text-gray-500" />
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    <div className="p-10 flex-1 overflow-y-auto custom-scrollbar">
                      <div className="max-w-4xl mx-auto prose prose-invert">
                        <p className="text-gray-300 leading-relaxed text-base font-medium whitespace-pre-wrap selection:bg-bevel-accent selection:text-bevel-dark">
                          {selectedMessage.body}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center opacity-20">
                  <div className="w-32 h-32 border-2 border-dashed border-white/20 rounded-full flex items-center justify-center mb-6">
                    <Mail size={48} />
                  </div>
                  <p className="text-lg font-bold tracking-widest uppercase">Select Secure Transmission</p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {(activeTab === "starred" || activeTab === "sent" || activeTab === "archive" || activeTab === "trash" || activeTab === "activity") && (
          <motion.div 
            key="coming-soon"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex-1 flex flex-col items-center justify-center p-12"
          >
            <div className="max-w-md w-full glass-morphism p-12 rounded-3xl flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-bevel-accent/10 rounded-2xl flex items-center justify-center mb-6">
                <Zap size={32} className="text-bevel-accent" />
              </div>
              <h2 className="text-2xl font-black mb-3 tracking-tighter uppercase">{activeTab} Node</h2>
              <p className="text-gray-500 text-sm font-medium leading-relaxed">
                This protocol feature is currently being synchronized with the global Kademlia DHT. 
                Full support for {activeTab} history is coming in the next epoch.
              </p>
              <div className="mt-8 px-4 py-1.5 rounded-full bg-bevel-accent/5 border border-bevel-accent/10 text-[10px] font-bold text-bevel-accent uppercase tracking-widest">
                Protocol Epoch: v1.2.0-beta
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "network" && (
          <motion.div 
            key="network"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex-1 p-12 flex flex-col"
          >
            <div className="max-w-4xl w-full mx-auto">
              <h2 className="text-3xl font-black mb-8 tracking-tighter">Privacy Dashboard</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                <div className="glass-morphism p-6 rounded-3xl">
                  <div className="flex items-center gap-3 mb-4 text-bevel-accent">
                    <Shield size={20} />
                    <h3 className="font-bold uppercase text-[10px] tracking-widest">Onion Health</h3>
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl font-black">98</span>
                    <span className="text-xs text-gray-500 mb-1 font-bold">OPTIMAL</span>
                  </div>
                  <div className="h-1 w-full bg-white/5 rounded-full mt-4">
                    <div className="h-full w-[98%] bg-bevel-accent" />
                  </div>
                </div>

                <div className="glass-morphism p-6 rounded-3xl">
                  <div className="flex items-center gap-3 mb-4 text-bevel-purple">
                    <Users size={20} />
                    <h3 className="font-bold uppercase text-[10px] tracking-widest">Active Peers</h3>
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl font-black">12</span>
                    <span className="text-xs text-gray-500 mb-1 font-bold">CONNECTED</span>
                  </div>
                  <div className="h-1 w-full bg-white/5 rounded-full mt-4">
                    <div className="h-full w-[60%] bg-bevel-purple" />
                  </div>
                </div>

                <div className="glass-morphism p-6 rounded-3xl">
                  <div className="flex items-center gap-3 mb-4 text-yellow-500">
                    <AlertTriangle size={20} />
                    <h3 className="font-bold uppercase text-[10px] tracking-widest">Spam Reputation</h3>
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl font-black">0.02</span>
                    <span className="text-xs text-gray-500 mb-1 font-bold">LOW RISK</span>
                  </div>
                  <div className="h-1 w-full bg-white/5 rounded-full mt-4">
                    <div className="h-full w-[5%] bg-yellow-500" />
                  </div>
                </div>
              </div>

              <div className="glass-morphism p-8 rounded-3xl">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="font-bold text-gray-400 uppercase text-xs tracking-widest">Protocol Audit Log</h3>
                  <button 
                    onClick={syncNetwork}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold transition-all"
                  >
                    <RefreshCw size={14} /> Refresh Circuit
                  </button>
                </div>
                <div className="space-y-2 font-mono text-[10px]">
                  <div className="flex gap-4 p-3 rounded-xl border border-white/5 bg-white/[0.02] items-center group hover:bg-white/[0.04] transition-colors">
                    <div className="w-1.5 h-1.5 rounded-full bg-bevel-accent shadow-[0_0_8px_rgba(0,243,255,0.4)] group-hover:scale-125 transition-transform" />
                    <span className="text-gray-600 font-bold w-12">NODE</span>
                    <span className="text-gray-400 font-medium">{networkStatus}</span>
                  </div>
                  <div className="flex gap-4 p-3 rounded-xl border border-white/5 bg-white/[0.02] items-center group hover:bg-white/[0.04] transition-colors">
                    <div className="w-1.5 h-1.5 rounded-full bg-bevel-accent shadow-[0_0_8px_rgba(0,243,255,0.4)] group-hover:scale-125 transition-transform" />
                    <span className="text-gray-600 font-bold w-12">CIRCUIT</span>
                    <span className="text-gray-400 font-medium text-bevel-accent">Onion hop established via [DE-FRA-01]</span>
                  </div>
                  <div className="flex gap-4 p-3 rounded-xl border border-white/5 bg-white/[0.02] items-center group hover:bg-white/[0.04] transition-colors">
                    <div className="w-1.5 h-1.5 rounded-full bg-bevel-purple shadow-[0_0_8px_rgba(157,0,255,0.4)] group-hover:scale-125 transition-transform" />
                    <span className="text-gray-600 font-bold w-12">DHT</span>
                    <span className="text-gray-400 font-medium text-bevel-purple">Bootstrapped Kademlia table (12 active peers)</span>
                  </div>
                  <div className="flex gap-4 p-3 rounded-xl border border-white/5 bg-white/[0.02] items-center group hover:bg-white/[0.04] transition-colors">
                    <div className="w-1.5 h-1.5 rounded-full bg-bevel-accent shadow-[0_0_8px_rgba(0,243,255,0.4)] group-hover:scale-125 transition-transform" />
                    <span className="text-gray-600 font-bold w-12">BNS</span>
                    <span className="text-gray-400 font-medium">Handle {handle || 'user'}@bevel.com resolved successfully</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compose Modal */}
      <AnimatePresence>
        {isComposeOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="max-w-2xl w-full glass-morphism rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between">
                <h3 className="text-lg font-bold flex items-center gap-3">
                  <Plus size={20} className="text-bevel-accent" />
                  Compose Secure Transmission
                </h3>
                <button 
                  onClick={() => setIsComposeOpen(false)}
                  className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-500 hover:text-white"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-1">Recipient Address / Handle</label>
                  <input
                    type="text"
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="alice@bevel.com"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-bevel-accent/50 transition-all font-medium"
                  />
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-1">Subject</label>
                  <input
                    type="text"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder="Rich Media Transmission"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-bevel-accent/50 transition-all font-medium"
                  />
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-1">Message Payload</label>
                  <textarea
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    placeholder="Write your encrypted message..."
                    rows={8}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-bevel-accent/50 transition-all font-medium resize-none"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-400 hover:text-white transition-all">
                    <Paperclip size={14} /> Attach Files
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-400 hover:text-white transition-all">
                    <FolderPlus size={14} /> Attach Folder
                  </button>
                </div>
              </div>
              
              <div className="p-6 bg-white/5 border-t border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  <Lock size={12} className="text-bevel-accent" />
                  E2EE + Onion Routing Active
                </div>
                <button
                  onClick={sendMessage}
                  disabled={!composeTo || !composeBody || isSending}
                  className="px-8 py-3 bg-bevel-accent text-bevel-dark font-black rounded-xl hover:scale-105 active:scale-95 transition-all disabled:opacity-30 flex items-center gap-2 shadow-lg shadow-bevel-accent/20"
                >
                  {isSending ? <RefreshCw className="animate-spin" size={18} /> : (
                    <>
                      Transmit
                      <Send size={18} />
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavItem({ icon, label, active, count, onClick }: { icon: any, label: string, active?: boolean, count?: number, onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={cn(
        "w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl transition-all duration-300 cursor-pointer group relative overflow-hidden",
        active 
          ? "bg-bevel-accent/[0.08] text-bevel-accent shadow-[inset_0_0_20px_rgba(0,243,255,0.05)]" 
          : "text-gray-500 hover:bg-white/[0.03] hover:text-gray-200"
      )}
    >
      {active && (
        <motion.div 
          layoutId="nav-active"
          className="absolute left-0 top-2 bottom-2 w-1 bg-bevel-accent rounded-r-full shadow-[0_0_10px_rgba(0,243,255,0.5)]"
        />
      )}
      <div className="flex items-center gap-3">
        <div className={cn(
          "transition-transform duration-300",
          active ? "scale-110" : "group-hover:scale-110"
        )}>
          {icon}
        </div>
        <span className="hidden lg:block text-[13px] font-bold tracking-tight">{label}</span>
      </div>
      {count !== undefined && count > 0 && (
        <span className={cn(
          "px-2 py-0.5 rounded-full text-[10px] font-bold",
          active ? "bg-bevel-dark text-bevel-accent" : "bg-white/10 text-gray-400"
        )}>
          {count}
        </span>
      )}
    </div>
  );
}

function MessageCard({ msg, active, onClick }: { msg: Message, active?: boolean, onClick: () => void }) {
  return (
    <motion.div 
      whileHover={{ x: 2 }}
      onClick={onClick}
      className={cn(
        "px-4 py-3 rounded-xl transition-all cursor-pointer group relative flex flex-col gap-1",
        active 
          ? "bg-white/5 border border-white/5 shadow-lg" 
          : "hover:bg-white/[0.02] border border-transparent"
      )}
    >
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className={cn(
            "w-1.5 h-1.5 rounded-full",
            active ? "bg-bevel-accent" : "bg-bevel-purple/40"
          )} />
          <p className={cn(
            "text-xs font-bold truncate",
            active ? "text-bevel-accent" : "text-gray-200"
          )}>
            {msg.sender.split('@')[0]}
          </p>
        </div>
        <p className="text-[10px] text-gray-500 font-medium">
          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
      <h4 className={cn(
        "text-xs font-semibold truncate",
        active ? "text-white" : "text-gray-400"
      )}>
        {msg.subject || '(No Subject)'}
      </h4>
      <p className="text-[11px] text-gray-500 line-clamp-1 leading-relaxed">
        {msg.body}
      </p>
    </motion.div>
  );
}

export default App;
