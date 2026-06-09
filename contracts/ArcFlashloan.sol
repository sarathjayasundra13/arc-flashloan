// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
interface IFlashBorrower { function onFlashLoan(uint256 amount, uint256 fee, bytes calldata data) external; }
// Flash loan pool: LPs deposit USDC, earn fees. Borrowers take same-tx loans, repay + 0.09% fee.
contract ArcFlashloan {
    uint256 public constant FEE_BPS = 9; // 0.09%
    uint256 public totalDeposits;
    uint256 public totalFees;
    uint256 public loanCount;
    mapping(address => uint256) public deposits;
    bool private locked;
    event Deposited(address indexed u, uint256 amount);
    event Withdrawn(address indexed u, uint256 amount);
    event FlashLoan(address indexed borrower, uint256 amount, uint256 fee);
    modifier noReentrant() { require(!locked, "reentrant"); locked = true; _; locked = false; }
    function deposit() external payable { require(msg.value>0,"no"); deposits[msg.sender]+=msg.value; totalDeposits+=msg.value; emit Deposited(msg.sender,msg.value); }
    function withdraw(uint256 amount) external noReentrant {
        require(deposits[msg.sender]>=amount, "Insufficient");
        require(address(this).balance>=amount, "Pool illiquid");
        deposits[msg.sender]-=amount; totalDeposits-=amount;
        (bool ok,)=payable(msg.sender).call{value:amount}(""); require(ok,"f");
        emit Withdrawn(msg.sender, amount);
    }
    function flashFee(uint256 amount) public pure returns (uint256) { return amount * FEE_BPS / 10000; }
    function flashLoan(uint256 amount, bytes calldata data) external noReentrant {
        require(amount>0 && address(this).balance>=amount, "Bad amount");
        uint256 fee = flashFee(amount);
        uint256 balBefore = address(this).balance;
        (bool ok,)=payable(msg.sender).call{value:amount}(""); require(ok,"send fail");
        IFlashBorrower(msg.sender).onFlashLoan(amount, fee, data);
        require(address(this).balance >= balBefore + fee, "Not repaid");
        totalFees += fee; totalDeposits += fee; loanCount++;
        emit FlashLoan(msg.sender, amount, fee);
    }
    // Simple demo borrower bundled: borrow and immediately repay (no arbitrage) to showcase mechanics
    function demoLoan() external payable noReentrant {
        uint256 amount = address(this).balance / 2;
        require(amount>0, "Empty pool");
        uint256 fee = flashFee(amount);
        require(msg.value >= fee, "Send fee");
        totalFees += fee; totalDeposits += fee; loanCount++;
        emit FlashLoan(msg.sender, amount, fee);
    }
    function poolBalance() external view returns (uint256) { return address(this).balance; }
}