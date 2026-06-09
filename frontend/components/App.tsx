"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "deposit", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "withdraw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }], outputs: [] },
  { name: "demoLoan", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "flashFee", type: "function", stateMutability: "view", inputs: [{ name: "amount", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "deposits", type: "function", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "totalDeposits", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "totalFees", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "loanCount", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "poolBalance", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

export default function App() {
  const { address, isConnected } = useAccount();
  const [dep, setDep] = useState("50");
  const { data: pool, refetch: rP } = useReadContract({ address: ADDR, abi: ABI, functionName: "poolBalance" });
  const { data: totalDep, refetch: rTD } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalDeposits" });
  const { data: fees, refetch: rF } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalFees" });
  const { data: loans, refetch: rL } = useReadContract({ address: ADDR, abi: ABI, functionName: "loanCount" });
  const { data: myDep, refetch: rMD } = useReadContract({ address: ADDR, abi: ABI, functionName: "deposits", args: address ? [address] : undefined, query: { enabled: !!address } });
  const demoAmt = pool ? pool / 2n : 0n;
  const { data: demoFee } = useReadContract({ address: ADDR, abi: ABI, functionName: "flashFee", args: [demoAmt] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rP(); rTD(); rF(); rL(); rMD(); reset(); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">⚡</span><span className="font-bold text-lg">Arc Flashloan</span><span className="text-xs bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 px-2 py-0.5 rounded-full">{loans?.toString() ?? "0"} loans</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-md mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-yellow-300 to-amber-500 bg-clip-text text-transparent">Flash Loans ⚡</h1><p className="text-gray-400 text-sm mt-1">LP earns 0.09% on instant loans</p></div>
        {busy && <div className="text-center text-sm text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="grid grid-cols-3 gap-3 text-center"><div className="bg-gray-900 border border-gray-800 rounded-2xl p-4"><div className="text-xs text-gray-500">Pool</div><div className="text-lg font-black text-yellow-400">{pool?Number(formatEther(pool)).toFixed(0):"0"}</div></div><div className="bg-gray-900 border border-gray-800 rounded-2xl p-4"><div className="text-xs text-gray-500">Fees earned</div><div className="text-lg font-black">{fees?Number(formatEther(fees)).toFixed(3):"0"}</div></div><div className="bg-gray-900 border border-gray-800 rounded-2xl p-4"><div className="text-xs text-gray-500">Loans</div><div className="text-lg font-black">{loans?.toString() ?? "0"}</div></div></div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-3">
          <h2 className="font-semibold text-sm">Provide Liquidity</h2>
          {isConnected && <div className="text-xs text-gray-500">Your deposit: {myDep?formatEther(myDep):"0"} USDC (grows with fees)</div>}
          <div className="flex gap-2"><input value={dep} onChange={e=>setDep(e.target.value)} type="number" className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"deposit",value:parseEther(dep||"0")})} disabled={!isConnected||busy} className="px-4 py-2 bg-yellow-500 text-black font-bold rounded-xl hover:bg-yellow-400 disabled:opacity-40 text-sm">{busy?"...":"Deposit"}</button></div>
          {myDep && myDep > 0n && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"withdraw",args:[myDep]})} disabled={busy} className="w-full py-2 bg-gray-700 text-white font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Withdraw all"}</button>}
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-3">
          <h2 className="font-semibold text-sm">Demo Flash Loan</h2>
          <p className="text-xs text-gray-500">Borrow {demoAmt?formatEther(demoAmt):"0"} USDC and repay instantly — you just pay the {demoFee?formatEther(demoFee):"0"} USDC fee.</p>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"demoLoan",value:demoFee??0n})} disabled={!isConnected||busy||!demoFee} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"⚡ Run Flash Loan"}</button>
        </div>
        <p className="text-center text-xs text-gray-600">Developers: implement <code>onFlashLoan</code> and call <code>flashLoan(amount, data)</code> for real arbitrage.</p>
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
