import { useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, formatEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ACCENT = "#c084fc";

const ABI = [
  { name: "propose", type: "function", stateMutability: "payable", inputs: [{ name: "counterparty", type: "address" }, { name: "terms", type: "string" }], outputs: [{ type: "uint256" }] },
  { name: "accept", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "complete", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "cancel", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getDeal", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "party1", type: "address" }, { name: "party2", type: "address" }, { name: "terms", type: "string" }, { name: "stake", type: "uint256" }, { name: "state", type: "uint8" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyDeals", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "totalDeals", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const STATES = ["Pending", "Accepted", "Completed", "Disputed", "Cancelled"];
const STATE_COLORS = ["#f59e0b", "#3b82f6", "#4ade80", "#ef4444", "#64748b"];

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "#080b14", color: "#e2e8f0", fontFamily: "Inter,sans-serif", padding: "24px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 },
  title: { fontSize: 24, fontWeight: 700, color: ACCENT },
  tabs: { display: "flex", gap: 8, marginBottom: 24 },
  tab: (a: boolean) => ({ padding: "8px 20px", borderRadius: 8, border: "none", cursor: "pointer", background: a ? ACCENT : "#1e2533", color: a ? "#000" : "#94a3b8", fontWeight: 600 }),
  card: { background: "#111827", borderRadius: 12, padding: 20, marginBottom: 16, border: "1px solid #1e2533" },
  label: { display: "block", fontSize: 13, color: "#94a3b8", marginBottom: 6 },
  input: { width: "100%", background: "#1e2533", border: "1px solid #374151", borderRadius: 8, padding: "10px 14px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" as const, marginBottom: 14 },
  btn: { background: ACCENT, color: "#000", border: "none", borderRadius: 8, padding: "10px 20px", fontWeight: 700, cursor: "pointer", fontSize: 14, marginRight: 8 },
};

function DealCard({ id }: { id: bigint }) {
  const { address } = useAccount();
  const { data } = useReadContract({ address: ADDR, abi: ABI, functionName: "getDeal", args: [id] });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading } = useWaitForTransactionReceipt({ hash });
  if (!data) return null;
  const [party1, party2, terms, stake, state] = data as [string, string, string, bigint, number, bigint];
  const st = Number(state);
  const isParty1 = address?.toLowerCase() === party1.toLowerCase();
  const isParty2 = address?.toLowerCase() === party2.toLowerCase();
  return (
    <div style={s.card}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontWeight: 700 }}>Deal #{id.toString()}</span>
        <span style={{ fontSize: 12, padding: "2px 8px", borderRadius: 12, background: STATE_COLORS[st] + "22", color: STATE_COLORS[st] }}>{STATES[st]}</span>
      </div>
      <div style={{ fontSize: 13, color: "#94a3b8", margin: "6px 0", whiteSpace: "pre-wrap" as const }}>{terms}</div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>Stake: {formatEther(stake)} ETH each • {party1.slice(0, 8)}... ↔ {party2.slice(0, 8)}...</div>
      <div style={{ display: "flex", gap: 8 }}>
        {st === 0 && isParty2 && <button style={{ ...s.btn, opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "accept", args: [id], value: stake })} disabled={isPending || isLoading}>Accept Deal</button>}
        {st === 1 && (isParty1 || isParty2) && <button style={{ ...s.btn, background: "#4ade80", opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "complete", args: [id] })} disabled={isPending || isLoading}>Mark Complete</button>}
        {st === 0 && isParty1 && <button style={{ ...s.btn, background: "#fb7185", opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "cancel", args: [id] })} disabled={isPending || isLoading}>Cancel</button>}
      </div>
    </div>
  );
}

export default function App() {
  const { isConnected } = useAccount();
  const [tab, setTab] = useState<"deals" | "propose">("deals");
  const [counterparty, setCounterparty] = useState(""); const [terms, setTerms] = useState(""); const [stake, setStake] = useState("0.01");
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: confirming } = useWaitForTransactionReceipt({ hash });
  const { data: myDeals } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyDeals" });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalDeals" });

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div><div style={s.title}>🤝 DealSeal</div><div style={{ fontSize: 13, color: "#64748b" }}>Seal deals with mutual stakes • {total?.toString() ?? 0} deals</div></div>
        <ConnectButton />
      </div>
      {!isConnected ? <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>Connect wallet to propose or accept deals</div> : (
        <>
          <div style={s.tabs}>
            <button style={s.tab(tab === "deals")} onClick={() => setTab("deals")}>My Deals ({(myDeals as bigint[])?.length ?? 0})</button>
            <button style={s.tab(tab === "propose")} onClick={() => setTab("propose")}>Propose Deal</button>
          </div>
          {tab === "deals" && <div>{(myDeals as bigint[])?.length ? (myDeals as bigint[]).map(id => <DealCard key={id.toString()} id={id} />) : <div style={{ color: "#64748b", padding: 20 }}>No deals yet</div>}</div>}
          {tab === "propose" && (
            <div style={s.card}>
              <label style={s.label}>Counterparty Address</label>
              <input style={s.input} value={counterparty} onChange={e => setCounterparty(e.target.value)} placeholder="0x..." />
              <label style={s.label}>Deal Terms</label>
              <textarea style={{ ...s.input, minHeight: 100, resize: "vertical" as const }} value={terms} onChange={e => setTerms(e.target.value)} placeholder="Describe the deal terms clearly..." />
              <label style={s.label}>Stake (ETH) — both parties must match</label>
              <input type="number" style={s.input} value={stake} onChange={e => setStake(e.target.value)} step="0.001" />
              <button style={{ ...s.btn, opacity: (isPending || confirming) ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "propose", args: [counterparty as `0x${string}`, terms], value: parseEther(stake || "0") })} disabled={isPending || confirming}>
                {isPending || confirming ? "Proposing..." : "Seal the Deal"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
