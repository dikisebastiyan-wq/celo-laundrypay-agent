// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {LaundryPayout} from "../contracts/LaundryPayout.sol";

contract MockERC20 is ERC20 {
    uint8 private immutable _decimals;

    constructor(string memory name, string memory symbol, uint8 decimals_) ERC20(name, symbol) {
        _decimals = decimals_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract LaundryPayoutTest is Test {
    MockERC20 internal idrx;
    MockERC20 internal usdt;
    LaundryPayout internal vault;

    address internal owner = address(0xA11CE);
    address internal agent = address(0xA6E77);
    address internal supplier = address(0x5EED);

    bytes32 internal constant SWAP_HASH = bytes32(uint256(0x1234));

    function setUp() public {
        idrx = new MockERC20("IDRX", "IDRX", 2);
        usdt = new MockERC20("USDT", "USDT", 6);
        vm.prank(owner);
        vault = new LaundryPayout(address(idrx), address(usdt), owner);
        vm.prank(owner);
        vault.setAgent(agent);
    }

    function _fundVault(uint256 amountIdrx) internal {
        idrx.mint(agent, amountIdrx);
        vm.startPrank(agent);
        idrx.approve(address(vault), amountIdrx);
        vault.deposit(address(idrx), amountIdrx);
        vm.stopPrank();
    }

    function testDeploySetsTokensOwnerAgent() public view {
        assertEq(address(vault.idrx()), address(idrx));
        assertEq(address(vault.usdt()), address(usdt));
        assertEq(vault.owner(), owner);
        assertEq(vault.agent(), agent);
        assertFalse(vault.paused());
        assertEq(vault.nextJobId(), 0);
    }

    function testSetAgentOnlyOwner() public {
        vm.prank(agent);
        vm.expectRevert();
        vault.setAgent(address(0x1));
        vm.prank(owner);
        vault.setAgent(address(0x2));
        assertEq(vault.agent(), address(0x2));
    }

    function testSetAgentZeroAddressReverts() public {
        vm.prank(owner);
        vm.expectRevert(LaundryPayout.ZeroAddress.selector);
        vault.setAgent(address(0));
    }

    function testFullPayoutFlow() public {
        uint256 amount = 1_700_000; // 17,000 IDR (IDRX 2 decimals)
        _fundVault(amount);

        vm.prank(agent);
        uint256 jobId = vault.createJob(supplier, amount, "demo payout");
        assertEq(jobId, 0);
        assertEq(vault.nextJobId(), 1);

        (address r, uint256 a, string memory memo, bool paid, bytes32 h) = vault.jobs(jobId);
        assertEq(r, supplier);
        assertEq(a, amount);
        assertEq(memo, "demo payout");
        assertFalse(paid);
        assertEq(h, bytes32(0));

        uint256 before = idrx.balanceOf(supplier);
        vm.prank(agent);
        vault.executePayout(jobId, SWAP_HASH);
        assertEq(idrx.balanceOf(supplier) - before, amount);
        assertEq(idrx.balanceOf(address(vault)), 0);

        (, , , bool paidAfter, bytes32 hAfter) = vault.jobs(jobId);
        assertTrue(paidAfter);
        assertEq(hAfter, SWAP_HASH);
    }

    function testCreateJobOnlyAgent() public {
        vm.prank(supplier);
        vm.expectRevert(LaundryPayout.NotAgent.selector);
        vault.createJob(supplier, 100, "x");
    }

    function testExecutePayoutOnlyAgent() public {
        _fundVault(100);
        vm.prank(agent);
        vault.createJob(supplier, 100, "x");
        vm.prank(supplier);
        vm.expectRevert(LaundryPayout.NotAgent.selector);
        vault.executePayout(0, SWAP_HASH);
    }

    function testExecutePayoutTwiceReverts() public {
        _fundVault(100);
        vm.prank(agent);
        vault.createJob(supplier, 100, "x");
        vm.prank(agent);
        vault.executePayout(0, SWAP_HASH);
        vm.prank(agent);
        vm.expectRevert(LaundryPayout.AlreadyPaid.selector);
        vault.executePayout(0, SWAP_HASH);
    }

    function testExecutePayoutInsufficientBalance() public {
        vm.prank(agent);
        vault.createJob(supplier, 100, "x");
        vm.prank(agent);
        vm.expectRevert(LaundryPayout.InsufficientBalance.selector);
        vault.executePayout(0, SWAP_HASH);
    }

    function testPauseBlocksAll() public {
        vm.prank(owner);
        vault.setPaused(true);
        assertTrue(vault.paused());

        idrx.mint(agent, 100);
        vm.startPrank(agent);
        idrx.approve(address(vault), 100);
        vm.expectRevert(LaundryPayout.IsPaused.selector);
        vault.deposit(address(idrx), 100);
        vm.expectRevert(LaundryPayout.IsPaused.selector);
        vault.createJob(supplier, 100, "x");
        vm.stopPrank();

        vm.prank(owner);
        vault.setPaused(false);
        _fundVault(100);
        vm.prank(agent);
        vault.createJob(supplier, 100, "x");
        vm.prank(owner);
        vault.setPaused(true);
        vm.prank(agent);
        vm.expectRevert(LaundryPayout.IsPaused.selector);
        vault.executePayout(0, SWAP_HASH);
    }

    function testRescueUsdtOwnerOnly() public {
        usdt.mint(address(vault), 500);
        vm.prank(agent);
        vm.expectRevert();
        vault.rescueUsdt(agent, 500);
        vm.prank(owner);
        vault.rescueUsdt(owner, 500);
        assertEq(usdt.balanceOf(owner), 500);
    }

    function testZeroAmountReverts() public {
        vm.prank(agent);
        vm.expectRevert(LaundryPayout.ZeroAmount.selector);
        vault.createJob(supplier, 0, "x");
        vm.prank(agent);
        vm.expectRevert(LaundryPayout.ZeroAmount.selector);
        vault.deposit(address(idrx), 0);
    }

    function testDepositEmitsAndTracksUsdtToo() public {
        usdt.mint(agent, 1000);
        vm.startPrank(agent);
        usdt.approve(address(vault), 1000);
        vault.deposit(address(usdt), 1000);
        vm.stopPrank();
        assertEq(usdt.balanceOf(address(vault)), 1000);
    }
}
