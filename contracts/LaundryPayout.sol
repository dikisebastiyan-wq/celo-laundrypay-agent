// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title LaundryPayout — payout vault for Hashtag Laundry (Celo Agents Open for Business)
/// @notice Fresh code written for this hackathon (Nov 2026). NOT audited. Skeleton v0.
/// @dev Flow: business receives USDT -> off-chain agent converts USDT->IDRX via Textile FX
///      (RFQ + swap through LimitOrderReactor, tx carries the ERC-8021 attribution tag)
///      -> agent deposits IDRX here -> agent calls executePayout() -> IDRX to recipient.
///      The swap itself is NOT done inside this contract in v0; the contract is the
///      auditable payout + job registry leg. Attribution tags live in tx calldata,
///      not in the contract (per celo-org/attribution-tags guide).
contract LaundryPayout is Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable idrx;
    IERC20 public immutable usdt;

    address public agent;
    bool public paused;

    struct Job {
        address recipient;
        uint256 amountIdrx;
        string memo;
        bool paid;
        bytes32 swapTxHash; // Textile FX swap tx that produced this IDRX
    }

    uint256 public nextJobId;
    mapping(uint256 => Job) public jobs;

    event AgentSet(address indexed agent);
    event JobCreated(uint256 indexed jobId, address indexed recipient, uint256 amountIdrx, string memo);
    event PayoutExecuted(uint256 indexed jobId, address indexed recipient, uint256 amountIdrx, bytes32 swapTxHash);
    event Deposited(address indexed token, address indexed from, uint256 amount);
    event Paused(bool paused);

    error NotAgent();
    error IsPaused();
    error AlreadyPaid();
    error ZeroAddress();
    error ZeroAmount();
    error InsufficientBalance();

    modifier onlyAgent() {
        if (msg.sender != agent) revert NotAgent();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert IsPaused();
        _;
    }

    constructor(address _idrx, address _usdt, address _owner) Ownable(_owner) {
        if (_idrx == address(0) || _usdt == address(0)) revert ZeroAddress();
        idrx = IERC20(_idrx);
        usdt = IERC20(_usdt);
    }

    function setAgent(address _agent) external onlyOwner {
        if (_agent == address(0)) revert ZeroAddress();
        agent = _agent;
        emit AgentSet(_agent);
    }

    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit Paused(_paused);
    }

    /// @notice Fund the vault with IDRX (after the agent's Textile FX swap) or USDT.
    function deposit(address token, uint256 amount) external whenNotPaused {
        if (amount == 0) revert ZeroAmount();
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        emit Deposited(token, msg.sender, amount);
    }

    /// @notice Register a payout job. Recipient must be outside the team (track rule).
    function createJob(address recipient, uint256 amountIdrx, string calldata memo)
        external
        onlyAgent
        whenNotPaused
        returns (uint256 jobId)
    {
        if (recipient == address(0)) revert ZeroAddress();
        if (amountIdrx == 0) revert ZeroAmount();
        jobId = nextJobId++;
        jobs[jobId] = Job({
            recipient: recipient,
            amountIdrx: amountIdrx,
            memo: memo,
            paid: false,
            swapTxHash: bytes32(0)
        });
        emit JobCreated(jobId, recipient, amountIdrx, memo);
    }

    /// @notice Pay a job out in IDRX. swapTxHash links the payout to its Textile FX swap.
    function executePayout(uint256 jobId, bytes32 swapTxHash) external onlyAgent whenNotPaused {
        Job storage job = jobs[jobId];
        if (job.paid) revert AlreadyPaid();
        if (idrx.balanceOf(address(this)) < job.amountIdrx) revert InsufficientBalance();
        job.paid = true;
        job.swapTxHash = swapTxHash;
        idrx.safeTransfer(job.recipient, job.amountIdrx);
        emit PayoutExecuted(jobId, job.recipient, job.amountIdrx, swapTxHash);
    }

    /// @notice Rescue USDT accidentally left / not yet converted. Owner only.
    function rescueUsdt(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        usdt.safeTransfer(to, amount);
    }
}
