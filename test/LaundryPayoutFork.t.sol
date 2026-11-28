// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {LaundryPayout} from "../contracts/LaundryPayout.sol";

// Real Celo mainnet addresses (verified on-chain 28 Nov 2026, block 83,924,713).
address constant USDT = 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e;
address constant IDRX = 0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22;
address constant TEXTILE_REACTOR = 0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3;
address constant IDENTITY_REGISTRY = 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432;

interface IIdentityRegistry {
    function register(string calldata agentURI) external returns (uint256 agentId);
    function ownerOf(uint256 agentId) external view returns (address);
    function tokenURI(uint256 agentId) external view returns (string memory);
    function balanceOf(address owner) external view returns (uint256);
    // NOTE: resolveAgent(address) exists in the EIP but the DEPLOYED registry
    // reverts for EOA agents (it CALLs the agent address). Do NOT rely on it.
}

/// @notice Fork tests against Celo mainnet state (run: forge test --fork-url ...).
/// Covers: real USDT/IDRX payout flow, ERC-8021 suffix tolerance of the vault,
/// ERC-8004 register(string) against the real deployed registry.
contract LaundryPayoutForkTest is Test {
    LaundryPayout internal vault;
    address internal owner = address(0xA11CE);
    address internal agent = address(0xA6E77);
    address internal supplier = address(0x5EED);

    // Full ERC-8021 Schema 0 suffix for test tag "celo_deadbeefcafe"
    // (code 17 bytes + 0x11 length + 0x00 schema + 16-byte marker).
    // Must equal the output of scripts/lib/attribution.mjs toDataSuffix().
    bytes internal constant TEST_SUFFIX =
        hex"63656c6f5f646561646265656663616665110080218021802180218021802180218021";

    string internal constant AGENT_URI =
        "https://raw.githubusercontent.com/dikisebastiyan-wq/celo-laundrypay-agent/main/agent.json";

    function setUp() public {
        vm.createSelectFork("celo");
        vm.prank(owner);
        vault = new LaundryPayout(IDRX, USDT, owner);
        vm.prank(owner);
        vault.setAgent(agent);
    }

    function testForkTokenDecimals() public view {
        assertEq(IERC20Metadata(USDT).decimals(), 6);
        assertEq(IERC20Metadata(IDRX).decimals(), 2);
    }

    function testForkContractsHaveCode() public view {
        assertGt(TEXTILE_REACTOR.code.length, 0, "reactor has no code");
        assertGt(IDENTITY_REGISTRY.code.length, 0, "identity registry has no code");
        assertGt(USDT.code.length, 0, "USDT has no code");
        assertGt(IDRX.code.length, 0, "IDRX has no code");
    }

    function testForkRealTokenPayout() public {
        uint256 amount = 1_700_000; // 17,000 IDR (IDRX 2 decimals)
        deal(IDRX, agent, amount);

        vm.startPrank(agent);
        IERC20(IDRX).approve(address(vault), amount);
        vault.deposit(IDRX, amount);
        uint256 jobId = vault.createJob(supplier, amount, "fork test payout");
        vault.executePayout(jobId, bytes32(uint256(0xABCD)));
        vm.stopPrank();

        assertEq(IERC20(IDRX).balanceOf(supplier), amount);
        assertEq(IERC20(IDRX).balanceOf(address(vault)), 0);
        (, , , bool paid, bytes32 h) = vault.jobs(jobId);
        assertTrue(paid);
        assertEq(h, bytes32(uint256(0xABCD)));
    }

    function testForkTaggedCalldataSucceeds() public {
        // The agent's sendTagged() appends the ERC-8021 suffix to the vault
        // call. The EVM must ignore the trailing bytes — prove it on the
        // real contract: executePayout via low-level call with suffix appended.
        uint256 amount = 1_700_000;
        deal(IDRX, agent, amount);

        vm.startPrank(agent);
        IERC20(IDRX).approve(address(vault), amount);
        vault.deposit(IDRX, amount);
        uint256 jobId = vault.createJob(supplier, amount, "tagged payout");
        vm.stopPrank();

        bytes memory callData = abi.encodeWithSelector(
            vault.executePayout.selector,
            jobId,
            bytes32(uint256(0xBEEF))
        );
        bytes memory tagged = abi.encodePacked(callData, TEST_SUFFIX);

        vm.prank(agent);
        (bool ok, ) = address(vault).call(tagged);
        assertTrue(ok, "tagged executePayout call reverted");

        assertEq(IERC20(IDRX).balanceOf(supplier), amount);
        (, , , bool paid, bytes32 h) = vault.jobs(jobId);
        assertTrue(paid);
        assertEq(h, bytes32(uint256(0xBEEF)));
    }

    function testForkERC8004Register() public {
        // Validates the register(string) overload against the REAL deployed
        // Identity Registry (0x8004...432) on a mainnet fork.
        vm.prank(agent);
        uint256 agentId = IIdentityRegistry(IDENTITY_REGISTRY).register(AGENT_URI);
        assertGt(agentId, 0);
        assertEq(IIdentityRegistry(IDENTITY_REGISTRY).ownerOf(agentId), agent);
        assertEq(IIdentityRegistry(IDENTITY_REGISTRY).tokenURI(agentId), AGENT_URI);
        assertEq(IIdentityRegistry(IDENTITY_REGISTRY).balanceOf(agent), 1);
        // FINDING: resolveAgent(agent) REVERTS for EOA agents on the deployed
        // registry (it calls the agent address, which has no code). The EIP
        // describes it as a plain lookup, but the deployment differs — our
        // scripts must use balanceOf + receipt events instead (see deploy.mjs).
    }
}
